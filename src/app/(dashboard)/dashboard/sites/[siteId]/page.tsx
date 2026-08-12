import Link from 'next/link';

import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { db } from '@/lib/db';
import { siteUrl } from '@/lib/env';
import { formatBytes, limitsFor } from '@/lib/quota';
import { requireOwnedSite } from '@/lib/session';

export default async function SiteOverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { siteId } = await params;
  const { created } = await searchParams;
  const { site } = await requireOwnedSite(siteId);

  const [published, drafts] = await Promise.all([
    db.post.count({ where: { siteId: site.id, status: 'PUBLISHED' } }),
    db.post.count({ where: { siteId: site.id, status: 'DRAFT' } }),
  ]);

  const limits = limitsFor(site.plan);
  const url = siteUrl(site.slug);

  const links = [
    { href: `/dashboard/sites/${site.id}/posts`, title: '記事', body: '書く・編集する' },
    { href: `/dashboard/sites/${site.id}/pages`, title: '固定ページ', body: 'About・お問い合わせなど' },
    { href: `/dashboard/sites/${site.id}/design`, title: 'デザイン', body: 'テーマと配色' },
    { href: `/dashboard/sites/${site.id}/settings`, title: '設定', body: 'サイト名・SEO・独自ドメイン' },
  ];

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <Link href="/dashboard" className="text-sm text-[var(--text-muted)] hover:underline">
        ← マイサイト
      </Link>

      {created && (
        <p className="mt-6 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          サイトを作成しました。さっそく最初の記事を書いてみましょう。
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">{site.name}</h1>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="mt-1 block truncate font-mono text-sm text-brand-600 hover:underline"
          >
            {url}
          </a>
        </div>

        <ButtonLink href={`/dashboard/sites/${site.id}/posts/new`}>記事を書く</ButtonLink>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-[var(--text-muted)]">公開中の記事</p>
          <p className="mt-1 text-2xl font-bold">{published}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-[var(--text-muted)]">下書き</p>
          <p className="mt-1 text-2xl font-bold">{drafts}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-[var(--text-muted)]">使用容量</p>
          <p className="mt-1 text-2xl font-bold">{formatBytes(site.storageUsed)}</p>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            / {formatBytes(limits.maxStorageBytes)}
          </p>
        </Card>
      </div>

      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href}>
              <Card className="p-5 transition-colors hover:bg-[var(--surface-muted)]">
                <p className="font-medium">{link.title}</p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">{link.body}</p>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
