import Link from 'next/link';

import { DomainManager, type DomainRow } from '@/components/sites/domain-manager';
import { SiteSettingsForm } from '@/components/sites/site-settings-form';
import { db } from '@/lib/db';
import { CUSTOM_DOMAIN_CNAME_TARGET, ROOT_DOMAIN } from '@/lib/env';
import { getDomainProvider } from '@/lib/domains/cloudflare';
import { limitsFor } from '@/lib/quota';
import { requireOwnedSite } from '@/lib/session';

export const metadata = { title: 'サイト設定' };

export default async function SiteSettingsPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  const { site } = await requireOwnedSite(siteId);

  const domains = await db.customDomain.findMany({
    where: { siteId: site.id },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      hostname: true,
      sslStatus: true,
      verifiedAt: true,
      lastError: true,
    },
  });

  const rows: DomainRow[] = domains.map((domain) => ({
    ...domain,
    verifiedAt: domain.verifiedAt?.toISOString() ?? null,
  }));

  const provider = getDomainProvider();

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link
        href={`/dashboard/sites/${site.id}`}
        className="text-sm text-[var(--text-muted)] hover:underline"
      >
        ← {site.name}
      </Link>

      <h1 className="mt-2 text-2xl font-bold">設定</h1>

      <div className="mt-8 space-y-6">
        <SiteSettingsForm
          siteId={site.id}
          rootDomain={ROOT_DOMAIN}
          slug={site.slug}
          initial={{
            name: site.name,
            description: site.description ?? '',
            themeId: site.themeId,
            gaMeasurementId: site.gaMeasurementId ?? '',
            searchConsoleToken: site.searchConsoleToken ?? '',
            indexable: site.indexable,
          }}
        />

        <DomainManager
          siteId={site.id}
          domains={rows}
          cnameTarget={CUSTOM_DOMAIN_CNAME_TARGET}
          enabled={provider.enabled && limitsFor(site.plan).customDomains}
        />
      </div>
    </main>
  );
}
