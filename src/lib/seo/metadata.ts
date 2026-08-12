import 'server-only';

import type { Metadata } from 'next';

import { PROTOCOL } from '@/lib/env';
import type { ResolvedSite } from '@/lib/tenant/resolve';

import { parseSeo } from './schema';

/** Absolute origin of the site as the visitor reached it. */
export function siteOrigin(site: ResolvedSite): string {
  return `${PROTOCOL}://${site.hostname}`;
}

/**
 * URL of the generated OG image.
 *
 * Built from query parameters rather than stored, so it always reflects the
 * current title without a regeneration step.
 */
export function ogImageUrl(
  site: ResolvedSite,
  options: { title: string; subtitle?: string | null },
): string {
  const params = new URLSearchParams({ title: options.title, site: site.name });
  if (options.subtitle) params.set('subtitle', options.subtitle);
  return `${siteOrigin(site)}/api/og?${params.toString()}`;
}

interface ContentMetadataInput {
  site: ResolvedSite;
  title: string;
  description?: string | null;
  path: string;
  seo?: unknown;
  image?: string | null;
  /** ISO 8601, as returned by the cached readers in lib/site-data.ts. */
  publishedAt?: string | null;
  /** ISO 8601. */
  updatedAt?: string | null;
  type?: 'article' | 'website';
}

/**
 * Builds metadata for one public page.
 *
 * A site the owner marked non-indexable, or a page with its own noindex flag,
 * emits robots directives instead of quietly ignoring the setting.
 */
export function buildContentMetadata({
  site,
  title,
  description,
  path,
  seo,
  image,
  publishedAt,
  updatedAt,
  type = 'article',
}: ContentMetadataInput): Metadata {
  const overrides = parseSeo(seo);
  const origin = siteOrigin(site);
  const url = `${origin}${path}`;

  const finalTitle = overrides.title || title;
  const finalDescription = overrides.description || description || site.description || undefined;
  const finalImage =
    overrides.ogImageUrl || image || ogImageUrl(site, { title: finalTitle, subtitle: site.name });

  const noindex = !site.indexable || overrides.noindex === true;

  return {
    title: finalTitle,
    description: finalDescription,
    // Canonical always points at the hostname the visitor used, so a site
    // served on both <slug>.domain and a custom domain does not compete with
    // itself in search results.
    alternates: { canonical: url },
    robots: noindex ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      type,
      url,
      title: finalTitle,
      description: finalDescription,
      siteName: site.name,
      locale: 'ja_JP',
      images: [{ url: finalImage, width: 1200, height: 630 }],
      ...(type === 'article' && publishedAt
        ? { publishedTime: publishedAt, modifiedTime: updatedAt ?? publishedAt }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: finalTitle,
      description: finalDescription,
      images: [finalImage],
    },
    ...(site.searchConsoleToken
      ? { verification: { google: site.searchConsoleToken } }
      : {}),
  };
}

/** JSON-LD for a post, emitted alongside the article markup. */
export function articleJsonLd({
  site,
  title,
  description,
  path,
  image,
  publishedAt,
  updatedAt,
}: {
  site: ResolvedSite;
  title: string;
  description?: string | null;
  path: string;
  image?: string | null;
  /** ISO 8601. */
  publishedAt: string | null;
  /** ISO 8601. */
  updatedAt: string | null;
}) {
  const origin = siteOrigin(site);

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: title,
    description: description ?? undefined,
    image: image ? [image] : undefined,
    datePublished: publishedAt ?? undefined,
    dateModified: updatedAt ?? publishedAt ?? undefined,
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${origin}${path}` },
    publisher: { '@type': 'Organization', name: site.name },
    inLanguage: 'ja',
  };
}

export function websiteJsonLd(site: ResolvedSite) {
  const origin = siteOrigin(site);
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: site.name,
    description: site.description ?? undefined,
    url: origin,
    inLanguage: 'ja',
  };
}
