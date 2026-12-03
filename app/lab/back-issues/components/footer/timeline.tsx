'use client';

import { useRef, useState } from 'react';

import { coverUrl, type Issue, MONTHS, type Run, runs } from '../../lib/data';
import { span } from '../hero/util';
import { useOpenIssue } from '../reader/context';

const START = span.from * 12;
const MONTHS_TOTAL = (span.to - span.from + 1) * 12;
const pct = (month: number) => ((month - START) / MONTHS_TOTAL) * 100 + '%';
const DECADES = [1930, 1940, 1950, 1960, 1970, 1980, 1990];

const near = (run: Run, month: number): Issue | null => {
  let best: Issue | null = null;
  let off = 3;
  for (const issue of run.issues) {
    const d = Math.abs(issue.y * 12 + issue.m - 1 - month);
    if (d < off) {
      off = d;
      best = issue;
    }
  }
  return best;
};

export const TimelineFooter = () => {
  const open = useOpenIssue();
  const area = useRef<HTMLDivElement>(null);
  const [month, setMonth] = useState<number | null>(null);

  const scrub = (clientX: number) => {
    const rect = area.current!.getBoundingClientRect();
    const f = Math.max(0, Math.min(0.9999, (clientX - rect.left) / rect.width));
    setMonth(START + Math.floor(f * MONTHS_TOTAL));
  };

  const found =
    month === null
      ? []
      : runs.flatMap((run) => {
          const issue = near(run, month);
          return issue ? [{ run, issue }] : [];
        });

  return (
    <footer className="mt-32 px-6 pb-10 md:px-12">
      <div className="bi-mono mb-8 flex justify-between">
        <span>
          {span.from} → {span.to}
        </span>
        <span className="tabular-nums">
          {month === null
            ? null
            : MONTHS[month % 12] + ' ' + Math.floor(month / 12)}
        </span>
      </div>
      <div
        ref={area}
        className="relative cursor-ew-resize touch-pan-y select-none"
        onPointerMove={(event) => scrub(event.clientX)}
        onPointerDown={(event) => scrub(event.clientX)}
      >
        {runs.map((run) => (
          <div key={run.slug} className="mb-3">
            <div className="bi-mono relative mb-1 h-4 text-[10px] text-neutral-500">
              <span
                className="absolute whitespace-nowrap"
                style={{ left: pct(run.from * 12) }}
              >
                {run.name}
              </span>
            </div>
            <div className="relative h-[18px]">
              {run.issues.map((issue) => {
                const m = issue.y * 12 + issue.m - 1;
                const lit = month !== null && Math.abs(m - month) < 3;
                return (
                  <span
                    key={issue.id}
                    className="absolute top-0 h-full motion-reduce:!transition-none"
                    style={{
                      left: pct(m),
                      width: 'max(1px, ' + 100 / MONTHS_TOTAL + '%)',
                      backgroundColor: issue.s,
                      transform: lit ? 'scaleY(1.8)' : undefined,
                      transition: 'transform 150ms var(--bi-move)',
                    }}
                  />
                );
              })}
            </div>
          </div>
        ))}
        <div className="bi-mono relative mt-4 h-4 text-[10px] text-neutral-500">
          {DECADES.map((d) => (
            <span
              key={d}
              className="absolute -translate-x-1/2"
              style={{ left: pct(d * 12) }}
            >
              {d}
            </span>
          ))}
        </div>
        {month !== null ? (
          <span
            className="pointer-events-none absolute top-0 bottom-6 w-px bg-[#0a0a0a]"
            style={{ left: pct(month) }}
          />
        ) : null}
      </div>
      <div className="mt-8 flex min-h-[160px] items-end gap-4 rounded-[14px] bg-[#F3F3F3] p-5 md:gap-6 md:p-8">
        {found.length ? (
          found.map(({ run, issue }) => (
            <button
              key={issue.id}
              type="button"
              className="w-[min(18vw,110px)] text-left"
              onClick={(event) =>
                open({
                  run,
                  issue,
                  from: event.currentTarget
                    .querySelector('img')!
                    .getBoundingClientRect(),
                  source: 'cover',
                })
              }
            >
              {/* oxlint-disable-next-line nextjs/no-img-element */}
              <img
                src={coverUrl(issue.id, 192)}
                alt={issue.label}
                className="w-full"
                style={{ aspectRatio: String(issue.a), background: issue.c }}
              />
              <div className="bi-mono mt-2 truncate text-[10px] leading-snug">
                {run.name}
                <br />
                <span className="text-neutral-500">{issue.label}</span>
              </div>
            </button>
          ))
        ) : (
          <span className="bi-mono text-neutral-500">
            {month === null
              ? 'Scrub the bars for what was on the rack that month'
              : 'Nothing on the rack this month'}
          </span>
        )}
      </div>
      <div className="bi-mono mt-10 flex flex-wrap justify-between gap-4 text-neutral-500">
        <span>Back Issues · {runs.length} runs</span>
        <a
          className="bi-link"
          href="https://archive.org/details/magazine_rack"
          target="_blank"
          rel="noreferrer"
        >
          Internet Archive ↗
        </a>
      </div>
    </footer>
  );
};
