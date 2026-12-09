import { coverUrl } from '../../lib/cover';
import { hoverIntent } from '../../lib/hover-intent';
import {
  CURVE,
  easing,
  fitBox,
  invert,
  MORPH,
  slowRate,
  spineBox,
  type Box,
} from '../../lib/morph';

import { parseIssuePath } from './paths';

/**
 * Morph (WWW-35): an issue opens over the page it was clicked on. One element
 * travels, the issue page's cover, FLIPped from the clicked thumb with a
 * transform; the page underneath fades out; the text follows the cover. The
 * close is the same motion reversed onto the thumb's current rect, and it
 * starts from wherever the open is, so a close mid-flight never snaps.
 *
 * Opening is a plain soft navigation (thumbs are links); the intercepted
 * route mounts the overlay, and openMorph runs before its first paint.
 * Esc and Close play the close, then go Back; the browser's Back plays the
 * same close on a copy of the overlay while the router unmounts the real one.
 */

const PAGE = easing(CURVE.page);
const COVER = easing(CURVE.cover);

type Source = { element: HTMLElement; spine: boolean };

type Session = {
  id: string;
  /** The thumb or spine the cover left, hidden while the issue is open. */
  source: Source | null;
  /** What to focus on the way back when the source has no focusable link. */
  trigger: HTMLElement | null;
  overlay: HTMLElement;
  page: HTMLElement[];
  anims: Animation[];
  closing: Promise<void> | null;
  mounted: number;
  /** A copy of the overlay left in its place when the router unmounts it. */
  ghost: HTMLElement | null;
};

let session: Session | null = null;

/** The last thumb or spine pressed, kept until its route mounts. */
let pressed: { id: string; source: Source; at: number } | null = null;

const reduced = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const box = (rect: DOMRect): Box => ({
  left: rect.left,
  top: rect.top,
  width: rect.width,
  height: rect.height,
});

/** The page under the overlay: its wrapper, or every other child of the root. */
const pageLayers = (overlay: HTMLElement) => {
  const page = document.querySelector<HTMLElement>('[data-bi-page]');
  if (page && !page.contains(overlay)) return [page];
  const root = overlay.closest('.bi-root') ?? overlay.parentElement;
  if (!root) return [];
  return [...root.children].filter(
    (el): el is HTMLElement =>
      el instanceof HTMLElement &&
      !el.contains(overlay) &&
      !el.hasAttribute('data-bi-layer'),
  );
};

const visible = (el: Element) => {
  const rect = el.getBoundingClientRect();
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom > 0 &&
    rect.top < window.innerHeight &&
    rect.right > 0 &&
    rect.left < window.innerWidth
  );
};

const escapeId = (id: string) =>
  typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id;

/** The element an issue's cover should leave from or land on, on the page. */
const findSource = (id: string, overlay: HTMLElement): Source | null => {
  const outside = (el: Element) => !overlay.contains(el);
  const pick = (selector: string) =>
    [...document.querySelectorAll<HTMLElement>(selector)].filter(outside);
  const thumbs = pick('[data-bi-thumb="' + escapeId(id) + '"]');
  const thumb = thumbs.find(visible) ?? thumbs[0];
  if (thumb) return { element: thumb, spine: false };
  const spines = pick('[data-bi-spine="' + escapeId(id) + '"]');
  const spine = spines.find(visible) ?? spines[0];
  return spine ? { element: spine, spine: true } : null;
};

const sourceBox = (source: Source, aspect: number) => {
  const target =
    source.element.querySelector<HTMLElement>('img, [data-bi-face]') ??
    source.element;
  const rect = box(target.getBoundingClientRect());
  return source.spine ? spineBox(rect, aspect) : fitBox(rect, aspect);
};

/** A box something can travel from or to: laid out, with an area. */
const sized = (b: Box) => b.width > 0 && b.height > 0;

/** The cover's laid-out box, without whatever transform it carries now. */
const layoutBox = (cover: HTMLElement) => {
  const transform = cover.style.transform;
  cover.style.transform = 'none';
  const rect = box(cover.getBoundingClientRect());
  cover.style.transform = transform;
  return rect;
};

