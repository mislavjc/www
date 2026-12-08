import { hex, type } from 'lib/lab/tokens';

/**
 * The old Back Issues token names, now read from the lab tokens, for the
 * reader's canvas and three.js code until it imports lib/lab/tokens itself.
 */
export const INK = hex.ink;
export const PAPER = hex.paper;
export const SURFACE = hex.surface;
export const MUTED = hex.muted;
export const MUTED_DARK = hex.mutedOnInk;

export const displaySize = type.display.size;
export const titleSize = type.title.size;
export const DISPLAY_TRACKING = type.display.tracking;
export const DISPLAY_LEADING = type.display.leading;

/** Geist SemiBold for troika text in the 3D reader, until the reader moves to Allo. */
export const GEIST = '/lab/back-issues/fonts/Geist-SemiBold.ttf';
