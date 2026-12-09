'use client';

import { useEffect } from 'react';

import type { Issue } from '../../lib/data';
import { readerStore } from '../reader/context';

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/**
 * The issue's keys: Esc closes, ← and → switch to the neighbouring issue in
 * the run with no motion. The reader, when open, owns every key.
 */
export const useIssueKeys = (
  prev: Issue | undefined,
  next: Issue | undefined,
  { close, go }: { close: () => void; go: (issue: Issue) => void },
) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || readerStore.get()) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape') {
        close();
        return;
      }
      if (typing(event.target)) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const to = event.key === 'ArrowRight' ? next : prev;
      if (!to) return;
      event.preventDefault();
      go(to);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next, close, go]);
};
