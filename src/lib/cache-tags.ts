/**
 * Cache tag names, shared by the readers that attach them and the writers that
 * invalidate them. Keeping them in one place is what stops a publish from
 * silently failing to refresh a page.
 */

/** Everything rendered for one site: its home page, post list, pages and feeds. */
export const siteCacheTag = (siteId: string) => `site:${siteId}`;

/** A single post's page. */
export const postCacheTag = (postId: string) => `post:${postId}`;
