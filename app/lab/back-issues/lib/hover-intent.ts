/** How long a mouse rests on a target before it counts as intent. */
const DWELL = 100;
/** Pointer events this soon after a scroll come from content moving under a resting mouse. */
const SCROLL_QUIET = 150;

/**
 * Calls `fire` once a mouse has rested on a target for DWELL ms. Leaving the
 * target clears the timer, and nothing fires while the page scrolls under
 * the pointer. Touch and pen go through pointerdown instead.
 */
export const hoverIntent = (
  root: Document | HTMLElement,
  pick: (target: EventTarget | null) => Element | null,
  fire: (el: Element) => void,
) => {
  const state = { timer: 0, current: null as Element | null, scrolled: 0 };
  const clear = () => {
    window.clearTimeout(state.timer);
    state.current = null;
  };
  const onScroll = () => {
    state.scrolled = performance.now();
    clear();
  };
  const onOver = (event: Event) => {
    if ((event as PointerEvent).pointerType !== 'mouse') return;
    const el = pick(event.target);
    if (!el || el === state.current) return;
    clear();
    if (performance.now() - state.scrolled < SCROLL_QUIET) return;
    state.current = el;
    state.timer = window.setTimeout(() => {
      if (state.current === el) fire(el);
    }, DWELL);
  };
  const onOut = (event: Event) => {
    const el = state.current;
    const to = (event as PointerEvent).relatedTarget;
    if (el && !(to instanceof Node && el.contains(to))) clear();
  };
  root.addEventListener('pointerover', onOver, true);
  root.addEventListener('pointerout', onOut, true);
  window.addEventListener('scroll', onScroll, { capture: true, passive: true });
  return () => {
    clear();
    root.removeEventListener('pointerover', onOver, true);
    root.removeEventListener('pointerout', onOut, true);
    window.removeEventListener('scroll', onScroll, { capture: true });
  };
};
