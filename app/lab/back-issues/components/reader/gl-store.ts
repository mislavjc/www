import type { ReactNode } from 'react';

import { coverUrl } from '../../lib/cover';
import type { Issue } from '../../lib/data';
import { isReadable, pageUrl } from '../../lib/read';

import { loadReader3d } from './chunks';
import { spreadLeaves } from './pages';

/**
 * The 3D reader's scene hands its tree here and the reader's canvas (gl.tsx)
 * renders it. Kept free of three.js so the page can import it without the 3D
 * bundle; the canvas itself only exists while a reader is open.
 */
let node: ReactNode = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export const glStore = {
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  node: () => node,
  setNode: (next: ReactNode) => {
    if (next === node) return;
    node = next;
    emit();
  },
};

const fetched = new Set<string>();
const prefetch = (url: string) => {
  if (fetched.has(url)) return;
  fetched.add(url);
  fetch(url, { mode: 'cors', credentials: 'omit', priority: 'low' }).catch(() =>
    fetched.delete(url),
  );
};

let pending: { id: string; timer: number } | null = null;

/**
 * Hover, focus or pointer-down on an issue: fetch its cover and the 400px
 * pages of its first spread into the HTTP cache, so the issue page and the
 * reader find them there. Network only: nothing decodes, and no three.js or
 * WebGL loads. Debounced so sweeping across a shelf only fetches where the
 * pointer rests.
 */
/** Set by the page: prefetches an issue's route so opening it commits at once. */
let prefetchRoute: ((issue: Issue) => void) | null = null;
export const setRoutePrefetch = (fn: ((issue: Issue) => void) | null) => {
  prefetchRoute = fn;
};

export const preloadIssue = (issue: Issue, delay = 180) => {
  if (pending?.id === issue.id && delay > 0) return;
  if (pending) window.clearTimeout(pending.timer);
  const run = () => {
    pending = null;
    prefetchRoute?.(issue);
    prefetch(coverUrl(issue.id, 600));
    if (!isReadable(issue)) return;
    if (delay > 0) void loadReader3d();
    for (const leaf of spreadLeaves(issue, 1))
      prefetch(pageUrl(issue.id, leaf, 400));
  };
  if (delay <= 0) {
    run();
    return;
  }
  pending = { id: issue.id, timer: window.setTimeout(run, delay) };
};
