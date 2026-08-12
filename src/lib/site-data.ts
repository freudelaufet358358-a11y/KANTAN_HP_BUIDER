import 'server-only';

import { unstable_cache } from 'next/cache';

import { siteCacheTag } from './cache-tags';
import { db } from './db';

/**
 * Read paths for the public site.
 *
 * Each query is wrapped in a cache tagged with the site, so publishing a post
 * refreshes the index, the post itself and the feeds in one revalidateTag call
 * — the tag names live in cache-tags.ts precisely so a reader and a writer
 * cannot drift apart and leave a page stale.
 *
 * Every date crosses this boundary as an ISO string. unstable_cache serialises
 * through JSON, so a Date survives a cache miss but comes back as a string on
 * a hit; returning strings makes the contract honest and the types checkable
 * instead of leaving a crash that only appears on the second request.
 */

const toIso = (date: Date | null): string | null => date?.toISOString() ?? null;

export interface PublicPostSummary {
  slug: string;
  title: string;
  excerpt: string | null;
  coverImageUrl: string | null;
  /** ISO 8601. */
  publishedAt: string | null;
}

export interface PublicPost extends PublicPostSummary {
  id: string;
  contentHtml: string;
  /** ISO 8601. */
  updatedAt: string;
  seo: unknown;
}

export interface PublicPage {
  id: string;
  slug: string;
  title: string;
  contentHtml: string;
  /** ISO 8601. */
  updatedAt: string;
  seo: unknown;
}

export function getPublishedPosts(siteId: string, limit = 50): Promise<PublicPostSummary[]> {
  return unstable_cache(
    async () => {
      const posts = await db.post.findMany({
        where: { siteId, status: 'PUBLISHED' },
        orderBy: { publishedAt: 'desc' },
        take: limit,
        select: {
          slug: true,
          title: true,
          excerpt: true,
          coverImageUrl: true,
          publishedAt: true,
        },
      });

      return posts.map((post) => ({ ...post, publishedAt: toIso(post.publishedAt) }));
    },
    ['posts', siteId, String(limit)],
    { tags: [siteCacheTag(siteId)] },
  )();
}

export function getPublishedPost(siteId: string, slug: string): Promise<PublicPost | null> {
  return unstable_cache(
    async () => {
      const post = await db.post.findFirst({
        where: { siteId, slug, status: 'PUBLISHED' },
        select: {
          id: true,
          slug: true,
          title: true,
          excerpt: true,
          contentHtml: true,
          coverImageUrl: true,
          publishedAt: true,
          updatedAt: true,
          seo: true,
        },
      });

      if (!post) return null;

      return {
        ...post,
        publishedAt: toIso(post.publishedAt),
        updatedAt: post.updatedAt.toISOString(),
      };
    },
    ['post', siteId, slug],
    { tags: [siteCacheTag(siteId)] },
  )();
}

export function getPublishedPage(siteId: string, slug: string): Promise<PublicPage | null> {
  return unstable_cache(
    async () => {
      const page = await db.page.findFirst({
        where: { siteId, slug, status: 'PUBLISHED' },
        select: {
          id: true,
          slug: true,
          title: true,
          contentHtml: true,
          updatedAt: true,
          seo: true,
        },
      });

      if (!page) return null;

      return { ...page, updatedAt: page.updatedAt.toISOString() };
    },
    ['page', siteId, slug],
    { tags: [siteCacheTag(siteId)] },
  )();
}

export function getNavItems(siteId: string): Promise<Array<{ label: string; href: string }>> {
  return unstable_cache(
    async () =>
      db.navItem.findMany({
        where: { siteId, parentId: null },
        orderBy: { order: 'asc' },
        select: { label: true, href: true },
      }),
    ['nav', siteId],
    { tags: [siteCacheTag(siteId)] },
  )();
}

export interface SitemapEntry {
  slug: string;
  /** ISO 8601. */
  updatedAt: string;
}

/** Every published URL, used by the sitemap. */
export function getSitemapEntries(
  siteId: string,
): Promise<{ posts: SitemapEntry[]; pages: SitemapEntry[] }> {
  return unstable_cache(
    async () => {
      const [posts, pages] = await Promise.all([
        db.post.findMany({
          where: { siteId, status: 'PUBLISHED' },
          orderBy: { publishedAt: 'desc' },
          select: { slug: true, updatedAt: true },
        }),
        db.page.findMany({
          where: { siteId, status: 'PUBLISHED' },
          select: { slug: true, updatedAt: true },
        }),
      ]);

      const serialise = (rows: Array<{ slug: string; updatedAt: Date }>) =>
        rows.map((row) => ({ slug: row.slug, updatedAt: row.updatedAt.toISOString() }));

      return { posts: serialise(posts), pages: serialise(pages) };
    },
    ['sitemap', siteId],
    { tags: [siteCacheTag(siteId)] },
  )();
}
