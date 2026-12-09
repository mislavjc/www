import type { ReactNode } from 'react';

/**
 * The 3D reader's scene hands its tree here and the reader's canvas (gl.tsx)
 * renders it. Kept free of three.js so the page can import it without the 3D
 * bundle; the canvas itself only exists while a reader is open.
 */
let node: ReactNode = null;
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
  setNode: (next: ReactNode) => {
    if (next === node) return;
    node = next;
    emit();
  },
};
