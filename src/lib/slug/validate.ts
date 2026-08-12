import { containsBlockedTerm, isPunycode, isReservedSubdomain } from './reserved';

export const SUBDOMAIN_MIN_LENGTH = 3;
export const SUBDOMAIN_MAX_LENGTH = 63; // Hard limit of a single DNS label.

/** Post and page slugs are looser than subdomains — they are only a URL path. */
export const CONTENT_SLUG_MIN_LENGTH = 1;
export const CONTENT_SLUG_MAX_LENGTH = 120;

export type SubdomainRejection =
  | 'too_short'
  | 'too_long'
  | 'contains_dot'
  | 'invalid_characters'
  | 'edge_hyphen'
  | 'double_hyphen'
  | 'punycode'
  | 'reserved'
  | 'blocked_term';

export type SubdomainValidation =
  | { valid: true }
  | { valid: false; reason: SubdomainRejection; message: string };

/** Human-readable Japanese messages, surfaced directly in the site-creation UI. */
const MESSAGES: Record<SubdomainRejection, string> = {
  too_short: `${SUBDOMAIN_MIN_LENGTH}文字以上で入力してください`,
  too_long: `${SUBDOMAIN_MAX_LENGTH}文字以内で入力してください`,
  contains_dot: 'ドット(.)は使えません。1階層のみのアドレスになります',
  invalid_characters: '半角の英小文字・数字・ハイフンのみ使えます',
  edge_hyphen: '先頭と末尾にハイフンは使えません',
  double_hyphen: '3〜4文字目に連続したハイフン(--)は使えません',
  punycode: '「xn--」で始まるアドレスは使えません',
  reserved: 'このアドレスはシステムで予約されています',
  blocked_term: 'このアドレスは使用できません',
};

const VALID_SUBDOMAIN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

/**
 * Validates a tenant subdomain — the "〇〇〇〇" of 〇〇〇〇.example.com.
 *
 * The dot rule is load-bearing rather than cosmetic: Cloudflare's free
 * Universal SSL certificate covers `*.example.com` for exactly one level, so
 * a slug like `a.b` would resolve but serve an untrusted certificate.
 */
export function validateSubdomain(input: string): SubdomainValidation {
  const slug = input.trim().toLowerCase();

  const reject = (reason: SubdomainRejection): SubdomainValidation => ({
    valid: false,
    reason,
    message: MESSAGES[reason],
  });

  // Checked before the character class so the user gets the specific reason.
  if (slug.includes('.')) return reject('contains_dot');
  if (slug.length < SUBDOMAIN_MIN_LENGTH) return reject('too_short');
  if (slug.length > SUBDOMAIN_MAX_LENGTH) return reject('too_long');
  if (slug.startsWith('-') || slug.endsWith('-')) return reject('edge_hyphen');
  if (!VALID_SUBDOMAIN.test(slug)) return reject('invalid_characters');

  // Labels with "--" in the 3rd/4th position are reserved by IDNA for
  // punycode-style prefixes and are rejected by some resolvers.
  if (slug.slice(2, 4) === '--') return reject('double_hyphen');
  if (isPunycode(slug)) return reject('punycode');

  if (isReservedSubdomain(slug)) return reject('reserved');
  if (containsBlockedTerm(slug)) return reject('blocked_term');

  return { valid: true };
}

export function isValidSubdomain(input: string): boolean {
  return validateSubdomain(input).valid;
}

/**
 * Validates a post/page slug. These live in the URL path, so the DNS-specific
 * rules do not apply — but we still forbid slashes, dots and reserved route
 * names that would collide with the public site's own routes.
 */
const RESERVED_CONTENT_SLUGS = new Set([
  'posts',
  'tags',
  'feed',
  'rss',
  'rss.xml',
  'sitemap',
  'sitemap.xml',
  'robots.txt',
  'api',
  '_next',
  'preview',
]);

export function isValidContentSlug(input: string): boolean {
  const slug = input.trim().toLowerCase();
  if (slug.length < CONTENT_SLUG_MIN_LENGTH || slug.length > CONTENT_SLUG_MAX_LENGTH) {
    return false;
  }
  if (RESERVED_CONTENT_SLUGS.has(slug)) return false;
  return VALID_SUBDOMAIN.test(slug);
}
