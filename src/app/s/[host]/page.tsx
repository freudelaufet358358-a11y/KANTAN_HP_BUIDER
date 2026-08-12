import { requireSiteFromRequest } from '@/lib/tenant/resolve';

export default async function SiteHomePage() {
  const site = await requireSiteFromRequest();

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-bold">{site.name}</h1>
      {site.description && <p className="mt-3 text-[var(--text-muted)]">{site.description}</p>}
    </main>
  );
}
