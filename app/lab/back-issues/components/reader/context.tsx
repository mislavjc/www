'use client';

import { useMemo, useSyncExternalStore } from 'react';

import { findIssue, type Issue, type Run } from '../../lib/data';
import type { IssueExtra } from '../../lib/model';

/**
 * The paper reader is a second, explicit step from an issue ("Read the
 * issue →", a contents row, a full-text hit). It only opens for tier A
 * issues with scanned leaves; for anything else openReader does nothing.
 */
export type ReaderRequest = {
  run: Run;
  issue: Issue;
  /** IA leaf to open at, 0-based. */
  leaf?: number;
  /** What had focus, to give it back when the reader closes. */
  trigger: HTMLElement | null;
};

let request: ReaderRequest | null = null;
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
  close: () => {
    if (!request) return;
    request = null;
    emit();
  },
};

/** Tier A with scanned leaves: the only issues the reader opens. */
export const readable = (issue: Issue) => {
  const tier = (issue as Issue & Partial<IssueExtra>).t;
  return Boolean(issue.leaves) && (tier ? tier === 'A' : issue.y <= 1930);
};

export const openReader = (issueId: string, leaf?: number) => {
  const found = findIssue(issueId);
  if (!found || !readable(found.issue)) return;
  request = {
    run: found.run,
    issue: found.issue,
    leaf,
    trigger:
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null,
  };
  emit();
};

export const useReaderRequest = () =>
  useSyncExternalStore(readerStore.subscribe, readerStore.get, () => null);

/** `{ openReader(issueId, leaf?), readable(issue) }`. Works anywhere a ReaderHost is mounted. */
export const useReader = () => useMemo(() => ({ openReader, readable }), []);

export default useReader;
