'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

/**
 * Debounced autosave.
 *
 * Nothing the author types should ever be lost, so alongside the debounce this
 * flushes on tab hide (the only reliably-fired lifecycle event on mobile, where
 * unload often does not run) and warns before an unload with unsaved work.
 *
 * Saves are serialised: while one request is in flight later edits are marked
 * pending and sent afterwards, so a slow save cannot land after a newer one.
 */
export function useAutosave<T>(
  save: (payload: T) => Promise<void>,
  { delay = 2000 }: { delay?: number } = {},
) {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const pending = useRef<T | null>(null);
  const inFlight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;

  const flush = useCallback(async () => {
    if (inFlight.current || pending.current === null) return;

    const payload = pending.current;
    pending.current = null;
    inFlight.current = true;
    setStatus('saving');

    try {
      await saveRef.current(payload);
      setLastSavedAt(new Date());
      // An edit that arrived mid-flight leaves the document dirty again.
      setStatus(pending.current === null ? 'saved' : 'dirty');
    } catch {
      setStatus('error');
      // Keep the newest payload so the next attempt retries the latest state.
      if (pending.current === null) pending.current = payload;
    } finally {
      inFlight.current = false;
      if (pending.current !== null) {
        timer.current = setTimeout(() => void flush(), delay);
      }
    }
  }, [delay]);

  const schedule = useCallback(
    (payload: T) => {
      pending.current = payload;
      setStatus('dirty');
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), delay);
    },
    [delay, flush],
  );

  const saveNow = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    await flush();
  }, [flush]);

  useEffect(() => {
    // visibilitychange is the one lifecycle event mobile browsers fire
    // reliably when the user switches away.
    const onHidden = () => {
      if (document.visibilityState === 'hidden' && pending.current !== null) void flush();
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (pending.current !== null || inFlight.current) event.preventDefault();
    };

    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [flush]);

  return { status, lastSavedAt, schedule, saveNow };
}
