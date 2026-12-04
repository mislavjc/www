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
/** The source of the issue on screen, for its page and the morph back. */
let opened: {
  source: Source;
  issue: Issue;
  /** What had focus when the issue opened, for sources with no element. */
  trigger: Element | null;
} | null = null;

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
  opened = {
    source,
    issue,
    trigger: opened?.issue === issue ? opened.trigger : document.activeElement,
  };
  const element = source.element();
  const stand = element ? undefined : source.stand?.();
  if (element) {
    marked = { element, ghost: false };
  } else if (stand) {
    marked = { element: stand, ghost: true };
  } else {
    const rect = source.rect();
    if (rect && rect.width > 0)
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

/** The source an issue was opened from, if this page opened it. */
export const sourceFor = (id: string) =>
  opened?.issue.id === id ? opened.source : undefined;

/**
 * On the way back: the clicked element takes the name again so the cover
 * lands on it, lets go once the transition is over, and gets focus back.
 */
export const returnToSource = () => {
  if (!opened) return;
  markSource(opened.source, opened.issue);
  const token = marked;
  const trigger = opened.trigger;
  opened = null;
  const element = token?.ghost ? undefined : token?.element;
  afterTransition(() => {
    delete document.documentElement.dataset.biIssue;
    if (marked === token) clearSource();
    const target =
      element?.closest<HTMLElement>('button, a, [tabindex]') ??
      (trigger instanceof HTMLElement && trigger.isConnected
        ? trigger
        : undefined);
    target?.focus({ preventScroll: true });
  });
};

/**
 * Runs once the view transition on screen has played out, or at once when
 * none is running. React flushes effects before the transition's first
 * frame, so anything heavy (hiding the page, mounting WebGL) waits for this.
 */
export const afterTransition = (run: () => void) => {
  const state = { cancelled: false, frame: 0 };
  const finish = (done: Promise<unknown>) =>
    void done.then(
      () => !state.cancelled && run(),
      () => !state.cancelled && run(),
    );
  const active = (
    document as Document & {
      activeViewTransition?: { finished: Promise<void> } | null;
    }
  ).activeViewTransition;
  if (active) finish(active.finished);
  else
    state.frame = requestAnimationFrame(() => {
      state.frame = requestAnimationFrame(() =>
        finish(
          Promise.allSettled(
            document
              .getAnimations()
              .filter((animation) =>
                (
                  animation.effect as KeyframeEffect | null
                )?.pseudoElement?.startsWith('::view-transition'),
              )
              .map((animation) => animation.finished),
          ),
        ),
      );
    });
  return () => {
    state.cancelled = true;
    cancelAnimationFrame(state.frame);
  };
};

/**
 * Back from an issue. React flushes a transition started inside a popstate
 * event synchronously, without a view transition, so the cover would jump
 * home. This listener registers when the module loads, before the router's,
 * holds the event and replays it in a task of its own, outside the event: the
 * router's navigation then runs as an ordinary transition, and React plays
 * the cover's exit morph back onto the element it came from.
 */
const back = { on: false, replaying: false };

const onPop = (event: PopStateEvent) => {
  if (!back.on || back.replaying) return;
  event.stopImmediatePropagation();
  window.setTimeout(() => {
    back.replaying = true;
    window.dispatchEvent(new PopStateEvent('popstate', { state: event.state }));
    back.replaying = false;
  }, 0);
};

if (typeof window !== 'undefined') window.addEventListener('popstate', onPop);

/** Arms the morph back while an issue is open over a page. */
export const morphOnBack = () => {
  back.on = true;
  return () => {
    back.on = false;
  };
};
