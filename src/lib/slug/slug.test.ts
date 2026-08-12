import { beforeAll, describe, expect, it } from 'vitest';

import {
  collapseLongVowels,
  findAvailableSlug,
  generateContentSlug,
  generateSubdomainCandidates,
  isValidContentSlug,
  isValidSubdomain,
  katakanaToRomaji,
  normalizeSlug,
  randomSlug,
  tokenizeToRomaji,
  validateSubdomain,
} from './index';
import { getTokenizer } from './romaji';

// The dictionary load is slow and shared; warm it once so per-test timeouts
// measure the conversion rather than the I/O.
beforeAll(async () => {
  const tokenizer = await getTokenizer();
  expect(tokenizer, 'kuromoji dictionary must be installed for these tests').not.toBeNull();
}, 60_000);

describe('katakanaToRomaji', () => {
  it('converts ordinary katakana', () => {
    expect(katakanaToRomaji('ネコ')).toBe('neko');
    expect(katakanaToRomaji('ヒビ')).toBe('hibi');
    expect(katakanaToRomaji('ニッキ')).toBe('nikki');
  });

  it('converts yōon digraphs', () => {
    expect(katakanaToRomaji('キャク')).toBe('kyaku');
    expect(katakanaToRomaji('シャシン')).toBe('shashin');
    expect(katakanaToRomaji('チョウ')).toBe('chou');
  });

  // wanakana combines these kana independently and gets every one of them
  // wrong (カフェ → "kafye"), which is why the digraph table exists.
  it('converts foreign-sound digraphs', () => {
    expect(katakanaToRomaji('カフェ')).toBe('kafe');
    expect(katakanaToRomaji('ファミリー')).toBe('famirii');
    expect(katakanaToRomaji('ウェブ')).toBe('webu');
    expect(katakanaToRomaji('パーティー')).toBe('paatii');
    expect(katakanaToRomaji('ヴァイオリン')).toBe('vaiorin');
    expect(katakanaToRomaji('ディズニー')).toBe('dizunii');
    expect(katakanaToRomaji('フォト')).toBe('foto');
    expect(katakanaToRomaji('チェック')).toBe('chekku');
  });

  it('expands the long-vowel mark into a repeated vowel', () => {
    expect(katakanaToRomaji('ラーメン')).toBe('raamen');
    expect(katakanaToRomaji('コーヒー')).toBe('koohii');
  });

  it('returns an empty string for input with no kana', () => {
    expect(katakanaToRomaji('')).toBe('');
    expect(katakanaToRomaji('🎉🎉')).toBe('');
  });
});

describe('collapseLongVowels', () => {
  it('produces the conventional Latin spelling', () => {
    expect(collapseLongVowels('toukyou')).toBe('tokyo');
    expect(collapseLongVowels('raamen')).toBe('ramen');
    expect(collapseLongVowels('oishii')).toBe('oishi');
  });

  it('leaves words without doubled vowels untouched', () => {
    expect(collapseLongVowels('neko')).toBe('neko');
    expect(collapseLongVowels('sanpo')).toBe('sanpo');
  });
});

describe('tokenizeToRomaji', () => {
  it('splits Japanese at morpheme boundaries', async () => {
    const tokens = await tokenizeToRomaji('猫と暮らす日々');
    expect(tokens.map((t) => t.romaji)).toEqual(['neko', 'to', 'kurasu', 'hibi']);
  });

  it('marks particles as omittable', async () => {
    const tokens = await tokenizeToRomaji('私の日記');
    const particle = tokens.find((t) => t.romaji === 'no');
    expect(particle?.omittable).toBe(true);
    expect(tokens.find((t) => t.romaji === 'watashi')?.omittable).toBe(false);
  });

  it('keeps Latin words spelled as written', async () => {
    const tokens = await tokenizeToRomaji('TypeScript入門');
    expect(tokens.map((t) => t.romaji)).toContain('typescript');
  });

  it('preserves digits', async () => {
    const tokens = await tokenizeToRomaji('カフェ巡り2024');
    expect(tokens.map((t) => t.romaji)).toContain('2024');
  });

  it('handles an ASCII-only title without the dictionary', async () => {
    const tokens = await tokenizeToRomaji('My Travel Blog');
    expect(tokens.map((t) => t.romaji)).toEqual(['my', 'travel', 'blog']);
  });

  it('returns nothing for empty input', async () => {
    expect(await tokenizeToRomaji('')).toEqual([]);
    expect(await tokenizeToRomaji('   ')).toEqual([]);
  });
});

