'use client';

import { useEffect, useRef } from 'react';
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
  const first = current[0] ?? 0;
  useEffect(() => {
    list.current
      ?.querySelector<HTMLElement>('[data-leaf="' + first + '"]')
      ?.scrollIntoView({ block: 'center' });
  }, [first]);
  const aspect = issue.pageAspect ?? issue.a;
  return (
    <motion.section
      aria-label="Pages"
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
              aria-current={on}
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
              {/* oxlint-disable-next-line nextjs/no-img-element */}
              <img
                src={
                  leaf === 0
                    ? coverUrl(issue.id, 192)
                    : pageUrl(issue.id, leaf, 200)
                }
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                className="block w-full object-cover transition-opacity duration-(--ds-duration-press) ease-out group-hover:opacity-80 group-focus-visible:opacity-80"
                style={{
                  aspectRatio: String(leaf === 0 ? issue.a : aspect),
                  backgroundColor: leaf === 0 ? issue.c : 'var(--ds-stock)',
                }}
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
