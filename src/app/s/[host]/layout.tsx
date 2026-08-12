import Script from 'next/script';

import { SiteFooter, SiteHeader, type SiteChrome } from '@/components/site/theme-chrome';
import { getNavItems } from '@/lib/site-data';
import { parseThemeConfig, themeStyleVars } from '@/lib/themes/config';
import { requireSiteFromRequest } from '@/lib/tenant/resolve';

import './site.css';

/**
 * Layout for every public tenant page.
 *
 * Resolution deliberately ignores the [host] route parameter and reads the
 * hostname from the header middleware sets. This path is directly reachable,
 * so trusting the parameter would let anyone render any tenant from any
 * domain — requireSiteFromRequest 404s when the header is absent.
 */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const site = await requireSiteFromRequest();
  const config = parseThemeConfig(site.themeConfig);
  const nav = await getNavItems(site.id);

  const chrome: SiteChrome = {
    name: site.name,
    description: site.description,
    logoUrl: site.logoUrl,
    themeId: site.themeId,
    config,
    nav,
  };

  return (
    <div className="site-root min-h-screen" style={themeStyleVars(config)}>
      <SiteHeader site={chrome} />
      {children}
      <SiteFooter site={chrome} />

      {site.gaMeasurementId && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${site.gaMeasurementId}`}
            strategy="afterInteractive"
          />
          <Script id="ga" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${site.gaMeasurementId}');`}
          </Script>
        </>
      )}
    </div>
  );
}
