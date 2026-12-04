'use client';

import type { ComponentType } from 'react';
import { useCallback, useSyncExternalStore } from 'react';

export type Variant<P = object> = {
  label: string;
  Component: ComponentType<P>;
};

export type VariantMap<P = object> = Record<string, Variant<P>>;

export type VariantGroup = {
  key: string;
  label: string;
  options: Record<string, { label: string }>;
};

export const subscribe = (notify: () => void) => {
  window.addEventListener('popstate', notify);
  window.addEventListener('bi-variant', notify);
  return () => {
    window.removeEventListener('popstate', notify);
    window.removeEventListener('bi-variant', notify);
  };
};

const read = (key: string) =>
  new URLSearchParams(window.location.search).get(key);

/** Write one URL parameter in place (null removes it), keeping the router's history state. */
export const setParam = (key: string, value: string | null) => {
  const url = new URL(window.location.href);
  if (url.searchParams.get(key) === value) return;
  if (value === null) url.searchParams.delete(key);
  else url.searchParams.set(key, value);
  window.history.replaceState(window.history.state, '', url);
  window.dispatchEvent(new Event('bi-variant'));
};

export const setVariant = (key: string, value: string) => setParam(key, value);

/** A URL parameter as state that survives reloads, Back and shared links. */
export const useParam = (key: string) =>
  useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );

/** The variant choices in the URL, as a query string for links to carry. */
export const variantQuery = () => {
  const params = new URLSearchParams(window.location.search);
  const kept = new URLSearchParams();
  for (const key of Object.keys(DEFAULTS)) {
    const value = params.get(key);
    if (value) kept.set(key, value);
  }
  const query = kept.toString();
  return query ? '?' + query : '';
};

export const useVariantQuery = () =>
  useSyncExternalStore(subscribe, variantQuery, () => '');

/**
 * Mislav's approved combination. Without a URL choice these render, on the
 * server too, so the prerendered HTML is the page people see and fetches only
 * its images, not those of a variant that hydration swaps out.
 */
const DEFAULTS: Record<string, string> = {
  hero: 'f',
  nav: 'e',
  browse: 'a',
  run: 'a',
  fly: 'd',
  reader: '3d',
  footer: 'c',
};

/** The chosen option for a group, read from the URL (?hero=b) so links share. */
export const useVariant = <T extends Record<string, unknown>>(
  key: string,
  options: T,
): keyof T & string => {
  const preferred = DEFAULTS[key];
  const fallback =
    preferred && preferred in options ? preferred : Object.keys(options)[0];
  const value = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  return value && value in options ? value : fallback;
};

export const useSetVariant = (key: string) =>
  useCallback((value: string) => setVariant(key, value), [key]);
