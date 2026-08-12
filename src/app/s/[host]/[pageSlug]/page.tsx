import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { buildContentMetadata } from '@/lib/seo/metadata';
import { getPublishedPage } from '@/lib/site-data';
import { requireSiteFromRequest } from '@/lib/tenant/resolve';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pageSlug: string }>;
}): Promise<Metadata> {
  const { pageSlug } = await params;
  const site = await requireSiteFromRequest();
  const page = await getPublishedPage(site.id, pageSlug);

  if (!page) return { title: 'ページが見つかりません' };

  return buildContentMetadata({
    site,
    title: page.title,
    path: `/${page.slug}`,
    seo: page.seo,
    updatedAt: page.updatedAt,
    type: 'website',
  });
}

/**
 * Static pages (About, contact, …) at the site root.
 *
 * Declared last in the route tree, so /posts/… and the feed routes take
 * precedence; isValidContentSlug additionally refuses those names when a page
 * is created, so a page can never shadow a built-in route.
 */
export default async function StaticPage({
  params,
}: {
  params: Promise<{ pageSlug: string }>;
}) {
  const { pageSlug } = await params;
  const site = await requireSiteFromRequest();

  const page = await getPublishedPage(site.id, pageSlug);
  if (!page) notFound();

  return (
    <main className="mx-auto w-full px-6 py-12" style={{ maxWidth: 'var(--measure)' }}>
      <article>
        <h1 className="text-3xl font-bold leading-snug">{page.title}</h1>
        <div
          className="site-prose mt-10"
          dangerouslySetInnerHTML={{ __html: page.contentHtml }}
        />
      </article>
    </main>
  );
}
