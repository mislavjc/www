'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';

import { coverUrl, runs, type Run } from '../../lib/data';
import { useBox } from '../hero/util';
import {
  DARK,
  DARK_INK,
  DARK_LABEL,
  PLANK,
  SPRING,
  spineColor,
  spineHeights,
} from '../hero/v5';
import { useOpenIssue } from '../reader/context';

const SHELF = 200;
const CARD = 220;

const Shelf = ({ run, index }: { run: Run; index: number }) => {
  const open = useOpenIssue();
  const shelf = useRef<HTMLDivElement>(null);
  const { width } = useBox(shelf, { width: 1344, height: SHELF });
  const n = run.issues.length;
  const unit = width / n;
  const gap = unit >= 3 ? 1 : 0;
  const heights = spineHeights(run.issues, SHELF);
  const [hover, setHover] = useState<number | null>(null);
  const issue = hover === null ? null : run.issues[hover];

  const pick = (clientX: number) => {
    const rect = shelf.current!.getBoundingClientRect();
    return Math.max(
      0,
      Math.min(n - 1, Math.floor(((clientX - rect.left) / rect.width) * n)),
    );
  };

  const openAt = (i: number) => {
    const rect = shelf.current!.getBoundingClientRect();
    open({
      run,
      issue: run.issues[i],
      from: new DOMRect(
        rect.left + i * unit,
        rect.bottom - heights[i],
        Math.max(unit, 4),
        heights[i],
      ),
      source: 'spine',
    });
  };

  const cardX =
    hover === null
      ? 0
      : Math.max(0, Math.min(width - CARD, hover * unit + unit / 2 - CARD / 2));

  return (
    <div className="pt-12 md:pt-16">
      <div className="flex items-baseline justify-between gap-6 px-6 md:px-12">
        <Link
          href={'/lab/back-issues/' + run.slug}
          className="group flex items-baseline gap-4"
        >
          <span className="bi-mono" style={{ color: DARK_LABEL }}>
            {String(index + 1).padStart(2, '0')}
          </span>
          <span className="text-[clamp(28px,3.4vw,48px)] font-medium leading-none tracking-[-0.045em] decoration-1 underline-offset-[6px] group-hover:underline">
            {run.name}
          </span>
        </Link>
        <span
          className="bi-mono shrink-0 text-right tabular-nums"
          style={{ color: DARK_LABEL }}
        >
          {issue ? (
            <span style={{ color: DARK_INK }}>{issue.label}</span>
          ) : (
            <>
              {run.from}–{run.to}
              <span className="hidden sm:inline"> · {n} issues</span>
            </>
          )}
        </span>
      </div>
      <div className="relative mt-5 px-6 md:px-12">
        <div
          ref={shelf}
          role="slider"
          tabIndex={0}
          aria-label={run.name + ', choose an issue'}
          aria-valuemin={1}
          aria-valuemax={n}
          aria-valuenow={(hover ?? 0) + 1}
          aria-valuetext={issue?.label}
          className="relative flex cursor-pointer items-end outline-none focus-visible:ring-1 focus-visible:ring-white/40"
          style={{ height: SHELF, gap }}
          onPointerMove={(event) => setHover(pick(event.clientX))}
          onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault();
              const step = event.key === 'ArrowRight' ? 1 : -1;
              setHover((h) =>
                Math.max(0, Math.min(n - 1, (h ?? -step) + step)),
              );
            }
            if (event.key === 'Enter' && hover !== null) openAt(hover);
          }}
          onClick={(event) => openAt(pick(event.clientX))}
        >
          {run.issues.map((item, i) => (
            <span
              key={item.id}
              className="min-w-0 flex-1 motion-reduce:!transition-none"
              style={{
                height: heights[i],
                background: spineColor(item),
                transform: i === hover ? 'translateY(-24px)' : undefined,
                transition: 'transform 260ms ' + SPRING,
              }}
            />
          ))}
          {issue ? (
            <span
              className="pointer-events-none absolute bottom-full z-20 mb-8 block rounded-[6px] p-3 motion-reduce:!transition-none"
              style={{
                width: CARD,
                left: 0,
                background: '#1A1A1A',
                transform: 'translateX(' + cardX + 'px)',
                transition: 'transform 220ms ' + SPRING,
                boxShadow: '0 24px 60px rgba(0,0,0,.5)',
              }}
            >
              <span
                className="block w-full overflow-hidden rounded-[3px]"
                style={{ aspectRatio: '0.77', background: issue.c }}
              >
                {/* oxlint-disable-next-line nextjs/no-img-element */}
                <img
                  key={issue.id}
                  src={coverUrl(issue.id, 384)}
                  alt=""
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </span>
              <span
                className="bi-mono mt-3 flex items-center justify-between"
                style={{ color: DARK_LABEL }}
              >
                <span style={{ color: DARK_INK }}>{issue.label}</span>
                <span className="flex items-center gap-2">
                  <span
                    className="inline-block size-2.5"
                    style={{ background: spineColor(issue) }}
                  />
                  {spineColor(issue)}
                </span>
              </span>
            </span>
          ) : null}
        </div>
        <div className="h-[2px]" style={{ background: PLANK }} />
      </div>
    </div>
  );
};

export const BookcaseBrowse = () => (
  <section
    id="browse"
    className="mt-24 pb-20 md:mt-32 md:pb-28"
    style={{ background: DARK, color: DARK_INK }}
  >
    <div className="flex flex-col gap-6 px-6 pt-16 md:flex-row md:items-end md:justify-between md:px-12 md:pt-24">
      <h2 className="text-[clamp(56px,7.8vw,112px)] font-medium leading-[0.93] tracking-[-0.055em]">
        The bookcase.
      </h2>
      <p className="bi-mono max-w-[46ch]" style={{ color: DARK_LABEL }}>
        One colour per issue, drawn from its cover. Digests stand shorter. Hover
        a shelf to pull a spine, click to open it.
      </p>
    </div>
    {runs.map((run, i) => (
      <Shelf key={run.slug} run={run} index={i} />
    ))}
  </section>
);
