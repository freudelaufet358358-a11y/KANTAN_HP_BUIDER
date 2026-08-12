'use server';

import { Prisma } from '@prisma/client';
import type { JSONContent } from '@tiptap/core';
import { revalidatePath, revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { siteCacheTag } from '@/lib/cache-tags';
import { purgeSiteCache } from '@/lib/cloudflare/purge';
import { db } from '@/lib/db';
import { renderDocumentToHtml } from '@/lib/editor/render';
import { requireOwnedSite } from '@/lib/session';
import { findAvailableSlug, generateContentSlug, isValidContentSlug } from '@/lib/slug';

export interface PageActionState {
  ok?: boolean;
  error?: string;
}

/** Creates an empty page and opens the editor, mirroring the post flow. */
export async function createPage(siteId: string): Promise<never> {
  const { site } = await requireOwnedSite(siteId);

  const slug = await findAvailableSlug(`page-${Date.now().toString(36)}`, async (candidate) => {
    const found = await db.page.findUnique({
      where: { siteId_slug: { siteId: site.id, slug: candidate } },
      select: { id: true },
    });
    return found !== null;
  });

  const page = await db.page.create({
    data: {
      siteId: site.id,
      slug,
      title: '',
      contentJson: { type: 'doc', content: [{ type: 'paragraph' }] },
    },
    select: { id: true },
  });

  redirect(`/dashboard/sites/${site.id}/pages/${page.id}`);
}

/** Typed as JSONContent so the parsed value is accepted by Prisma's Json input. */
const DocumentSchema: z.ZodType<JSONContent> = z.object({ type: z.string() }).passthrough();

const SavePageSchema = z.object({
  pageId: z.string().min(1),
  siteId: z.string().min(1),
  title: z.string().max(200),
  doc: DocumentSchema,
});

export async function autosavePage(input: {
  pageId: string;
  siteId: string;
  title: string;
  doc: JSONContent;
}): Promise<PageActionState> {
  const parsed = SavePageSchema.safeParse(input);
  if (!parsed.success) return { error: 'invalid_payload' };

  const { site } = await requireOwnedSite(parsed.data.siteId);

  const page = await db.page.findFirst({
    where: { id: parsed.data.pageId, siteId: site.id },
    select: { id: true, status: true },
  });
  if (!page) return { error: 'not_found' };

  await db.page.update({
    where: { id: page.id },
    data: {
      title: parsed.data.title,
      contentJson: parsed.data.doc,
      contentHtml: renderDocumentToHtml(parsed.data.doc),
    },
  });

  if (page.status === 'PUBLISHED') revalidateTag(siteCacheTag(site.id));

  return { ok: true };
}

export async function publishPage(formData: FormData): Promise<PageActionState> {
  const pageId = String(formData.get('pageId') ?? '');
  const siteId = String(formData.get('siteId') ?? '');
  const title = String(formData.get('title') ?? '').trim();
  const requestedSlug = String(formData.get('slug') ?? '').trim().toLowerCase();

  if (!title) return { error: 'タイトルを入力してください' };

  const { site } = await requireOwnedSite(siteId);

  const page = await db.page.findFirst({
    where: { id: pageId, siteId: site.id },
    select: { id: true, slug: true, status: true },
  });
  if (!page) return { error: 'ページが見つかりません' };

  let slug = page.slug;
  if (page.status !== 'PUBLISHED') {
    const base =
      requestedSlug && isValidContentSlug(requestedSlug)
        ? requestedSlug
        : await generateContentSlug(title);

    slug = await findAvailableSlug(base, async (candidate) => {
      const found = await db.page.findFirst({
        where: { siteId: site.id, slug: candidate, NOT: { id: page.id } },
        select: { id: true },
      });
      return found !== null;
    });
  }

  try {
    await db.page.update({
      where: { id: page.id },
      data: { slug, title, status: 'PUBLISHED' },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { error: '同じURLのページが既にあります' };
    }
    throw error;
  }

  revalidateTag(siteCacheTag(site.id));
  revalidatePath(`/dashboard/sites/${site.id}/pages`);
  await purgeSiteCache(site.slug, [`/${slug}`]);

  return { ok: true };
}

export async function deletePage(siteId: string, pageId: string): Promise<never> {
  const { site } = await requireOwnedSite(siteId);

  await db.page.deleteMany({ where: { id: pageId, siteId: site.id } });

  revalidateTag(siteCacheTag(site.id));
  await purgeSiteCache(site.slug);

  redirect(`/dashboard/sites/${site.id}/pages`);
}

const NavSchema = z.array(
  z.object({ label: z.string().trim().min(1).max(40), href: z.string().trim().min(1).max(200) }),
);

/** Replaces the whole navigation in one transaction, preserving order. */
export async function saveNavigation(
  siteId: string,
  items: Array<{ label: string; href: string }>,
): Promise<PageActionState> {
  const { site } = await requireOwnedSite(siteId);

  const parsed = NavSchema.safeParse(items);
  if (!parsed.success) return { error: 'メニューの内容を確認してください' };

  // Only relative paths and absolute http(s) URLs, so a menu entry cannot
  // become a javascript: link on the public site.
  for (const item of parsed.data) {
    if (!/^(\/|https?:\/\/)/.test(item.href)) {
      return { error: `リンク先は「/」またはhttp(s)で始めてください: ${item.label}` };
    }
  }

  await db.$transaction([
    db.navItem.deleteMany({ where: { siteId: site.id } }),
    db.navItem.createMany({
      data: parsed.data.map((item, index) => ({
        siteId: site.id,
        label: item.label,
        href: item.href,
        order: index,
      })),
    }),
  ]);

  revalidateTag(siteCacheTag(site.id));
  revalidatePath(`/dashboard/sites/${site.id}/pages`);
  await purgeSiteCache(site.slug);

  return { ok: true };
}
