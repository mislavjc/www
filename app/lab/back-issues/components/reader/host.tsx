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

/** Phones and reduced motion always get the quiet 2D reader. */
export const use3D = (choice: string) => {
  const narrow = useMedia('(max-width: 767px)');
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  return choice === '3d' && !narrow && !reduced;
};

/** Picks the reader: the switcher's choice, unless use3D rules it out. */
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
  const three = use3D(choice);
  const source = useMemo(() => findSource(request), [request]);
  const { Component } = readers[three || choice !== '3d' ? choice : '2d'];
  return (
    <Component
      request={request}
      source={source}
      onClose={onClose}
      onSwitch={onSwitch}
    />
  );
};
