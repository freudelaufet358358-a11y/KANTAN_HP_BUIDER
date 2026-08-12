'use client';

import type { Editor } from '@tiptap/core';
import { useCallback, useEffect, useState } from 'react';

import { cn } from '@/lib/cn';

/**
 * Formatting toolbar.
 *
 * Sticky so it stays reachable in long posts, and re-rendered on every
 * selection change because Tiptap mutates the editor in place — without
 * subscribing, the active-state highlights would go stale.
 */
export function EditorToolbar({
  editor,
  onPickImage,
}: {
  editor: Editor;
  onPickImage: () => void;
}) {
  const [, forceRender] = useState(0);

  useEffect(() => {
    const update = () => forceRender((n) => n + 1);
    editor.on('selectionUpdate', update);
    editor.on('transaction', update);
    return () => {
      editor.off('selectionUpdate', update);
      editor.off('transaction', update);
    };
  }, [editor]);

  const setLink = useCallback(() => {
    const previous = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('リンク先のURL', previous ?? 'https://');

    if (url === null) return;
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  }, [editor]);

  const items: Array<{
    label: string;
    title: string;
    active?: boolean;
    run: () => void;
  }> = [
    {
      label: 'B',
      title: '太字',
      active: editor.isActive('bold'),
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: 'I',
      title: '斜体',
      active: editor.isActive('italic'),
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: 'S',
      title: '打ち消し線',
      active: editor.isActive('strike'),
      run: () => editor.chain().focus().toggleStrike().run(),
    },
    {
      label: 'H2',
      title: '大見出し',
      active: editor.isActive('heading', { level: 2 }),
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: 'H3',
      title: '中見出し',
      active: editor.isActive('heading', { level: 3 }),
      run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      label: '•',
      title: '箇条書き',
      active: editor.isActive('bulletList'),
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: '1.',
      title: '番号付きリスト',
      active: editor.isActive('orderedList'),
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      label: '❝',
      title: '引用',
      active: editor.isActive('blockquote'),
      run: () => editor.chain().focus().toggleBlockquote().run(),
    },
    { label: '🔗', title: 'リンク', active: editor.isActive('link'), run: setLink },
    { label: '🖼', title: '画像', run: onPickImage },
  ];

  return (
    <div className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center gap-1 border-b border-[var(--border)] bg-[var(--surface)]/95 px-1 py-2 backdrop-blur">
      {items.map((item) => (
        <button
          key={item.title}
          type="button"
          title={item.title}
          aria-label={item.title}
          aria-pressed={item.active ?? false}
          onClick={item.run}
          className={cn(
            'h-9 min-w-9 rounded-md px-2 text-sm font-medium transition-colors',
            item.active
              ? 'bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-100'
              : 'text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]',
          )}
        >
          {item.label}
        </button>
      ))}

      <span className="ml-auto hidden text-xs text-[var(--text-muted)] sm:inline">
        「/」でメニュー
      </span>
    </div>
  );
}
