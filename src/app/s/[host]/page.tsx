import type { Metadata } from 'next';

import { PostList } from '@/components/site/post-list';
import { buildContentMetadata, websiteJsonLd } from '@/lib/seo/metadata';
import { getPublishedPosts } from '@/lib/site-data';
import { requireSiteFromRequest } from '@/lib/tenant/resolve';

export async function generateMetadata(): Promise<Metadata> {
  const site = await requireSiteFromRequest();

  return buildContentMetadata({
    site,
    title: site.name,
    description: site.description,
    path: '/',
    type: 'website',
  });
}

export default async function SiteHomePage() {
  const site = await requireSiteFromRequest();
  const posts = await getPublishedPosts(site.id);

  return (
    <main className="mx-auto w-full px-6 py-12" style={{ maxWidth: 'var(--measure)' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd(site)) }}
      />
      <PostList posts={posts} themeId={site.themeId} />
    </main>
  );
}
