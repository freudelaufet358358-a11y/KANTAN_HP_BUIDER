import { NextResponse, type NextRequest } from 'next/server';

import { APP_HOST, ROOT_DOMAIN } from '@/lib/env';
import { parseHost } from '@/lib/tenant/host';

/**
 * Header set on rewritten tenant requests.
 *
 * The public site routes live at a real path (/s/<host>/…), so without this
 * marker someone could reach another tenant by requesting that path directly on
 * the marketing domain. The site layout refuses to render unless middleware
 * set this header, which only happens for a genuine tenant Host.
 */
export const TENANT_HOST_HEADER = 'x-kantan-tenant-host';

export function middleware(request: NextRequest) {
  const url = request.nextUrl;
  const target = parseHost(request.headers.get('host'), ROOT_DOMAIN, APP_HOST);

  // Strip any inbound copy of the marker before doing anything else. Nothing
  // upstream removes client-supplied headers, so without this a visitor could
  // send it themselves and render any tenant from any host.
  const headers = new Headers(request.headers);
  headers.delete(TENANT_HOST_HEADER);

  switch (target.kind) {
    case 'marketing':
      return NextResponse.next({ request: { headers } });

    case 'dashboard': {
      // The dashboard is the only thing on this host; send its root to /dashboard.
      if (url.pathname === '/') {
        return NextResponse.rewrite(new URL('/dashboard', request.url), {
          request: { headers },
        });
      }
      return NextResponse.next({ request: { headers } });
    }

    case 'site':
    case 'custom': {
      const host = target.kind === 'site' ? `${target.slug}.${ROOT_DOMAIN}` : target.hostname;
      const rewritten = new URL(`/s/${encodeURIComponent(host)}${url.pathname}`, request.url);
      rewritten.search = url.search;

      headers.set(TENANT_HOST_HEADER, host);

      return NextResponse.rewrite(rewritten, { request: { headers } });
    }

    case 'invalid':
      return new NextResponse('Not Found', { status: 404 });
  }
}

export const config = {
  matcher: [
    /*
     * Everything except:
     *  - /api        (host-independent; resolves its own tenant when needed)
     *  - /_next      (framework assets)
     *  - static asset files
     *
     * The excluded extensions are listed explicitly rather than matching any
     * extension: /sitemap.xml, /rss.xml and /robots.txt are per-tenant routes
     * and must still be rewritten.
     */
    '/((?!api/|_next/|favicon\\.ico$|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|css|m?js|woff2?|ttf|otf|eot|map)$).*)',
  ],
};
