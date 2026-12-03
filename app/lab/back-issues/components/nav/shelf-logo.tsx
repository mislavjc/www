'use client';

import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import Link from 'next/link';

import { runs } from '../../lib/data';
import { markInput } from '../hero/util';

const HEIGHTS = [24, 19, 21, 17, 26, 22];

export const ShelfLogoNav = ({ current }: { current?: string }) => {
  const reduced = useReducedMotion();
  const [hover, setHover] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => {
      if (!document.hidden) setTick((t) => t + 1);
    }, 2200);
    return () => clearInterval(id);
  }, [reduced]);

  const named = runs.find((run) => run.slug === (hover ?? current));

  return (
    <header className="flex items-end justify-between gap-6 px-6 pt-6 md:px-12 md:pt-8">
      <div className="flex items-end gap-4">
        <div
          className="flex h-[30px] items-end gap-[2px]"
          onPointerMove={(event) => markInput(event.currentTarget, false)}
          onPointerLeave={() => setHover(null)}
        >
          {runs.map((run, r) => {
            const issue = run.issues[(tick * 17 + r * 41) % run.issues.length];
            const lifted = hover === run.slug || current === run.slug;
            return (
              <Link
                key={run.slug}
                href={'/lab/back-issues/' + run.slug}
                aria-label={run.name}
                aria-current={current === run.slug}
                className="block w-[7px] transition-[transform,background-color] duration-[150ms,600ms] ease-[var(--bi-enter),var(--bi-move)] motion-reduce:transition-none"
                style={{
                  height: HEIGHTS[r],
                  backgroundColor: issue.s === '#ffffff' ? issue.p : issue.s,
                  transform: lifted ? 'translateY(-6px)' : 'none',
                }}
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') setHover(run.slug);
                }}
                onFocus={(event) => {
                  markInput(
                    event.currentTarget.parentElement,
                    event.currentTarget.matches(':focus-visible'),
                  );
                  setHover(run.slug);
                }}
                onBlur={() => setHover(null)}
              />
            );
          })}
        </div>
        <div className="flex flex-col">
          <span className="bi-mono h-[15px] text-neutral-500">
            {named ? named.name + ' · ' + named.from + '–' + named.to : ''}
          </span>
          <Link
            href="/lab/back-issues"
            className="bi-link text-[15px] leading-none tracking-[-0.01em]"
            style={{ fontFamily: 'var(--bi-sans)' }}
          >
            Back Issues
          </Link>
        </div>
      </div>
      <nav className="bi-mono flex gap-5">
        <Link
          href="/lab/back-issues#browse"
          className="bi-link hidden md:inline"
        >
          Browse
        </Link>
        <Link href="/lab/back-issues#runs" className="bi-link">
          All runs
        </Link>
        <a
          href="https://archive.org/details/magazine_rack"
          target="_blank"
          rel="noreferrer"
          className="bi-link hidden md:inline"
        >
          Archive ↗
        </a>
      </nav>
    </header>
  );
};
