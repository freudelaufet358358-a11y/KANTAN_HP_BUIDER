'use client';

import type { Editor, Range } from '@tiptap/core';
import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';

import { cn } from '@/lib/cn';

export interface SlashCommand {
  title: string;
  hint: string;
  icon: string;
  /** Matched against the text typed after "/", so Japanese users can search in kana. */
  keywords: string[];
  run: (editor: Editor, range: Range) => void;
}

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    title: '大見出し',
    hint: 'セクションの見出し',
    icon: 'H2',
    keywords: ['h2', 'heading', 'midashi', 'みだし', '見出し', 'おおみだし'],
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).setNode('heading', { level: 2 }).run(),
  },
  {
    title: '中見出し',
    hint: '小さめの見出し',
    icon: 'H3',
    keywords: ['h3', 'heading', 'みだし', '見出し', 'なかみだし'],
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).setNode('heading', { level: 3 }).run(),
  },
  {
    title: '箇条書き',
    hint: '・で始まるリスト',
    icon: '•',
    keywords: ['list', 'bullet', 'かじょう', '箇条書き', 'りすと'],
    run: (editor, range) => editor.chain().focus().deleteRange(range).toggleBulletList().run(),
  },
  {
    title: '番号付きリスト',
    hint: '1. 2. 3. と並ぶリスト',
    icon: '1.',
    keywords: ['number', 'ordered', 'ばんごう', '番号'],
    run: (editor, range) => editor.chain().focus().deleteRange(range).toggleOrderedList().run(),
  },
  {
    title: '引用',
    hint: '他の文章を引用する',
    icon: '❝',
    keywords: ['quote', 'blockquote', 'いんよう', '引用'],
    run: (editor, range) => editor.chain().focus().deleteRange(range).toggleBlockquote().run(),
  },
  {
    title: 'コード',
    hint: 'プログラムのコード',
    icon: '</>',
    keywords: ['code', 'コード', 'こーど'],
    run: (editor, range) => editor.chain().focus().deleteRange(range).toggleCodeBlock().run(),
  },
  {
    title: '区切り線',
    hint: '話題の切り替えに',
    icon: '—',
    keywords: ['hr', 'divider', 'くぎり', '区切り', 'せん'],
    run: (editor, range) => editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
  },
  {
    title: '画像',
    hint: 'パソコンから選ぶ',
    icon: '🖼',
    keywords: ['image', 'photo', 'がぞう', '画像', 'しゃしん', '写真'],
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).run();
      // Handled by the editor shell, which owns the file input and upload.
      editor.view.dom.dispatchEvent(new CustomEvent('kantan:pick-image', { bubbles: true }));
    },
  },
];

export function filterCommands(query: string): SlashCommand[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return SLASH_COMMANDS;

  return SLASH_COMMANDS.filter(
    (command) =>
      command.title.toLowerCase().includes(normalized) ||
      command.keywords.some((keyword) => keyword.toLowerCase().includes(normalized)),
  );
}

export interface SlashMenuHandle {
  onKeyDown: (event: KeyboardEvent) => boolean;
}

export const SlashMenu = forwardRef<
  SlashMenuHandle,
  { items: SlashCommand[]; command: (item: SlashCommand) => void }
>(function SlashMenu({ items, command }, ref) {
  const [selected, setSelected] = useState(0);

  useEffect(() => setSelected(0), [items]);

  useImperativeHandle(ref, () => ({
    onKeyDown: (event) => {
      if (event.key === 'ArrowUp') {
        setSelected((current) => (current + items.length - 1) % items.length);
        return true;
      }
      if (event.key === 'ArrowDown') {
        setSelected((current) => (current + 1) % items.length);
        return true;
      }
      if (event.key === 'Enter') {
        if (items[selected]) command(items[selected]);
        return true;
      }
      return false;
    },
  }));

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-muted)] shadow-lg">
        該当するものがありません
      </div>
    );
  }

  return (
    <div className="max-h-72 w-64 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg">
      {items.map((item, index) => (
        <button
          key={item.title}
          type="button"
          onClick={() => command(item)}
          onMouseEnter={() => setSelected(index)}
          className={cn(
            'flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors',
            index === selected ? 'bg-[var(--surface-muted)]' : 'hover:bg-[var(--surface-muted)]',
          )}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[var(--border)] font-mono text-xs">
            {item.icon}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{item.title}</span>
            <span className="block truncate text-xs text-[var(--text-muted)]">{item.hint}</span>
          </span>
        </button>
      ))}
    </div>
  );
});
