import { notFound } from 'next/navigation';
import type { JSONContent } from '@tiptap/core';

import { db } from '@/lib/db';
import { renderDocumentToHtml } from '@/lib/editor/render';
import { requireSiteFromRequest } from '@/lib/tenant/resolve';

// Never cached: the whole point is to show the draft as it stands right now.
export const dynamic = 'force-dynamic';

/**
 * Draft preview, unlocked by a per-post token.
 *
 * Lets an author share work in progress without publishing it or asking the
 * reader to sign in. The token is stored per post so revoking one link cannot
 * affect any other.
 */
export default async function PreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ postId: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { postId } = await params;
  const { token } = await searchParams;
  const site = await requireSiteFromRequest();

  if (!token) notFound();

  const post = await db.post.findFirst({
    where: { id: postId, siteId: site.id, previewToken: token },
    select: { title: true, contentJson: true, publishedAt: true },
  });

  if (!post) notFound();

  // Rendered on the fly rather than read from contentHtml so the preview
  // reflects the very latest autosave.
  const html = renderDocumentToHtml(post.contentJson as JSONContent);

  return (
    <main className="mx-auto w-full px-6 py-12" style={{ maxWidth: 'var(--measure)' }}>
      <p className="mb-8 rounded-lg bg-amber-100 px-4 py-2 text-center text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
        これは下書きのプレビューです。まだ公開されていません。
      </p>

      <article>
        <h1 className="text-3xl font-bold leading-snug">{post.title || '無題'}</h1>
        <div className="site-prose mt-10" dangerouslySetInnerHTML={{ __html: html }} />
      </article>
    </main>
  );
}
