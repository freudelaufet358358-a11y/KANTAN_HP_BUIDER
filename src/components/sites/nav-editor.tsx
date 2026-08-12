'use client';

import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/field';
import { saveNavigation } from '@/lib/actions/pages';

interface NavRow {
  label: string;
  href: string;
}

/** Editor for the menu shown in the public site header. */
export function NavEditor({
  siteId,
  initialItems,
}: {
  siteId: string;
  initialItems: NavRow[];
}) {
  const [items, setItems] = useState<NavRow[]>(
    initialItems.length > 0 ? initialItems : [{ label: 'ホーム', href: '/' }],
  );
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const update = (index: number, patch: Partial<NavRow>) =>
    setItems((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );

  const move = (index: number, delta: number) =>
    setItems((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  return (
    <Card className="p-5">
      <h2 className="font-semibold">メニュー</h2>
      <p className="mt-1 text-sm text-[var(--text-muted)]">
        サイト上部に表示されるリンクです。
      </p>

      <ul className="mt-4 space-y-2">
        {items.map((item, index) => (
          <li key={index} className="flex flex-wrap items-center gap-2">
            <Input
              value={item.label}
              onChange={(event) => update(index, { label: event.target.value })}
              placeholder="表示名"
              className="min-w-32 flex-1"
              maxLength={40}
              aria-label={`メニュー${index + 1}の表示名`}
            />
            <Input
              value={item.href}
              onChange={(event) => update(index, { href: event.target.value })}
              placeholder="/about"
              className="min-w-40 flex-1 font-mono text-sm"
              maxLength={200}
              aria-label={`メニュー${index + 1}のリンク先`}
            />
            <div className="flex gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => move(index, -1)}
                disabled={index === 0}
                aria-label="上へ"
              >
                ↑
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => move(index, 1)}
                disabled={index === items.length - 1}
                aria-label="下へ"
              >
                ↓
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setItems((current) => current.filter((_, i) => i !== index))}
                aria-label="削除"
              >
                ×
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setItems((current) => [...current, { label: '', href: '/' }])}
        >
          + 追加
        </Button>

        <Button
          type="button"
          size="sm"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const cleaned = items.filter((item) => item.label.trim() && item.href.trim());
              const result = await saveNavigation(siteId, cleaned);
              setMessage(result.error ?? 'メニューを保存しました。');
            })
          }
        >
          {pending ? '保存しています…' : '保存する'}
        </Button>
      </div>

      {message && <p className="mt-3 text-sm text-[var(--text-muted)]">{message}</p>}
    </Card>
  );
}
