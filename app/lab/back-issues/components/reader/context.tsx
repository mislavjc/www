'use client';

import { useMemo, useSyncExternalStore } from 'react';

import { findIssue, type Issue, type Run } from '../../lib/data';
import type { FullTextHit } from '../../lib/fulltext';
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
  /** Opened from a full-text hit: the reader shows the word, the matching pages and prev/next. */
  search?: ReaderSearch;
};

export type ReaderSearch = {
  query: string;
  /** This issue's matching pages, in reading order or not. */
  hits: FullTextHit[];
  /** Issues in the results, for "Back to N issues". */
  issues?: number;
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

export const openReader = (
  issueId: string,
  leaf?: number,
  search?: ReaderSearch,
) => {
  const found = findIssue(issueId);
  if (!found || !readable(found.issue)) return;
  const hits = search
    ? [...search.hits].sort((a, b) => a.leaf - b.leaf)
    : undefined;
  request = {
    run: found.run,
    issue: found.issue,
    leaf: leaf ?? hits?.[0]?.leaf,
    search: search && hits?.length ? { ...search, hits } : undefined,
    trigger:
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null,
  };
  emit();
};

export const useReaderRequest = () =>
  useSyncExternalStore(readerStore.subscribe, readerStore.get, () => null);

/** `{ openReader(issueId, leaf?, search?), readable(issue) }`. Works anywhere a ReaderHost is mounted. */
export const useReader = () => useMemo(() => ({ openReader, readable }), []);

export default useReader;
