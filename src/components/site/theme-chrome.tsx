import Link from 'next/link';

import { cn } from '@/lib/cn';
import type { ThemeConfig } from '@/lib/themes/config';

export interface SiteChrome {
  name: string;
  description: string | null;
  logoUrl: string | null;
  themeId: string;
  config: ThemeConfig;
  nav: Array<{ label: string; href: string }>;
}

/**
 * Header and footer shared by every public page.
 *
 * The three themes differ in typographic treatment rather than structure, so
 * the markup stays one component — this keeps the post body identical across
 * themes and avoids three near-copies drifting apart.
 */
export function SiteHeader({ site }: { site: SiteChrome }) {
  const centred = site.themeId !== 'magazine';

  return (
    <header
      className={cn(
        'border-b border-[var(--border)] px-6 py-10',
        centred ? 'text-center' : 'text-left',
      )}
    >
      <div className="mx-auto w-full" style={{ maxWidth: 'var(--measure)' }}>
        <Link href="/" className="inline-flex items-center gap-3">
          {site.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={site.logoUrl}
              alt=""
              className="h-10 w-10 rounded-full object-cover"
              width={40}
              height={40}
            />
          )}
          <span
            className={cn(
              'font-bold tracking-tight',
              site.themeId === 'notebook' ? 'text-2xl' : 'text-3xl',
            )}
          >
            {site.name}
          </span>
        </Link>

        {(site.config.tagline || site.description) && (
          <p className="mt-3 text-sm text-[var(--text-muted)]">
            {site.config.tagline ?? site.description}
          </p>
        )}

        {site.nav.length > 0 && (
          <nav
            className={cn(
              'mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm',
              centred && 'justify-center',
            )}
          >
            {site.nav.map((item) => (
              <Link
                key={`${item.href}-${item.label}`}
                href={item.href}
                className="text-[var(--text-muted)] transition-colors hover:text-[var(--site-accent)]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}

export function SiteFooter({ site }: { site: SiteChrome }) {
  return (
    <footer className="mt-20 border-t border-[var(--border)] px-6 py-10 text-center text-sm text-[var(--text-muted)]">
      <p>
        © {new Date().getFullYear()} {site.name}
      </p>
    </footer>
  );
}
