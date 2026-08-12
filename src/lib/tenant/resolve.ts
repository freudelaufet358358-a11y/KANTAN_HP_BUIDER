import 'server-only';

import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import { cacheDelete, cacheGet, cacheSet } from '@/lib/redis';
import { db } from '@/lib/db';
import { APP_HOST, ROOT_DOMAIN } from '@/lib/env';
import { TENANT_HOST_HEADER } from '@/middleware';

import { parseHost } from './host';

/** Cached for long enough to absorb traffic spikes, short enough that a
 *  domain change or suspension takes effect without an explicit purge. */
const HOST_CACHE_TTL_SECONDS = 300;

const hostCacheKey = (host: string) => `host:${host}`;

export interface ResolvedSite {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  themeId: string;
  themeConfig: unknown;
  logoUrl: string | null;
  faviconUrl: string | null;
  gaMeasurementId: string | null;
  searchConsoleToken: string | null;
  indexable: boolean;
  /** True when reached via a CustomDomain rather than <slug>.ROOT_DOMAIN. */
  viaCustomDomain: boolean;
  /** The hostname this request arrived on; used for canonical URLs. */
  hostname: string;
}

type CachedSite = Omit<ResolvedSite, 'viaCustomDomain' | 'hostname'> | { missing: true };

const SITE_FIELDS = {
  id: true,
  slug: true,
  name: true,
  description: true,
  themeId: true,
  themeConfig: true,
  logoUrl: true,
  faviconUrl: true,
  gaMeasurementId: true,
  searchConsoleToken: true,
  indexable: true,
} as const;

/**
 * Looks up the site serving a hostname.
 *
 * Suspended sites and sites belonging to suspended owners resolve to null so
 * they stop being served without deleting anything.
 *
 * Negative results are cached too — otherwise every request for a
 * non-existent subdomain would reach the database, which is exactly the
 * traffic pattern a scanner produces.
 */
export async function resolveSiteByHost(host: string): Promise<ResolvedSite | null> {
  const target = parseHost(host, ROOT_DOMAIN, APP_HOST);

  if (target.kind !== 'site' && target.kind !== 'custom') return null;

  const cacheKey = hostCacheKey(host);
  const cached = await cacheGet<CachedSite>(cacheKey);

  if (cached) {
    if ('missing' in cached) return null;
    return { ...cached, viaCustomDomain: target.kind === 'custom', hostname: host };
  }

  const site =
    target.kind === 'site'
      ? await db.site.findFirst({
          where: {
            slug: target.slug,
            status: 'ACTIVE',
            owner: { suspendedAt: null },
          },
          select: SITE_FIELDS,
        })
      : await db.site
          .findFirst({
            where: {
              status: 'ACTIVE',
              owner: { suspendedAt: null },
              customDomains: {
                some: { hostname: target.hostname, verifiedAt: { not: null } },
              },
            },
            select: SITE_FIELDS,
          });

  if (!site) {
    await cacheSet(cacheKey, { missing: true }, HOST_CACHE_TTL_SECONDS);
    return null;
  }

  await cacheSet(cacheKey, site, HOST_CACHE_TTL_SECONDS);

  return { ...site, viaCustomDomain: target.kind === 'custom', hostname: host };
}

/**
 * Drops cached host entries for a site.
 *
 * Call after anything that changes whether or how a site is served: slug
 * change, suspension, custom domain verified or removed, settings updated.
 */
export async function invalidateSiteHostCache(
  slug: string,
  customHostnames: string[] = [],
): Promise<void> {
  await cacheDelete(
    hostCacheKey(`${slug}.${ROOT_DOMAIN}`),
    ...customHostnames.map(hostCacheKey),
  );
}

/**
 * Resolves the site for the current request, or renders 404.
 *
 * Reads the hostname from the header middleware sets rather than from the
 * route parameter: the /s/<host>/… path is reachable directly, and trusting
 * the parameter would let any visitor render any tenant from any domain.
 */
export async function requireSiteFromRequest(): Promise<ResolvedSite> {
  const headerList = await headers();
  const host = headerList.get(TENANT_HOST_HEADER);

  if (!host) notFound();

  const site = await resolveSiteByHost(host);
  if (!site) notFound();

  return site;
}
