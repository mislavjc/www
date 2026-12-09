'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

import { duration, ease } from 'lib/lab/tokens';

import { coverUrl } from '../../lib/cover';
import type { Issue } from '../../lib/data';
import { pageUrl } from '../../lib/read';

import { LOCAL } from './layers';
import { pageLabel } from './pages';

const EASE = ease.enter;

/** Gutter between tiles, CSS px: gap-x-3 / md:gap-x-4, gap-y-4. */
const GAP_Y = 16;
/** Room above the first row, so its focus ring (2px out) is not clipped. */
const PAD = 4;
/** Rows mounted beyond the visible ones, each way. */
const OVERSCAN = 2;

type Metrics = { width: number; height: number; top: number };

/**
 * Columns as repeat(auto-fill, minmax(88px or 112px, 1fr)) resolves them,
 * and the height of one row of tiles: the page box, its label, the gap.
 */
const columns = (width: number) => {
  const wide = window.innerWidth >= 768;
  const min = wide ? 112 : 88;
  const gap = wide ? 16 : 12;
  const cols = Math.max(1, Math.floor((width + gap) / (min + gap)));
  return { cols, gap, col: (width - gap * (cols - 1)) / cols };
};

/**
 * Every leaf as a 200px thumbnail, on 'g', labelled with its printed page
 * where the offset is known; a click jumps to its spread. Only the rows in
 * view, and two either side, are mounted: a long issue opens as fast as a
 * short one, and thumbnails scrolled past stop loading.
 * Opens like a modal: fade and an 8px rise on the page duration, out about
 * 30% faster. Toggled
 * from the keyboard it appears and goes instantly; the parent's
 * AnimatePresence custom carries that to the exit.
 */