/** Freeze every animation where it is, so the next one starts from there. */
const freeze = (anims: Animation[]) => {
  for (const anim of anims) {
    try {
      if (anim.playState !== 'idle') anim.commitStyles();
    } catch {}
    anim.cancel();
  }
};

/**
 * Everything in the overlay but the cover: the siblings of the cover and of
 * each of its ancestors, so the close fades every word whatever the view's
 * structure is.
 */
const aroundCover = (overlay: HTMLElement, cover: HTMLElement) => {
  const out: HTMLElement[] = [];
  let node: HTMLElement | null = cover;
  while (node && node !== overlay) {
    const parent: HTMLElement | null = node.parentElement;
    if (!parent) break;
    for (const sibling of parent.children)
      if (sibling !== node && sibling instanceof HTMLElement) out.push(sibling);
    node = parent;
  }
  return out;
};

const coverOf = (overlay: HTMLElement) =>
  overlay.querySelector<HTMLElement>('[data-bi-cover]');

const hide = (source: Source | null, hidden: boolean) => {
  if (source) source.element.style.visibility = hidden ? 'hidden' : '';
};

/** Where the pointer last was, so a close can land on a thumb it hovers. */
const pointer = { x: -1, y: -1 };
const trackPointer = (event: PointerEvent) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
};

/**
 * A close that ends under the pointer lands on the thumb as its hover shows
 * it, lifted 2px: the thumb holds that while the cover flies home and until
 * the pointer next moves, by when its real hover has returned, so nothing
 * hops. If the pointer has left, the thumb then settles like any hover out.
 */
const landing = (source: Source | null, on: boolean) => {
  const el = source?.element;
  if (!el?.hasAttribute('data-bi-thumb')) return;
  if (!on) {
    if (!el.style.translate) return;
    el.style.removeProperty('transition');
    const off = () => el.style.removeProperty('translate');
    window.addEventListener('pointermove', off, { once: true, passive: true });
    return;
  }
  if (
    !window.matchMedia(
      '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
    ).matches
  )
    return;
  const r = el.getBoundingClientRect();
  if (
    pointer.x < r.left ||
    pointer.x > r.right ||
    pointer.y < r.top ||
    pointer.y > r.bottom
  )
    return;
  el.style.transition = 'none';
  el.style.translate = '0 -2px';
};

/**
 * The page under an open issue, once it has faded out: skipped by rendering
 * at its own size (so the scroll position holds), inert, and not scrollable.
 * One read, then every write at once, so the page restyles a single time.
 */
const shelvePage = (page: HTMLElement[]) => {
  const sizes = page.map((layer) => layer.getBoundingClientRect());
  page.forEach((layer, i) => {
    layer.style.containIntrinsicSize =
      sizes[i].width + 'px ' + sizes[i].height + 'px';
    layer.style.contentVisibility = 'hidden';
    layer.inert = true;
  });
  document.documentElement.style.setProperty('overflow', 'hidden');
};

/** Undo shelvePage in one write, before the page fades back in. */
const unshelvePage = (page: HTMLElement[]) => {
  for (const layer of page) {
    layer.style.removeProperty('content-visibility');
    layer.style.removeProperty('contain-intrinsic-size');
    layer.inert = false;
  }
  document.documentElement.style.removeProperty('overflow');
};

const restorePage = (page: HTMLElement[]) => {
  for (const layer of page) {
    for (const anim of layer.getAnimations()) anim.cancel();
    layer.style.removeProperty('opacity');
  }
  unshelvePage(page);
};

/** Ends the session at once, with nothing animated: an unexpected unmount. */
const abort = () => {
  const current = session;
  if (!current) return;
  session = null;
  freeze(current.anims);
  current.ghost?.remove();
  hide(current.source, false);
  landing(current.source, false);
  restorePage(current.page);
};

/**
 * An open pressed while a close still plays: stop the close where it is
 * (the page keeps the opacity it had reached) so the new open's fade
 * carries on from there instead of snapping the page back first.
 */
const settle = (current: Session) => {
  session = null;
  freeze(current.anims);
  current.ghost?.remove();
  hide(current.source, false);
  landing(current.source, false);
};

