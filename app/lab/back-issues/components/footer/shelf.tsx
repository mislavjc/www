'use client';

import { useState } from 'react';

import { issueCount, runs } from '../../lib/data';
import { SpineCanvas } from '../hero/spine-canvas';
import { markInput } from '../hero/util';
import { ENTER, PLANK, abbreviate } from '../hero/v5';
import { LabLink as Link } from '../lab-link';

const GAP = 6;

export const ShelfFooter = () => {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <footer className="mt-32 pb-12">
      <div className="bi-label flex items-baseline justify-between gap-6 px-6 pb-6 md:px-12">
        <span>Every run, one shelf</span>
        <span className="text-(--bi-muted)">
          {runs.length} runs · {issueCount.toLocaleString('en-US')} issues
        </span>
      </div>
      <nav
        aria-label="Runs"
        className="flex items-end"
        style={{ gap: GAP }}
        onPointerMove={(event) => markInput(event.currentTarget, false)}
        onPointerLeave={() => setHover(null)}
      >
        {runs.map((run, i) => (
          <Link
            key={run.slug}
            href={'/lab/back-issues/' + run.slug}
            className="group relative block min-w-0 outline-none"
            style={{ flex: run.issues.length + ' 1 0' }}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') setHover(i);
            }}
            onFocus={(event) => {
              markInput(
                event.currentTarget.parentElement,
                event.currentTarget.matches(':focus-visible'),
              );
              setHover(i);
            }}
            onBlur={() => setHover(null)}
          >
            <div
              className="h-[clamp(96px,14vw,180px)] motion-reduce:!transition-none"
              style={{
                transform: hover === i ? 'translateY(-16px)' : undefined,
                opacity: hover !== null && hover !== i ? 0.4 : 1,
                transition:
                  'transform 150ms ' + ENTER + ', opacity 150ms ease-out',
              }}
            >
              <SpineCanvas issues={run.issues} shaped />
            </div>
            <div className="h-[2px]" style={{ background: PLANK }} />
            <div className="bi-label flex flex-col pt-3 pl-1">
              <span className="truncate decoration-1 underline-offset-[5px] group-hover:underline group-focus-visible:underline">
                <span className="max-md:hidden">{run.name}</span>
                <span className="md:hidden">{abbreviate(run)}</span>
              </span>
              <span className="truncate text-(--bi-muted) tabular-nums">
                <span className="max-md:hidden">
                  {run.from}–{run.to}
                </span>
                <span className="md:hidden">{String(run.from).slice(2)}</span>
              </span>
            </div>
          </Link>
        ))}
      </nav>
      <div className="bi-label mt-16 flex flex-wrap justify-between gap-4 px-6 md:px-12">
        <span>Back Issues</span>
        <a
          className="bi-link text-(--bi-muted)"
          href="https://archive.org/details/magazine_rack"
          target="_blank"
          rel="noreferrer"
        >
          Scans: archive.org/details/magazine_rack ↗
        </a>
      </div>
    </footer>
  );
};
