'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';

import { getRun, runs } from '../../lib/data';
import { useBox } from '../hero/util';

const GAP = 4;

export const ScrubberNav = ({ current }: { current?: string }) => {
  const bar = useRef<HTMLElement>(null);
  const { width } = useBox(bar, { width: 1440, height: 8 });
  const shown = current ? [getRun(current)!] : runs;
  const total = shown.reduce((n, run) => n + run.issues.length, 0);
  const unit = (width - GAP * (shown.length - 1)) / total;
  const offsets: number[] = [];
  shown.reduce((x, run) => {
    offsets.push(x);
    return x + run.issues.length * unit + GAP;
  }, 0);
  const [hover, setHover] = useState<{ r: number; i: number } | null>(null);

  const locate = (clientX: number) => {
    const x = clientX - bar.current!.getBoundingClientRect().left;
    for (let r = shown.length - 1; r >= 0; r--) {
      if (x >= offsets[r] - GAP / 2) {
        const i = Math.floor((x - offsets[r]) / unit);
        return { r, i: Math.max(0, Math.min(shown[r].issues.length - 1, i)) };
      }
    }
    return { r: 0, i: 0 };
  };

  const run = hover ? shown[hover.r] : null;
  const year = hover ? run!.issues[hover.i].y : null;
  const yearSpan = (() => {
    if (!hover || !run) return null;
    const first = run.issues.findIndex((issue) => issue.y === year);
    const last = run.issues.findLastIndex((issue) => issue.y === year);
    return {
      left: offsets[hover.r] + first * unit,
      width: (last - first + 1) * unit,
    };
  })();

  return (
    <header className="relative">
      <nav
        ref={bar}
        aria-label="Runs"
        className="group relative flex h-[7px] w-full cursor-pointer transition-[height] duration-300 ease-out hover:h-[16px] motion-reduce:transition-none"
        style={{ gap: GAP }}
        onPointerMove={(event) => setHover(locate(event.clientX))}
        onPointerLeave={() => setHover(null)}
      >
        {shown.map((r, ri) => (
          <Link
            key={r.slug}
            href={'/lab/back-issues/' + r.slug}
            aria-label={r.name + ', ' + r.from + '–' + r.to}
            className="flex h-full"
            style={{ width: r.issues.length * unit }}
          >
            {r.issues.map((issue) => (
              <span
                key={issue.id}
                className="h-full flex-1 transition-opacity duration-300"
                style={{
                  backgroundColor: issue.s,
                  opacity:
                    hover && (hover.r !== ri || issue.y !== year) ? 0.28 : 1,
                }}
              />
            ))}
          </Link>
        ))}
        {yearSpan ? (
          <span
            className="pointer-events-none absolute top-full mt-1 h-[6px] border-x border-b border-[#0a0a0a]"
            style={{ left: yearSpan.left - 2, width: yearSpan.width + 4 }}
          >
            <span
              className="bi-mono absolute top-full mt-1 bg-white px-1 whitespace-nowrap"
              style={{
                left: '50%',
                transform:
                  'translateX(' +
                  (yearSpan.left < 120
                    ? '-10%'
                    : yearSpan.left > width - 160
                      ? '-90%'
                      : '-50%') +
                  ')',
              }}
            >
              {year} · {run!.name}
            </span>
          </span>
        ) : null}
      </nav>
      <div className="bi-mono flex items-baseline justify-between px-6 pt-8 md:px-12 md:pt-10">
        <Link
          href="/lab/back-issues"
          className="bi-link text-[15px] normal-case tracking-[-0.01em]"
          style={{ fontFamily: 'var(--bi-sans)' }}
        >
          Back Issues
        </Link>
        <span className="hidden text-neutral-400 md:inline">
          {current
            ? shown[0].name + ' · ' + shown[0].from + '–' + shown[0].to
            : 'Every run, start to finish · click the bar to jump'}
        </span>
        <nav className="flex gap-5">
          {current ? (
            <Link href="/lab/back-issues" className="bi-link">
              All runs
            </Link>
          ) : (
            runs.slice(0, 3).map((r) => (
              <Link
                key={r.slug}
                href={'/lab/back-issues/' + r.slug}
                className="bi-link hidden md:inline"
              >
                {r.name}
              </Link>
            ))
          )}
          {current ? null : (
            <Link href="/lab/back-issues#runs" className="bi-link">
              All runs
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
};
