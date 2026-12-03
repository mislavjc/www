'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';

import { atlasStyle } from '../../lib/atlas';
import { MONTHS, runs, years, type Issue } from '../../lib/data';
import { ENTER } from '../browse/shared';
import { useBox } from '../hero/util';
import { DARK, DARK_INK, DARK_LABEL } from '../hero/v5';
import { Letters } from '../letters';
import { useOpenIssue } from '../reader/context';

import type { RunProps } from '.';
import { runStats, useQuery } from './header';

const GAP = 4;
const LABEL = 40;

export const CalendarRun = ({ run }: RunProps) => {
  const open = useOpenIssue();
  const query = useQuery();
  const wall = useRef<HTMLDivElement>(null);
  const { width } = useBox(wall, { width: 1344, height: 0 });
  const cols = years(run);
  const cellW = Math.max(
    width < 640 ? 34 : 30,
    Math.min(
      56,
      Math.floor((width - LABEL - (cols.length - 1) * GAP) / cols.length),
    ),
  );
  const cellH = Math.round((cellW * 75) / 56);
  const [hover, setHover] = useState<number | null>(null);
  const [keyed, setKeyed] = useState(false);
  const active = hover === null ? null : run.issues[hover];
  const slots = new Map<string, number>();
  run.issues.forEach((issue, index) =>
    slots.set(issue.y + '-' + issue.m, index),
  );
  const { missingYears, readable } = runStats(run);
  const at = runs.indexOf(run);
  const prev = runs[(at - 1 + runs.length) % runs.length];
  const next = runs[(at + 1) % runs.length];
  const missing = cols.length * 12 - run.issues.length;
  const label = (y: number) =>
    cellW >= 44 && (y % 5 === 0 || y === run.from)
      ? String(y)
      : String(y).slice(2);
  const hot = (issue: Issue | null, y?: number, m?: number) =>
    issue && (issue.y === y || issue.m === m) ? DARK_INK : DARK_LABEL;

  return (
    <div style={{ background: DARK, color: DARK_INK }}>
      <header className="px-6 pt-16 md:px-12 md:pt-24">
        <h1 className="text-[clamp(48px,9vw,160px)] font-medium leading-[0.93] tracking-[-0.055em]">
          <Letters key={run.slug} text={run.name} />
        </h1>
        <div
          className="bi-mono mt-8 flex flex-col gap-4 border-t pt-3 md:flex-row md:items-baseline md:justify-between"
          style={{ borderColor: '#262626', color: DARK_LABEL }}
        >
          <span className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              <span style={{ color: DARK_INK }}>{cols.length}</span> years × 12
              months
            </span>
            <span>
              <span style={{ color: DARK_INK }}>{run.issues.length}</span>{' '}
              covers
            </span>
            <span>
              <span style={{ color: DARK_INK }}>{missing}</span> empty slots
              {missingYears.length
                ? ', ' + missingYears.length + ' whole years'
                : ''}
            </span>
            {readable ? (
              <span>
                <span style={{ color: DARK_INK }}>{readable}</span> readable
                here
              </span>
            ) : null}
          </span>
          <nav className="flex shrink-0 gap-5">
            <Link
              className="bi-link"
              href={'/lab/back-issues/' + prev.slug + query}
            >
              ← {prev.name}
            </Link>
            <Link
              className="bi-link"
              href={'/lab/back-issues/' + next.slug + query}
            >
              {next.name} →
            </Link>
          </nav>
        </div>
      </header>

      <section className="px-6 pt-12 pb-24 md:px-12 md:pt-16 md:pb-32">
        <div ref={wall} className="overflow-x-auto pb-4 [scrollbar-width:none]">
          <div className="relative w-max" onPointerLeave={() => setHover(null)}>
            <div
              className="bi-mono grid pb-3 tabular-nums"
              style={{
                gridTemplateColumns:
                  LABEL + 'px repeat(' + cols.length + ', ' + cellW + 'px)',
                columnGap: GAP,
              }}
            >
              <span />
              {cols.map((y) => (
                <span
                  key={y}
                  className="transition-colors duration-150"
                  style={{
                    color: active || y % 5 ? hot(active, y) : DARK_INK,
                  }}
                >
                  {label(y)}
                </span>
              ))}
            </div>
            {MONTHS.map((month, mi) => (
              <div
                key={month}
                className="grid"
                style={{
                  gridTemplateColumns:
                    LABEL + 'px repeat(' + cols.length + ', ' + cellW + 'px)',
                  columnGap: GAP,
                  marginBottom: GAP,
                }}
              >
                <span
                  className="bi-mono self-center transition-colors duration-150"
                  style={{ color: hot(active, undefined, mi + 1) }}
                >
                  {month}
                </span>
                {cols.map((y) => {
                  const index = slots.get(y + '-' + (mi + 1));
                  if (index === undefined)
                    return (
                      <span
                        key={y}
                        className="border border-dashed"
                        style={{
                          height: cellH,
                          borderColor: 'rgba(255,255,255,0.16)',
                        }}
                      />
                    );
                  const issue = run.issues[index];
                  const on = index === hover;
                  return (
                    <button
                      key={y}
                      type="button"
                      aria-label={run.name + ', ' + issue.label}
                      className="relative outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:!transition-none"
                      style={{
                        ...atlasStyle(run, index, cellH, cellW, 0),
                        height: cellH,
                        transform: on ? 'scale(2.1)' : undefined,
                        transformOrigin:
                          (y === cols[0]
                            ? '0%'
                            : y === cols.at(-1)
                              ? '100%'
                              : '50%') +
                          ' ' +
                          (mi === 0 ? '0%' : mi === 11 ? '100%' : '50%'),
                        zIndex: on ? 5 : undefined,
                        opacity: hover !== null && !on ? 0.55 : 1,
                        transition: keyed
                          ? 'none'
                          : 'transform 150ms ' +
                            ENTER +
                            ', opacity 150ms ' +
                            ENTER,
                      }}
                      onPointerEnter={(event) => {
                        if (event.pointerType === 'touch') return;
                        setKeyed(false);
                        setHover(index);
                      }}
                      onFocus={() => {
                        setKeyed(true);
                        setHover(index);
                      }}
                      onBlur={() => setHover(null)}
                      onClick={(event) =>
                        open({
                          run,
                          issue,
                          from: event.currentTarget.getBoundingClientRect(),
                          source: 'cover',
                        })
                      }
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <div
          className="bi-mono mt-4 flex justify-between gap-4"
          style={{ color: DARK_LABEL }}
          aria-live="polite"
        >
          <span>
            {active ? (
              <span style={{ color: DARK_INK }}>{active.label}</span>
            ) : (
              'Dashed slots are months the archive is missing'
            )}
          </span>
          <span className="tabular-nums">
            {run.from}–{run.to}
          </span>
        </div>
      </section>
    </div>
  );
};
