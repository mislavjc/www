'use client';

import { useState, type MouseEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';

import { atlasFor, atlasStyle } from '../../lib/atlas';
import { runs, years, type Issue, type Run } from '../../lib/data';
import { Cover } from '../cover';
import { useNearDecoded } from '../hero/util';
import { useOpenIssue } from '../reader/context';
import { preloadIssue } from '../reader/gl-store';

import { clampAspect, EASE, ENTER, useWidth } from './shared';

const months = (run: Run) => (run.to - run.from + 1) * 12;
const at = (run: Run, y: number, m: number) => (y - run.from) * 12 + m - 1;

const MOVE = 320;

export const WallBrowse = () => {
  const open = useOpenIssue();
  const reduce = useReducedMotion();
  const [runIndex, setRunIndex] = useState(0);
  const [mode, setMode] = useState<'wall' | 'shelf'>('wall');
  const [start, setStart] = useState(0);
  const [titles, setTitles] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [instant, setInstant] = useState(false);
  const [enter, setEnter] = useState(false);
  const [stage, width] = useWidth();
  const run = runs[runIndex];
  const n = run.issues.length;

  const small = width < 640;
  const per = small ? 2 : width < 1000 ? 3 : 5;
  const first = Math.min(start, Math.max(0, n - per));
  const shown = run.issues.slice(first, first + per);
  const gap = small ? 10 : 16;
  const pad = small ? 14 : 28;
  const cardW = (width - gap * (per - 1)) / per;
  const coverH = Math.min(small ? 250 : 420, (cardW - pad * 2) / 0.72);
  const cardH = coverH + pad * 2;
  const stageH = cardH + 34;
  const shelfH = small ? 170 : 300;
  const near = useNearDecoded(stage, [atlasFor(run, shelfH)]);
  const shelfTop = Math.max(26, (stageH - shelfH) / 2 - 14);
  const total = months(run);
  const sliceW = width / total;
  const isWall = mode === 'wall';

  const transition = (parts: [string, number, string, number?][]) => {
    if (instant) return 'none';
    const kept = reduce ? parts.filter(([prop]) => prop === 'opacity') : parts;
    return (
      kept
        .map(
          ([prop, ms, ease, delay = 0]) =>
            prop +
            ' ' +
            (reduce ? Math.min(ms, 150) : ms) +
            'ms ' +
            ease +
            ' ' +
            (reduce ? 0 : delay) +
            'ms',
        )
        .join(', ') || 'none'
    );
  };

  const coverBox = (k: number) => {
    const issue = shown[k];
    const w = coverH * clampAspect(issue.a);
    return { x: k * (cardW + gap) + (cardW - w) / 2, y: pad, w };
  };

  const byPointer = (event: MouseEvent) => event.detail !== 0;

  const go = (delta: number, event: MouseEvent) => {
    setEnter(byPointer(event));
    setStart(Math.min(Math.max(0, n - per), Math.max(0, first + delta * per)));
  };

  const shelfX = (index: number) =>
    at(run, run.issues[index].y, run.issues[index].m) * sliceW;
  const firstX = shelfX(first);
  const lastX = shelfX(Math.min(n - 1, first + per - 1)) + sliceW;
  const hovered = hover === null ? null : run.issues[hover];

  const card = (k: number) =>
    isWall
      ? transition([
          ['opacity', 200, ENTER, 120 + k * 20],
          ['transform', 200, ENTER, 120 + k * 20],
        ])
      : transition([
          ['opacity', 140, ENTER],
          ['transform', 140, ENTER],
        ]);

  const bracket = isWall
    ? transition([['opacity', 100, ENTER]])
    : transition([
        ['opacity', 150, ENTER, 250],
        ['transform', 300, EASE],
      ]);

  const inWindow = (index: number) => index >= first && index < first + per;

  /** One spine; the ones off the wall's window fade together as one layer. */
  const spine = (issue: Issue, index: number) => {
    const k = index - first;
    const x = shelfX(index);
    let transform = 'translate(' + x + 'px,' + shelfTop + 'px)';
    if (isWall && inWindow(index)) {
      const box = coverBox(k);
      transform =
        'translate(' +
        box.x +
        'px,' +
        box.y +
        'px) scale(' +
        box.w / sliceW +
        ',' +
        coverH / shelfH +
        ')';
    }
    return (
      <button
        key={issue.id}
        type="button"
        tabIndex={isWall ? -1 : 0}
        aria-label={run.name + ', ' + issue.label}
        className="absolute left-0 top-0 origin-top-left"
        style={{
          ...(near
            ? atlasStyle(run, index, shelfH, 6, 0.3)
            : { backgroundColor: issue.s }),
          width: sliceW + 0.5,
          height: shelfH,
          transform,
          pointerEvents: isWall ? 'none' : 'auto',
          ...(inWindow(index)
            ? {
                willChange: 'transform',
                opacity: isWall ? 0 : 1,
                transition: isWall
                  ? transition([
                      ['transform', MOVE, EASE],
                      ['opacity', 100, ENTER],
                    ])
                  : transition([
                      ['transform', MOVE, EASE],
                      ['opacity', 160, ENTER, 160],
                    ]),
              }
            : null),
        }}
        onPointerEnter={() => {
          setHover(index);
          preloadIssue(issue);
        }}
        onPointerLeave={() => setHover(null)}
        onFocus={() => preloadIssue(issue)}
        onPointerDown={() => preloadIssue(issue, 0)}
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
  };
  return (
    <section id="browse" className="px-6 py-24 md:px-12 md:py-32">
      <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <h2 className="bi-display">
          {run.name}
          <br />
          <span className="text-(--bi-muted)">
            {run.from}–{run.to}
          </span>
        </h2>
        <dl className="bi-label grid shrink-0 grid-cols-[auto_auto] gap-x-4 gap-y-1">
          <dt className="text-(--bi-muted)">Place</dt>
          <dd>{run.place}</dd>
          <dt className="text-(--bi-muted)">View</dt>
          <dd className="flex gap-3">
            {(['wall', 'shelf'] as const).map((key) => (
              <button
                key={key}
                type="button"
                className="bi-link bi-label"
                aria-current={mode === key}
                onClick={(event) => {
                  setInstant(!byPointer(event));
                  setMode(key);
                }}
              >
                {key}
              </button>
            ))}
          </dd>
        </dl>
      </div>

      <div
        ref={stage}
        className="relative mt-12 md:mt-16"
        style={{ height: width ? stageH : 480 }}
      >
        {width ? (
          <>
            {shown.map((issue, k) => (
              <div
                key={'card-' + k}
                aria-hidden
                className="absolute left-0 top-0 rounded-(--bi-radius) bg-(--bi-surface)"
                style={{
                  width: cardW,
                  height: cardH,
                  transform:
                    'translate(' +
                    k * (cardW + gap) +
                    'px,0) scale(' +
                    (isWall ? 1 : 0.97) +
                    ')',
                  opacity: isWall ? 1 : 0,
                  transition: card(k),
                }}
              />
            ))}
            {shown.map((issue, k) => (
              <div
                key={'caption-' + issue.id}
                className="bi-label absolute left-0 flex justify-between gap-3"
                style={{
                  width: cardW,
                  top: cardH + 12,
                  transform: 'translateX(' + k * (cardW + gap) + 'px)',
                  opacity: isWall ? 1 : 0,
                  transition: card(k),
                }}
              >
                <span className="truncate">{run.name}</span>
                <span className="shrink-0 text-(--bi-muted)">
                  {issue.label}
                </span>
              </div>
            ))}

            {[firstX, Math.max(firstX + 4, lastX) - 1].map((x, side) => (
              <span
                key={side}
                aria-hidden
                className="absolute left-0 h-4 w-px bg-(--bi-ink)"
                style={{
                  top: shelfTop - 22,
                  transform: 'translateX(' + x + 'px)',
                  opacity: isWall ? 0 : 1,
                  transition: bracket,
                }}
              />
            ))}
            <span
              aria-hidden
              className="absolute left-0 h-px w-[100px] origin-left bg-(--bi-ink)"
              style={{
                top: shelfTop - 22,
                transform:
                  'translateX(' +
                  firstX +
                  'px) scaleX(' +
                  Math.max(4, lastX - firstX) / 100 +
                  ')',
                opacity: isWall ? 0 : 1,
                transition: bracket,
              }}
            />

            <div
              className="absolute inset-0"
              style={{
                pointerEvents: 'none',
                opacity: isWall ? 0 : 1,
                transition: isWall
                  ? transition([['opacity', 100, ENTER]])
                  : transition([['opacity', 200, ENTER, 40]]),
              }}
            >
              {run.issues.map((issue, index) =>
                inWindow(index) ? null : spine(issue, index),
              )}
            </div>
            {run.issues.map((issue, index) =>
              inWindow(index) ? spine(issue, index) : null,
            )}

            {shown.map((issue, k) => {
              const box = coverBox(k);
              const x = shelfX(first + k);
              return (
                <div
                  key={'cover-' + issue.id}
                  className="absolute left-0 top-0 origin-top-left will-change-transform"
                  style={{
                    width: box.w,
                    height: coverH,
                    transform: isWall
                      ? 'translate(' + box.x + 'px,' + box.y + 'px)'
                      : 'translate(' +
                        x +
                        'px,' +
                        shelfTop +
                        'px) scale(' +
                        sliceW / box.w +
                        ',' +
                        shelfH / coverH +
                        ')',
                    opacity: isWall ? 1 : 0,
                    pointerEvents: isWall ? 'auto' : 'none',
                    transition: isWall
                      ? transition([
                          ['transform', MOVE, EASE],
                          ['opacity', 100, ENTER],
                        ])
                      : transition([
                          ['transform', MOVE, EASE],
                          ['opacity', 160, ENTER, 160],
                        ]),
                  }}
                >
                  <motion.button
                    type="button"
                    className="block h-full w-full"
                    initial={enter ? { opacity: 0, y: reduce ? 0 : 8 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.24,
                      delay: reduce ? 0 : k * 0.03,
                      ease: [0.32, 0.72, 0, 1],
                    }}
                    onPointerEnter={() => preloadIssue(issue)}
                    onFocus={() => preloadIssue(issue)}
                    onPointerDown={() => preloadIssue(issue, 0)}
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
                      width={384}
                      className="h-full w-full object-cover"
                      style={{ aspectRatio: 'auto' }}
                    />
                  </motion.button>
                </div>
              );
            })}

            <div
              className="bi-label absolute left-0 right-0 flex justify-between text-(--bi-muted)"
              style={{
                top: shelfTop + shelfH + 10,
                opacity: isWall ? 0 : 1,
                pointerEvents: isWall ? 'none' : 'auto',
                transition: isWall
                  ? transition([['opacity', 100, ENTER]])
                  : transition([['opacity', 150, ENTER, 250]]),
              }}
            >
              {years(run)
                .filter((y) => (y - run.from) % (small ? 10 : 5) === 0)
                .map((y) => (
                  <button
                    key={y}
                    type="button"
                    className="bi-link absolute tabular-nums"
                    style={{ left: (y - run.from) * 12 * sliceW }}
                    onClick={() => {
                      const index = run.issues.findIndex((i) => i.y >= y);
                      if (index >= 0) setStart(index);
                    }}
                  >
                    {y}
                  </button>
                ))}
              <span className="absolute right-0 text-(--bi-ink)">
                {hovered ? hovered.label : ''}
              </span>
            </div>
          </>
        ) : null}
      </div>

      <div className="bi-label mt-12 flex flex-wrap items-baseline justify-between gap-4">
        <div className="flex gap-4">
          <button
            type="button"
            className="bi-link"
            disabled={first === 0}
            onClick={(event) => go(-1, event)}
          >
            Prev
          </button>
          <button
            type="button"
            className="bi-link"
            disabled={first >= n - per}
            onClick={(event) => go(1, event)}
          >
            Next
          </button>
          <span className="text-(--bi-muted) tabular-nums">
            {first + 1}–{first + shown.length} / {n}
          </span>
        </div>
        <div className="flex gap-4">
          <Link href={'/lab/back-issues/' + run.slug} className="bi-link">
            The run →
          </Link>
          <button
            type="button"
            className="bi-link"
            aria-current={titles}
            onClick={() => setTitles((t) => !t)}
          >
            All titles
          </button>
        </div>
      </div>
      {titles ? (
        <ul className="bi-label mt-4 grid grid-cols-2 gap-x-6 gap-y-1 md:flex md:justify-end md:gap-6">
          {runs.map((item, i) => (
            <li key={item.slug}>
              <button
                type="button"
                className="bi-link"
                aria-current={i === runIndex}
                onClick={(event) => {
                  setEnter(byPointer(event));
                  setRunIndex(i);
                  setStart(0);
                  setTitles(false);
                }}
              >
                {item.name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
};
