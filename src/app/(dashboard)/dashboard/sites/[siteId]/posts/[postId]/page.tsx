import type { JSONContent } from '@tiptap/core';
import { notFound } from 'next/navigation';

import { PostEditor } from '@/components/editor/post-editor';
import { db } from '@/lib/db';
import { siteUrl } from '@/lib/env';
import { requireOwnedSite } from '@/lib/session';

export const metadata = { title: '記事を書く' };

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ siteId: string; postId: string }>;
}) {
  const { siteId, postId } = await params;
  const { site } = await requireOwnedSite(siteId);

  const post = await db.post.findFirst({
    where: { id: postId, siteId: site.id },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      contentJson: true,
      previewToken: true,
    },
  });

  if (!post) notFound();

  const origin = siteUrl(site.slug);

  return (
    <PostEditor
      siteId={site.id}
      siteSlug={site.slug}
      postId={post.id}
      initialTitle={post.title}
      initialContent={post.contentJson as JSONContent}
      initialStatus={post.status}
      initialSlug={post.slug}
      publicUrl={post.status === 'PUBLISHED' ? `${origin}/posts/${post.slug}` : null}
      previewUrl={`${origin}/preview/${post.id}?token=${post.previewToken}`}
      postsHref={`/dashboard/sites/${site.id}/posts`}
    />
  );
}
