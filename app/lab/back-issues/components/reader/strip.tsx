'use client';

import { memo, useState } from 'react';

import type { Issue, Run } from '../../lib/data';

import { preloadIssue } from './gl-store';

/**
 * Storyboard S1, frame 4: the shelf collapses into a 24px strip of colour
 * spines along the bottom, which becomes the nav. The open issue leaves an
 * empty slot; any other spine opens that issue.
 */
export const ShelfStrip = memo(function ShelfStrip({
  run,
  issue,
  shown,
  instant,
  onPick,
}: {
  run: Run;
  issue: Issue;
  shown: boolean;
  /** Skip the slide-in, when the strip was already on screen. */
  instant: boolean;
  onPick: (issue: Issue, rect: DOMRect) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const maxAR = Math.max(...run.issues.map((i) => 1 / i.a));
  const current = hover === null ? null : run.issues[hover];
  return (
    <nav
      aria-label={run.name + ' issues'}
      inert={!shown}
      className="absolute inset-x-0 bottom-0 motion-reduce:!transition-none"
      style={{
        transform: shown ? 'translateY(0)' : 'translateY(110%)',
        opacity: shown ? 1 : 0,
        transition: instant
          ? 'none'
          : shown
            ? 'transform 300ms cubic-bezier(0.32, 0.72, 0, 1), opacity 300ms cubic-bezier(0.32, 0.72, 0, 1)'
            : 'transform 220ms cubic-bezier(0.32, 0.72, 0, 1), opacity 220ms cubic-bezier(0.32, 0.72, 0, 1)',
        pointerEvents: shown ? 'auto' : 'none',
      }}
    >
      <div className="bi-label flex h-4 items-end justify-between px-6 text-(--bi-muted) tabular-nums md:px-12">
        <span>{run.from}</span>
        <span className={current ? 'text-(--bi-ink)' : ''}>
          {current ? run.name + ' · ' + current.label : 'Shelf'}
        </span>
        <span>{run.to}</span>
      </div>
      {/*
       * Each spine's button spans the strip's full 24px height, plus 12px of
       * invisible reach above, and the buttons tile the row with no gaps, so a
       * tap anywhere lands on the spine under it, the nearest one. The bar
       * inside keeps the spine's look.
       */}
      <div
        className="mt-1 flex h-6 items-end"
        onPointerLeave={() => setHover(null)}
      >
        {run.issues.map((item, index) => {
          const self = item.id === issue.id;
          const ar = 1 / item.a;
          const h = 24 * Math.min(1, Math.max(0.6, ar / maxAR));
          return (
            <button
              key={item.id}
              type="button"
              aria-label={run.name + ', ' + item.label}
              aria-current={self}
              disabled={self}
              className="relative flex h-full min-w-0 flex-1 items-end px-[0.5px] outline-none transition-transform duration-150 ease-out before:absolute before:inset-x-0 before:-top-3 before:bottom-0 hover:-translate-y-1 focus-visible:-translate-y-1 focus-visible:transition-none motion-reduce:transition-none"
              onPointerEnter={() => {
                setHover(index);
                preloadIssue(item);
              }}
              onFocus={() => {
                setHover(index);
                preloadIssue(item);
              }}
              onPointerDown={() => preloadIssue(item, 0)}
              onClick={(event) =>
                onPick(
                  item,
                  event.currentTarget.firstElementChild!.getBoundingClientRect(),
                )
              }
            >
              <span
                className="block w-full"
                style={{
                  height: h,
                  backgroundColor: self ? 'transparent' : item.c,
                }}
              />
            </button>
          );
        })}
      </div>
      <div className="h-0.5 bg-(--bi-ink)" />
    </nav>
  );
});
