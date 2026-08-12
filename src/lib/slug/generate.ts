import { collapseLongVowels, tokenizeToRomaji, type RomajiToken } from './romaji';
import {
  SUBDOMAIN_MAX_LENGTH,
  SUBDOMAIN_MIN_LENGTH,
  isValidContentSlug,
  isValidSubdomain,
} from './validate';

/**
 * Turns a blog title into candidate subdomains — the "〇〇〇〇" the user picks
 * from when creating a site, and the URL slug when they publish a post.
 */

/** Words used to build a memorable fallback when romanisation yields nothing. */
const FALLBACK_ADJECTIVES = [
  'aoi', 'akai', 'shiroi', 'hikari', 'kaze', 'sora', 'umi', 'yama',
  'hoshi', 'tsuki', 'hana', 'mori', 'kawa', 'yuki', 'niji', 'haru',
];
const FALLBACK_NOUNS = [
  'blog', 'note', 'diary', 'journal', 'log', 'page', 'site', 'story',
];

/** Joins morphemes with hyphens, dropping anything that romanised to nothing. */
function joinTokens(tokens: RomajiToken[]): string {
  return tokens
    .map((token) => token.romaji)
    .filter(Boolean)
    .join('-');
}

/**
 * Normalises a candidate into something that can pass validation.
 *
 * Truncation happens on a hyphen boundary where possible so the result stays a
 * sequence of whole words rather than a cut-off syllable.
 */
export function normalizeSlug(input: string, maxLength = SUBDOMAIN_MAX_LENGTH): string {
  let slug = input
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');

  if (slug.length > maxLength) {
    const cut = slug.slice(0, maxLength);
    const lastHyphen = cut.lastIndexOf('-');
    // Only snap back to a word boundary if that keeps a usable amount of text.
    slug = lastHyphen >= SUBDOMAIN_MIN_LENGTH ? cut.slice(0, lastHyphen) : cut;
    slug = slug.replace(/-+$/, '');
  }

  // A label may not have "--" in the 3rd/4th position (reserved by IDNA).
  if (slug.slice(2, 4) === '--') {
    slug = `${slug.slice(0, 2)}${slug.slice(3)}`;
  }

  return slug;
}

/** A memorable random slug, used when a title romanises to nothing usable. */
export function randomSlug(): string {
  const adjective = FALLBACK_ADJECTIVES[Math.floor(Math.random() * FALLBACK_ADJECTIVES.length)];
  const noun = FALLBACK_NOUNS[Math.floor(Math.random() * FALLBACK_NOUNS.length)];
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${adjective}-${noun}-${suffix}`;
}

/**
 * Produces ranked, de-duplicated, valid subdomain candidates for a title.
 *
 * The variants deliberately trade fidelity for readability in both directions,
 * because neither is universally better:
 *   東京散歩 → tokyo-sanpo (collapsed) and toukyou-sanpo (faithful)
 *   猫と暮らす日々 → neko-to-kurasu-hibi (full) and neko-kurasu-hibi (no particles)
 *
 * Always returns at least one candidate; falls back to a random name when the
 * title contains nothing romanisable (emoji-only titles, for example).
 */
export async function generateSubdomainCandidates(title: string, limit = 5): Promise<string[]> {
  const tokens = await tokenizeToRomaji(title);
  const meaningful = tokens.filter((token) => token.romaji);

  const full = joinTokens(meaningful);
  const withoutParticles = joinTokens(meaningful.filter((token) => !token.omittable));
  const contentWords = meaningful.filter((token) => !token.omittable);

  const variants = [
    // Collapsed long vowels first: matches how these words are normally
    // written in Latin script (tokyo, ramen, osaka).
    collapseLongVowels(withoutParticles),
    collapseLongVowels(full),
    withoutParticles,
    full,
    // First two content words, for titles that are long but front-loaded.
    collapseLongVowels(joinTokens(contentWords.slice(0, 2))),
    // Concatenated without hyphens, which often reads well as a brand.
    collapseLongVowels(contentWords.map((token) => token.romaji).join('')),
  ];

  const candidates: string[] = [];
  const seen = new Set<string>();

  for (const variant of variants) {
    const slug = normalizeSlug(variant);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    if (isValidSubdomain(slug)) candidates.push(slug);
    if (candidates.length >= limit) break;
  }

  // Nothing survived — emoji-only or symbol-only title, or a reserved word.
  if (candidates.length === 0) candidates.push(randomSlug());

  return candidates;
}

/**
 * Appends a numeric suffix until the candidate is free.
 *
 * `isTaken` is injected so this stays a pure function that the API route, the
 * seed script and the tests can all drive.
 */
export async function findAvailableSlug(
  preferred: string,
  isTaken: (slug: string) => Promise<boolean>,
  maxAttempts = 50,
): Promise<string> {
  const base = normalizeSlug(preferred) || randomSlug();

  if (isValidSubdomain(base) && !(await isTaken(base))) return base;

  for (let n = 2; n <= maxAttempts; n += 1) {
    const suffix = `-${n}`;
    const candidate = normalizeSlug(
      `${base.slice(0, SUBDOMAIN_MAX_LENGTH - suffix.length)}${suffix}`,
    );
    if (isValidSubdomain(candidate) && !(await isTaken(candidate))) return candidate;
  }

  // Astronomically unlikely; a random name is still better than failing.
  let fallback = randomSlug();
  while (await isTaken(fallback)) fallback = randomSlug();
  return fallback;
}

/**
 * Slug for a post or page. Same romanisation, looser rules: these live in the
 * URL path, so length is generous and reserved DNS names do not apply.
 */
export async function generateContentSlug(title: string): Promise<string> {
  const tokens = await tokenizeToRomaji(title);
  const meaningful = tokens.filter((token) => token.romaji);

  const candidates = [
    collapseLongVowels(joinTokens(meaningful)),
    joinTokens(meaningful),
  ];

  for (const candidate of candidates) {
    const slug = normalizeSlug(candidate, 120);
    if (slug && isValidContentSlug(slug)) return slug;
  }

  return randomSlug();
}
