import Link from 'next/link';

import { Badge, Card, EmptyState } from '@/components/ui/card';
import { ButtonLink } from '@/components/ui/button';
import { db } from '@/lib/db';
import { siteUrl } from '@/lib/env';
import { limitsFor } from '@/lib/quota';
import { requireUser } from '@/lib/session';

export const metadata = { title: 'ダッシュボード' };

export default async function DashboardPage() {
  const user = await requireUser();

  const sites = await db.site.findMany({
    where: { ownerId: user.id },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      slug: true,
      name: true,
      status: true,
      plan: true,
      postCount: true,
      _count: { select: { posts: { where: { status: 'PUBLISHED' } } } },
    },
  });

  const limits = limitsFor(sites[0]?.plan ?? 'FREE');
  const canCreate = sites.length < limits.maxSites;

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">マイサイト</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {sites.length} / {limits.maxSites} サイト
          </p>
        </div>

        {canCreate && <ButtonLink href="/dashboard/sites/new">+ 新しいサイト</ButtonLink>}
      </div>

      <div className="mt-8">
        {sites.length === 0 ? (
          <EmptyState
            icon="🌱"
            title="まだサイトがありません"
            description="最初のサイトを作りましょう。名前を入力するだけで、アドレスの候補を提案します。"
            action={<ButtonLink href="/dashboard/sites/new">サイトを作る</ButtonLink>}
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {sites.map((site) => (
              <li key={site.id}>
                <Card className="p-5 transition-shadow hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/dashboard/sites/${site.id}`} className="min-w-0 flex-1">
                      <h2 className="truncate font-semibold">{site.name}</h2>
                      <p className="mt-1 truncate font-mono text-xs text-[var(--text-muted)]">
                        {site.slug}
                      </p>
                    </Link>
                    {site.status === 'SUSPENDED' && <Badge tone="danger">停止中</Badge>}
                  </div>

                  <p className="mt-4 text-sm text-[var(--text-muted)]">
                    公開中の記事 {site._count.posts} 件
                  </p>

                  <div className="mt-4 flex gap-2">
                    <ButtonLink
                      href={`/dashboard/sites/${site.id}/posts/new`}
                      size="sm"
                      className="flex-1"
                    >
                      記事を書く
                    </ButtonLink>
                    <ButtonLink
                      href={siteUrl(site.slug)}
                      target="_blank"
                      rel="noreferrer"
                      variant="secondary"
                      size="sm"
                    >
                      表示
                    </ButtonLink>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