describe('generateSubdomainCandidates', () => {
  it('produces the expected slug for a kanji title', async () => {
    const candidates = await generateSubdomainCandidates('猫と暮らす日々');
    // Particle-stripped variant ranks first, full variant is also offered.
    expect(candidates[0]).toBe('neko-kurasu-hibi');
    expect(candidates).toContain('neko-to-kurasu-hibi');
  });

  it('offers both the collapsed and faithful romanisation', async () => {
    const candidates = await generateSubdomainCandidates('東京散歩');
    expect(candidates).toContain('tokyo-sanpo');
    expect(candidates).toContain('toukyou-sanpo');
  });

  it('handles loanword titles', async () => {
    const candidates = await generateSubdomainCandidates('カフェ巡り');
    expect(candidates[0]).toBe('kafe-meguri');
  });

  it('handles hiragana and katakana titles', async () => {
    expect(await generateSubdomainCandidates('ねこのきもち')).not.toHaveLength(0);
    expect(await generateSubdomainCandidates('サクラサク')).not.toHaveLength(0);
  });

  it('passes Latin titles through', async () => {
    const candidates = await generateSubdomainCandidates('My Travel Blog');
    expect(candidates).toContain('my-travel-blog');
  });

  it('always returns at least one valid candidate', async () => {
    const titles = [
      '猫と暮らす日々', '東京散歩', 'ラーメン食べ歩き', 'My Blog', 'ねこ',
      '🎉🎉🎉', '!!!???', '   ', '', '1', 'a',
      'あ'.repeat(200), 'とてもとても長いブログのタイトルで区切りがない場合の挙動を確認する',
    ];

    for (const title of titles) {
      const candidates = await generateSubdomainCandidates(title);
      expect(candidates.length, `no candidate for ${JSON.stringify(title)}`).toBeGreaterThan(0);
      for (const candidate of candidates) {
        expect(isValidSubdomain(candidate), `invalid candidate ${candidate} for ${title}`).toBe(true);
      }
    }
  });

  it('falls back to a random slug when nothing romanises', async () => {
    const candidates = await generateSubdomainCandidates('🎉🎉🎉');
    expect(candidates).toHaveLength(1);
    expect(isValidSubdomain(candidates[0])).toBe(true);
  });

  it('never returns a reserved name', async () => {
    for (const title of ['アドミン', 'admin', 'WWW', 'API', 'サポート']) {
      const candidates = await generateSubdomainCandidates(title);
      expect(candidates).not.toContain('admin');
      expect(candidates).not.toContain('www');
      expect(candidates).not.toContain('api');
      expect(candidates.every(isValidSubdomain)).toBe(true);
    }
  });

  it('respects the requested limit and returns no duplicates', async () => {
    const candidates = await generateSubdomainCandidates('猫と暮らす日々', 3);
    expect(candidates.length).toBeLessThanOrEqual(3);
    expect(new Set(candidates).size).toBe(candidates.length);
  });
});

