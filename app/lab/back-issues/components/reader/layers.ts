/**
 * The stacking scale for what sits over the lab. The reader is three layers
 * (its paper backdrop, the WebGL canvas, its chrome); everything inside a
 * layer stacks locally, under isolation, with LOCAL.
 */
export const Z = {
  readerBackdrop: 120,
  readerCanvas: 121,
  readerChrome: 122,
} as const;

/** Inside an isolated layer: above its siblings. */
export const LOCAL = 1;
