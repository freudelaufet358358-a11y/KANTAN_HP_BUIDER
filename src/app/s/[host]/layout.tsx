import { requireSiteFromRequest } from '@/lib/tenant/resolve';

/**
 * Layout for every public tenant page.
 *
 * Resolution deliberately ignores the [host] route parameter and reads the
 * hostname from the header middleware sets. This path is directly reachable,
 * so trusting the parameter would let anyone render any tenant from any
 * domain — requireSiteFromRequest 404s when the header is absent.
 */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  await requireSiteFromRequest();
  return <>{children}</>;
}
