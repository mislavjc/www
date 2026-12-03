'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

import { coverUrl, getRun, runs, type Run } from '../../lib/data';
import { Letters } from '../letters';
import { useOpenIssue } from '../reader/context';

import { markInput, useBox } from './util';
import { ENTER, LIFT, PLANK, spineColor, spineHeights } from './v5';

const POP = [0.32, 0.72, 0, 1] as const;
const SLIDE = [0.645, 0.045, 0.355, 1] as const;

const GAP = 1;
const YEAR_GAP = 6;
const SHELF = 300;
const PAD = 24;

const decadesOf = (run: Run) => {
  const out: number[] = [];
  for (let d = Math.floor(run.from / 10) * 10; d <= run.to; d += 10) {
    if (run.issues.some((issue) => issue.y >= d && issue.y < d + 10))
      out.push(d);
  }
  return out;
};

const countIn = (run: Run, d: number) =>
  run.issues.filter((issue) => issue.y >= d && issue.y < d + 10).length;

const densest = (run: Run) =>
  decadesOf(run).reduce((best, d) =>
    countIn(run, d) > countIn(run, best) ? d : best,
  );

export const DecadeHero = () => {
  const open = useOpenIssue();
  const reduced = useReducedMotion();
  const [slug, setSlug] = useState('arts-architecture');
  const run = getRun(slug)!;
  const [decade, setDecade] = useState(() => densest(run));
  const [hover, setHover] = useState<{
    i: number;
    x: number;
    keyboard: boolean;
  } | null>(null);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const { width: stageW } = useBox(stage, { width: 1440, height: 0 });
  const { width: sectionW } = useBox(section, { width: 1440, height: 0 });

  const issues = run.issues
    .map((issue, index) => ({ issue, index }))
    .filter(({ issue }) => issue.y >= decade && issue.y < decade + 10);
  const heights = spineHeights(
    issues.map(({ issue }) => issue),
    SHELF,
  );
  const yearCount = new Set(issues.map(({ issue }) => issue.y)).size;
  const gaps = (issues.length - yearCount) * GAP + (yearCount - 1) * YEAR_GAP;
  const spine = Math.min(
    12,
    Math.max(stageW < 640 ? 7 : 2, (stageW - PAD * 2 - gaps) / issues.length),
  );

  const positions: number[] = [];
  let x = 0;
  issues.forEach(({ issue }, i) => {
    if (i > 0) x += issues[i - 1].issue.y === issue.y ? GAP : YEAR_GAP;
    positions.push(x);
    x += spine;
  });
  const shelfW = x;
  const left = Math.max(PAD, (stageW - shelfW) / 2);
  const years = [...new Set(issues.map(({ issue }) => issue.y))].map((y) => {
    const first = issues.findIndex(({ issue }) => issue.y === y);
    const last = issues.findLastIndex(({ issue }) => issue.y === y);
    return {
      y,
      left: positions[first],
      width: positions[last] + spine - positions[first],
    };
  });

  const active = hover === null ? null : issues[hover.i];
  const cardW = sectionW < 640 ? 240 : 330;
  const coverW = cardW - 32;
  const cardX =
    hover === null
      ? 0
      : Math.max(16, Math.min(sectionW - cardW - 16, hover.x - cardW / 2));
  const origin = hover === null ? cardW / 2 : hover.x - cardX;
  const still = reduced || hover?.keyboard;

  const pull = (el: HTMLElement, i: number, keyboard: boolean) => {
    const rect = el.getBoundingClientRect();
    const base = section.current!.getBoundingClientRect();
    markInput(stage.current, keyboard);
    setHover({ i, x: rect.left + rect.width / 2 - base.left, keyboard });
  };

  const choose = (next: string) => {
    setSlug(next);
    setDecade(densest(getRun(next)!));
    setHover(null);
  };

  return (
    <section
      ref={section}
      className="relative pt-12 md:pt-16"
      onPointerLeave={() => setHover(null)}
    >
      <div className="flex flex-col gap-8 px-6 md:flex-row md:items-end md:justify-between md:px-12">
        <h1 className="bi-display">
          <Letters key={slug + decade} text={'The ' + decade + 's,'} />
          <br />
          <span className="text-(--bi-muted)">
            <Letters
              key={'b' + slug + decade}
              text="spine by spine."
              delay={200}
            />
          </span>
        </h1>
        <div className="bi-label flex flex-col gap-3 md:max-w-[46%] md:items-end">
          <nav className="flex flex-wrap gap-x-4 gap-y-1 md:justify-end">
            {runs.map((r) => (
              <button
                key={r.slug}
                type="button"
                className="bi-link"
                aria-current={r.slug === slug}
                onClick={() => choose(r.slug)}
              >
                {r.name}
              </button>
            ))}
          </nav>
          <nav className="flex flex-wrap gap-x-4 gap-y-1 text-(--bi-muted) md:justify-end">
            {decadesOf(run).map((d) => (
              <button
                key={d}
                type="button"
                className="bi-link aria-[current=true]:text-(--bi-ink)"
                aria-current={d === decade}
                onClick={() => {
                  setDecade(d);
                  setHover(null);
                }}
              >
                {d}s · {countIn(run, d)}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <AnimatePresence>
        {active && hover ? (
          <motion.button
            key="card"
            type="button"
            aria-label={'Open ' + run.name + ', ' + active.issue.label}
            className="absolute z-30 rounded-(--bi-radius) bg-(--bi-paper) p-4 text-left"
            style={{
              width: cardW,
              bottom: SHELF + 56 + 16,
              left: 0,
              boxShadow: LIFT,
              transformOrigin: origin + 'px 100%',
            }}
            initial={
              still
                ? { opacity: 0, x: cardX }
                : { opacity: 0, x: cardX, y: 8, scale: 0.95 }
            }
            animate={{ opacity: 1, x: cardX, y: 0, scale: 1 }}
            exit={
              reduced
                ? { opacity: 0, transition: { duration: 0.12 } }
                : {
                    opacity: 0,
                    y: 6,
                    scale: 0.97,
                    transition: { duration: 0.14, ease: POP },
                  }
            }
            transition={
              hover?.keyboard
                ? { duration: 0 }
                : {
                    duration: reduced ? 0.15 : 0.2,
                    ease: POP,
                    x: { duration: reduced ? 0 : 0.2, ease: SLIDE },
                  }
            }
            onClick={(event) =>
              open({
                run,
                issue: active.issue,
                from: event.currentTarget
                  .querySelector('img')!
                  .getBoundingClientRect(),
                source: 'cover',
              })
            }
          >
            <span
              className="block overflow-hidden rounded-[8px]"
              style={{
                width: coverW,
                height: Math.round((coverW * 384) / 298),
                background: active.issue.c,
              }}
            >
              {/* oxlint-disable-next-line nextjs/no-img-element */}
              <img
                key={active.issue.id}
                src={coverUrl(active.issue.id, 600)}
                alt=""
                decoding="async"
                draggable={false}
                className="h-full w-full object-cover"
              />
            </span>
            <span className="bi-label mt-3 flex justify-between gap-3">
              <span>{active.issue.label}</span>
              <span className="flex items-center gap-2 text-(--bi-muted)">
                <span
                  className="inline-block size-2.5"
                  style={{ background: spineColor(active.issue) }}
                />
                {spineColor(active.issue)}
              </span>
            </span>
          </motion.button>
        ) : null}
      </AnimatePresence>

      <div
        ref={stage}
        className="relative mt-12 overflow-x-auto overflow-y-hidden pt-8 [scrollbar-width:none]"
        onScroll={() => setHover(null)}
      >
        <div
          className="relative"
          style={{ width: left * 2 + shelfW, height: SHELF + 56 }}
        >
          <div
            className="absolute top-0"
            style={{ left, width: shelfW, height: SHELF }}
          >
            {issues.map(({ issue }, i) => {
              const on = hover?.i === i;
              const near = hover !== null && Math.abs(i - hover.i) === 1;
              return (
                <button
                  key={issue.id}
                  type="button"
                  aria-label={run.name + ', ' + issue.label}
                  className="absolute bottom-0 outline-none motion-reduce:!transition-none"
                  style={{
                    left: positions[i],
                    width: spine,
                    height: heights[i],
                    background: on ? 'var(--bi-paper)' : spineColor(issue),
                    boxShadow: on
                      ? 'inset 0 0 0 1px var(--bi-rule)'
                      : undefined,
                    transform: near ? 'translateY(-8px)' : undefined,
                    transition:
                      'transform 150ms ' + ENTER + ', background 120ms',
                  }}
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse')
                      pull(event.currentTarget, i, false);
                  }}
                  onFocus={(event) =>
                    pull(
                      event.currentTarget,
                      i,
                      event.currentTarget.matches(':focus-visible'),
                    )
                  }
                  onClick={(event) =>
                    open({
                      run,
                      issue,
                      from: event.currentTarget.getBoundingClientRect(),
                      source: 'spine',
                    })
                  }
                />
              );
            })}
            <div
              className="absolute top-full h-[2px]"
              style={{ background: PLANK, left: -left, right: -left }}
            />
            {years.map((year) => (
              <span
                key={year.y}
                className="bi-label absolute top-full mt-[2px] text-(--bi-muted) tabular-nums"
                style={{ left: year.left, width: year.width }}
              >
                <span className="block h-2 w-px bg-(--bi-muted)" />
                <span className="mt-1 block">
                  {year.y % 5 === 0 || year.width > 72
                    ? year.y
                    : String(year.y).slice(2)}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="bi-label flex justify-between gap-4 px-6 pt-1 md:px-12">
        <span className="text-(--bi-muted)">
          {run.name} · {issues.length} spines at {Math.round(spine * 10) / 10}px
        </span>
        <span className="text-(--bi-muted)" aria-live="polite">
          {active ? active.issue.label : null}
        </span>
      </div>
    </section>
  );
};
