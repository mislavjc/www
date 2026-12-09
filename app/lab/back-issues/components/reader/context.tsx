'use client';

import { useMemo, useSyncExternalStore } from 'react';

import type { Issue } from '../../lib/data';
import { isReadable, type RunRef } from '../../lib/read';

/**
 * The paper reader is a second, explicit step from an issue (Read, or a
 * contents row). It only opens for issues with scanned leaves; for
 * anything else openReader does nothing.
 */
export type ReaderRequest = {
  run: RunRef;
  issue: Issue;
  /** IA leaf to open at, 0-based. */
  leaf?: number;
  /** What had focus, to give it back when the reader closes. */
  trigger: HTMLElement | null;
  /** The first pages would not stream: hand the issue to archive.org's embed. */
  fallback?: () => void;
};

let request: ReaderRequest | null = null;
/** The reader has drawn over the issue page's cover; before that, the Read waits. */
let shown = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export const readerStore = {
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  get: () => request,
  shown: () => shown,
  markShown: () => {
    if (shown) return;
    shown = true;
    emit();
  },
  close: () => {
    if (!request) return;
    request = null;
    shown = false;
    emit();
  },
};

/** Issues whose pages stream from IIIF: the only ones the reader opens. */
export const readable = isReadable;

export const openReader = (
  run: RunRef,
  issue: Issue,
  leaf?: number,
  fallback?: () => void,
) => {
  if (!readable(issue)) return;
  shown = false;
  request = {
    run,
    issue,
    leaf,
    fallback,
    trigger:
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null,
  };
  emit();
};

export const useReaderRequest = () =>
  useSyncExternalStore(readerStore.subscribe, readerStore.get, () => null);

/** `{ openReader(run, issue, leaf?, fallback?), readable(issue) }`. Works anywhere a ReaderHost is mounted. */
export const useReader = () => useMemo(() => ({ openReader, readable }), []);

export default useReader;
