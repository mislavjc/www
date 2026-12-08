'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

import { type Issue, type Run, runs } from '../../lib/data';
import { issueHref, monthYear } from '../browse/meta';

import { spineColor, spineShares } from './spines';
import { useBox } from './use-box';

/** Run names that fit a phone's shelf. */
const SHORT: Record<string, string> = {
  'arts-architecture': 'A&A',
  'amazing-stories': 'Amazing',
  'worlds-of-if': 'If',
  gradjevinar: 'Građ.',
};

const all = runs.flatMap((run) => run.issues);
const shares = new Map(
  runs.flatMap((run) =>
    spineShares(run.issues).map(
      (share, i) => [run.issues[i].id, share] as const,
    ),
  ),
);
const colours = new Map(all.map((issue) => [issue.id, spineColor(issue)]));

/** Spines a share of the run's width, every run on one baseline. */
const RunSpines = ({
  run,
  lit,
  label,
}: {
  run: Run;
  lit: Set<string> | null;
  label: string;
}) => {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useBox(host);
  const [hover, setHover] = useState<number | null>(null);
  const n = run.issues.length;

  useEffect(() => {
    const el = canvas.current;
    if (!el || !box.width || !box.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.round(box.width * dpr);
    el.height = Math.round(box.height * dpr);
    const ctx = el.getContext('2d')!;
    ctx.clearRect(0, 0, el.width, el.height);
    const unit = el.width / n;
    const width = Math.max(dpr, unit * 1.06);
    const paint = (target: CanvasRenderingContext2D, on: boolean) =>
      run.issues.forEach((issue, i) => {
        if (lit && lit.has(issue.id) !== on) return;
        const h = el.height * (shares.get(issue.id) ?? 1);
        target.fillStyle = colours.get(issue.id)!;
        target.fillRect(i * unit, el.height - h, width, h);
      });
    if (!lit) {
      paint(ctx, true);
      return;
    }
    const dim = document.createElement('canvas');
    dim.width = el.width;
    dim.height = el.height;
    paint(dim.getContext('2d')!, false);
    ctx.globalAlpha = 0.2;
    ctx.drawImage(dim, 0, 0);
    ctx.globalAlpha = 1;
    paint(ctx, true);
  }, [box.width, box.height, n, run, lit]);

  const unit = box.width / n;
  const issue: Issue | undefined =
    hover === null ? undefined : run.issues[hover];
  const share = issue ? (shares.get(issue.id) ?? 1) : 1;

  return (
    <div
      ref={host}
      className="relative h-full min-w-0"
      style={{ flex: n + ' 1 0' }}
      onPointerMove={(event) => {
        if (event.pointerType === 'touch' || !box.width) return;
        const x =
          event.clientX - event.currentTarget.getBoundingClientRect().left;
        setHover(Math.max(0, Math.min(n - 1, Math.floor(x / unit))));
      }}
      onPointerLeave={() => setHover(null)}
    >
      <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
      {issue && (
        <Link
          href={issueHref(run, issue)}
          data-bi-spine={issue.id}
          aria-label={run.name + ', ' + issue.label}
          className="absolute bottom-0"
          style={{
            left: hover! * unit,
            width: Math.max(unit, 3),
            height: share * 100 + '%',
            backgroundColor: colours.get(issue.id),
          }}
        >
          <span
            className="ds-body pointer-events-none absolute bottom-full mb-2 whitespace-nowrap"
            style={hover! > n / 2 ? { right: 0 } : { left: 0 }}
          >
            {label} · {monthYear(issue)}
          </span>
        </Link>
      )}
    </div>
  );
};

/**
 * Every issue as a spine in its own colour, runs side by side on one
 * baseline. With `lit`, the issues in it stay full colour and the rest
 * drop to 20% of their own colour (never grey), and each run counts its
 * lit issues under its name.
 */
export const Shelf = ({
  lit = null,
  only,
  className = 'h-24 md:h-[180px]',
}: {
  lit?: Set<string> | null;
  only?: string[];
  className?: string;
}) => {
  const key = only?.join() ?? '';
  const shown = useMemo(
    () =>
      key ? runs.filter((run) => key.split(',').includes(run.slug)) : runs,
    [key],
  );
  const counts = useMemo(
    () =>
      shown.map((run) =>
        lit
          ? run.issues.reduce((n, i) => n + (lit.has(i.id) ? 1 : 0), 0)
          : null,
      ),
    [lit, shown],
  );
  return (
    <section
      aria-label="Shelf"
      data-bi-shelf=""
      tabIndex={-1}
      className="outline-none"
    >
      <div className={'flex gap-2 md:gap-4 ' + className}>
        {shown.map((run) => (
          <RunSpines key={run.slug} run={run} lit={lit} label={run.name} />
        ))}
      </div>
      <div className="h-px bg-(--ds-ink)" />
      <ul className="flex gap-2 pt-3 max-md:justify-between md:gap-4">
        {shown.map((run, i) => {
          const count = counts[i];
          const on = count === null || count > 0;
          return (
            <li
              key={run.slug}
              className="flex min-w-0 flex-col gap-1 max-md:flex-none!"
              style={{ flex: run.issues.length + ' 1 0' }}
            >
              <Link
                href={'/lab/back-issues?run=' + run.slug}
                title={run.name}
                className={
                  'ds-body ds-link bi-hit truncate text-nowrap! ' +
                  (on ? 'text-(--ds-ink)' : 'text-(--ds-muted)')
                }
              >
                <span className="max-md:hidden">{run.name}</span>
                <span className="md:hidden">{SHORT[run.slug] ?? run.name}</span>
              </Link>
              <span
                className={
                  'ds-num ' +
                  (only ? '' : 'max-md:hidden ') +
                  (count ? 'text-(--ds-ink)' : 'text-(--ds-muted)')
                }
              >
                {count === null
                  ? run.from + '–' + run.to
                  : count.toLocaleString('en-US') +
                    ' / ' +
                    run.issues.length.toLocaleString('en-US')}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
