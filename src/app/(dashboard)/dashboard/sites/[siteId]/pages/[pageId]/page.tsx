import type { JSONContent } from '@tiptap/core';
import { notFound } from 'next/navigation';

import { PageEditor } from '@/components/editor/page-editor';
import { db } from '@/lib/db';
import { siteUrl } from '@/lib/env';
import { requireOwnedSite } from '@/lib/session';

export const metadata = { title: 'ページを編集' };

export default async function EditPagePage({
  params,
}: {
  params: Promise<{ siteId: string; pageId: string }>;
}) {
  const { siteId, pageId } = await params;
  const { site } = await requireOwnedSite(siteId);

  const page = await db.page.findFirst({
    where: { id: pageId, siteId: site.id },
    select: { id: true, title: true, slug: true, status: true, contentJson: true },
  });

  if (!page) notFound();

  return (
    <PageEditor
      siteId={site.id}
      pageId={page.id}
      initialTitle={page.title}
      initialContent={page.contentJson as JSONContent}
      initialStatus={page.status}
      initialSlug={page.slug}
      pagesHref={`/dashboard/sites/${site.id}/pages`}
      publicUrl={page.status === 'PUBLISHED' ? `${siteUrl(site.slug)}/${page.slug}` : null}
    />
  );
}
