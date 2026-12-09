'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

import { duration, ease } from 'lib/lab/tokens';

import { coverUrl } from '../../lib/cover';
import type { Issue } from '../../lib/data';
import { pageUrl } from '../../lib/read';

import { pageLabel } from './pages';

const EASE = ease.enter;

/**
 * Every leaf as a 200px thumbnail, loaded lazily, on 'g', labelled with its
 * printed page where the offset is known; a click jumps to its spread.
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
  const list = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const first = current[0] ?? 0;
  /** The page Tab returns to: the one the arrows last reached. */
  const last = useRef(first);
  const at = (leaf: number) =>
    list.current?.querySelector<HTMLElement>('[data-leaf="' + leaf + '"]');
  useEffect(() => {
    const el = at(first);
    el?.scrollIntoView({ block: 'center' });
    el?.focus({ preventScroll: true });
  }, [first]);
  const aspect = issue.pageAspect ?? issue.a;

  /** Roving focus: arrows by one page or one row, Home/End to the ends; Tab stays inside. */
  const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'g') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      const inList = list.current?.contains(document.activeElement) ?? false;
      if (inList)
        section.current
          ?.querySelector<HTMLElement>('[data-grid-close]')
          ?.focus();
      else at(last.current)?.focus({ preventScroll: true });
      return;
    }
    const from = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-leaf]',
    );
    if (!from || !list.current) return;
    const leaf = Number(from.dataset.leaf);
    const top = from.offsetTop;
    const cols = [...list.current.children].filter(
      (el) => (el as HTMLElement).offsetTop === top,
    ).length;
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
    last.current = Math.max(0, Math.min(leaves - 1, to));
    const el = at(last.current);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <motion.section
      ref={section}
      aria-label="Pages"
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-10 flex flex-col bg-(--ds-paper)"
      custom={instant}
      variants={{
        hidden: (skip: boolean) => ({
          opacity: 0,
          y: reduced ? 0 : 8,
          transition: { duration: skip ? 0 : duration.fade, ease: EASE },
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
        ref={list}
        className="grid flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-x-3 gap-y-4 overflow-y-auto overscroll-contain px-(--ds-gutter) pb-16 md:grid-cols-[repeat(auto-fill,minmax(112px,1fr))] md:gap-x-4"
      >
        {Array.from({ length: leaves }, (_, leaf) => {
          const on = current.includes(leaf);
          const label = pageLabel(issue, leaf);
          return (
            <button
              key={leaf}
              type="button"
              data-leaf={leaf}
              tabIndex={leaf === first ? 0 : -1}
              aria-current={on ? 'page' : undefined}
              aria-label={
                label === 'Cover'
                  ? 'Cover'
                  : label
                    ? 'Page ' + label
                    : 'Front matter, leaf ' + leaf
              }
              className="group text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ds-ink)"
              onClick={() => onJump(leaf)}
            >
              <Thumb
                src={
                  leaf === 0
                    ? coverUrl(issue.id, 192)
                    : pageUrl(issue.id, leaf, 200)
                }
                aspect={leaf === 0 ? issue.a : aspect}
                tint={leaf === 0 ? issue.c : undefined}
                label={label === 'Cover' ? label : (label ?? 'Front')}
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
                {label === 'Cover'
                  ? label
                  : (label?.padStart(3, '0') ?? 'Front')}
              </span>
            </button>
          );
        })}
      </div>
    </motion.section>
  );
};

/**
 * One thumbnail. An image already in the browser's cache shows at once;
 * one still streaming shows its page number on the paper and a slow
 * pulse, then fades in.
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
    if (img.current?.complete && img.current.naturalWidth > 0)
      setState('cached');
  }, []);
  const loading = state === 'loading';
  return (
    <span
      className="relative block overflow-hidden"
      style={{
        aspectRatio: String(aspect),
        backgroundColor: tint ?? 'var(--ds-stock)',
      }}
    >
      {loading ? (
        <span
          aria-hidden
          className="ds-label absolute inset-0 flex animate-pulse items-center justify-center text-(--ds-muted) motion-reduce:animate-none"
        >
          {label}
        </span>
      ) : null}
      {/* oxlint-disable-next-line nextjs/no-img-element */}
      <img
        ref={img}
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        onLoad={() => setState((now) => (now === 'cached' ? now : 'loaded'))}
        className={
          'relative block size-full object-cover group-hover:opacity-80 group-focus-visible:opacity-80' +
          (state === 'cached'
            ? ''
            : ' transition-opacity duration-(--ds-duration-fade) ease-out')
        }
        style={loading ? { opacity: 0 } : undefined}
      />
    </span>
  );
};
