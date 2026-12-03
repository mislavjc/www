import type { ReactNode } from 'react';

import type { Issue } from '../../lib/data';

/**
 * The 3D reader draws into one WebGL canvas that outlives every open: the
 * scene hands its tree here and the persistent canvas (gl.tsx) renders it.
 * Kept free of three.js so the page can import it without the 3D bundle.
 */
let node: ReactNode = null;
let warm = false;
/** The 3D reader is the one that will open (not phones or reduced motion). */
let enabled = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export const glStore = {
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  node: () => node,
  warm: () => warm,
  setNode: (next: ReactNode) => {
    if (next === node) return;
    node = next;
    emit();
  },
  /** Mount the canvas: loads three.js, creates the context, compiles shaders. */
  enable: (on: boolean) => {
    enabled = on;
  },
  warmUp: () => {
    if (warm || !enabled) return;
    warm = true;
    emit();
  },
};

let pending: { id: string; timer: number } | null = null;

/**
 * Hover, focus or pointer-down on an issue: decode its cover and first spread
 * and put them on the GPU before the flight starts. Debounced so sweeping
 * across a shelf only fetches where the pointer rests.
 */
export const preloadIssue = (issue: Issue, delay = 180) => {
  if (!enabled) return;
  if (pending?.id === issue.id && delay > 0) return;
  if (pending) window.clearTimeout(pending.timer);
  const run = () => {
    pending = null;
    glStore.warmUp();
    void import('./gl').then((gl) => gl.preload(issue));
  };
  if (delay <= 0) {
    run();
    return;
  }
  pending = { id: issue.id, timer: window.setTimeout(run, delay) };
};
