'use client';

import { useMemo, useSyncExternalStore } from 'react';

import { useVariant } from '../../lib/variants';

import type { OpenRequest } from './context';
import { findSource } from './source';
import { readers } from './variants';

const useMedia = (query: string) =>
  useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );

/**
 * Picks the reader: the switcher's choice, except that phones and reduced
 * motion always get the quiet 2D one.
 */
export const ReaderHost = ({
  request,
  onClose,
  onSwitch,
}: {
  request: OpenRequest;
  onClose: () => void;
  onSwitch: (request: OpenRequest) => void;
}) => {
  const choice = useVariant('reader', readers);
  const narrow = useMedia('(max-width: 767px)');
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const source = useMemo(() => findSource(request), [request]);
  const { Component } =
    readers[choice === '3d' && (narrow || reduced) ? '2d' : choice];
  return (
    <Component
      request={request}
      source={source}
      onClose={onClose}
      onSwitch={onSwitch}
    />
  );
};