/**
 * The overlay for issue `id` has mounted and laid out. Runs before its first
 * paint: an open plays the Morph, a switch from another open issue swaps in
 * place. Returns the cleanup for the overlay's unmount.
 */
export const openMorph = (id: string, overlay: HTMLElement) => {
  const existing = session;
  if (existing && !existing.closing) {
    switchTo(existing, id, overlay);
    return release(existing);
  }
  if (existing) settle(existing);

  const cover = coverOf(overlay);
  const heading = overlay.querySelector<HTMLElement>('[data-bi-heading]');
  const page = pageLayers(overlay);
  const fresh =
    pressed && pressed.id === id && performance.now() - pressed.at < 10_000
      ? pressed.source
      : null;
  pressed = null;
  const source =
    fresh && fresh.element.isConnected ? fresh : findSource(id, overlay);
  const trigger =
    document.activeElement instanceof HTMLElement &&
    document.activeElement !== document.body
      ? document.activeElement
      : null;

  const current: Session = {
    id,
    source,
    trigger,
    overlay,
    page,
    anims: [],
    closing: null,
    mounted: 1,
    ghost: null,
  };
  session = current;

  const cut = reduced() || !cover || !source;
  const track = (anim: Animation) => {
    anim.playbackRate = slowRate();
    current.anims.push(anim);
    return anim;
  };

  const fades = page.map((layer) =>
    track(
      layer.animate([{ opacity: layer.style.opacity || 1 }, { opacity: 0 }], {
        duration: cut ? MORPH.cut : MORPH.pageOut,
        easing: PAGE,
        fill: 'forwards',
      }),
    ),
  );
  if (fades.length)
    void Promise.all(fades.map((fade) => fade.finished)).then(
      () => {
        if (session === current && !current.closing) shelvePage(page);
      },
      () => {},
    );

  const blocks = [
    ...overlay.querySelectorAll<HTMLElement>('[data-bi-stagger]'),
  ].filter(visible);
  const land = () => {
    if (session !== current || current.closing) return;
    cover?.setAttribute('data-bi-landed', '');
    heading?.focus({ preventScroll: true });
  };

  if (cut) {
    for (const block of blocks)
      track(
        block.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: MORPH.cut,
          easing: 'ease-out',
          fill: 'backwards',
        }),
      );
    land();
    return release(current);
  }

  const to = layoutBox(cover);
  const from = sized(to) ? sourceBox(source, to.width / to.height) : to;
  if (!sized(to) || !sized(from)) {
    for (const block of blocks)
      track(
        block.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: MORPH.cut,
          easing: 'ease-out',
          fill: 'backwards',
        }),
      );
    land();
    return release(current);
  }
  const thumb = source.element.querySelector('img');
  if (thumb?.currentSrc)
    cover.style.backgroundImage = 'url("' + thumb.currentSrc + '")';
  hide(source, true);
  cover.style.transformOrigin = '0 0';
  const flight = track(
    cover.animate([{ transform: invert(from, to) }, { transform: 'none' }], {
      duration: MORPH.open,
      easing: COVER,
      fill: 'backwards',
    }),
  );
  const start = MORPH.open * MORPH.textAt;
  blocks.forEach((block, i) =>
    track(
      block.animate(
        [
          { opacity: 0, transform: 'translateY(' + MORPH.rise + 'px)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: MORPH.text,
          delay: start + Math.min(i, 3) * MORPH.stagger,
          easing: PAGE,
          fill: 'backwards',
        },
      ),
    ),
  );
  flight.finished.then(land, () => {});
  return release(current);
};

/** A different issue in the same overlay: nothing travels. */
const switchTo = (current: Session, id: string, overlay: HTMLElement) => {
  current.mounted++;
  current.ghost?.remove();
  current.ghost = null;
  current.overlay = overlay;
  if (current.id === id) return;
  current.id = id;
  hide(current.source, false);
  current.source = findSource(id, overlay);
  hide(current.source, true);
  coverOf(overlay)?.setAttribute('data-bi-landed', '');
};

