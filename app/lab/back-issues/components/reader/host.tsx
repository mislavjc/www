'use client';

import { useSyncExternalStore } from 'react';

import { useVariant } from '../../lib/variants';

import { reader3d } from './chunks';
import type { ReaderProps } from './types';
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
export const Reader = (props: ReaderProps) => {
  const choice = useVariant('reader', readers);
  const three = use3D(choice);
  const { Component } = readers[three || choice !== '3d' ? choice : '2d'];
  const Loaded = three ? reader3d.scene : null;
  if (Loaded) return <Loaded {...props} flight={props.flight} />;
  return <Component {...props} flight={three ? props.flight : undefined} />;
};