describe('validateSubdomain', () => {
  it('accepts ordinary slugs', () => {
    for (const slug of ['neko', 'my-blog', 'blog2024', 'a1b', 'a'.repeat(63)]) {
      expect(validateSubdomain(slug).valid, slug).toBe(true);
    }
  });

  it('rejects slugs containing a blocked term', () => {
    const result = validateSubdomain('xxx-site');
    expect(result.valid).toBe(false);
    expect(result.valid === false && result.reason).toBe('blocked_term');
  });

  // Universal SSL only covers one level of *.example.com, so a slug with a dot
  // would resolve but serve an untrusted certificate.
  it('rejects dots, which would escape the wildcard certificate', () => {
    const result = validateSubdomain('my.blog');
    expect(result.valid).toBe(false);
    expect(result.valid === false && result.reason).toBe('contains_dot');
  });

  it('enforces length bounds', () => {
    expect(validateSubdomain('ab').valid).toBe(false);
    const tooLong = validateSubdomain('a'.repeat(64));
    expect(tooLong.valid).toBe(false);
    expect(tooLong.valid === false && tooLong.reason).toBe('too_long');
  });

  it('rejects edge hyphens and reserved double hyphens', () => {
    expect(validateSubdomain('-blog').valid).toBe(false);
    expect(validateSubdomain('blog-').valid).toBe(false);
    const doubled = validateSubdomain('ab--cd');
    expect(doubled.valid).toBe(false);
    expect(doubled.valid === false && doubled.reason).toBe('double_hyphen');
  });

  it('rejects punycode, uppercase-only invalid chars and spaces', () => {
    expect(validateSubdomain('xn--abc').valid).toBe(false);
    expect(validateSubdomain('my blog').valid).toBe(false);
    expect(validateSubdomain('ねこ').valid).toBe(false);
    expect(validateSubdomain('my_blog').valid).toBe(false);
  });

  it('rejects reserved and blocked names', () => {
    expect(validateSubdomain('www').valid).toBe(false);
    expect(validateSubdomain('app').valid).toBe(false);
    expect(validateSubdomain('billing').valid).toBe(false);
    expect(validateSubdomain('fuck-this').valid).toBe(false);
  });

  it('normalises case and surrounding whitespace', () => {
    expect(validateSubdomain('  MyBlog  ').valid).toBe(true);
  });

  it('returns a Japanese message for every rejection', () => {
    const result = validateSubdomain('my.blog');
    expect(result.valid === false && result.message.length).toBeGreaterThan(0);
  });
});

describe('normalizeSlug', () => {
  it('strips invalid characters and collapses separators', () => {
    expect(normalizeSlug('My Blog!!')).toBe('my-blog');
    expect(normalizeSlug('--a--b--')).toBe('a-b');
    expect(normalizeSlug('日本語')).toBe('');
  });

  it('truncates on a word boundary', () => {
    const slug = normalizeSlug('aaaa-bbbb-cccc-dddd', 12);
    expect(slug).toBe('aaaa-bbbb');
    expect(slug.length).toBeLessThanOrEqual(12);
  });

  it('removes a reserved double hyphen at position 3', () => {
    expect(normalizeSlug('ab--cd')).toBe('ab-cd');
  });
});

describe('isValidContentSlug', () => {
  it('allows longer slugs than a subdomain', () => {
    expect(isValidContentSlug('a')).toBe(true);
    expect(isValidContentSlug('x'.repeat(120))).toBe(true);
    expect(isValidContentSlug('x'.repeat(121))).toBe(false);
  });

  it('rejects slugs that would collide with the site routes', () => {
    for (const slug of ['posts', 'tags', 'feed', 'sitemap.xml', 'api', '_next']) {
      expect(isValidContentSlug(slug), slug).toBe(false);
    }
  });
});

describe('generateContentSlug', () => {
  it('romanises a post title', async () => {
    expect(await generateContentSlug('猫と暮らす日々')).toBe('neko-to-kurasu-hibi');
  });

  it('falls back for an unromanisable title', async () => {
    const slug = await generateContentSlug('🎉');
    expect(isValidContentSlug(slug)).toBe(true);
  });
});

describe('findAvailableSlug', () => {
  it('returns the preferred slug when it is free', async () => {
    expect(await findAvailableSlug('neko', async () => false)).toBe('neko');
  });

  it('appends a numeric suffix on collision', async () => {
    const taken = new Set(['neko', 'neko-2', 'neko-3']);
    expect(await findAvailableSlug('neko', async (s) => taken.has(s))).toBe('neko-4');
  });

  it('keeps the suffixed slug within the length limit', async () => {
    const base = 'a'.repeat(63);
    const slug = await findAvailableSlug(base, async (s) => s === base);
    expect(slug.length).toBeLessThanOrEqual(63);
    expect(slug).not.toBe(base);
    expect(isValidSubdomain(slug)).toBe(true);
  });

  it('falls back to a random slug when the preferred name is invalid', async () => {
    const slug = await findAvailableSlug('🎉', async () => false);
    expect(isValidSubdomain(slug)).toBe(true);
  });

  it('avoids reserved names even when the caller reports them free', async () => {
    const slug = await findAvailableSlug('admin', async () => false);
    expect(isValidSubdomain(slug)).toBe(true);
    expect(slug).not.toBe('admin');
  });
});

describe('randomSlug', () => {
  it('always produces a valid subdomain', () => {
    for (let i = 0; i < 200; i += 1) {
      expect(isValidSubdomain(randomSlug())).toBe(true);
    }
  });
});
