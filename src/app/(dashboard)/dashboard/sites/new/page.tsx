import Link from 'next/link';

import { CreateSiteForm } from '@/components/sites/create-site-form';
import { ROOT_DOMAIN } from '@/lib/env';
import { requireUser } from '@/lib/session';

export const metadata = { title: '新しいサイトを作る' };

export default async function NewSitePage() {
  await requireUser();

  return (
    <main className="mx-auto max-w-xl px-6 py-12">
      <Link href="/dashboard" className="text-sm text-[var(--text-muted)] hover:underline">
        ← ダッシュボードに戻る
      </Link>

      <h1 className="mt-6 text-2xl font-bold">新しいサイトを作る</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">
        名前を入力すると、アドレスの候補を自動で提案します。
      </p>

      <div className="mt-8">
        <CreateSiteForm rootDomain={ROOT_DOMAIN} />
      </div>
    </main>
  );
}
