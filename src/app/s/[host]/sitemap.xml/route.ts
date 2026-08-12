import { escapeXml } from '@/lib/seo/xml';
import { siteOrigin } from '@/lib/seo/metadata';
import { getSitemapEntries } from '@/lib/site-data';
import { requireSiteFromRequest } from '@/lib/tenant/resolve';

export const runtime = 'nodejs';

export async function GET() {
  const site = await requireSiteFromRequest();

  // A site the owner excluded from search engines gets an empty sitemap
  // rather than one advertising every URL.
  if (!site.indexable) {
    return new Response(
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>',
      { headers: { 'content-type': 'application/xml; charset=utf-8' } },
    );
  }

  const origin = siteOrigin(site);
  const { posts, pages } = await getSitemapEntries(site.id);

  // Dates arrive as ISO strings; see the note in lib/site-data.ts.
  const urls = [
    { loc: origin, lastmod: posts[0]?.updatedAt ?? new Date().toISOString(), priority: '1.0' },
    ...posts.map((post) => ({
      loc: `${origin}/posts/${post.slug}`,
      lastmod: post.updatedAt,
      priority: '0.8',
    })),
    ...pages.map((page) => ({
      loc: `${origin}/${page.slug}`,
      lastmod: page.updatedAt,
      priority: '0.5',
    })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (url) => `  <url>
    <loc>${escapeXml(url.loc)}</loc>
    <lastmod>${url.lastmod}</lastmod>
    <priority>${url.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>`;

  return new Response(body, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
