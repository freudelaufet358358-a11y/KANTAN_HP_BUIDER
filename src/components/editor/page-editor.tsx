'use client';

import type { JSONContent } from '@tiptap/core';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { autosavePage, publishPage } from '@/lib/actions/pages';

import { RichEditor } from './rich-editor';
import { SaveIndicator } from './save-indicator';
import { useAutosave } from './use-autosave';

interface Payload {
  title: string;
  doc: JSONContent;
}

/**
 * Editor for a static page.
 *
 * Shares the autosave hook and rich editor with posts; the difference is that
 * pages have no schedule and no publication date.
 */
export function PageEditor({
  siteId,
  pageId,
  initialTitle,
  initialContent,
  initialStatus,
  initialSlug,
  pagesHref,
  publicUrl,
}: {
  siteId: string;
  pageId: string;
  initialTitle: string;
  initialContent: JSONContent;
  initialStatus: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED';
  initialSlug: string;
  pagesHref: string;
  publicUrl: string | null;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [status, setStatus] = useState(initialStatus);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const docRef = useRef<JSONContent>(initialContent);

  const save = useCallback(
    async ({ title: nextTitle, doc }: Payload) => {
      const result = await autosavePage({ pageId, siteId, title: nextTitle, doc });
      if (!result.ok) throw new Error(result.error ?? 'save_failed');
    },
    [pageId, siteId],
  );

  const { status: saveStatus, lastSavedAt, schedule, saveNow } = useAutosave<Payload>(save);

  const handlePublish = useCallback(async () => {
    setError(null);
    if (!title.trim()) {
      setError('タイトルを入力してください');
      return;
    }

    setPublishing(true);
    try {
      await saveNow();

      const formData = new FormData();
      formData.set('pageId', pageId);
      formData.set('siteId', siteId);
      formData.set('title', title);
      formData.set('slug', initialSlug);

      const result = await publishPage(formData);
      if (result.error) {
        setError(result.error);
        return;
      }

      setStatus('PUBLISHED');
      router.refresh();
    } finally {
      setPublishing(false);
    }
  }, [title, saveNow, pageId, siteId, initialSlug, router]);

  return (
    <div className="min-h-screen bg-[var(--surface)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
          <Link href={pagesHref} className="shrink-0 text-sm text-[var(--text-muted)] hover:underline">
            ← 一覧
          </Link>

          <span className="shrink-0 rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-xs text-[var(--text-muted)]">
            {status === 'PUBLISHED' ? '公開中' : '下書き'}
          </span>

          <SaveIndicator status={saveStatus} lastSavedAt={lastSavedAt} />

          <div className="ml-auto flex shrink-0 gap-2">
            {status === 'PUBLISHED' && publicUrl && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.open(publicUrl, '_blank', 'noopener')}
              >
                表示
              </Button>
            )}
            <Button size="sm" onClick={handlePublish} disabled={publishing}>
              {publishing ? '保存しています…' : status === 'PUBLISHED' ? '更新する' : '公開する'}
            </Button>
          </div>
        </div>

        {error && (
          <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-center text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
            {error}
          </div>
        )}
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-32">
        <input
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            schedule({ title: event.target.value, doc: docRef.current });
          }}
          placeholder="ページのタイトル"
          aria-label="タイトル"
          maxLength={200}
          className="mt-8 w-full border-0 bg-transparent text-3xl font-bold leading-snug placeholder:text-[var(--text-muted)]/50 focus:outline-none"
        />

        <RichEditor
          siteId={siteId}
          initialContent={initialContent}
          onChange={(doc) => {
            docRef.current = doc;
            schedule({ title, doc });
          }}
        />
      </main>
    </div>
  );
}
