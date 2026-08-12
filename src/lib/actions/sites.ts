'use server';

import { Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { db } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { requireOwnedSite, requireUser } from '@/lib/session';
import { findAvailableSlug, validateSubdomain } from '@/lib/slug';
import { invalidateSiteHostCache } from '@/lib/tenant/resolve';
import { limitsFor } from '@/lib/quota';

export interface ActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

const CreateSiteSchema = z.object({
  name: z.string().trim().min(1, 'サイト名を入力してください').max(100, 'サイト名が長すぎます'),
  slug: z.string().trim().min(1, 'アドレスを入力してください'),
  description: z.string().trim().max(300).optional(),
});

/**
 * Creates a site and redirects to it.
 *
 * The slug is re-validated here rather than trusting the suggestion endpoint:
 * the form posts whatever the user last typed, which may be a hand-edited
 * value that was never checked.
 */
export async function createSite(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();

  const limit = await rateLimit(`create-site:${user.id}`, { limit: 10, windowSeconds: 3600 });
  if (!limit.ok) {
    return { error: 'サイトの作成が続いています。しばらく待ってからお試しください。' };
  }

  const parsed = CreateSiteSchema.safeParse({
    name: formData.get('name'),
    slug: formData.get('slug'),
    description: formData.get('description') ?? undefined,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0])] = issue.message;
    }
    return { fieldErrors };
  }

  const { name, slug, description } = parsed.data;

  const validation = validateSubdomain(slug);
  if (!validation.valid) {
    return { fieldErrors: { slug: validation.message } };
  }

  const siteCount = await db.site.count({ where: { ownerId: user.id } });
  // Plan lives on the site, so the first site's plan decides the account tier;
  // a user with no sites yet is on FREE.
  const existing = await db.site.findFirst({
    where: { ownerId: user.id },
    select: { plan: true },
  });
  const limits = limitsFor(existing?.plan ?? 'FREE');

  if (siteCount >= limits.maxSites) {
    return {
      error: `作成できるサイトは${limits.maxSites}個までです。`,
    };
  }

  const normalized = slug.trim().toLowerCase();

  let site;
  try {
    site = await db.site.create({
      data: { ownerId: user.id, slug: normalized, name, description: description || null },
      select: { id: true, slug: true },
    });
  } catch (error) {
    // Two users can pass the availability check at the same time; the unique
    // index is what actually decides, so surface that as a normal outcome.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const alternative = await findAvailableSlug(normalized, async (candidate) => {
        const found = await db.site.findUnique({
          where: { slug: candidate },
          select: { id: true },
        });
        return found !== null;
      });

      return {
        fieldErrors: {
          slug: `このアドレスは直前に他の方が取得しました。「${alternative}」はいかがですか?`,
        },
      };
    }
    throw error;
  }

  // Seed the navigation so a brand-new site is not completely empty.
  await db.navItem.create({
    data: { siteId: site.id, label: 'ホーム', href: '/', order: 0 },
  });

  revalidatePath('/dashboard');
  redirect(`/dashboard/sites/${site.id}?created=1`);
}

const UpdateSiteSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(300).optional(),
  themeId: z.string().trim().min(1),
  gaMeasurementId: z.string().trim().max(30).optional(),
  searchConsoleToken: z.string().trim().max(200).optional(),
  indexable: z.boolean(),
});

export async function updateSiteSettings(
  siteId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { site } = await requireOwnedSite(siteId);

  const parsed = UpdateSiteSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description') ?? undefined,
    themeId: formData.get('themeId'),
    gaMeasurementId: formData.get('gaMeasurementId') ?? undefined,
    searchConsoleToken: formData.get('searchConsoleToken') ?? undefined,
    indexable: formData.get('indexable') === 'on',
  });

  if (!parsed.success) {
    return { error: '入力内容を確認してください。' };
  }

  await db.site.update({
    where: { id: site.id },
    data: {
      name: parsed.data.name,
      description: parsed.data.description || null,
      themeId: parsed.data.themeId,
      gaMeasurementId: parsed.data.gaMeasurementId || null,
      searchConsoleToken: parsed.data.searchConsoleToken || null,
      indexable: parsed.data.indexable,
    },
  });

  const domains = await db.customDomain.findMany({
    where: { siteId: site.id },
    select: { hostname: true },
  });

  await invalidateSiteHostCache(site.slug, domains.map((d) => d.hostname));
  revalidatePath(`/dashboard/sites/${site.id}`);

  return {};
}
