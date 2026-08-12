import Link from 'next/link';

import { cn } from '@/lib/cn';
import type { PublicPostSummary } from '@/lib/site-data';

export type PostListItem = PublicPostSummary;

/** Dates arrive as ISO strings; see the note in lib/site-data.ts. */
function formatDate(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * The post index, rendered per theme.
 *
 * - minimal  : a dated list, closest to reading a table of contents
 * - magazine : cards with cover images
 * - notebook : entries separated by rules, like a diary
 */
export function PostList({ posts, themeId }: { posts: PostListItem[]; themeId: string }) {
  if (posts.length === 0) {
    return (
      <p className="py-16 text-center text-[var(--text-muted)]">まだ記事がありません。</p>
    );
  }

  if (themeId === 'magazine') {
    return (
      <ul className="grid gap-6 sm:grid-cols-2">
        {posts.map((post) => (
          <li key={post.slug}>
            <Link href={`/posts/${post.slug}`} className="group block">
              {post.coverImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={post.coverImageUrl}
                  alt=""
                  loading="lazy"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
              ) : (
                <div className="aspect-[16/10] w-full rounded-lg bg-[var(--surface-muted)]" />
              )}
              <time
                dateTime={post.publishedAt ?? undefined}
                className="mt-3 block text-xs text-[var(--text-muted)]"
              >
                {formatDate(post.publishedAt)}
              </time>
              <h2 className="mt-1 font-bold leading-snug group-hover:text-[var(--site-accent)]">
                {post.title}
              </h2>
              {post.excerpt && (
                <p className="mt-1.5 line-clamp-2 text-sm text-[var(--text-muted)]">
                  {post.excerpt}
                </p>
              )}
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul
      className={cn(
        themeId === 'notebook' && 'divide-y divide-[var(--border)]',
        themeId === 'minimal' && 'space-y-8',
      )}
    >
      {posts.map((post) => (
        <li key={post.slug} className={cn(themeId === 'notebook' && 'py-6 first:pt-0')}>
          <Link href={`/posts/${post.slug}`} className="group block">
            <time
              dateTime={post.publishedAt ?? undefined}
              className="block text-xs text-[var(--text-muted)]"
            >
              {formatDate(post.publishedAt)}
            </time>
            <h2 className="mt-1 text-lg font-bold leading-snug group-hover:text-[var(--site-accent)]">
              {post.title}
            </h2>
            {post.excerpt && (
              <p className="mt-1.5 line-clamp-2 text-sm text-[var(--text-muted)]">
                {post.excerpt}
              </p>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
