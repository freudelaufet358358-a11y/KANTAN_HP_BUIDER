/**
 * Host header → routing target.
 *
 * Pure string handling with no I/O so it can run in the Edge runtime, where
 * middleware has no database access.
 */

export type TenantTarget =
  | { kind: 'marketing' }
  | { kind: 'dashboard' }
  /** <slug>.ROOT_DOMAIN — resolved by slug. */
  | { kind: 'site'; slug: string }
  /** A domain the user brought themselves — resolved by hostname. */
  | { kind: 'custom'; hostname: string }
  /** Structurally impossible to serve, e.g. a nested subdomain. */
  | { kind: 'invalid'; reason: string };

/** Strips the port, which is present in development but not behind Cloudflare. */
function stripPort(host: string): string {
  const index = host.lastIndexOf(':');
  // Guard against IPv6 literals, which contain colons of their own.
  return index > -1 && !host.includes(']') ? host.slice(0, index) : host;
}

export function normalizeHost(host: string): string {
  return host.trim().toLowerCase();
}

/**
 * Classifies an incoming Host header.
 *
 * `rootDomain` and `appHost` are parameters rather than module imports so this
 * stays trivially testable across environments.
 */
export function parseHost(
  rawHost: string | null | undefined,
  rootDomain: string,
  appHost: string,
): TenantTarget {
  if (!rawHost) return { kind: 'invalid', reason: 'missing_host' };

  const host = normalizeHost(rawHost);
  const root = normalizeHost(rootDomain);
  const app = normalizeHost(appHost);

  if (host === app) return { kind: 'dashboard' };
  if (host === root || host === `www.${root}`) return { kind: 'marketing' };

  if (host.endsWith(`.${root}`)) {
    const slug = host.slice(0, -(root.length + 1));

    if (!slug) return { kind: 'invalid', reason: 'empty_slug' };

    // Cloudflare's free Universal SSL covers *.domain.com for one level only,
    // so a nested label would resolve but serve an untrusted certificate.
    // Such a request cannot have arrived over valid TLS; refuse it explicitly.
    if (slug.includes('.')) return { kind: 'invalid', reason: 'nested_subdomain' };

    return { kind: 'site', slug };
  }

  // Anything else must be a custom domain; whether it is actually registered
  // is decided by a database lookup outside the Edge runtime.
  const hostname = stripPort(host);
  if (!hostname.includes('.')) return { kind: 'invalid', reason: 'not_a_domain' };

  return { kind: 'custom', hostname };
}
