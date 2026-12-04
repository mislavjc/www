/**
 * The values from tokens.css that canvas and three.js need as literals.
 * Keep them in step with tokens.css.
 */
export const INK = '#0a0a0a';
export const PAPER = '#ffffff';
export const SURFACE = '#f3f3f3';
export const MUTED = '#737373';
/** Labels on ink: 5.7:1, where MUTED only reaches 4.2:1. */
export const MUTED_DARK = '#8a8a8a';

/** The display and title steps at a viewport width, as tokens.css clamps them. */
export const displaySize = (vw: number) =>
  Math.round(Math.min(128, Math.max(48, vw * 0.08)));
export const titleSize = (vw: number) =>
  Math.round(Math.min(48, Math.max(28, vw * 0.034)));

export const DISPLAY_TRACKING = -0.05;
export const DISPLAY_LEADING = 0.9;

/** Geist SemiBold, the display weight, for troika text. */
export const GEIST = '/lab/back-issues/fonts/Geist-SemiBold.ttf';
