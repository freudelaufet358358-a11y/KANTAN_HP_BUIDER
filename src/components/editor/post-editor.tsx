'use client';

import type { JSONContent } from '@tiptap/core';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { autosavePost, publishPost, unpublishPost } from '@/lib/actions/posts';
import { cn } from '@/lib/cn';

import { RichEditor } from './rich-editor';
import { SaveIndicator } from './save-indicator';
import { useAutosave } from './use-autosave';

type Status = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED';

export interface PostEditorProps {
  siteId: string;
  siteSlug: string;
  postId: string;
  initialTitle: string;
  initialContent: JSONContent;
  initialStatus: Status;
  initialSlug: string;
  publicUrl: string | null;
  previewUrl: string;
  postsHref: string;
}

interface AutosavePayload {
  title: string;
  doc: JSONContent;
}

export function PostEditor({
  siteId,
  postId,
  initialTitle,
  initialContent,
  initialStatus,
  initialSlug,
  publicUrl,
  previewUrl,
  postsHref,
}: PostEditorProps) {
  const router = useRouter();

  const [title, setTitle] = useState(initialTitle);
  const [status, setStatus] = useState<Status>(initialStatus);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSchedule, setShowSchedule] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');

  // The editor is uncontrolled; a ref avoids re-rendering it on every keystroke.
  const docRef = useRef<JSONContent>(initialContent);

  const save = useCallback(
    async ({ title: nextTitle, doc }: AutosavePayload) => {
      const result = await autosavePost({ postId, siteId, title: nextTitle, doc });
      if (!result.ok) throw new Error(result.error ?? 'save_failed');
    },
    [postId, siteId],
  );

  const { status: saveStatus, lastSavedAt, schedule, saveNow } = useAutosave<AutosavePayload>(save);

  const handleTitleChange = useCallback(
    (value: string) => {
      setTitle(value);
      schedule({ title: value, doc: docRef.current });
    },
    [schedule],
  );

  const handleDocChange = useCallback(
    (doc: JSONContent) => {
      docRef.current = doc;
      schedule({ title, doc });
    },
    [schedule, title],
  );

  const handlePublish = useCallback(async () => {
    setError(null);

    if (!title.trim()) {
      setError('タイトルを入力してください');
      return;
    }

    setPublishing(true);
    try {
      // Flush pending edits first so publishing never races the autosave.
      await saveNow();

      const formData = new FormData();
      formData.set('postId', postId);
      formData.set('siteId', siteId);
      formData.set('title', title);
      formData.set('slug', initialSlug);
      if (showSchedule && scheduledAt) formData.set('scheduledAt', scheduledAt);

      const result = await publishPost(formData);

      if (!result.ok) {
        setError(result.error ?? '公開できませんでした');
        return;
      }

      setStatus(showSchedule && scheduledAt ? 'SCHEDULED' : 'PUBLISHED');
      router.refresh();
    } finally {
      setPublishing(false);
    }
  }, [title, saveNow, postId, siteId, initialSlug, showSchedule, scheduledAt, router]);

  const handleUnpublish = useCallback(async () => {
    setPublishing(true);
    try {
      const result = await unpublishPost(siteId, postId);
      if (result.ok) {
        setStatus('DRAFT');
        router.refresh();
      }
    } finally {
      setPublishing(false);
    }
  }, [siteId, postId, router]);

  const statusLabel = useMemo(
    () => ({ DRAFT: '下書き', SCHEDULED: '予約公開', PUBLISHED: '公開中' })[status],
    [status],
  );

  return (
    <div className="min-h-screen bg-[var(--surface)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
          <Link
            href={postsHref}
            className="shrink-0 text-sm text-[var(--text-muted)] hover:underline"
          >
            ← 一覧
          </Link>

          <span
            className={cn(
              'shrink-0 rounded-full px-2 py-0.5 text-xs font-medium',
              status === 'PUBLISHED'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : status === 'SCHEDULED'
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  : 'bg-[var(--surface-muted)] text-[var(--text-muted)]',
            )}
          >
            {statusLabel}
          </span>

          <SaveIndicator status={saveStatus} lastSavedAt={lastSavedAt} />

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => window.open(previewUrl, '_blank', 'noopener')}
            >
              プレビュー
            </Button>

            {status === 'PUBLISHED' ? (
              <>
                {publicUrl && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => window.open(publicUrl, '_blank', 'noopener')}
                  >
                    表示
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleUnpublish}
                  disabled={publishing}
                >
                  非公開にする
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={handlePublish} disabled={publishing}>
                {publishing ? '公開しています…' : showSchedule ? '予約する' : '公開する'}
              </Button>
            )}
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
          onChange={(event) => handleTitleChange(event.target.value)}
          placeholder="タイトルを入力"
          aria-label="タイトル"
          maxLength={200}
          className="mt-8 w-full border-0 bg-transparent text-3xl font-bold leading-snug placeholder:text-[var(--text-muted)]/50 focus:outline-none"
        />

        <RichEditor
          siteId={siteId}
          initialContent={initialContent}
          onChange={handleDocChange}
        />

        {status === 'DRAFT' && (
          <div className="mt-8 rounded-lg border border-[var(--border)] p-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showSchedule}
                onChange={(event) => setShowSchedule(event.target.checked)}
              />
              日時を指定して公開する
            </label>

            {showSchedule && (
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(event) => setScheduledAt(event.target.value)}
                className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