export const PageGrid = ({
  issue,
  current,
  instant,
  onJump,
  onClose,
}: {
  issue: Issue;
  /** Leaves currently on screen, to mark in the grid. */
  current: number[];
  instant: boolean;
  onJump: (leaf: number) => void;
  onClose: () => void;
}) => {
  const reduced = useReducedMotion() ?? false;
  const leaves = issue.leaves ?? 1;
  const scroller = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const first = current[0] ?? 0;
  /** The page Tab returns to and the arrows move from. */
  const [active, setActive] = useState(first);
  const [m, setM] = useState<Metrics | null>(null);
  const aspect = issue.pageAspect ?? issue.a;
  /** Height of a tile's label row, measured once a tile is on screen. */
  const [labelH, setLabelH] = useState(24);

  const { cols, gap, col } = columns(m?.width ?? 0);
  const rowH = col / aspect + labelH + GAP_Y;
  const rows = Math.ceil(leaves / cols);
  const rowOf = (leaf: number) => Math.floor(leaf / cols);

  const measure = () => {
    const el = scroller.current;
    const box = inner.current;
    if (!el || !box) return null;
    const style = getComputedStyle(box);
    return {
      width:
        box.clientWidth -
        Number.parseFloat(style.paddingLeft) -
        Number.parseFloat(style.paddingRight),
      height: el.clientHeight,
      top: el.scrollTop,
    };
  };

  /** Open centred on the current page, before the first paint. */
  useLayoutEffect(() => {
    const el = scroller.current;
    const next = measure();
    if (!el || !next) return;
    const c = columns(next.width);
    const h = c.col / aspect + labelH + GAP_Y;
    if (inner.current)
      inner.current.style.height =
        PAD + Math.ceil(leaves / c.cols) * h - GAP_Y + 64 + 'px';
    el.scrollTop = Math.max(
      0,
      PAD + Math.floor(first / c.cols) * h - next.height / 2 + h / 2,
    );
    setM({ ...next, top: el.scrollTop });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let frame = 0;
    const sync = () => {
      frame = 0;
      const next = measure();
      if (!next) return;
      setM((now) =>
        now &&
        now.width === next.width &&
        now.height === next.height &&
        Math.abs(now.top - next.top) < 1
          ? now
          : next,
      );
    };
    const later = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    el.addEventListener('scroll', later, { passive: true });
    const resize = new ResizeObserver(later);
    resize.observe(el);
    return () => {
      el.removeEventListener('scroll', later);
      resize.disconnect();
      cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The label's real height, once a tile is on screen. */
  useLayoutEffect(() => {
    const tile = inner.current?.querySelector<HTMLElement>('[data-leaf]');
    const img = tile?.firstElementChild as HTMLElement | null;
    if (!tile || !img) return;
    const real = tile.offsetHeight - img.offsetHeight;
    if (Math.abs(real - labelH) > 0.5) setLabelH(real);
  }, [m, labelH]);

  const at = (leaf: number) =>
    inner.current?.querySelector<HTMLElement>('[data-leaf="' + leaf + '"]');
  /** Focus a page, scrolling its row in first when it is not mounted. */
  const [focusing, setFocusing] = useState<number | null>(first);
  useEffect(() => {
    if (focusing === null || !m) return;
    const el = at(focusing);
    if (!el) return;
    el.focus({ preventScroll: true });
    setFocusing(null);
  }, [focusing, m]);
  const go = (leaf: number) => {
    const el = scroller.current;
    const to = Math.max(0, Math.min(leaves - 1, leaf));
    setActive(to);
    if (el && m) {
      const top = PAD + rowOf(to) * rowH;
      if (top < el.scrollTop) el.scrollTop = top;
      else if (top + rowH > el.scrollTop + m.height)
        el.scrollTop = top + rowH - m.height;
      setM({ ...m, top: el.scrollTop });
    }
    setFocusing(to);
  };

  /** Roving focus: arrows by one page or one row, Home/End to the ends; Tab stays inside. */
  const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'g') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      const inList = inner.current?.contains(document.activeElement) ?? false;
      if (inList)
        section.current
          ?.querySelector<HTMLElement>('[data-grid-close]')
          ?.focus();
      else go(active);
      return;
    }
    const from = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-leaf]',
    );
    if (!from) return;
    const leaf = Number(from.dataset.leaf);
    const moves: Record<string, number> = {
      ArrowRight: leaf + 1,
      ArrowLeft: leaf - 1,
      ArrowDown: leaf + cols,
      ArrowUp: leaf - cols,
      Home: 0,
      End: leaves - 1,
    };
    const to = moves[event.key];
    if (to === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    go(to);
  };

  const top = m?.top ?? 0;
  const height = m?.height ?? 0;
  const from = m ? Math.max(0, Math.floor((top - PAD) / rowH) - OVERSCAN) : 0;
  const to = m
    ? Math.min(rows - 1, Math.ceil((top + height) / rowH) + OVERSCAN)
    : -1;
  const shown: number[] = [];
  for (let r = from; r <= to; r++) shown.push(r);

  return (
    <motion.section
      ref={section}
      aria-label="Pages"
      onKeyDown={onKeyDown}
      className="fixed inset-0 flex flex-col bg-(--ds-paper)"
      style={{ zIndex: LOCAL }}
      custom={instant}
      variants={{
        hidden: (skip: boolean) => ({
          opacity: 0,
          y: reduced ? 0 : 8,
          transition: {
            duration: skip ? 0 : reduced ? 0.12 : duration.fade,
            ease: EASE,
          },
        }),
        shown: {
          opacity: 1,
          y: 0,
          transition: {
            duration: instant ? 0 : reduced ? duration.press : duration.move,
            ease: EASE,
          },
        },
      }}
      initial={instant ? false : 'hidden'}
      animate="shown"
      exit="hidden"
    >
      <div className="ds-label flex items-baseline justify-between px-(--ds-gutter) py-4">
        <span>
          Pages <span className="text-(--ds-muted)">· {leaves}</span>
        </span>
        <button
          type="button"
          className="ds-link ds-label bi-hit"
          data-grid-close
          onClick={onClose}
        >
          Close (g)
        </button>
      </div>
      <div
        ref={scroller}
        data-grid-scroll
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div
          ref={inner}
          className="relative px-(--ds-gutter) pb-16"
          style={{ height: m ? PAD + rows * rowH - GAP_Y + 64 : undefined }}
        >
          {shown.map((r) => (
            <div
              key={r}
              className="absolute inset-x-(--ds-gutter) grid"
              style={{
                top: PAD + r * rowH,
                gridTemplateColumns: 'repeat(' + cols + ', minmax(0, 1fr))',
                columnGap: gap,
              }}
            >
              {Array.from(
                { length: Math.min(cols, leaves - r * cols) },
                (_, i) => {
                  const leaf = r * cols + i;
                  const on = current.includes(leaf);
                  const text = pageLabel(issue, leaf);
                  return (
                    <button
                      key={leaf}
                      type="button"
                      data-leaf={leaf}
                      tabIndex={leaf === active ? 0 : -1}
                      aria-current={on ? 'page' : undefined}
                      aria-label={
                        text === 'Cover'
                          ? 'Cover'
                          : text
                            ? 'Page ' + text
                            : 'Front matter, leaf ' + leaf
                      }
                      className="group text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ds-ink)"
                      onFocus={() => setActive(leaf)}
                      onClick={() => onJump(leaf)}
                    >
                      <Thumb
                        src={
                          leaf === 0
                            ? coverUrl(issue.id, 192)
                            : pageUrl(issue.id, leaf, 200)
                        }
                        aspect={aspect}
                        tint={leaf === 0 ? issue.c : undefined}
                        label={text === 'Cover' ? text : (text ?? 'Front')}
                      />
                      <span
                        aria-hidden
                        className={
                          'ds-label mt-2 block ' +
                          (on
                            ? 'text-(--ds-ink) underline underline-offset-4'
                            : 'text-(--ds-muted) group-hover:text-(--ds-ink)')
                        }
                      >
                        {text === 'Cover'
                          ? text
                          : (text?.padStart(3, '0') ?? 'Front')}
                      </span>
                    </button>
                  );
                },
              )}
            </div>
          ))}
        </div>
      </div>
    </motion.section>
  );
};

