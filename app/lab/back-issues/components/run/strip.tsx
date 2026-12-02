'use client';

import { useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  motion,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';

import { atlasStyle } from '../../lib/atlas';
import { byYear, MONTHS, years, type Run } from '../../lib/data';
import { Cover } from '../cover';
import { useOpenIssue } from '../reader/context';

import { clampAspect, monthIndex, RunHeader, runMonths } from './header';

export const StripRun = ({ run }: { run: Run }) => {
  const open = useOpenIssue();
  const reduce = useReducedMotion();
  const all = years(run);
  const grouped = useMemo(() => byYear(run), [run]);
  const total = runMonths(run);
  const [year, setYear] = useState(
    () => all.find((y) => (grouped.get(y)?.length ?? 0) >= 6) ?? run.from,
  );
  const [hover, setHover] = useState<number | null>(null);
  const axis = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; moved: boolean; scrub: boolean } | null>(
    null,
  );

  const spring = useSpring(year, { stiffness: 260, damping: 34, mass: 0.6 });
  const left = useTransform(
    spring,
    (v) => ((v - run.from) * 12 * 100) / total + '%',
  );
  const counter = useTransform(spring, (v) => String(Math.round(v)));

  const pick = (y: number) => {
    const next = Math.min(run.to, Math.max(run.from, y));
    setYear(next);
    if (reduce) spring.jump(next);
    else spring.set(next);
  };

  const yearAt = (clientX: number) => {
    const rect = axis.current!.getBoundingClientRect();
    return (
      run.from + Math.floor(((clientX - rect.left) / rect.width) * (total / 12))
    );
  };

  const onDown = (event: PointerEvent, scrub: boolean) => {
    if (event.button !== 0) return;
    drag.current = { x: event.clientX, moved: false, scrub };
    if (scrub) {
      event.currentTarget.setPointerCapture(event.pointerId);
      pick(yearAt(event.clientX));
    }
  };
  const onMove = (event: PointerEvent) => {
    const state = drag.current;
    if (!state) return;
    if (Math.abs(event.clientX - state.x) > 4 && event.pointerType !== 'touch')
      state.moved = state.scrub = true;
    if (state.scrub) pick(yearAt(event.clientX));
  };
  const onUp = () => {
    drag.current = null;
  };

  const issues = grouped.get(year) ?? [];
  const byMonth = new Map(issues.map((issue) => [issue.m, issue]));
  const hovered = hover === null ? null : run.issues[hover];

  return (
    <>
      <RunHeader run={run} />
      <section className="pt-16 md:pt-20">
        <div className="bi-mono flex justify-between px-6 md:px-12">
          <span>The run, month by month</span>
          <span className="hidden text-neutral-500 md:inline">
            {hovered ? hovered.label : 'Drag or use ← → to scrub'}
          </span>
        </div>
        <div className="mt-6 overflow-x-auto overscroll-x-contain px-6 pb-2 [scrollbar-width:none] md:overflow-visible md:px-12">
          <div
            ref={axis}
            role="slider"
            tabIndex={0}
            aria-label={run.name + ' year'}
            aria-valuemin={run.from}
            aria-valuemax={run.to}
            aria-valuenow={year}
            className="relative select-none outline-none focus-visible:ring-1 focus-visible:ring-neutral-900"
            style={{ minWidth: all.length * 44 }}
            onKeyDown={(event) => {
              const step = {
                ArrowLeft: -1,
                ArrowRight: 1,
                ArrowUp: 1,
                ArrowDown: -1,
              }[event.key];
              if (step) {
                event.preventDefault();
                pick(year + step * (event.shiftKey ? 5 : 1));
              }
              if (event.key === 'Home') pick(run.from);
              if (event.key === 'End') pick(run.to);
            }}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <div
              className="relative h-9 cursor-grab touch-none active:cursor-grabbing"
              onPointerDown={(event) => onDown(event, true)}
            >
              <motion.div
                className="absolute bottom-0 h-5 border-x border-t border-neutral-900"
                style={{ left, width: 1200 / total + '%' }}
              >
                <span className="bi-mono absolute -top-5 left-0 tabular-nums">
                  <motion.span>{counter}</motion.span>
                </span>
              </motion.div>
            </div>
            <div
              className="relative mt-1.5 h-[clamp(140px,22vw,240px)] cursor-crosshair touch-pan-x"
              onPointerDown={(event) => onDown(event, false)}
              onPointerLeave={() => setHover(null)}
            >
              {run.issues.map((issue, index) => (
                <button
                  key={issue.id}
                  type="button"
                  tabIndex={-1}
                  aria-label={run.name + ', ' + issue.label}
                  className="absolute top-0 h-full transition-[filter,opacity] duration-300"
                  style={{
                    ...atlasStyle(run, index, 240, 6, 0.3),
                    left:
                      (monthIndex(run, issue.y, issue.m) * 100) / total + '%',
                    width: 'calc(' + 100 / total + '% + 0.5px)',
                    opacity: issue.y === year || hover !== null ? 1 : 0.82,
                  }}
                  onPointerEnter={() => setHover(index)}
                  onClick={(event) => {
                    if (drag.current?.moved) return;
                    open({
                      run,
                      issue,
                      from: event.currentTarget.getBoundingClientRect(),
                      source: 'spine',
                    });
                  }}
                />
              ))}
            </div>
            <div
              className="relative mt-3 h-4 cursor-grab touch-none"
              onPointerDown={(event) => onDown(event, true)}
            >
              {all.map((y) => (
                <span
                  key={y}
                  className={
                    'bi-mono absolute top-0 tabular-nums transition-colors ' +
                    (y === year ? 'text-neutral-900' : 'text-neutral-500') +
                    ((y - run.from) % 2 && all.length > 26
                      ? ' hidden xl:inline'
                      : '')
                  }
                  style={{ left: ((y - run.from) * 1200) / total + '%' }}
                >
                  {y}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="px-6 pb-24 pt-14 md:px-12 md:pt-20">
        <div className="flex items-end justify-between gap-6">
          <motion.p
            aria-live="polite"
            className="bi-display text-[clamp(96px,19vw,300px)] tabular-nums"
          >
            {counter}
          </motion.p>
          <dl className="bi-mono mb-3 grid shrink-0 grid-cols-[auto_auto] gap-x-3 gap-y-1 whitespace-nowrap md:gap-x-5">
            <dt className="text-neutral-500">Issues</dt>
            <dd>{issues.length} of 12</dd>
            <dt className="text-neutral-500">Missing</dt>
            <dd>
              {12 - issues.length
                ? MONTHS.filter((_, m) => !byMonth.has(m + 1)).length > 4
                  ? 12 - issues.length + ' months'
                  : MONTHS.filter((_, m) => !byMonth.has(m + 1)).join(' ')
                : 'None'}
            </dd>
          </dl>
        </div>
        <div className="mt-6 grid grid-cols-4 gap-x-3 gap-y-6 rounded-[20px] bg-[#F3F3F3] p-4 sm:grid-cols-6 md:p-6 xl:grid-cols-12">
          {MONTHS.map((month, m) => {
            const issue = byMonth.get(m + 1);
            return (
              <div key={month} className="flex flex-col justify-end">
                {issue ? (
                  <motion.button
                    key={issue.id}
                    type="button"
                    className="block w-full"
                    initial={reduce ? false : { opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.5,
                      delay: m * 0.025,
                      ease: [0.2, 0.8, 0.1, 1],
                    }}
                    whileHover={reduce ? undefined : { y: -4 }}
                    onClick={(event) =>
                      open({
                        run,
                        issue,
                        from: event.currentTarget.getBoundingClientRect(),
                        source: 'cover',
                      })
                    }
                  >
                    <Cover
                      issue={issue}
                      width={192}
                      className="w-full object-cover shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                      style={{ aspectRatio: String(clampAspect(issue.a)) }}
                    />
                  </motion.button>
                ) : (
                  <div className="aspect-[0.76] w-full rounded-[3px] border border-dashed border-neutral-300" />
                )}
                <span
                  className={
                    'bi-mono mt-2 ' +
                    (issue ? 'text-neutral-900' : 'text-neutral-500')
                  }
                >
                  {month}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
};
