import Link from 'next/link';

import { ButtonLink } from '@/components/ui/button';
import { Badge, Card, EmptyState } from '@/components/ui/card';
import { db } from '@/lib/db';
import { requireOwnedSite } from '@/lib/session';

export const metadata = { title: '記事一覧' };

const STATUS_LABELS = {
  DRAFT: { label: '下書き', tone: 'neutral' },
  SCHEDULED: { label: '予約', tone: 'warning' },
  PUBLISHED: { label: '公開中', tone: 'success' },
} as const;

export default async function PostsPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { siteId } = await params;
  const { error } = await searchParams;
  const { site } = await requireOwnedSite(siteId);

  // Most recently edited first: the post you want is almost always the one
  // you touched last.
  const posts = await db.post.findMany({
    where: { siteId: site.id },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      title: true,
      status: true,
      updatedAt: true,
      publishedAt: true,
      excerpt: true,
    },
  });

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href={`/dashboard/sites/${site.id}`}
            className="text-sm text-[var(--text-muted)] hover:underline"
          >
            ← {site.name}
          </Link>
          <h1 className="mt-2 text-2xl font-bold">記事</h1>
        </div>

        <ButtonLink href={`/dashboard/sites/${site.id}/posts/new`}>+ 新しい記事</ButtonLink>
      </div>

      {error === 'quota' && (
        <p className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          作成できる記事数の上限に達しました。
        </p>
      )}

      <div className="mt-8">
        {posts.length === 0 ? (
          <EmptyState
            icon="✍️"
            title="まだ記事がありません"
            description="最初の記事を書いてみましょう。書いた内容は自動で保存されます。"
            action={
              <ButtonLink href={`/dashboard/sites/${site.id}/posts/new`}>記事を書く</ButtonLink>
            }
          />
        ) : (
          <ul className="space-y-3">
            {posts.map((post) => {
              const status = STATUS_LABELS[post.status];
              return (
                <li key={post.id}>
                  <Link href={`/dashboard/sites/${site.id}/posts/${post.id}`}>
                    <Card className="p-4 transition-colors hover:bg-[var(--surface-muted)]">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="min-w-0 flex-1 truncate font-medium">
                          {post.title || <span className="text-[var(--text-muted)]">無題</span>}
                        </h2>
                        <Badge tone={status.tone}>{status.label}</Badge>
                      </div>

                      {post.excerpt && (
                        <p className="mt-1.5 line-clamp-2 text-sm text-[var(--text-muted)]">
                          {post.excerpt}
                        </p>
                      )}

                      <p className="mt-2 text-xs text-[var(--text-muted)]">
                        最終更新{' '}
                        {post.updatedAt.toLocaleString('ja-JP', {
                          year: 'numeric',
                          month: 'numeric',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
