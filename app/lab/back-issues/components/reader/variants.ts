'use client';

import dynamic from 'next/dynamic';

import type { VariantMap } from '../../lib/variants';

import type { ReaderProps } from './types';

/** Readers load when an issue's reader is entered, so three.js stays out of the page. */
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
