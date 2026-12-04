'use client';

import { useMemo, useState } from 'react';
import { useReducedMotion } from 'motion/react';

import { atlasCell, atlasStyle } from '../../lib/atlas';
import {
  isReadable,
  MONTHS,
  years,
  type Issue,
  type Run,
} from '../../lib/data';
import { EASE, ENTER, useWidth } from '../browse/shared';
import { Cover } from '../cover';
import { useOpenIssue } from '../reader/context';

import { clampAspect, monthIndex, RunHeader, runMonths } from './header';

const MOVE = 320;
const RIPPLE = 80;

export const MapRun = ({ run }: { run: Run }) => {
  const open = useOpenIssue();
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<'map' | 'strip'>('map');
  const [instant, setInstant] = useState(false);
  const [focus, setFocus] = useState<Issue>(run.issues[0]);
  const [canvas, width] = useWidth();
  const all = years(run);
  const total = runMonths(run);
  const have = useMemo(
    () => new Set(run.issues.map((i) => monthIndex(run, i.y, i.m))),
    [run],
  );

  const small = width < 600;
  const label = small ? 30 : 48;
  const gap = small ? 3 : 6;
  const cw = Math.max(8, Math.min(64, (width - label) / 12 - gap));
  const ch = (cw * 88) / 64;
  const top = 22;
  const mapHeight = top + all.length * (ch + gap);
  const stripHeight = small ? 160 : 240;
  const sw = width / total;
  const isMap = mode === 'map';
  const height = isMap ? mapHeight : stripHeight + 40;

  const delay = (y: number) =>
    reduce
      ? 0
      : ((isMap ? y - run.from : run.to - y) / Math.max(1, all.length - 1)) *
        RIPPLE;
  const move = (y: number) =>
    instant || reduce
      ? 'none'
      : 'transform ' + MOVE + 'ms ' + EASE + ' ' + delay(y) + 'ms';
  const fade = (ms: number, wait = 0) =>
    instant
      ? 'none'
      : 'opacity ' + ms + 'ms ' + ENTER + ' ' + (reduce ? 0 : wait) + 'ms';

  return (
    <>
      <RunHeader run={run} />
      <section className="px-6 pb-24 pt-16 md:px-12 md:pt-24">
        <div className="bi-label flex items-baseline justify-between">
          <span>
            {isMap ? 'Every year, every month' : 'The run, start to finish'}
          </span>
          <span className="flex gap-4">
            {(['strip', 'map'] as const).map((key) => (
              <button
                key={key}
                type="button"
                className="bi-link bi-label"
                aria-current={mode === key}
                onClick={(event) => {
                  setInstant(event.detail === 0);
                  setMode(key);
                }}
              >
                {key}
              </button>
            ))}
          </span>
        </div>
        <div className="mt-8 flex gap-12">
          <div
            ref={canvas}
            className="relative min-w-0 flex-1"
            style={{
              height: width ? height : 600,
              transition:
                isMap || instant || reduce
                  ? 'none'
                  : 'height 0s linear ' + (MOVE + RIPPLE) + 'ms',
            }}
          >
            {width
              ? all.map((y) => (
                  <span
                    key={y}
                    className="bi-label absolute left-0 text-(--bi-muted) tabular-nums"
                    style={{
                      transform: isMap
                        ? 'translate(0,' +
                          (top + (y - run.from) * (ch + gap) + ch / 2 - 7) +
                          'px)'
                        : 'translate(' +
                          (y - run.from) * 12 * sw +
                          'px,' +
                          (stripHeight + 14) +
                          'px)',
                      opacity:
                        isMap || 12 * sw >= 40 || (y - run.from) % 5 === 0
                          ? 1
                          : 0,
                      transition:
                        [move(y), fade(150)]
                          .filter((part) => part !== 'none')
                          .join(', ') || 'none',
                    }}
                  >
                    {y}
                  </span>
                ))
              : null}
            {width
              ? MONTHS.map((month, m) => (
                  <span
                    key={month}
                    className="bi-label absolute top-0 text-(--bi-muted)"
                    style={{
                      left: label + m * (cw + gap),
                      opacity: isMap ? 1 : 0,
                      transition: isMap ? fade(150, 250) : fade(100),
                    }}
                  >
                    {small ? month[0] : month}
                  </span>
                ))
              : null}
            {width
              ? all.flatMap((y) =>
                  MONTHS.map((_, m) =>
                    have.has(monthIndex(run, y, m + 1)) ? null : (
                      <span
                        key={y + '-' + m}
                        aria-hidden
                        className="absolute left-0 top-0 rounded-[2px] bg-(--bi-surface)"
                        style={{
                          width: cw,
                          height: ch,
                          transform:
                            'translate(' +
                            (label + m * (cw + gap)) +
                            'px,' +
                            (top + (y - run.from) * (ch + gap)) +
                            'px)',
                          opacity: isMap ? 1 : 0,
                          transition: isMap ? fade(150, 250) : fade(100),
                        }}
                      />
                    ),
                  ),
                )
              : null}
            {width
              ? run.issues.map((issue, index) => {
                  const mi = monthIndex(run, issue.y, issue.m);
                  const transform = isMap
                    ? 'translate(' +
                      (label + (issue.m - 1) * (cw + gap)) +
                      'px,' +
                      (top + (issue.y - run.from) * (ch + gap)) +
                      'px)'
                    : 'translate(' +
                      mi * sw +
                      'px,0) scale(' +
                      (sw + 0.5) / cw +
                      ',' +
                      stripHeight / ch +
                      ')';
                  return (
                    <button
                      key={issue.id}
                      type="button"
                      aria-label={run.name + ', ' + issue.label}
                      className={
                        'absolute left-0 top-0 origin-top-left will-change-transform ' +
                        (isMap
                          ? 'rounded-[2px] hover:z-10 hover:outline hover:outline-1 hover:outline-offset-2 hover:outline-(--bi-ink)'
                          : '')
                      }
                      style={{
                        ...atlasStyle(run, index, ch, cw),
                        width: cw,
                        height: ch,
                        transform,
                        transition: move(issue.y),
                      }}
                      onPointerEnter={() => setFocus(issue)}
                      onFocus={() => setFocus(issue)}
                      onClick={(event) =>
                        open({
                          run,
                          issue,
                          from: event.currentTarget.getBoundingClientRect(),
                          source: isMap ? 'cover' : 'spine',
                        })
                      }
                    />
                  );
                })
              : null}
          </div>
          <aside className="hidden w-[300px] shrink-0 lg:block xl:w-[360px]">
            <div className="sticky top-10">
              <button
                type="button"
                className="block w-full"
                onClick={(event) =>
                  open({
                    run,
                    issue: focus,
                    from: event.currentTarget.getBoundingClientRect(),
                    source: 'cover',
                  })
                }
              >
                <Cover
                  key={focus.id}
                  issue={focus}
                  width={384}
                  eager
                  className="w-full object-cover"
                  style={{
                    ...atlasCell(run, run.issues.indexOf(focus)),
                    aspectRatio: String(clampAspect(focus.a)),
                  }}
                />
              </button>
              <div className="bi-label mt-3 flex justify-between">
                <span>{focus.label}</span>
                <span className="text-(--bi-muted)">
                  {isReadable(focus) ? 'Read here' : 'archive.org'}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
};
