import { AdminSiteRow } from '@/components/admin/admin-site-row';
import { Card } from '@/components/ui/card';
import { db } from '@/lib/db';
import { siteUrl } from '@/lib/env';
import { formatBytes } from '@/lib/quota';
import { requireAdmin } from '@/lib/session';

export const metadata = { title: '管理' };
export const dynamic = 'force-dynamic';

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdmin();
  const { q } = await searchParams;

  const sites = await db.site.findMany({
    where: q
      ? {
          OR: [
            { slug: { contains: q, mode: 'insensitive' } },
            { name: { contains: q, mode: 'insensitive' } },
            { owner: { email: { contains: q, mode: 'insensitive' } } },
          ],
        }
      : undefined,
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true,
      slug: true,
      name: true,
      status: true,
      storageUsed: true,
      createdAt: true,
      owner: { select: { id: true, email: true, suspendedAt: true } },
      _count: { select: { posts: true } },
    },
  });

  const [totalSites, totalUsers, totalPosts] = await Promise.all([
    db.site.count(),
    db.user.count(),
    db.post.count({ where: { status: 'PUBLISHED' } }),
  ]);

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-2xl font-bold">管理</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-[var(--text-muted)]">サイト</p>
          <p className="mt-1 text-2xl font-bold">{totalSites}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-[var(--text-muted)]">ユーザー</p>
          <p className="mt-1 text-2xl font-bold">{totalUsers}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-[var(--text-muted)]">公開記事</p>
          <p className="mt-1 text-2xl font-bold">{totalPosts}</p>
        </Card>
      </div>

      <form className="mt-8">
        <input
          name="q"
          defaultValue={q ?? ''}
          placeholder="サイト名・アドレス・メールで検索"
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
        />
      </form>

      <ul className="mt-6 space-y-3">
        {sites.map((site) => (
          <li key={site.id}>
            <AdminSiteRow
              site={{
                id: site.id,
                slug: site.slug,
                name: site.name,
                status: site.status,
                url: siteUrl(site.slug),
                postCount: site._count.posts,
                storage: formatBytes(site.storageUsed),
                createdAt: site.createdAt.toLocaleDateString('ja-JP'),
                ownerId: site.owner.id,
                ownerEmail: site.owner.email,
                ownerSuspended: site.owner.suspendedAt !== null,
              }}
            />
          </li>
        ))}
      </ul>

      {sites.length === 0 && (
        <p className="mt-10 text-center text-sm text-[var(--text-muted)]">
          該当するサイトがありません。
        </p>
      )}
    </main>
  );
}
