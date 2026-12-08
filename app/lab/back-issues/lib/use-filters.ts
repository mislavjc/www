'use client';

/**
 * The URL is the filter state. Every chip decision pushes a history entry, so
 * Back removes the last filter; typing in a menu replaces the entry instead.
 * Components read the state with useSyncExternalStore, so a back/forward, a
 * view link or another component's write all land in one place.
 */

import { useEffect, useMemo, useSyncExternalStore } from 'react';

import {
  factsVersion,
  getFacts,
  loadStories,
  subscribeFacts,
  type FactsIndex,
} from './facts';
import { matches, parse, serialize, type FilterState } from './filters';

type Win = {
  location: { pathname: string; search: string; hash: string };
  history: {
    state: unknown;
    pushState(data: unknown, unused: string, url?: string): void;
    replaceState(data: unknown, unused: string, url?: string): void;
  };
  addEventListener(type: 'popstate', listener: () => void): void;
  removeEventListener(type: 'popstate', listener: () => void): void;
};

export type SetOptions = { push?: boolean };

/** An issue opened over the index: its URL has no query, but the index underneath keeps its filters. */
const isIssuePath = (pathname: string) => {
  const m = pathname.match(/^\/lab\/back-issues\/([^/]+)\/[^/]+\/?$/);
  return Boolean(m && m[1] !== 'people' && m[1] !== 'search');
};

/** A filter store over a window's location and history. Tests pass a fake window. */
export const createFilterStore = (win: Win) => {
  const listeners = new Set<() => void>();
  let cachedSearch: string | undefined;
  let cachedState: FilterState | undefined;
  const notify = () => {
    for (const listener of listeners) listener();
  };
  const onPop = () => notify();
  let indexSearch = win.location.search;
  const search = () => {
    if (!isIssuePath(win.location.pathname)) indexSearch = win.location.search;
    return indexSearch;
  };
  return {
    search,
    get(): FilterState {
      const current = search();
      if (current !== cachedSearch || !cachedState) {
        cachedSearch = current;
        cachedState = parse(current);
      }
      return cachedState;
    },
    /** The URL a state would write, on the current path. */
    href: (state: FilterState) =>
      win.location.pathname + serialize(state) + win.location.hash,
    set(state: FilterState, { push = true }: SetOptions = {}) {
      const next = serialize(state);
      if (next === (win.location.search === '?' ? '' : win.location.search))
        return;
      const url = win.location.pathname + next + win.location.hash;
      if (push) win.history.pushState(win.history.state, '', url);
      else win.history.replaceState(win.history.state, '', url);
      notify();
    },
    subscribe(listener: () => void) {
      if (!listeners.size) win.addEventListener('popstate', onPop);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (!listeners.size) win.removeEventListener('popstate', onPop);
      };
    },
  };
};

export type FilterStore = ReturnType<typeof createFilterStore>;

let store: FilterStore | undefined;
const getStore = () => (store ??= createFilterStore(window));

const subscribe = (listener: () => void) => getStore().subscribe(listener);
const getSearch = () => getStore().search();
const getServerSearch = () => '';

/** Write a filter state to the URL from outside React (views, saved links). */
export const setFilters = (state: FilterState, options?: SetOptions) =>
  getStore().set(state, options);
export const filtersHref = (state: FilterState) => getStore().href(state);

export const countLabel = (count: number) =>
  count.toLocaleString('en-US') + (count === 1 ? ' issue' : ' issues');

export type FilterHook = {
  state: FilterState;
  set: (state: FilterState, options?: SetOptions) => void;
  facts: FactsIndex;
  matching: Set<string>;
  count: number;
};

const BASE_TITLE = 'Back Issues';

export const useFilterState = (): FilterHook => {
  const search = useSyncExternalStore(subscribe, getSearch, getServerSearch);
  const version = useSyncExternalStore(
    subscribeFacts,
    factsVersion,
    factsVersion,
  );
  const state = useMemo(() => parse(search), [search]);
  const facts = getFacts();
  const needsStories = state.filters.some((f) => f.field === 'story');
  useEffect(() => {
    if (needsStories) void loadStories();
  }, [needsStories]);
  const matching = useMemo(() => {
    const out = new Set<string>();
    for (const row of facts.facts) if (matches(state, row)) out.add(row.id);
    return out;
  }, [state, facts, version]);
  const count = matching.size;
  const filtered = state.filters.length > 0;
  useEffect(() => {
    if (!filtered) return;
    const before = document.title;
    document.title = countLabel(count) + ' · ' + BASE_TITLE;
    return () => {
      document.title = before;
    };
  }, [filtered, count]);
  return { state, set: setFilters, facts, matching, count };
};
