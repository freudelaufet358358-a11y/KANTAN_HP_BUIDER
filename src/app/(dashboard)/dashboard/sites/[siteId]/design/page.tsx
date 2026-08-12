import Link from 'next/link';

import { DesignForm } from '@/components/sites/design-form';
import { siteUrl } from '@/lib/env';
import { requireOwnedSite } from '@/lib/session';
import { parseThemeConfig } from '@/lib/themes/config';

export const metadata = { title: 'デザイン' };

export default async function DesignPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  const { site } = await requireOwnedSite(siteId);

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link
        href={`/dashboard/sites/${site.id}`}
        className="text-sm text-[var(--text-muted)] hover:underline"
      >
        ← {site.name}
      </Link>

      <h1 className="mt-2 text-2xl font-bold">デザイン</h1>
      <p className="mt-1 text-sm text-[var(--text-muted)]">
        変更は保存するとすぐにサイトへ反映されます。
      </p>

      <div className="mt-8">
        <DesignForm
          siteId={site.id}
          themeId={site.themeId}
          config={parseThemeConfig(site.themeConfig)}
          previewUrl={siteUrl(site.slug)}
        />
      </div>
    </main>
  );
}
