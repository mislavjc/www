'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { atlasStyle } from '../../lib/atlas';
import {
  isReadable,
  MONTHS,
  years,
  type Issue,
  type Run,
} from '../../lib/data';
import { Cover } from '../cover';
import { useOpenIssue } from '../reader/context';

import { clampAspect, monthIndex, RunHeader, runMonths } from './header';

const EASE = 'cubic-bezier(0.65, 0, 0.15, 1)';

const useWidth = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current!;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
};

export const MapRun = ({ run }: { run: Run }) => {
  const open = useOpenIssue();
  const [mode, setMode] = useState<'map' | 'strip'>('map');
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
    (isMap ? y - run.from : run.to - y) * (small ? 14 : 22) + 'ms';

  return (
    <>
      <RunHeader run={run} />
      <section className="px-6 pb-24 pt-16 md:px-12 md:pt-20">
        <div className="bi-mono flex items-baseline justify-between">
          <span>
            {isMap ? 'Every year, every month' : 'The run, start to finish'}
          </span>
          <span className="flex gap-4">
            {(['strip', 'map'] as const).map((key) => (
              <button
                key={key}
                type="button"
                className="bi-link uppercase"
                aria-current={mode === key}
                onClick={() => setMode(key)}
              >
                {key}
              </button>
            ))}
          </span>
        </div>
        <div className="mt-8 flex gap-12">
          <div
            ref={canvas}
            className="relative min-w-0 flex-1 transition-[height] duration-[900ms] motion-reduce:transition-none"
            style={{
              height: width ? height : 600,
              transitionTimingFunction: EASE,
            }}
          >
            {width
              ? all.map((y) => (
                  <span
                    key={y}
                    className="bi-mono absolute left-0 text-neutral-400 tabular-nums transition-[transform,opacity] duration-[900ms] motion-reduce:transition-none"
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
                      transitionTimingFunction: EASE,
                      transitionDelay: delay(y),
                      fontSize: small && isMap ? 9 : undefined,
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
                    className="bi-mono absolute top-0 text-neutral-400 transition-opacity duration-500 motion-reduce:transition-none"
                    style={{
                      left: label + m * (cw + gap),
                      opacity: isMap ? 1 : 0,
                      fontSize: small ? 9 : undefined,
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
                        className="absolute left-0 top-0 rounded-[2px] bg-[#F3F3F3] transition-opacity duration-500 motion-reduce:transition-none"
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
                          transitionDelay: isMap ? '600ms' : '0ms',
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
                        'absolute left-0 top-0 origin-top-left transition-transform duration-[900ms] will-change-transform motion-reduce:transition-none ' +
                        (isMap
                          ? 'rounded-[2px] hover:z-10 hover:outline hover:outline-1 hover:outline-offset-2 hover:outline-neutral-900'
                          : '')
                      }
                      style={{
                        ...atlasStyle(run, index, ch, cw),
                        width: cw,
                        height: ch,
                        transform,
                        transitionTimingFunction: EASE,
                        transitionDelay: delay(issue.y),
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
                  style={{ aspectRatio: String(clampAspect(focus.a)) }}
                />
              </button>
              <div className="bi-mono mt-3 flex justify-between">
                <span>{focus.label}</span>
                <span className="text-neutral-400">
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
