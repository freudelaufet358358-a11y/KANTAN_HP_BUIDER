import Link from 'next/link';

export default function SiteNotFound() {
  return (
    <main className="mx-auto flex w-full flex-col items-center px-6 py-24 text-center">
      <p className="text-5xl">🔍</p>
      <h1 className="mt-6 text-xl font-bold">ページが見つかりません</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">
        お探しのページは移動または削除された可能性があります。
      </p>
      <Link href="/" className="mt-8 text-sm text-[var(--site-accent)] hover:underline">
        トップページへ
      </Link>
    </main>
  );
}
