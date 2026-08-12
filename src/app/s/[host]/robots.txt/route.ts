import { siteOrigin } from '@/lib/seo/metadata';
import { requireSiteFromRequest } from '@/lib/tenant/resolve';

export const runtime = 'nodejs';

export async function GET() {
  const site = await requireSiteFromRequest();
  const origin = siteOrigin(site);

  const body = site.indexable
    ? `User-agent: *
Allow: /
Disallow: /preview/

Sitemap: ${origin}/sitemap.xml
`
    : `User-agent: *
Disallow: /
`;

  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=0, s-maxage=3600',
    },
  });
}
