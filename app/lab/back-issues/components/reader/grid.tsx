'use client';

import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';

import { coverUrl, pageUrl, type Issue } from '../../lib/data';

/**
 * Every leaf as a 200px thumbnail, loaded lazily, on 'g'. Leaves pair up as
 * they do in the reader (cover alone, then 1–2, 3–4 …); a click jumps there.
 */
export const PageGrid = ({
  issue,
  current,
  onJump,
  onClose,
}: {
  issue: Issue;
  /** Leaves currently on screen, to mark in the grid. */
  current: number[];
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
      className="fixed inset-0 z-10 flex flex-col bg-white"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.12 : 0.3, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <div className="bi-mono flex items-baseline justify-between px-6 py-5 md:px-12">
        <span>
          Pages <span className="text-neutral-600">· {leaves}</span>
        </span>
        <button type="button" className="bi-link uppercase" onClick={onClose}>
          Close (g)
        </button>
      </div>
      <div
        ref={list}
        className="grid flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-x-3 gap-y-5 overflow-y-auto overscroll-contain px-6 pb-16 md:grid-cols-[repeat(auto-fill,minmax(112px,1fr))] md:gap-x-4 md:px-12"
      >
        {Array.from({ length: leaves }, (_, leaf) => {
          const on = current.includes(leaf);
          return (
            <button
              key={leaf}
              type="button"
              data-leaf={leaf}
              aria-current={on}
              className="group text-left outline-none"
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
                className="block w-full object-cover transition-opacity duration-200 group-hover:opacity-80 group-focus-visible:opacity-80"
                style={{
                  aspectRatio: String(leaf === 0 ? issue.a : aspect),
                  backgroundColor: leaf === 0 ? issue.c : '#f4f1ea',
                }}
              />
              <span
                className={
                  'bi-mono mt-2 block ' +
                  (on
                    ? 'text-neutral-900 underline underline-offset-[5px]'
                    : 'text-neutral-600 group-hover:text-neutral-900')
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
