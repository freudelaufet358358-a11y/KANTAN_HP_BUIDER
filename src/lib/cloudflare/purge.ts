import 'server-only';

import { PROTOCOL, ROOT_DOMAIN, serverEnv } from '@/lib/env';

/**
 * Purges Cloudflare's edge cache for a site.
 *
 * Next's own cache is invalidated by tag separately; this handles the copy
 * held at Cloudflare's edge, which would otherwise keep serving a stale page
 * after the author publishes.
 *
 * Best-effort by design: a failed purge means a page stays stale until its
 * TTL expires, which must never turn into a failed publish.
 */
export async function purgeSiteCache(slug: string, paths: string[] = []): Promise<void> {
  const token = serverEnv.cloudflareApiToken;
  const zoneId = serverEnv.cloudflareZoneId;

  if (!token || !zoneId) return;

  const origin = `${PROTOCOL}://${slug}.${ROOT_DOMAIN}`;
  const files =
    paths.length > 0
      ? paths.map((path) => `${origin}${path}`)
      : // No specific paths: the index, feeds and sitemap all change when any
        // post is published.
        [`${origin}/`, `${origin}/rss.xml`, `${origin}/sitemap.xml`];

  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${zoneId}/purge_cache`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ files }),
      },
    );

    if (!response.ok) {
      console.warn('[cloudflare] cache purge failed:', response.status, await response.text());
    }
  } catch (error) {
    console.warn('[cloudflare] cache purge request failed:', error);
  }
}
