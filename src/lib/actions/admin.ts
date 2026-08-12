'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { invalidateSiteHostCache } from '@/lib/tenant/resolve';

export interface AdminActionState {
  ok?: boolean;
  error?: string;
}

/**
 * Suspends or restores a site.
 *
 * Suspension is reversible and destroys nothing: the site stops resolving,
 * but its content stays intact so a mistaken action can be undone. Every
 * change is written to the audit log with the acting admin.
 */
export async function setSiteStatus(
  siteId: string,
  status: 'ACTIVE' | 'SUSPENDED',
  reason: string,
): Promise<AdminActionState> {
  const admin = await requireAdmin();

  const site = await db.site.findUnique({
    where: { id: siteId },
    select: { id: true, slug: true, customDomains: { select: { hostname: true } } },
  });
  if (!site) return { error: 'サイトが見つかりません' };

  await db.$transaction([
    db.site.update({ where: { id: site.id }, data: { status } }),
    db.auditLog.create({
      data: {
        actorId: admin.id,
        action: status === 'SUSPENDED' ? 'site.suspend' : 'site.restore',
        targetType: 'Site',
        targetId: site.id,
        meta: { reason, slug: site.slug },
      },
    }),
  ]);

  // The host cache holds the previous ACTIVE/SUSPENDED decision.
  await invalidateSiteHostCache(site.slug, site.customDomains.map((d) => d.hostname));
  revalidatePath('/admin');

  return { ok: true };
}

export async function setUserSuspended(
  userId: string,
  suspended: boolean,
  reason: string,
): Promise<AdminActionState> {
  const admin = await requireAdmin();

  if (admin.id === userId) {
    return { error: '自分自身を停止することはできません。' };
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, sites: { select: { slug: true, customDomains: { select: { hostname: true } } } } },
  });
  if (!user) return { error: 'ユーザーが見つかりません' };

  await db.$transaction([
    db.user.update({
      where: { id: user.id },
      data: { suspendedAt: suspended ? new Date() : null },
    }),
    // Database-backed sessions, so dropping the rows signs them out at once.
    ...(suspended ? [db.session.deleteMany({ where: { userId: user.id } })] : []),
    db.auditLog.create({
      data: {
        actorId: admin.id,
        action: suspended ? 'user.suspend' : 'user.restore',
        targetType: 'User',
        targetId: user.id,
        meta: { reason },
      },
    }),
  ]);

  // Every site the user owns changes visibility with them.
  await Promise.all(
    user.sites.map((site) =>
      invalidateSiteHostCache(site.slug, site.customDomains.map((d) => d.hostname)),
    ),
  );

  revalidatePath('/admin');
  return { ok: true };
}
