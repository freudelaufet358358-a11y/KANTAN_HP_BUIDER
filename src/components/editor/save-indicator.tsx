'use client';

import type { SaveStatus } from './use-autosave';

/**
 * Shows autosave state.
 *
 * Always visible rather than only on change: the reassurance that work is
 * being kept is the point, and silence reads as "nothing is happening".
 */
export function SaveIndicator({
  status,
  lastSavedAt,
}: {
  status: SaveStatus;
  lastSavedAt: Date | null;
}) {
  const time = lastSavedAt
    ? lastSavedAt.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })
    : null;

  const content: Record<SaveStatus, { text: string; className: string }> = {
    idle: { text: '', className: 'text-[var(--text-muted)]' },
    dirty: { text: '未保存の変更があります', className: 'text-[var(--text-muted)]' },
    saving: { text: '保存しています…', className: 'text-[var(--text-muted)]' },
    saved: { text: time ? `${time} に保存しました` : '保存しました', className: 'text-emerald-600' },
    error: { text: '保存できません。接続を確認してください', className: 'text-red-600' },
  };

  const { text, className } = content[status];

  return (
    <span
      className={`hidden truncate text-xs sm:inline ${className}`}
      role="status"
      aria-live="polite"
    >
      {text}
    </span>
  );
}
