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

export const setVariant = (key: string, value: string) => {
  const url = new URL(window.location.href);
  url.searchParams.set(key, value);
  window.history.replaceState(window.history.state, '', url);
  window.dispatchEvent(new Event('bi-variant'));
};

/** The chosen option for a group, read from the URL (?hero=b) so links share. */
export const useVariant = <T extends Record<string, unknown>>(
  key: string,
  options: T,
): keyof T & string => {
  const fallback = Object.keys(options)[0];
  const value = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  return value && value in options ? value : fallback;
};

export const useSetVariant = (key: string) =>
  useCallback((value: string) => setVariant(key, value), [key]);
