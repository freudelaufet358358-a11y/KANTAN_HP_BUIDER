import { z } from 'zod';

/**
 * Theme registry.
 *
 * Themes are code, not data: each is a set of React components plus a palette,
 * so a tenant cannot inject arbitrary CSS. What a tenant *can* change is
 * captured by ThemeConfigSchema and rendered as CSS custom properties.
 */

export const ACCENT_PRESETS = {
  indigo: { light: '#4f46e5', dark: '#818cf8', name: '藍' },
  rose: { light: '#e11d48', dark: '#fb7185', name: '紅' },
  emerald: { light: '#059669', dark: '#34d399', name: '翠' },
  amber: { light: '#d97706', dark: '#fbbf24', name: '橙' },
  slate: { light: '#475569', dark: '#94a3b8', name: '墨' },
  sky: { light: '#0284c7', dark: '#38bdf8', name: '空' },
} as const;

export type AccentKey = keyof typeof ACCENT_PRESETS;

export const FONT_PRESETS = {
  sans: {
    name: 'ゴシック体',
    stack:
      "system-ui, -apple-system, 'Segoe UI', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', Meiryo, sans-serif",
  },
  serif: {
    name: '明朝体',
    stack:
      "'Hiragino Mincho ProN', 'Yu Mincho', 'Noto Serif JP', 'MS PMincho', serif",
  },
  rounded: {
    name: '丸ゴシック',
    stack:
      "'Hiragino Maru Gothic ProN', 'Zen Maru Gothic', 'M PLUS Rounded 1c', system-ui, sans-serif",
  },
} as const;

export type FontKey = keyof typeof FONT_PRESETS;

export const ThemeConfigSchema = z.object({
  accent: z.enum(Object.keys(ACCENT_PRESETS) as [AccentKey, ...AccentKey[]]).default('indigo'),
  font: z.enum(Object.keys(FONT_PRESETS) as [FontKey, ...FontKey[]]).default('sans'),
  /** Wider measure for image-heavy blogs, narrower for text. */
  width: z.enum(['narrow', 'normal', 'wide']).default('normal'),
  /** Shown under the site name on the home page. */
  tagline: z.string().max(120).optional(),
});

export type ThemeConfig = z.infer<typeof ThemeConfigSchema>;

export function parseThemeConfig(value: unknown): ThemeConfig {
  const result = ThemeConfigSchema.safeParse(value ?? {});
  return result.success ? result.data : ThemeConfigSchema.parse({});
}

const WIDTHS = { narrow: '38rem', normal: '46rem', wide: '62rem' } as const;

/**
 * Turns a config into CSS custom properties.
 *
 * Values come from fixed presets rather than free text, so a tenant cannot
 * break out of the declaration and inject styles.
 */
export function themeStyleVars(config: ThemeConfig): Record<string, string> {
  const accent = ACCENT_PRESETS[config.accent];
  return {
    '--site-accent': accent.light,
    '--site-accent-dark': accent.dark,
    '--site-font': FONT_PRESETS[config.font].stack,
    '--site-width': WIDTHS[config.width],
  };
}

export interface ThemeDefinition {
  id: string;
  name: string;
  description: string;
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'minimal',
    name: 'ミニマル',
    description: '文章を読むことに集中できる、余白の広いデザイン。',
  },
  {
    id: 'magazine',
    name: 'マガジン',
    description: '写真が主役。カード型で記事を一覧表示します。',
  },
  {
    id: 'notebook',
    name: 'ノート',
    description: '日記帳のような、親しみやすい雰囲気。',
  },
];

export const DEFAULT_THEME_ID = 'minimal';

export function isKnownTheme(id: string): boolean {
  return THEMES.some((theme) => theme.id === id);
}
