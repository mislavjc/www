import type { OpenRequest } from './context';

export type Source = {
  /** Current screen rect of the clicked cover or spine, re-read on close. */
  rect: () => DOMRect | undefined;
  /** Hide the original while its 3D or flying twin is on screen. */
  hide: (hidden: boolean) => void;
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
  const fit = (r: DOMRect) => {
    if (request.source !== 'cover' || element?.tagName === 'IMG') return r;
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
  };
};
