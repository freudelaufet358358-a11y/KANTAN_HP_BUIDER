/**
 * Ambient typings for kuromoji, which ships none.
 * Only the surface we actually use is declared.
 *
 * This file must stay free of top-level imports/exports so it is treated as an
 * ambient script rather than a module augmentation.
 */
declare module 'kuromoji' {
  export interface KuromojiToken {
    word_id: number;
    word_type: string;
    word_position: number;
    surface_form: string;
    pos: string;
    pos_detail_1: string;
    pos_detail_2: string;
    pos_detail_3: string;
    conjugated_type: string;
    conjugated_form: string;
    basic_form: string;
    /** Katakana reading. Absent for words missing from the dictionary. */
    reading?: string;
    pronunciation?: string;
  }

  export interface KuromojiTokenizer {
    tokenize(text: string): KuromojiToken[];
  }

  export interface KuromojiBuilder {
    build(callback: (error: Error | null, tokenizer: KuromojiTokenizer) => void): void;
  }

  export function builder(options: { dicPath: string }): KuromojiBuilder;

  const kuromoji: {
    builder(options: { dicPath: string }): KuromojiBuilder;
  };

  export default kuromoji;
}
