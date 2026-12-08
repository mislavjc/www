/**
 * Morph: the cover-to-issue motion from WWW-35 (board QHY-1). These numbers
 * are the Back Issues fly-from-shelf exemption in DESIGN.md: the open is a
 * shared-element FLIP with its own curve, so it does not read from the
 * duration and ease tokens. Every Morph timing lives here and nowhere else.
 *
 * Milliseconds, because WAAPI takes milliseconds.
 */
export const MORPH = {
  /** Thumb press: scale .98 on :active, ease-out. */
  press: 150,
  pressScale: 0.98,
  /** The cover's FLIP from the thumb to the issue page. */
  open: 360,
  /** The index fading out under the cover. */
  pageOut: 220,
  /** Each text block: translateY + opacity. */
  text: 220,
  /** Text starts at this share of the cover's travel (about 145 milliseconds). */
  textAt: 0.4,
  /** Between text blocks. */
  stagger: 40,
  /** How far each text block rises. */
  rise: 6,
  /** Close: text out, index back, cover home. */
  textOut: 120,
  pageIn: 200,
  close: 270,
  /** Reduced motion and the reader's own fades. */
  cut: 150,
} as const;

/** The reader: the GL magazine's travel from the issue page's cover to the reading pose. */
export const READER = {
  /** Travel from the cover rect to the reading pose, seconds (frame loop). */
  travel: 0.36,
  /** The cover's hinge as the reader opens, seconds. The open takes 400 milliseconds at most. */
  hinge: 0.4,
  /** Backdrop and chrome fade, ms. */
  fade: 220,
} as const;

/** Bezier control points. */
export const CURVE = {
  /** The cover, both ways (out-quint). */
  cover: [0.23, 1, 0.32, 1],
  /** The index fading out and back, the text rising in (out-cubic). */
  page: [0.215, 0.61, 0.355, 1],
} as const;

type Points = readonly [number, number, number, number];

/** A WAAPI easing string for a set of control points. */
export const easing = (points: Points) =>
  ['cubic-bezier', '(', points.join(', '), ')'].join('');

/** The same curve as a function of t, for the WebGL frame loop. */
export const bezier = ([x1, y1, x2, y2]: Points) => {
  const at = (a: number, b: number, t: number) =>
    3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
};

export type Box = { left: number; top: number; width: number; height: number };

/**
 * The transform that puts an element laid out at `to` over `from`, for a
 * FLIP. The element's transform-origin must be its top left corner.
 */
export const invert = (from: Box, to: Box) => {
  const sx = from.width / to.width;
  const sy = from.height / to.height;
  return (
    'translate(' +
    (from.left - to.left) +
    'px, ' +
    (from.top - to.top) +
    'px) scale(' +
    sx +
    ', ' +
    sy +
    ')'
  );
};

/**
 * A spine is a sliver, never a cover: start from a cover-shaped box (the
 * issue's own aspect) at the spine's height, centred on it.
 */
export const spineBox = (spine: Box, aspect: number): Box => {
  const width = spine.height * aspect;
  return {
    left: spine.left + spine.width / 2 - width / 2,
    top: spine.top,
    width,
    height: spine.height,
  };
};

/**
 * The thumb's box, but in the destination's aspect: a thumb cropped to a
 * different ratio is matched on its height and centred, so the scale stays
 * uniform and the cover never stretches.
 */
export const fitBox = (thumb: Box, aspect: number): Box => {
  const width = thumb.height * aspect;
  if (Math.abs(width - thumb.width) < 1) return thumb;
  return {
    left: thumb.left + thumb.width / 2 - width / 2,
    top: thumb.top,
    width,
    height: thumb.height,
  };
};

/**
 * Dev only: `?slow=0.25` plays every Morph and reader animation at that rate,
 * for recordings and for checking the choreography by eye. Production
 * always runs at 1. For frame-exact captures pair it with the WWW-35 kit
 * (patched clock + CDP Animation.setPlaybackRate) instead.
 */
let slow: number | null = null;

export const slowRate = () => {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined')
    return 1;
  if (slow === null) {
    const rate = Number(
      new URLSearchParams(window.location.search).get('slow'),
    );
    slow = rate > 0 && rate <= 1 ? rate : 1;
  }
  return slow;
};
