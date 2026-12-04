'use client';

import { useState, type MouseEvent } from 'react';
import { motion, useReducedMotion, type Transition } from 'motion/react';

import { atlasFor, atlasStyle } from '../../lib/atlas';
import { runs, years, type Issue, type Run } from '../../lib/data';
import { setParam, useParam } from '../../lib/variants';
import { Cover } from '../cover';
import { useNearDecoded } from '../hero/util';
import { LabLink as Link } from '../lab-link';
import { useOpenIssue } from '../reader/context';
import { preloadIssue } from '../reader/gl-store';

import { clampAspect, useWidth } from './shared';

const months = (run: Run) => (run.to - run.from + 1) * 12;
const at = (run: Run, y: number, m: number) => (y - run.from) * 12 + m - 1;

const MOVE = 320;
const EASE = [0.645, 0.045, 0.355, 1] as const;
const ENTER = [0.32, 0.72, 0, 1] as const;

export const WallBrowse = () => {
  const open = useOpenIssue();
  const reduce = useReducedMotion();
  /** The title, view and window live in the URL, so reloads, Back and shared links keep them. */
  const title = useParam('title');
  const runIndex = Math.max(
    0,
    runs.findIndex((item) => item.slug === title),
  );
  const setRunIndex = (index: number) =>
    setParam('title', index ? runs[index].slug : null);
  const mode = useParam('view') === 'shelf' ? 'shelf' : 'wall';
  const setMode = (next: 'wall' | 'shelf') =>
    setParam('view', next === 'shelf' ? next : null);
  const start = Number(useParam('at')) || 0;
  const setStart = (index: number) =>
    setParam('at', index ? String(index) : null);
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

  /**
   * Motion runs every move here as a hardware-accelerated transform and
   * opacity animation. Reduced motion keeps the fades, at most 150ms, and
   * jumps the moves; keyboard toggles are instant.
   */
  const tween = (
    ms: number,
    ease: typeof EASE | typeof ENTER,
    delay = 0,
    move = false,
  ): Transition => ({
    duration:
      instant || (reduce && move)
        ? 0
        : (reduce ? Math.min(ms, 150) : ms) / 1000,
    delay: instant || reduce ? 0 : delay / 1000,
    ease: [...ease],
  });
  const fade = (ms: number, delay = 0) => ({
    opacity: tween(ms, ENTER, delay),
  });
  const moveFade = (ms: number, fadeMs: number, fadeDelay = 0) => ({
    transform: tween(ms, EASE, 0, true),
    opacity: tween(fadeMs, ENTER, fadeDelay),
  });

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

  const card = (k: number): Transition =>
    isWall
      ? {
          opacity: tween(200, ENTER, 120 + k * 20),
          transform: tween(200, ENTER, 120 + k * 20, true),
        }
      : { opacity: tween(140, ENTER), transform: tween(140, ENTER, 0, true) };

  const bracket: Transition = isWall
    ? fade(100)
    : { opacity: tween(150, ENTER, 250), transform: tween(300, EASE, 0, true) };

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
    const style = {
      ...(near
        ? atlasStyle(run, index, shelfH, 6, 0.3)
        : { backgroundColor: issue.s }),
      width: sliceW + 0.5,
      height: shelfH,
      pointerEvents: isWall ? ('none' as const) : ('auto' as const),
    };
    const Spine = inWindow(index) ? motion.button : 'button';
    return (
      <Spine
        key={issue.id}
        type="button"
        tabIndex={isWall ? -1 : 0}
        aria-hidden={isWall || undefined}
        aria-label={run.name + ', ' + issue.label}
        className="absolute left-0 top-0 origin-top-left"
        {...(inWindow(index)
          ? {
              style,
              initial: false,
              animate: { transform, opacity: isWall ? 0 : 1 },
              transition: isWall
                ? moveFade(MOVE, 100)
                : moveFade(MOVE, 160, 160),
            }
          : { style: { ...style, transform } })}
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
              <motion.div
                key={'card-' + k}
                aria-hidden
                className="absolute left-0 top-0 rounded-(--bi-radius) bg-(--bi-surface)"
                style={{ width: cardW, height: cardH }}
                initial={false}
                animate={{
                  transform:
                    'translate(' +
                    k * (cardW + gap) +
                    'px,0px) scale(' +
                    (isWall ? 1 : 0.97) +
                    ')',
                  opacity: isWall ? 1 : 0,
                }}
                transition={card(k)}
              />
            ))}
            {shown.map((issue, k) => (
              <motion.div
                key={'caption-' + issue.id}
                className="bi-label absolute left-0 flex justify-between gap-3"
                style={{
                  width: cardW,
                  top: cardH + 12,
                  transform: 'translateX(' + k * (cardW + gap) + 'px)',
                }}
                initial={false}
                animate={{ opacity: isWall ? 1 : 0 }}
                transition={card(k)}
              >
                <span className="truncate">{run.name}</span>
                <span className="shrink-0 text-(--bi-muted)">
                  {issue.label}
                </span>
              </motion.div>
            ))}

            {[firstX, Math.max(firstX + 4, lastX) - 1].map((x, side) => (
              <motion.span
                key={side}
                aria-hidden
                className="absolute left-0 h-4 w-px bg-(--bi-ink)"
                style={{ top: shelfTop - 22 }}
                initial={false}
                animate={{
                  transform: 'translateX(' + x + 'px)',
                  opacity: isWall ? 0 : 1,
                }}
                transition={bracket}
              />
            ))}
            <motion.span
              aria-hidden
              className="absolute left-0 h-px w-[100px] origin-left bg-(--bi-ink)"
              style={{ top: shelfTop - 22 }}
              initial={false}
              animate={{
                transform:
                  'translateX(' +
                  firstX +
                  'px) scaleX(' +
                  Math.max(4, lastX - firstX) / 100 +
                  ')',
                opacity: isWall ? 0 : 1,
              }}
              transition={bracket}
            />

            <motion.div
              className="absolute inset-0"
              style={{ pointerEvents: 'none' }}
              initial={false}
              animate={{ opacity: isWall ? 0 : 1 }}
              transition={isWall ? fade(100) : fade(200, 40)}
            >
              {run.issues.map((issue, index) =>
                inWindow(index) ? null : spine(issue, index),
              )}
            </motion.div>
            {run.issues.map((issue, index) =>
              inWindow(index) ? spine(issue, index) : null,
            )}

            {shown.map((issue, k) => {
              const box = coverBox(k);
              const x = shelfX(first + k);
              return (
                <motion.div
                  key={'cover-' + issue.id}
                  className="absolute left-0 top-0 origin-top-left"
                  style={{
                    width: box.w,
                    height: coverH,
                    pointerEvents: isWall ? 'auto' : 'none',
                  }}
                  initial={false}
                  animate={{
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
                  }}
                  transition={
                    isWall ? moveFade(MOVE, 100) : moveFade(MOVE, 160, 160)
                  }
                >
                  <motion.button
                    type="button"
                    tabIndex={isWall ? 0 : -1}
                    aria-hidden={!isWall || undefined}
                    aria-label={run.name + ', ' + issue.label}
                    className="block h-full w-full"
                    initial={enter ? { opacity: 0, y: reduce ? 0 : 8 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.24,
                      delay: reduce ? 0 : k * 0.03,
                      ease: [...ENTER],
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
                </motion.div>
              );
            })}

            <motion.div
              inert={isWall}
              className="bi-label absolute left-0 right-0 flex justify-between text-(--bi-muted)"
              style={{
                top: shelfTop + shelfH + 10,
                pointerEvents: isWall ? 'none' : 'auto',
              }}
              initial={false}
              animate={{ opacity: isWall ? 0 : 1 }}
              transition={isWall ? fade(100) : fade(150, 250)}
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
            </motion.div>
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
        <ul className="bi-label mt-4 grid grid-cols-2 gap-x-6 gap-y-3 md:flex md:justify-end md:gap-6">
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
