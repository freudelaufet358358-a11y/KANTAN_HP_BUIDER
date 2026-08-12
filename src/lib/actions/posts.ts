'use server';

import { Prisma } from '@prisma/client';
import type { JSONContent } from '@tiptap/core';
import { revalidatePath, revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { db } from '@/lib/db';
import { extractPlainText, findFirstImage, renderDocumentToHtml } from '@/lib/editor/render';
import { purgeSiteCache } from '@/lib/cloudflare/purge';
import { limitsFor } from '@/lib/quota';
import { requireOwnedSite } from '@/lib/session';
import { findAvailableSlug, generateContentSlug, isValidContentSlug } from '@/lib/slug';
import { siteCacheTag } from '@/lib/cache-tags';

/** Keeps the revision table from growing without bound on long writing sessions. */
const MAX_REVISIONS_PER_POST = 50;

const DocumentSchema: z.ZodType<JSONContent> = z.object({ type: z.string() }).passthrough();

export interface SavePostResult {
  ok: boolean;
  error?: string;
  slug?: string;
}

/**
 * Creates an empty draft and opens the editor on it.
 *
 * Posting starts from a real row rather than an unsaved form so autosave has
 * somewhere to write from the very first keystroke.
 */
export async function createDraft(siteId: string): Promise<never> {
  const { site, user } = await requireOwnedSite(siteId);

  const limits = limitsFor(site.plan);
  const postCount = await db.post.count({ where: { siteId: site.id } });
  if (postCount >= limits.maxPostsPerSite) {
    redirect(`/dashboard/sites/${site.id}/posts?error=quota`);
  }

  const slug = await findAvailableSlug(`post-${Date.now().toString(36)}`, async (candidate) => {
    const found = await db.post.findUnique({
      where: { siteId_slug: { siteId: site.id, slug: candidate } },
      select: { id: true },
    });
    return found !== null;
  });

  const post = await db.post.create({
    data: {
      siteId: site.id,
      authorId: user.id,
      slug,
      title: '',
      contentJson: { type: 'doc', content: [{ type: 'paragraph' }] },
    },
    select: { id: true },
  });

  redirect(`/dashboard/sites/${site.id}/posts/${post.id}`);
}

const AutosaveSchema = z.object({
  postId: z.string().min(1),
  siteId: z.string().min(1),
  title: z.string().max(200),
  doc: DocumentSchema,
});

/**
 * Autosave. Writes the working copy and appends a revision.
 *
 * Deliberately does not touch slug, status or publish time — those are
 * explicit actions. A published post keeps serving its previous HTML until
 * the author publishes again, so autosave can never push half-written text
 * onto a live site.
 */
export async function autosavePost(input: {
  postId: string;
  siteId: string;
  title: string;
  doc: JSONContent;
}): Promise<SavePostResult> {
  const parsed = AutosaveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_payload' };

  const { site } = await requireOwnedSite(parsed.data.siteId);

  const post = await db.post.findFirst({
    where: { id: parsed.data.postId, siteId: site.id },
    select: { id: true, status: true },
  });
  if (!post) return { ok: false, error: 'not_found' };

  const html = renderDocumentToHtml(parsed.data.doc);

  await db.$transaction(async (tx) => {
    await tx.post.update({
      where: { id: post.id },
      data: {
        title: parsed.data.title,
        contentJson: parsed.data.doc,
        contentHtml: html,
        excerpt: extractPlainText(parsed.data.doc, 160) || null,
      },
    });

    await tx.postRevision.create({
      data: {
        postId: post.id,
        title: parsed.data.title,
        contentJson: parsed.data.doc,
      },
    });

    const stale = await tx.postRevision.findMany({
      where: { postId: post.id },
      orderBy: { createdAt: 'desc' },
      skip: MAX_REVISIONS_PER_POST,
      select: { id: true },
    });

    if (stale.length > 0) {
      await tx.postRevision.deleteMany({ where: { id: { in: stale.map((r) => r.id) } } });
    }
  });

  // A published post's live page changed, so drop its cached copy.
  if (post.status === 'PUBLISHED') {
    revalidateTag(siteCacheTag(site.id));
  }

  return { ok: true };
}

const PublishSchema = z.object({
  postId: z.string().min(1),
  siteId: z.string().min(1),
  title: z.string().trim().min(1, 'タイトルを入力してください').max(200),
  slug: z.string().trim().optional(),
  scheduledAt: z.string().optional(),
});

/**
 * Publishes a post, or schedules it when a future time is given.
 *
 * The slug is derived from the title on first publish, so authors never have
 * to think about URLs; once published it is left alone, because changing it
 * would break every existing link.
 */
export async function publishPost(formData: FormData): Promise<SavePostResult> {
  const parsed = PublishSchema.safeParse({
    postId: formData.get('postId'),
    siteId: formData.get('siteId'),
    title: formData.get('title'),
    slug: formData.get('slug') ?? undefined,
    scheduledAt: formData.get('scheduledAt') ?? undefined,
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? '入力を確認してください' };
  }

  const { site } = await requireOwnedSite(parsed.data.siteId);

  const post = await db.post.findFirst({
    where: { id: parsed.data.postId, siteId: site.id },
    select: { id: true, slug: true, status: true, contentJson: true, publishedAt: true },
  });
  if (!post) return { ok: false, error: '記事が見つかりません' };

  const wasPublished = post.status === 'PUBLISHED';

  // Keep the URL stable once it is public; otherwise derive it from the title.
  let slug = post.slug;
  if (!wasPublished) {
    const requested = parsed.data.slug?.trim().toLowerCase();
    const base =
      requested && isValidContentSlug(requested)
        ? requested
        : await generateContentSlug(parsed.data.title);

    slug = await findAvailableSlug(base, async (candidate) => {
      const found = await db.post.findFirst({
        where: { siteId: site.id, slug: candidate, NOT: { id: post.id } },
        select: { id: true },
      });
      return found !== null;
    });
  }

  const scheduledAt = parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : null;
  const isScheduled = scheduledAt !== null && scheduledAt.getTime() > Date.now();

  try {
    await db.$transaction(async (tx) => {
      await tx.post.update({
        where: { id: post.id },
        data: {
          slug,
          title: parsed.data.title,
          status: isScheduled ? 'SCHEDULED' : 'PUBLISHED',
          scheduledAt: isScheduled ? scheduledAt : null,
          // Preserve the original publication date on re-publish.
          publishedAt: isScheduled ? null : (post.publishedAt ?? new Date()),
        },
      });

      await tx.site.update({
        where: { id: site.id },
        data: { postCount: await tx.post.count({ where: { siteId: site.id } }) },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { ok: false, error: '同じURLの記事が既にあります' };
    }
    throw error;
  }

  revalidateTag(siteCacheTag(site.id));
  revalidatePath(`/dashboard/sites/${site.id}/posts`);
  await purgeSiteCache(site.slug);

  return { ok: true, slug };
}

export async function unpublishPost(siteId: string, postId: string): Promise<SavePostResult> {
  const { site } = await requireOwnedSite(siteId);

  const post = await db.post.findFirst({
    where: { id: postId, siteId: site.id },
    select: { id: true },
  });
  if (!post) return { ok: false, error: '記事が見つかりません' };

  await db.post.update({
    where: { id: post.id },
    data: { status: 'DRAFT', scheduledAt: null },
  });

  revalidateTag(siteCacheTag(site.id));
  revalidatePath(`/dashboard/sites/${site.id}/posts`);
  await purgeSiteCache(site.slug);

  return { ok: true };
}

export async function deletePost(siteId: string, postId: string): Promise<never> {
  const { site } = await requireOwnedSite(siteId);

  await db.post.deleteMany({ where: { id: postId, siteId: site.id } });
  await db.site.update({
    where: { id: site.id },
    data: { postCount: await db.post.count({ where: { siteId: site.id } }) },
  });

  revalidateTag(siteCacheTag(site.id));
  await purgeSiteCache(site.slug);

  redirect(`/dashboard/sites/${site.id}/posts`);
}

/** Sets the cover image, falling back to the first image in the body. */
export async function syncCoverImage(siteId: string, postId: string): Promise<void> {
  const { site } = await requireOwnedSite(siteId);

  const post = await db.post.findFirst({
    where: { id: postId, siteId: site.id },
    select: { id: true, contentJson: true, coverImageUrl: true },
  });
  if (!post || post.coverImageUrl) return;

  const first = findFirstImage(post.contentJson as JSONContent);
  if (first) {
    await db.post.update({ where: { id: post.id }, data: { coverImageUrl: first } });
  }
}
