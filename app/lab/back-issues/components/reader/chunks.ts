import type { ComponentType } from 'react';

import type { ReaderProps } from './types';

/**
 * The 3D reader's code, kept once loaded. A lazy component suspends on its
 * first render even when its chunk is already in memory and then commits a
 * render later, so the issue page renders these directly when they are here
 * and the reader mounts in the same commit as the landing.
 */
export const reader3d: {
  gl: ComponentType | null;
  scene: ComponentType<ReaderProps> | null;
} = { gl: null, scene: null };

let loading: Promise<void> | null = null;

/**
 * Loads the 3D reader's code: on hover or focus of a readable issue, or on a
 * cold click once the morph is running.
 */
export const loadReader3d = () => {
  loading ??= Promise.all([import('./gl'), import('./scene')]).then(
    ([gl, scene]) => {
      reader3d.gl = gl.default;
      reader3d.scene = scene.default;
    },
  );
  return loading;
};
