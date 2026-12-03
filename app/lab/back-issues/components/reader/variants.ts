'use client';

import dynamic from 'next/dynamic';

import type { VariantMap } from '../../lib/variants';

import type { ReaderProps } from './types';

/** Fly-off choreographies; the curves live in choreography.ts under the same keys. */
export const flies = {
  a: { label: 'Slide out, turn, glide' },
  b: { label: 'Tip forward, arc, settle' },
  c: { label: 'Spin up, land like a record' },
  d: { label: 'S1: pull from the shelf, turn, land' },
} as const;

/** Readers load on first open, so three.js stays out of the page bundle. */
export const readers: VariantMap<ReaderProps> = {
  '3d': {
    label: 'three.js page flip',
    Component: dynamic(() => import('./scene'), { ssr: false }),
  },
  '2d': {
    label: 'Quiet 2D',
    Component: dynamic(() => import('./flat'), { ssr: false }),
  },
};
