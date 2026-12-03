import type { OpenRequest } from './context';

export type Source = {
  /** Current screen rect of the clicked cover or spine, re-read on close. */
  rect: () => DOMRect | undefined;
  /** Hide the original while its 3D or flying twin is on screen. */
  hide: (hidden: boolean) => void;
  /** The clicked cover image, already decoded, when the click was on one. */
  image: () => string | undefined;
  /** The clicked element, when it is still on the page. */
  element: () => HTMLElement | undefined;
  /** A stand-in to build over a source that has no element. */
  stand?: () => HTMLElement | undefined;
};

const inside = (r: DOMRect, outer: DOMRect) =>
  r.width > 0 &&
  r.left >= outer.left - 1 &&
  r.right <= outer.right + 1 &&
  r.top >= outer.top - 1 &&
  r.bottom <= outer.bottom + 1;

/**
 * open() hands over the rect of the clicked button, which for covers may
 * include a caption. Look up the image inside it so the flight starts on the
 * cover itself, and keep the element so the return trip finds it again.
 */
export const findSource = (request: OpenRequest): Source => {
  const from = request.from;
  let element: HTMLElement | null = null;
  if (from && typeof document !== 'undefined') {
    const x = from.left + from.width / 2;
    const y =
      from.top + Math.min(from.height / 2, Math.max(8, from.height * 0.3));
    for (const el of document.elementsFromPoint(x, y)) {
      if (!(el instanceof HTMLElement)) continue;
      if (el.closest('[data-reader-overlay]')) continue;
      const r = el.getBoundingClientRect();
      if (!inside(r, from)) continue;
      if (
        request.source === 'cover'
          ? el.tagName === 'IMG'
          : el.tagName === 'BUTTON'
      ) {
        element = el;
        break;
      }
    }
  }
  /**
   * A spine in a strip that widens around the hover (the spines hero) is
   * wider than its slot when clicked. Start from the slot instead: the strip's
   * full width shared by its spines.
   */
  const natural = (r: DOMRect) => {
    const strip = element?.parentElement;
    if (request.source !== 'spine' || !strip) return r;
    const buttons = [...strip.children].every((c) => c.tagName === 'BUTTON');
    if (!buttons) return r;
    const slot = strip.scrollWidth / strip.childElementCount;
    if (!(slot > 0) || r.width <= slot * 1.25) return r;
    return new DOMRect(r.left + (r.width - slot) / 2, r.top, slot, r.height);
  };
  const fit = (r: DOMRect) => {
    if (request.source === 'spine') return natural(r);
    if (element?.tagName === 'IMG') return r;
    const a = request.issue.a;
    const h = Math.min(r.height, r.width / a);
    return new DOMRect(r.left + (r.width - h * a) / 2, r.top, h * a, h);
  };
  return {
    rect: () => {
      const r = element?.isConnected ? element.getBoundingClientRect() : from;
      return r ? fit(r) : undefined;
    },
    hide: (hidden) => {
      if (element) element.style.visibility = hidden ? 'hidden' : '';
    },
    image: () =>
      element instanceof HTMLImageElement && element.complete
        ? element.currentSrc || element.src
        : undefined,
    element: () => (element?.isConnected ? element : undefined),
    stand: request.stand,
  };
};
