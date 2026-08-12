'use server';

import { revalidatePath, revalidateTag } from 'next/cache';

import { siteCacheTag } from '@/lib/cache-tags';
import { purgeSiteCache } from '@/lib/cloudflare/purge';
import { db } from '@/lib/db';
import { requireOwnedSite } from '@/lib/session';
import { ThemeConfigSchema, isKnownTheme } from '@/lib/themes/config';
import { invalidateSiteHostCache } from '@/lib/tenant/resolve';

export interface DesignActionState {
  ok?: boolean;
  error?: string;
}

/**
 * Saves the theme and its knobs.
 *
 * Values are validated against the preset enums rather than stored as free
 * text, because they end up in a style attribute on the public page.
 */
export async function updateDesign(
  siteId: string,
  _previous: DesignActionState,
  formData: FormData,
): Promise<DesignActionState> {
  const { site } = await requireOwnedSite(siteId);

  const themeId = String(formData.get('themeId') ?? '');
  if (!isKnownTheme(themeId)) return { error: 'テーマを選択してください' };

  const parsed = ThemeConfigSchema.safeParse({
    accent: formData.get('accent') ?? undefined,
    font: formData.get('font') ?? undefined,
    width: formData.get('width') ?? undefined,
    tagline: String(formData.get('tagline') ?? '').trim() || undefined,
  });

  if (!parsed.success) return { error: 'デザインの設定を確認してください' };

  await db.site.update({
    where: { id: site.id },
    data: { themeId, themeConfig: parsed.data },
  });

  const domains = await db.customDomain.findMany({
    where: { siteId: site.id },
    select: { hostname: true },
  });

  // The theme lives on the Site row, which the host cache holds a copy of.
  await invalidateSiteHostCache(site.slug, domains.map((domain) => domain.hostname));
  revalidateTag(siteCacheTag(site.id));
  revalidatePath(`/dashboard/sites/${site.id}/design`);
  await purgeSiteCache(site.slug);

  return { ok: true };
}