/**
 * One thumbnail. An image already in the browser's cache shows at once;
 * one still streaming shows its page number on the paper, then fades in.
 * Unmounted before it loads (scrolled past), its request is dropped.
 */
const Thumb = ({
  src,
  aspect,
  tint,
  label,
}: {
  src: string;
  aspect: number;
  tint?: string;
  label: string;
}) => {
  const [state, setState] = useState<'cached' | 'loading' | 'loaded'>(
    'loading',
  );
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth > 0) setState('cached');
    return () => {
      if (el && !el.complete) el.removeAttribute('src');
    };
  }, []);
  const loading = state === 'loading';
  return (
    <span
      className="relative block overflow-hidden transition-opacity duration-(--ds-duration-press) ease-out group-hover:opacity-80 group-focus-visible:opacity-80"
      style={{
        aspectRatio: String(aspect),
        backgroundColor: tint ?? 'var(--ds-stock)',
      }}
    >
      {loading ? (
        <span
          aria-hidden
          className="ds-label absolute inset-0 flex items-center justify-center text-(--ds-muted)"
        >
          {label}
        </span>
      ) : null}
      {/* oxlint-disable-next-line nextjs/no-img-element */}
      <img
        ref={img}
        src={src}
        alt=""
        decoding="async"
        draggable={false}
        onLoad={() => setState((now) => (now === 'cached' ? now : 'loaded'))}
        className={
          'relative block size-full object-cover' +
          (state === 'cached'
            ? ''
            : ' transition-opacity duration-(--ds-duration-fade) ease-out')
        }
        style={loading ? { opacity: 0 } : undefined}
      />
    </span>
  );
};
