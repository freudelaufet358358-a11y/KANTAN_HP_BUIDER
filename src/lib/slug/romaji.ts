import fs from 'node:fs';
import path from 'node:path';
import * as wanakana from 'wanakana';

import type { KuromojiToken, KuromojiTokenizer } from 'kuromoji';

/**
 * Japanese text → romaji, morpheme by morpheme.
 *
 * kuromoji supplies the katakana *reading* of each morpheme (the only way to
 * romanise kanji — 日々 has no character-level mapping to "hibi") plus the word
 * boundaries we use to place hyphens.
 *
 * Every entry point degrades rather than throws: if the dictionary is missing
 * the caller still gets kana and ASCII transliterated, and the slug layer falls
 * back to a generated name when nothing usable survives.
 */

/** Part-of-speech tags whose tokens are dropped when building a short slug. */
const OMITTABLE_POS = new Set(['助詞', '助動詞', '記号', 'フィラー']);

let tokenizerPromise: Promise<KuromojiTokenizer | null> | null = null;

/**
 * Locates kuromoji's dictionary directory.
 *
 * The package resolves it relative to its own install location, which breaks
 * under Next's standalone output, so we probe explicit candidates and verify a
 * known dictionary file is actually present.
 */
function resolveDicPath(): string | null {
  const candidates = [
    process.env.KUROMOJI_DIC_PATH,
    path.join(process.cwd(), 'node_modules', 'kuromoji', 'dict'),
    path.join(process.cwd(), '..', 'node_modules', 'kuromoji', 'dict'),
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'base.dat.gz'))) {
      return candidate;
    }
  }
  return null;
}

/**
 * Builds the tokenizer once per process.
 *
 * The dictionary is ~15MB and takes a second or two to load, so the promise is
 * cached at module scope — every request after the first resolves immediately.
 */
export function getTokenizer(): Promise<KuromojiTokenizer | null> {
  if (tokenizerPromise) return tokenizerPromise;

  tokenizerPromise = (async () => {
    const dicPath = resolveDicPath();
    if (!dicPath) {
      console.warn('[slug] kuromoji dictionary not found; kanji titles will use the fallback slug');
      return null;
    }

    try {
      const kuromoji = (await import('kuromoji')).default;
      return await new Promise<KuromojiTokenizer | null>((resolve) => {
        kuromoji.builder({ dicPath }).build((err, tokenizer) => {
          if (err) {
            console.warn('[slug] failed to build kuromoji tokenizer:', err);
            resolve(null);
            return;
          }
          resolve(tokenizer);
        });
      });
    } catch (error) {
      console.warn('[slug] failed to load kuromoji:', error);
      return null;
    }
  })();

  return tokenizerPromise;
}

/**
 * Katakana digraphs used to write foreign sounds.
 *
 * wanakana romanises these by combining the two kana independently, which is
 * wrong for every entry here — it yields カフェ → "kafye", ファ → "fua",
 * ティ → "tei". Loanwords are everywhere in blog titles, so we map the
 * sequences ourselves before falling back to wanakana for ordinary kana.
 *
 * Ordered longest-first so two-character sequences win over the bare ヴ.
 */
const KATAKANA_DIGRAPHS: ReadonlyArray<readonly [string, string]> = [
  ['ヴァ', 'va'], ['ヴィ', 'vi'], ['ヴェ', 've'], ['ヴォ', 'vo'], ['ヴュ', 'vyu'],
  ['ファ', 'fa'], ['フィ', 'fi'], ['フェ', 'fe'], ['フォ', 'fo'], ['フュ', 'fyu'],
  ['ティ', 'ti'], ['テュ', 'tyu'], ['トゥ', 'tu'],
  ['ディ', 'di'], ['デュ', 'dyu'], ['ドゥ', 'du'],
  ['ウィ', 'wi'], ['ウェ', 'we'], ['ウォ', 'wo'],
  ['ツァ', 'tsa'], ['ツィ', 'tsi'], ['ツェ', 'tse'], ['ツォ', 'tso'],
  ['クァ', 'kwa'], ['クィ', 'kwi'], ['クェ', 'kwe'], ['クォ', 'kwo'],
  ['グァ', 'gwa'],
  ['イェ', 'ye'],
  ['ヴ', 'vu'],
];

const LONG_VOWEL_MARK = 'ー';

