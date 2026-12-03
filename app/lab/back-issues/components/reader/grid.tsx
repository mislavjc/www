'use client';

import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';

import { coverUrl, pageUrl, type Issue } from '../../lib/data';

const EASE = [0.32, 0.72, 0, 1] as const;

/**
 * Every leaf as a 200px thumbnail, loaded lazily, on 'g'. Leaves pair up as
 * they do in the reader (cover alone, then 1–2, 3–4 …); a click jumps there.
 * Opens like a modal: fade and an 8px rise in 220ms, out in 160ms. Toggled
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
      className="fixed inset-0 z-10 flex flex-col bg-(--bi-paper)"
      custom={instant}
      variants={{
        hidden: (skip: boolean) => ({
          opacity: 0,
          y: reduced ? 0 : 8,
          transition: { duration: skip ? 0 : 0.16, ease: EASE },
        }),
        shown: {
          opacity: 1,
          y: 0,
          transition: {
            duration: instant ? 0 : reduced ? 0.15 : 0.22,
            ease: EASE,
          },
        },
      }}
      initial={instant ? false : 'hidden'}
      animate="shown"
      exit="hidden"
    >
      <div className="bi-label flex items-baseline justify-between px-6 py-4 md:px-12">
        <span>
          Pages <span className="text-(--bi-muted)">· {leaves}</span>
        </span>
        <button type="button" className="bi-link bi-label" onClick={onClose}>
          Close (g)
        </button>
      </div>
      <div
        ref={list}
        className="grid flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-x-3 gap-y-4 overflow-y-auto overscroll-contain px-6 pb-16 md:grid-cols-[repeat(auto-fill,minmax(112px,1fr))] md:gap-x-4 md:px-12"
      >
        {Array.from({ length: leaves }, (_, leaf) => {
          const on = current.includes(leaf);
          return (
            <button
              key={leaf}
              type="button"
              data-leaf={leaf}
              aria-current={on}
              className="group text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--bi-ink)"
              onClick={() => onJump(leaf)}
            >
              {/* oxlint-disable-next-line nextjs/no-img-element */}
              <img
                src={
                  leaf === 0
                    ? coverUrl(issue.id, 192)
                    : pageUrl(issue.id, leaf, 200)
                }
                alt={'Page ' + (leaf + 1)}
                loading="lazy"
                decoding="async"
                draggable={false}
                className="block w-full object-cover transition-opacity duration-150 ease-out group-hover:opacity-80 group-focus-visible:opacity-80"
                style={{
                  aspectRatio: String(leaf === 0 ? issue.a : aspect),
                  backgroundColor: leaf === 0 ? issue.c : '#f4f1ea',
                }}
              />
              <span
                className={
                  'bi-label mt-2 block ' +
                  (on
                    ? 'text-(--bi-ink) underline underline-offset-[5px]'
                    : 'text-(--bi-muted) group-hover:text-(--bi-ink)')
                }
              >
                {leaf === 0 ? 'Cover' : String(leaf + 1).padStart(3, '0')}
              </span>
            </button>
          );
        })}
      </div>
    </motion.section>
  );
};
