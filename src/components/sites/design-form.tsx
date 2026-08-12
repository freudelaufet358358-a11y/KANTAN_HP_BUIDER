'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

import { Button, ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/field';
import { updateDesign, type DesignActionState } from '@/lib/actions/design';
import { cn } from '@/lib/cn';
import {
  ACCENT_PRESETS,
  FONT_PRESETS,
  THEMES,
  type AccentKey,
  type FontKey,
  type ThemeConfig,
} from '@/lib/themes/config';

const WIDTH_LABELS = {
  narrow: { name: '狭い', hint: '文章中心' },
  normal: { name: '標準', hint: 'おすすめ' },
  wide: { name: '広い', hint: '写真中心' },
} as const;

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? '保存しています…' : '保存する'}
    </Button>
  );
}

export function DesignForm({
  siteId,
  themeId,
  config,
  previewUrl,
}: {
  siteId: string;
  themeId: string;
  config: ThemeConfig;
  previewUrl: string;
}) {
  const [state, formAction] = useActionState<DesignActionState, FormData>(
    updateDesign.bind(null, siteId),
    {},
  );

  const [theme, setTheme] = useState(themeId);
  const [accent, setAccent] = useState<AccentKey>(config.accent);
  const [font, setFont] = useState<FontKey>(config.font);
  const [width, setWidth] = useState(config.width);

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="themeId" value={theme} />
      <input type="hidden" name="accent" value={accent} />
      <input type="hidden" name="font" value={font} />
      <input type="hidden" name="width" value={width} />

      <Card className="p-5">
        <h2 className="font-semibold">テーマ</h2>
        <div className="mt-4 space-y-2">
          {THEMES.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setTheme(option.id)}
              aria-pressed={theme === option.id}
              className={cn(
                'block w-full rounded-lg border p-4 text-left transition-colors',
                theme === option.id
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/30'
                  : 'border-[var(--border)] hover:bg-[var(--surface-muted)]',
              )}
            >
              <span className="font-medium">{option.name}</span>
              <span className="mt-0.5 block text-sm text-[var(--text-muted)]">
                {option.description}
              </span>
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold">配色</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          {(Object.keys(ACCENT_PRESETS) as AccentKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setAccent(key)}
              aria-pressed={accent === key}
              aria-label={ACCENT_PRESETS[key].name}
              className={cn(
                'flex h-12 w-12 items-center justify-center rounded-full border-2 transition-transform',
                accent === key
                  ? 'scale-110 border-[var(--text)]'
                  : 'border-transparent hover:scale-105',
              )}
              style={{ backgroundColor: ACCENT_PRESETS[key].light }}
              title={ACCENT_PRESETS[key].name}
            >
              <span className="text-xs font-bold text-white">{ACCENT_PRESETS[key].name}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold">書体</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {(Object.keys(FONT_PRESETS) as FontKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFont(key)}
              aria-pressed={font === key}
              className={cn(
                'rounded-lg border p-4 text-center transition-colors',
                font === key
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/30'
                  : 'border-[var(--border)] hover:bg-[var(--surface-muted)]',
              )}
              style={{ fontFamily: FONT_PRESETS[key].stack }}
            >
              <span className="block text-lg">あア亜</span>
              <span className="mt-1 block text-xs text-[var(--text-muted)]">
                {FONT_PRESETS[key].name}
              </span>
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold">本文の幅</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {(Object.keys(WIDTH_LABELS) as Array<keyof typeof WIDTH_LABELS>).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setWidth(key)}
              aria-pressed={width === key}
              className={cn(
                'rounded-lg border p-3 text-center transition-colors',
                width === key
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/30'
                  : 'border-[var(--border)] hover:bg-[var(--surface-muted)]',
              )}
            >
              <span className="block text-sm font-medium">{WIDTH_LABELS[key].name}</span>
              <span className="block text-xs text-[var(--text-muted)]">
                {WIDTH_LABELS[key].hint}
              </span>
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <Field label="キャッチフレーズ" hint="サイト名の下に表示される短い説明です。">
          <Input name="tagline" defaultValue={config.tagline ?? ''} maxLength={120} />
        </Field>
      </Card>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="text-sm text-emerald-600">保存しました。</p>}

      <div className="flex gap-2">
        <SubmitButton />
        <ButtonLink href={previewUrl} target="_blank" rel="noreferrer" variant="secondary">
          サイトを表示
        </ButtonLink>
      </div>
    </form>
  );
}