/**
 * Removes combining marks left by romanisation.
 *
 * Defensive: wanakana currently spells long vowels out (ラーメン → "raamen")
 * rather than using macrons, but stripping marks keeps us ASCII either way.
 */
function stripDiacritics(input: string): string {
  return input.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Reduces any string to the characters allowed inside a DNS label. */
function toAsciiWord(input: string): string {
  return stripDiacritics(input)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/**
 * Converts a katakana reading to ASCII romaji.
 *
 * Scans left to right, emitting our own mapping for foreign-sound digraphs and
 * handing every other run of kana to wanakana. A long-vowel mark repeats the
 * preceding vowel, which also covers the case where it follows a digraph
 * (パーティー → "paatii") — wanakana never sees that mark in isolation.
 */
export function katakanaToRomaji(kana: string): string {
  let out = '';
  let buffer = '';

  const flush = () => {
    if (buffer) {
      out += toAsciiWord(wanakana.toRomaji(buffer));
      buffer = '';
    }
  };

  let i = 0;
  while (i < kana.length) {
    const digraph = KATAKANA_DIGRAPHS.find(([seq]) => kana.startsWith(seq, i));
    if (digraph) {
      flush();
      out += digraph[1];
      i += digraph[0].length;
      continue;
    }

    if (kana[i] === LONG_VOWEL_MARK) {
      flush();
      const lastVowel = out.match(/[aeiou](?=[^aeiou]*$)/);
      if (lastVowel) out += lastVowel[0];
      i += 1;
      continue;
    }

    buffer += kana[i];
    i += 1;
  }

  flush();
  return out;
}

const ASCII_WORD = /^[A-Za-z0-9]+$/;

/** True for text containing no Japanese script, which needs no tokenizer. */
export function isPlainAscii(input: string): boolean {
  // eslint-disable-next-line no-control-regex
  return /^[\x00-\x7F]*$/.test(input);
}

export interface RomajiToken {
  /** ASCII-only romaji for this morpheme; empty when nothing survived. */
  romaji: string;
  /** kuromoji part-of-speech tag, e.g. 名詞 / 助詞 / 動詞. */
  pos: string;
  /** Particles and auxiliaries, dropped when generating the short candidate. */
  omittable: boolean;
}

function tokenToRomaji(token: KuromojiToken): RomajiToken {
  const surface = token.surface_form ?? '';
  const pos = token.pos ?? '';

  // Latin words carry their own spelling — "TypeScript" should stay
  // "typescript" rather than becoming a transliteration of a katakana reading.
  const romaji = ASCII_WORD.test(surface)
    ? toAsciiWord(surface)
    : katakanaToRomaji(token.reading ?? surface);

  return { romaji, pos, omittable: OMITTABLE_POS.has(pos) };
}

/**
 * Splits text into romanised morphemes.
 *
 * Falls back to whitespace/punctuation splitting when the dictionary is
 * unavailable — correct for kana and Latin input, lossy for kanji.
 */
export async function tokenizeToRomaji(text: string): Promise<RomajiToken[]> {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Latin-only titles never need the dictionary, so skip loading it entirely.
  if (isPlainAscii(trimmed)) {
    return trimmed
      .split(/[^A-Za-z0-9]+/)
      .filter(Boolean)
      .map((word) => ({ romaji: toAsciiWord(word), pos: '名詞', omittable: false }));
  }

  const tokenizer = await getTokenizer();

  if (!tokenizer) {
    return trimmed
      .split(/[\s、。，．・「」『』（）()[\]{}!?！？:;：；/\\|]+/u)
      .filter(Boolean)
      .map((word) => ({
        // wanakana needs katakana; hiragana input is normalised first.
        romaji: katakanaToRomaji(wanakana.toKatakana(word)),
        pos: '名詞',
        omittable: false,
      }));
  }

  return tokenizer.tokenize(trimmed).map(tokenToRomaji);
}

/**
 * Collapses doubled vowels: toukyou → tokyo, raamen → ramen.
 *
 * This is how Japanese words are conventionally written in Latin script on the
 * web (and in passports), so it usually reads better in a URL than the
 * kana-faithful spelling. Offered alongside the faithful form rather than
 * replacing it, because the distinction is meaningful for some words
 * (ユウキ "yuuki" vs ユキ "yuki").
 */
export function collapseLongVowels(input: string): string {
  return input.replace(/ou/g, 'o').replace(/([aeiou])\1/g, '$1');
}
