'use client';

import { createElement, useState, type ComponentType } from 'react';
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

const loadScene = () => import('./scene');
const LazyScene = dynamic(loadScene, { ssr: false });
const loaded: { Scene?: ComponentType<ReaderProps> } = {};

/**
 * Fetches the 3D reader's chunk ahead of the first open, so the scene mounts
 * straight away instead of through a Suspense fallback and its reveal delay.
 */
export const preloadScene = () =>
  loadScene().then(
    (module) => {
      loaded.Scene = module.default;
    },
    () => {},
  );

const Scene3D = (props: ReaderProps) => {
  const [Scene] = useState(() => loaded.Scene ?? LazyScene);
  return createElement(Scene, props);
};

/** Readers load on first open, so three.js stays out of the page bundle. */
export const readers: VariantMap<ReaderProps> = {
  '3d': {
    label: 'three.js page flip',
    Component: Scene3D,
  },
  '2d': {
    label: 'Quiet 2D',
    Component: dynamic(() => import('./flat'), { ssr: false }),
  },
};
