import Link from 'next/link';

import { NavEditor } from '@/components/sites/nav-editor';
import { ButtonLink } from '@/components/ui/button';
import { Badge, Card, EmptyState } from '@/components/ui/card';
import { db } from '@/lib/db';
import { requireOwnedSite } from '@/lib/session';

export const metadata = { title: '固定ページ' };

export default async function PagesPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  const { site } = await requireOwnedSite(siteId);

  const [pages, navItems] = await Promise.all([
    db.page.findMany({
      where: { siteId: site.id },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, title: true, slug: true, status: true },
    }),
    db.navItem.findMany({
      where: { siteId: site.id, parentId: null },
      orderBy: { order: 'asc' },
      select: { label: true, href: true },
    }),
  ]);

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href={`/dashboard/sites/${site.id}`}
            className="text-sm text-[var(--text-muted)] hover:underline"
          >
            ← {site.name}
          </Link>
          <h1 className="mt-2 text-2xl font-bold">固定ページ</h1>
        </div>

        <ButtonLink href={`/dashboard/sites/${site.id}/pages/new`}>+ 新しいページ</ButtonLink>
      </div>

      <div className="mt-8">
        {pages.length === 0 ? (
          <EmptyState
            icon="📄"
            title="固定ページがありません"
            description="「このサイトについて」や「お問い合わせ」など、日付のないページを作れます。"
            action={
              <ButtonLink href={`/dashboard/sites/${site.id}/pages/new`}>ページを作る</ButtonLink>
            }
          />
        ) : (
          <ul className="space-y-3">
            {pages.map((page) => (
              <li key={page.id}>
                <Link href={`/dashboard/sites/${site.id}/pages/${page.id}`}>
                  <Card className="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-[var(--surface-muted)]">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {page.title || <span className="text-[var(--text-muted)]">無題</span>}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-xs text-[var(--text-muted)]">
                        /{page.slug}
                      </p>
                    </div>
                    <Badge tone={page.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                      {page.status === 'PUBLISHED' ? '公開中' : '下書き'}
                    </Badge>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-10">
        <NavEditor siteId={site.id} initialItems={navItems} />
      </div>
    </main>
  );
}