/** An inert copy of the overlay, in its place, for the close to play on. */
const ghostOf = (live: HTMLElement) => {
  const ghost = live.cloneNode(true) as HTMLElement;
  ghost.removeAttribute('role');
  ghost.removeAttribute('aria-modal');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  live.after(ghost);
  ghost.scrollTop = live.scrollTop;
  return ghost;
};

/** Play the close on a copy of the overlay, then drop the copy. */
const closeOnGhost = (current: Session, ghost: HTMLElement) => {
  current.overlay = ghost;
  current.ghost = null;
  void closeMorph().then(() => ghost.remove());
};

/**
 * The overlay's cleanup. A switch remounts it in the same commit, and Esc or
 * Close have already played the close by the time it unmounts. Anything else
 * (the browser's Back, which the router takes first) leaves a copy in its
 * place and plays the close on that.
 */
const release = (current: Session) => () => {
  current.mounted--;
  if (session === current && !current.closing && current.overlay.isConnected) {
    freeze(current.anims);
    current.ghost?.remove();
    current.ghost = ghostOf(current.overlay);
  }
  window.setTimeout(() => {
    const ghost = current.ghost;
    if (session !== current || current.mounted > 0 || current.closing) {
      if (ghost && current.mounted > 0) ghost.remove();
      if (current.mounted > 0) current.ghost = null;
      return;
    }
    if (ghost?.isConnected) closeOnGhost(current, ghost);
    else abort();
  }, 50);
};

/** Close the open issue: text out, page back, cover home. Interruptible from any point of the open. */
export const closeMorph = () => {
  const current = session;
  if (!current) return Promise.resolve();
  if (current.closing) return current.closing;
  const { overlay, page } = current;
  const found = coverOf(overlay);
  const cover = found?.isConnected && sized(layoutBox(found)) ? found : null;
  freeze(current.anims);
  const cut = reduced() || !cover;

  unshelvePage(page);

  const anims: Animation[] = [];
  for (const layer of page) {
    const from = layer.style.opacity || '0';
    layer.style.removeProperty('opacity');
    anims.push(
      layer.animate([{ opacity: from }, { opacity: 1 }], {
        duration: cut ? MORPH.cut : MORPH.pageIn,
        easing: PAGE,
        fill: 'forwards',
      }),
    );
  }
  const around = cover
    ? aroundCover(overlay, cover)
    : [...(overlay.children as HTMLCollectionOf<HTMLElement>)];
  for (const el of around)
    anims.push(
      el.animate([{ opacity: 0 }], {
        duration: MORPH.textOut,
        easing: 'ease-out',
        fill: 'forwards',
      }),
    );

  let travel: Animation | null = null;
  const source = current.source?.element.isConnected
    ? current.source
    : findSource(current.id, overlay);
  if (!cut) landing(source, true);
  const to = cover ? layoutBox(cover) : null;
  const target =
    to && source?.element.isConnected
      ? sourceBox(source, to.width / to.height)
      : null;
  if (cover && to && !cut && target && sized(target)) {
    const from = cover.style.transform || 'none';
    cover.style.transformOrigin = '0 0';
    travel = cover.animate(
      [{ transform: from }, { transform: invert(target, to) }],
      { duration: MORPH.close, easing: COVER, fill: 'forwards' },
    );
    cover.style.removeProperty('transform');
  } else if (cover) {
    const from = cover.style.opacity || '1';
    cover.style.removeProperty('transform');
    travel = cover.animate([{ opacity: from }, { opacity: 0 }], {
      duration: MORPH.textOut,
      easing: 'ease-out',
      fill: 'forwards',
    });
  }
  current.anims = [...anims, ...(travel ? [travel] : [])];
  for (const anim of current.anims) anim.playbackRate = slowRate();

  const done = (travel ?? anims[0])?.finished ?? Promise.resolve();
  current.closing = done.then(
    () => finish(current, source),
    () => finish(current, source),
  );
  return current.closing;
};

/**
 * The page comes back visible a frame late when a reduced-motion stylesheet
 * gives every property a tiny transition (visibility included), and a hidden
 * link refuses focus: try again on the next frames until it takes.
 */
const focusBack = (el: HTMLElement, tries = 3) => {
  el.focus({ preventScroll: true });
  if (document.activeElement !== el && tries > 0 && el.isConnected)
    requestAnimationFrame(() => focusBack(el, tries - 1));
};

