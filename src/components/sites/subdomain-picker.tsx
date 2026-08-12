'use client';

import { useEffect, useRef, useState } from 'react';

import type { SubdomainSuggestion, SuggestResponse } from '@/app/api/subdomain/suggest/route';
import { Input } from '@/components/ui/field';
import { cn } from '@/lib/cn';

type Status = 'idle' | 'loading' | 'available' | 'taken' | 'invalid';

/**
 * Picks the "〇〇〇〇" of 〇〇〇〇.example.com.
 *
 * Suggestions are generated from the blog title on the server (kanji need the
 * kuromoji dictionary, which is far too large to ship to the browser), so the
 * title is debounced before each request. Once the user edits the address
 * themselves we stop overwriting it — the suggestions become a list they can
 * still click, rather than something that fights their typing.
 */
export function SubdomainPicker({
  title,
  rootDomain,
  value,
  onChange,
  error,
}: {
  title: string;
  rootDomain: string;
  value: string;
  onChange: (slug: string) => void;
  error?: string;
}) {
  const [suggestions, setSuggestions] = useState<SubdomainSuggestion[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  // Guards against a slow earlier response overwriting a newer one.
  const requestId = useRef(0);

  // Suggest from the title until the user takes over the address field.
  useEffect(() => {
    if (touched || !title.trim()) {
      if (!title.trim()) setSuggestions([]);
      return;
    }

    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/subdomain/suggest?title=${encodeURIComponent(title)}`);
        if (!response.ok || id !== requestId.current) return;

        const data = (await response.json()) as SuggestResponse;
        if (id !== requestId.current) return;

        setSuggestions(data.suggestions);

        // Adopt the best free suggestion so the field is never empty.
        const best = data.suggestions.find((s) => s.available) ?? data.suggestions[0];
        if (best) {
          onChange(best.slug);
          setStatus(best.available ? 'available' : 'taken');
        }
      } catch {
        // Suggestions are a convenience; the user can still type an address.
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [title, touched, onChange]);

  // Check availability of whatever is currently in the field.
  useEffect(() => {
    if (!touched || !value.trim()) {
      if (touched && !value.trim()) setStatus('idle');
      return;
    }

    setStatus('loading');
    const id = ++requestId.current;

    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/subdomain/suggest?slug=${encodeURIComponent(value)}`);
        if (!response.ok || id !== requestId.current) return;

        const data = (await response.json()) as SuggestResponse;
        if (id !== requestId.current) return;

        if (data.error) {
          setStatus('invalid');
          setMessage(data.error);
          return;
        }

        const result = data.suggestions[0];
        setStatus(result?.available ? 'available' : 'taken');
        setMessage(result?.available ? null : 'このアドレスは既に使われています');
      } catch {
        setStatus('idle');
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [value, touched]);

  const statusStyles: Record<Status, string> = {
    idle: 'border-[var(--border)]',
    loading: 'border-[var(--border)]',
    available: 'border-emerald-500',
    taken: 'border-amber-500',
    invalid: 'border-red-500',
  };

  return (
    <div className="space-y-3">
      <div>
        <span className="flex items-center gap-1.5 text-sm font-medium">
          あなたのアドレス <span className="text-red-500">*</span>
        </span>

        <div
          className={cn(
            'mt-1.5 flex items-stretch overflow-hidden rounded-lg border bg-[var(--surface)] transition-colors',
            statusStyles[status],
          )}
        >
          <Input
            value={value}
            onChange={(event) => {
              setTouched(true);
              // Keep the field to characters a DNS label allows as they type.
              onChange(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
            }}
            placeholder="my-blog"
            className="rounded-none border-0 font-mono focus:ring-0"
            aria-label="サブドメイン"
            maxLength={63}
          />
          <span className="flex shrink-0 items-center bg-[var(--surface-muted)] px-3 font-mono text-sm text-[var(--text-muted)]">
            .{rootDomain}
          </span>
        </div>

        <div className="mt-1.5 min-h-5 text-xs">
          {error ? (
            <span className="text-red-600">{error}</span>
          ) : status === 'loading' ? (
            <span className="text-[var(--text-muted)]">確認しています…</span>
          ) : status === 'available' ? (
            <span className="text-emerald-600">✓ このアドレスは使えます</span>
          ) : status === 'taken' || status === 'invalid' ? (
            <span className={status === 'invalid' ? 'text-red-600' : 'text-amber-600'}>
              {message}
            </span>
          ) : (
            <span className="text-[var(--text-muted)]">
              半角の英小文字・数字・ハイフンが使えます
            </span>
          )}
        </div>
      </div>

      {suggestions.length > 0 && (
        <div>
          <p className="text-xs text-[var(--text-muted)]">タイトルから提案したアドレス</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.slug}
                type="button"
                disabled={!suggestion.available}
                onClick={() => {
                  setTouched(true);
                  onChange(suggestion.slug);
                }}
                className={cn(
                  'rounded-full border px-3 py-1 font-mono text-xs transition-colors',
                  suggestion.slug === value
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-100'
                    : 'border-[var(--border)] hover:bg-[var(--surface-muted)]',
                  !suggestion.available && 'cursor-not-allowed line-through opacity-50',
                )}
                title={suggestion.available ? undefined : '既に使われています'}
              >
                {suggestion.slug}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
