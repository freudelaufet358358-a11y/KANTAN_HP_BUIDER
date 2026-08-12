/**
 * Subdomains that must never be handed to a tenant.
 *
 * Two separate risks are covered here:
 *  - Infrastructure hostnames we route ourselves or may need later. Handing
 *    `app` to a user would take down the dashboard.
 *  - Names that let a tenant impersonate the platform (`support`, `billing`)
 *    and phish other users.
 */
export const RESERVED_SUBDOMAINS: ReadonlySet<string> = new Set([
  // Routed by the platform today.
  'app',
  'www',
  'api',
  'admin',
  'dashboard',

  // Standard service hostnames, reserved so we can add them without migrating a tenant.
  'mail',
  'smtp',
  'imap',
  'pop',
  'pop3',
  'ftp',
  'ns',
  'ns1',
  'ns2',
  'mx',
  'webmail',
  'autodiscover',
  'autoconfig',
  'localhost',

  // Assets and infrastructure.
  'cdn',
  'static',
  'assets',
  'media',
  'img',
  'images',
  'files',
  'storage',
  's3',
  'minio',
  'db',
  'redis',
  'cache',
  'proxy',
  'gateway',
  'edge',
  'origin',
  'cname',
  'tunnel',
  'cf',
  'cloudflare',

  // Environments.
  'dev',
  'test',
  'staging',
  'stage',
  'prod',
  'production',
  'preview',
  'demo',
  'sandbox',
  'beta',
  'alpha',
  'internal',

  // Impersonation risks.
  'support',
  'help',
  'helpdesk',
  'billing',
  'payment',
  'payments',
  'invoice',
  'account',
  'accounts',
  'login',
  'signin',
  'signup',
  'register',
  'auth',
  'oauth',
  'sso',
  'security',
  'verify',
  'verification',
  'password',
  'reset',
  'official',
  'team',
  'staff',
  'root',
  'system',
  'noreply',
  'no-reply',
  'postmaster',
  'abuse',
  'legal',
  'privacy',
  'terms',

  // Platform-owned content.
  'blog',
  'docs',
  'doc',
  'status',
  'about',
  'contact',
  'pricing',
  'news',
  'kantan',

  // ACME / DNS validation prefixes.
  '_acme-challenge',
  '_domainkey',
  'acme-challenge',
  'dmarc',
  'dkim',
  'spf',
]);

/**
 * Substrings that block a slug outright.
 *
 * Deliberately short and conservative: this runs as a substring match, so
 * broad entries would reject innocent romaji. It is a coarse first filter,
 * not a replacement for the moderation queue.
 */
const BLOCKED_SUBSTRINGS: readonly string[] = [
  'fuck',
  'shit',
  'bitch',
  'cunt',
  'nigger',
  'faggot',
  'rape',
  'porn',
  'xxx',
  'child-porn',
  'childporn',
  'pedo',
];

/** Matches xn--… punycode, which we reject so slugs stay human-readable. */
const PUNYCODE_PREFIX = /^xn--/i;

export function isReservedSubdomain(slug: string): boolean {
  return RESERVED_SUBDOMAINS.has(slug.toLowerCase());
}

export function containsBlockedTerm(slug: string): boolean {
  const lower = slug.toLowerCase();
  return BLOCKED_SUBSTRINGS.some((term) => lower.includes(term));
}

export function isPunycode(slug: string): boolean {
  return PUNYCODE_PREFIX.test(slug);
}
