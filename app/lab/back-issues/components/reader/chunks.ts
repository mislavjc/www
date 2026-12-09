import type { ComponentType } from 'react';

import type { Issue } from '../../lib/data';

import type { ReaderProps } from './types';

/**
 * The paper reader's code, kept once loaded. A lazy component suspends on its
 * first render even when its chunk is already in memory, so the host renders
 * these directly once they are here and the reader mounts in one commit.
 */
export const reader3d: {
  gl: ComponentType | null;
  scene: ComponentType<ReaderProps> | null;
  /** Fetch and decode an issue's cover and first spread as textures. */
  preload: ((issue: Issue) => void) | null;
} = { gl: null, scene: null, preload: null };

let loading: Promise<void> | null = null;

/**
 * Loads the reader's code: when a readable issue page settles, or on the
 * "Read the issue" press at the latest.
 */
export const loadReader3d = () => {
  loading ??= Promise.all([import('./gl'), import('./scene')]).then(
    ([gl, scene]) => {
      reader3d.gl = gl.default;
      reader3d.preload = gl.preload;
      reader3d.scene = scene.default;
    },
  );
  return loading;
};
