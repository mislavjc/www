/**
 * The lab tokens as values, for code that cannot read CSS custom properties:
 * canvas, three.js materials, troika text and Motion transitions. DOM code
 * uses the CSS variables in tokens.css instead. tests/lab-tokens.test.ts
 * fails when a value here and its --ds-* twin disagree.
 */

export const color = {
  paper: 'oklch(1 0 0)',
  ink: 'oklch(0.145 0 0)',
  surface: 'oklch(0.965 0 0)',
  rule: 'oklch(0.922 0 0)',
  muted: 'oklch(0.48 0 0)',
  faint: 'oklch(0.62 0 0)',
  mutedOnInk: 'oklch(0.8 0 0)',
  stock: 'oklch(0.959 0.01 87.5)',
  stockEdge: 'oklch(0.91 0.017 88)',
} as const;

/**
 * Hex twins for APIs that only parse sRGB hex (three.js Color, canvas in
 * older Safari, OG images).
 */
export const hex = {
  paper: '#ffffff',
  ink: '#0a0a0a',
  surface: '#f3f3f3',
  rule: '#e5e5e5',
  muted: '#5d5d5d',
  faint: '#868686',
  mutedOnInk: '#bebebe',
  stock: '#f4f1ea',
  stockEdge: '#e6e1d5',
} as const;

export const weight = { regular: 400, medium: 450, strong: 600 } as const;

/** Display and title steps in px at a viewport width (both are fixed now; the function form keeps callers stable). */
const fluid =
  (min: number, base: number, vw: number, max: number) => (width: number) =>
    Math.round(Math.min(max, Math.max(min, base + (width * vw) / 100)));

export const type = {
  display: {
    size: fluid(28, 28, 0, 28),
    leading: 1.1,
    tracking: -0.025,
  },
  title: {
    size: fluid(18, 18, 0, 18),
    leading: 1.3,
    tracking: -0.01,
  },
  body: { size: 14, leading: 1.5, tracking: 0 },
  label: { size: 11, leading: 1.455, tracking: 0.08 },
  num: { size: 11, leading: 1.455, tracking: 0 },
} as const;

export const space = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  6: 24,
  8: 32,
  12: 48,
  16: 64,
  24: 96,
  32: 128,
} as const;

export const radius = { object: 2, card: 12, panel: 24 } as const;

export const ease = {
  enter: [0.32, 0.72, 0, 1],
  move: [0.645, 0.045, 0.355, 1],
} as const;

/** Seconds, because Motion takes seconds. tokens.css holds the same values in ms. */
export const duration = {
  press: 0.15,
  fade: 0.2,
  move: 0.3,
  page: 0.4,
  reveal: 0.48,
} as const;

/**
 * Motion springs. All critically damped: bounce 0 so heavy things settle
 * without wobbling. snap follows a pointer, move carries an element to a new
 * place, slab moves something large and heavy (a wall, a magazine, a deck).
 */
export const spring = {
  snap: { type: 'spring', visualDuration: 0.25, bounce: 0 },
  move: { type: 'spring', visualDuration: 0.45, bounce: 0 },
  slab: { type: 'spring', visualDuration: 0.6, bounce: 0 },
} as const;
