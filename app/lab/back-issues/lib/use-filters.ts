'use client';

import { useCallback, useSyncExternalStore } from 'react';

import { parse, serialize, type BrowseState } from './filters';

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Re-read the URL after a router navigation changed it. */
export const notifySearch = () => notify();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
};

const read = () => window.location.search;

/**
 * Browse state straight from the URL. Toggles push a history entry; typing
 * replaces the current one, so Back steps over filters, not keystrokes.
 * `serverSearch` is the URL the server rendered for (empty on the plain page).
 */
export const useBrowseState = (serverSearch = '') => {
  const search = useSyncExternalStore(subscribe, read, () => serverSearch);
  const state = parse(search);
  const set = useCallback((next: BrowseState, push = true) => {
    const url = window.location.pathname + serialize(next);
    if (url === window.location.pathname + window.location.search) return;
    if (push) window.history.pushState(window.history.state, '', url);
    else window.history.replaceState(window.history.state, '', url);
    notify();
  }, []);
  return { state, set, search };
};
