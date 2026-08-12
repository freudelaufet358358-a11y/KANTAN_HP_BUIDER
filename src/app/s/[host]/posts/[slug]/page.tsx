import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { articleJsonLd, buildContentMetadata } from '@/lib/seo/metadata';
import { getPublishedPost } from '@/lib/site-data';
import { requireSiteFromRequest } from '@/lib/tenant/resolve';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const site = await requireSiteFromRequest();
  const post = await getPublishedPost(site.id, slug);

  if (!post) return { title: 'ページが見つかりません' };

  return buildContentMetadata({
    site,
    title: post.title,
    description: post.excerpt,
    path: `/posts/${post.slug}`,
    seo: post.seo,
    image: post.coverImageUrl,
    publishedAt: post.publishedAt,
    updatedAt: post.updatedAt,
    type: 'article',
  });
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const site = await requireSiteFromRequest();

  const post = await getPublishedPost(site.id, slug);
  if (!post) notFound();

  const jsonLd = articleJsonLd({
    site,
    title: post.title,
    description: post.excerpt,
    path: `/posts/${post.slug}`,
    image: post.coverImageUrl,
    publishedAt: post.publishedAt,
    updatedAt: post.updatedAt,
  });

  return (
    <main className="mx-auto w-full px-6 py-12" style={{ maxWidth: 'var(--measure)' }}>
      <script
        type="application/ld+json"
        // Serialised from an object we construct, never from user-supplied markup.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article>
        <header>
          {post.publishedAt && (
            <time dateTime={post.publishedAt} className="text-sm text-[var(--text-muted)]">
              {new Date(post.publishedAt).toLocaleDateString('ja-JP', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </time>
          )}
          <h1 className="mt-2 text-3xl font-bold leading-snug">{post.title}</h1>
        </header>

        {post.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.coverImageUrl}
            alt=""
            className="mt-8 w-full rounded-lg object-cover"
          />
        )}

        {/*
          contentHtml is produced server-side by generateHTML() from the parsed
          ProseMirror schema, not from client-supplied markup — see
          pruneToSchema() in lib/editor/render.ts.
        */}
        <div
          className="site-prose mt-10"
          dangerouslySetInnerHTML={{ __html: post.contentHtml }}
        />
      </article>

      <nav className="mt-16 border-t border-[var(--border)] pt-8">
        <Link href="/" className="text-sm text-[var(--text-muted)] hover:underline">
          ← 記事一覧に戻る
        </Link>
      </nav>
    </main>
  );
}