const finish = (current: Session, source: Source | null) => {
  if (session !== current) return;
  session = null;
  hide(current.source, false);
  hide(source, false);
  landing(source, false);
  for (const layer of current.page) layer.style.removeProperty('opacity');
  const focusable =
    source?.element.closest<HTMLElement>('a, button, [tabindex]') ??
    source?.element.querySelector<HTMLElement>('a, button, [tabindex]') ??
    (current.trigger?.isConnected ? current.trigger : null);
  if (focusable) focusBack(focusable);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      for (const layer of current.page)
        for (const anim of layer.getAnimations()) anim.cancel();
    }),
  );
};

/** An issue is open over a page (not mid-close). */
export const isOpen = () => Boolean(session && !session.closing);

/**
 * Esc and Close: the close plays on the live overlay, then Back hands the
 * URL to the router, which unmounts what is left of it.
 */
export const requestClose = () => {
  if (!session || session.closing) return;
  void closeMorph().then(() => window.history.back());
};

/** Hooks a reader may set, so Back while reading closes the reader first. */
export const morphHooks: { beforeClose: (() => void) | null } = {
  beforeClose: null,
};

/**
 * The browser's Back. The Morph's listeners mount once the page is idle, so
 * the router usually takes this popstate first and the overlay's cleanup
 * plays the close on a copy. If this runs first, the copy starts here.
 */
const onPop = () => {
  const current = session;
  if (!current || current.closing) return;
  if (parseIssuePath(window.location.pathname)) return;
  morphHooks.beforeClose?.();
  if (current.ghost || !current.overlay.isConnected) return;
  freeze(current.anims);
  const live = current.overlay;
  const ghost = ghostOf(live);
  live.style.visibility = 'hidden';
  closeOnGhost(current, ghost);
};

const warmed = new Set<string>();
/** Fetch the 600w cover into the HTTP cache, so the landing swap is the same pixels. */
const warm = (id: string) => {
  if (warmed.has(id)) return;
  warmed.add(id);
  const image = new Image();
  image.decoding = 'async';
  image.src = coverUrl(id, 600);
};

const thumbOf = (target: EventTarget | null) => {
  if (!(target instanceof Element)) return null;
  const el = target.closest<HTMLElement>('[data-bi-thumb], [data-bi-spine]');
  if (!el) return null;
  const spine = !el.hasAttribute('data-bi-thumb');
  const id = el.getAttribute(spine ? 'data-bi-spine' : 'data-bi-thumb');
  return id ? { id, source: { element: el, spine } } : null;
};

const thumbElement = (target: EventTarget | null) =>
  thumbOf(target)?.source.element ?? null;

const onIntent = (el: Element) => {
  const hit = thumbOf(el);
  if (hit) warm(hit.id);
};

const onFocus = (event: FocusEvent) => onIntent(event.target as Element);

const onPress = (event: Event) => {
  const hit = thumbOf(event.target);
  if (!hit) return;
  warm(hit.id);
  if (session && session.overlay.contains(hit.source.element)) return;
  pressed = { ...hit, at: performance.now() };
};

/**
 * A press on a source with no thumb attribute (an old shelf, a wordmark
 * slice): the page names the element it opened from.
 */
export const pressSource = (
  id: string,
  element: HTMLElement,
  spine = false,
) => {
  warm(id);
  pressed = { id, source: { element, spine }, at: performance.now() };
};

/** Installs the global listeners once. */
export const installMorph = () => {
  window.addEventListener('popstate', onPop, true);
  window.addEventListener('pointermove', trackPointer, { passive: true });
  const stopIntent = hoverIntent(document, thumbElement, onIntent);
  document.addEventListener('focusin', onFocus, true);
  document.addEventListener('pointerdown', onPress, true);
  document.addEventListener('click', onPress, true);
  return () => {
    window.removeEventListener('popstate', onPop, true);
    window.removeEventListener('pointermove', trackPointer);
    stopIntent();
    document.removeEventListener('focusin', onFocus, true);
    document.removeEventListener('pointerdown', onPress, true);
    document.removeEventListener('click', onPress, true);
  };
};
