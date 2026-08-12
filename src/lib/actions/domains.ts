'use server';

import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/lib/db';
import { getDomainProvider } from '@/lib/domains/cloudflare';
import { ROOT_DOMAIN } from '@/lib/env';
import { limitsFor } from '@/lib/quota';
import { requireOwnedSite } from '@/lib/session';
import { invalidateSiteHostCache } from '@/lib/tenant/resolve';

export interface DomainActionState {
  error?: string;
  success?: string;
}

/**
 * Hostname rules.
 *
 * Deliberately rejects anything under our own apex: those already resolve
 * through the wildcard, and letting a user claim one as a "custom" domain
 * would let them take a subdomain that the reserved-word list protects.
 */
const HostnameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(4)
  .max(253)
  .regex(
    /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/,
    '正しいドメイン名を入力してください (例: example.com)',
  );

export async function addCustomDomain(
  siteId: string,
  _previous: DomainActionState,
  formData: FormData,
): Promise<DomainActionState> {
  const { site } = await requireOwnedSite(siteId);

  const provider = getDomainProvider();
  if (!provider.enabled) {
    return { error: '独自ドメイン機能は現在無効です。' };
  }

  if (!limitsFor(site.plan).customDomains) {
    return { error: '現在のプランでは独自ドメインを利用できません。' };
  }

  const parsed = HostnameSchema.safeParse(formData.get('hostname'));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'ドメイン名を確認してください' };
  }

  const hostname = parsed.data;

  if (hostname === ROOT_DOMAIN || hostname.endsWith(`.${ROOT_DOMAIN}`)) {
    return { error: `${ROOT_DOMAIN} のサブドメインは独自ドメインとして登録できません。` };
  }

  const registration = await provider.register(hostname);
  if (registration.status === 'FAILED') {
    return { error: registration.error ?? 'ドメインの登録に失敗しました' };
  }

  try {
    await db.customDomain.create({
      data: {
        siteId: site.id,
        hostname,
        verifyToken: randomBytes(16).toString('hex'),
        cfHostnameId: registration.externalId,
        sslStatus: registration.status,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      // Roll the provider registration back so a retry is not blocked by a
      // hostname we created but never stored.
      if (registration.externalId) await provider.remove(registration.externalId);
      return { error: 'このドメインは既に登録されています。' };
    }
    throw error;
  }

  revalidatePath(`/dashboard/sites/${site.id}/settings`);
  return { success: 'ドメインを登録しました。DNS の設定を行ってください。' };
}

/**
 * Re-checks certificate issuance and marks the domain live once it is ready.
 *
 * Verification is pull-based rather than webhook-driven: the owner presses a
 * button after updating their DNS, which keeps the flow understandable and
 * needs no publicly reachable callback URL.
 */
export async function refreshCustomDomain(
  siteId: string,
  domainId: string,
): Promise<DomainActionState> {
  const { site } = await requireOwnedSite(siteId);

  const domain = await db.customDomain.findFirst({
    where: { id: domainId, siteId: site.id },
  });
  if (!domain) return { error: 'ドメインが見つかりません' };

  const provider = getDomainProvider();
  if (!provider.enabled || !domain.cfHostnameId) {
    return { error: '独自ドメイン機能は現在無効です。' };
  }

  const status = await provider.check(domain.cfHostnameId);

  await db.customDomain.update({
    where: { id: domain.id },
    data: {
      sslStatus: status.status,
      lastError: status.error ?? null,
      verifiedAt: status.status === 'ACTIVE' ? (domain.verifiedAt ?? new Date()) : null,
    },
  });

  // The hostname's routing outcome just changed, including the cached
  // "no such site" entry recorded while it was still pending.
  await invalidateSiteHostCache(site.slug, [domain.hostname]);
  revalidatePath(`/dashboard/sites/${site.id}/settings`);

  return status.status === 'ACTIVE'
    ? { success: '独自ドメインが有効になりました。' }
    : { error: status.error ?? 'まだ有効になっていません。DNS の反映をお待ちください。' };
}

export async function removeCustomDomain(
  siteId: string,
  domainId: string,
): Promise<DomainActionState> {
  const { site } = await requireOwnedSite(siteId);

  const domain = await db.customDomain.findFirst({
    where: { id: domainId, siteId: site.id },
  });
  if (!domain) return { error: 'ドメインが見つかりません' };

  const provider = getDomainProvider();
  if (provider.enabled && domain.cfHostnameId) {
    await provider.remove(domain.cfHostnameId);
  }

  await db.customDomain.delete({ where: { id: domain.id } });
  await invalidateSiteHostCache(site.slug, [domain.hostname]);
  revalidatePath(`/dashboard/sites/${site.id}/settings`);

  return { success: 'ドメインを削除しました。' };
}
