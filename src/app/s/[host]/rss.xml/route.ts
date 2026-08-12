import { siteOrigin } from '@/lib/seo/metadata';
import { escapeXml } from '@/lib/seo/xml';
import { getPublishedPosts } from '@/lib/site-data';
import { requireSiteFromRequest } from '@/lib/tenant/resolve';

export const runtime = 'nodejs';

/** RSS 2.0 feed of the most recent posts. */
export async function GET() {
  const site = await requireSiteFromRequest();
  const origin = siteOrigin(site);
  const posts = await getPublishedPosts(site.id, 30);

  const items = posts
    .map((post) => {
      const url = `${origin}/posts/${post.slug}`;
      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(url)}</link>
      <guid isPermaLink="true">${escapeXml(url)}</guid>
      ${post.excerpt ? `<description>${escapeXml(post.excerpt)}</description>` : ''}
      ${post.publishedAt ? `<pubDate>${new Date(post.publishedAt).toUTCString()}</pubDate>` : ''}
    </item>`;
    })
    .join('\n');

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(site.name)}</title>
    <link>${escapeXml(origin)}</link>
    <description>${escapeXml(site.description ?? site.name)}</description>
    <language>ja</language>
    <atom:link href="${escapeXml(`${origin}/rss.xml`)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;

  return new Response(body, {
    headers: {
      'content-type': 'application/rss+xml; charset=utf-8',
      'cache-control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
