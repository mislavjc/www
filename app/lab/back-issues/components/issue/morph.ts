import type { Issue } from '../../lib/data';
import type { Source } from '../reader/source';

/**
 * The cover's shared-element name. Exactly one element carries it at a time:
 * the clicked cover or spine while the issue opens, the issue page's cover
 * while it is open, and the clicked element again on the way back. So there
 * are never duplicate names and never more than one extra snapshot.
 */
export const COVER = 'bi-cover';

type Marked = { element: HTMLElement; ghost: boolean };
let marked: Marked | null = null;

/**
 * A stand-in for a source the page has no element for, such as one slice of
 * the hero wordmark: a fixed box over the slice, in its spine colour, so the
 * old snapshot has something to morph from.
 */
const ghost = (rect: DOMRect, issue: Issue) => {
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  Object.assign(box.style, {
    position: 'fixed',
    left: rect.left + 'px',
    top: rect.top + 'px',
    width: rect.width + 'px',
    height: rect.height + 'px',
    backgroundColor: issue.s,
    pointerEvents: 'none',
    zIndex: '1',
  });
  document.body.append(box);
  return box;
};

/** Give the clicked element (or a stand-in over its rect) the cover's name. */
export const markSource = (source: Source, issue: Issue) => {
  clearSource();
  const element = source.element();
  const stand = element ? undefined : source.stand?.();
  const rect = source.rect();
  if (element) {
    marked = { element, ghost: false };
  } else if (stand) {
    marked = { element: stand, ghost: true };
  } else if (rect && rect.width > 0) {
    marked = { element: ghost(rect, issue), ghost: true };
  }
  if (marked) marked.element.style.viewTransitionName = COVER;
};

export const clearSource = () => {
  if (!marked) return;
  if (marked.ghost) marked.element.remove();
  else marked.element.style.viewTransitionName = '';
  marked = null;
};
