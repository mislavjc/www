'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import Link from 'next/link';

import { atlasStyle } from '../../lib/atlas';
import { runs, years, type Run } from '../../lib/data';
import { Cover } from '../cover';
import { useOpenIssue } from '../reader/context';

import { clampAspect, EASE, useWidth } from './shared';

const months = (run: Run) => (run.to - run.from + 1) * 12;
const at = (run: Run, y: number, m: number) => (y - run.from) * 12 + m - 1;

export const WallBrowse = () => {
  const open = useOpenIssue();
  const [runIndex, setRunIndex] = useState(0);
  const [mode, setMode] = useState<'wall' | 'shelf'>('wall');
  const [start, setStart] = useState(0);
  const [titles, setTitles] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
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
  const shelfTop = Math.max(26, (stageH - shelfH) / 2 - 14);
  const total = months(run);
  const sliceW = width / total;
  const isWall = mode === 'wall';

  const coverBox = (k: number) => {
    const issue = shown[k];
    const w = coverH * clampAspect(issue.a);
    return { x: k * (cardW + gap) + (cardW - w) / 2, y: pad, w };
  };

  const go = (delta: number) => {
    setStart(Math.min(Math.max(0, n - per), Math.max(0, first + delta * per)));
  };

  const shelfX = (index: number) =>
    at(run, run.issues[index].y, run.issues[index].m) * sliceW;
  const firstX = shelfX(first);
  const lastX = shelfX(Math.min(n - 1, first + per - 1)) + sliceW;
  const hovered = hover === null ? null : run.issues[hover];

  return (
    <section id="browse" className="px-6 py-24 md:px-12 md:py-32">
      <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <h2 className="bi-display text-[clamp(48px,8vw,128px)]">
          {run.name}
          <br />
          <span className="text-neutral-300">
            {run.from}–{run.to}
          </span>
        </h2>
        <dl className="bi-mono grid shrink-0 grid-cols-[auto_auto] gap-x-5 gap-y-1">
          <dt className="text-neutral-400">Issues</dt>
          <dd>{n}</dd>
          <dt className="text-neutral-400">Place</dt>
          <dd>{run.place}</dd>
          <dt className="text-neutral-400">Showing</dt>
          <dd>
            {shown[0]?.label} – {shown.at(-1)?.label}
          </dd>
          <dt className="text-neutral-400">View</dt>
          <dd className="flex gap-3">
            {(['wall', 'shelf'] as const).map((key) => (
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
                className="absolute left-0 top-0 rounded-[18px] bg-[#F3F3F3] transition-[opacity,transform] duration-500 motion-reduce:transition-none"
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
                  transitionDelay: isWall ? 250 + k * 40 + 'ms' : '0ms',
                }}
              />
            ))}
            {shown.map((issue, k) => (
              <div
                key={'caption-' + issue.id}
                className="bi-mono absolute left-0 flex justify-between gap-3 transition-opacity duration-500 motion-reduce:transition-none"
                style={{
                  width: cardW,
                  top: cardH + 12,
                  transform: 'translateX(' + k * (cardW + gap) + 'px)',
                  opacity: isWall ? 1 : 0,
                  transitionDelay: isWall ? 500 + k * 40 + 'ms' : '0ms',
                }}
              >
                <span className="truncate">{run.name}</span>
                <span className="shrink-0 text-neutral-400">{issue.label}</span>
              </div>
            ))}

            <div
              aria-hidden
              className="absolute left-0 h-4 border-x border-t border-neutral-900 transition-[opacity,transform,width] duration-700 motion-reduce:transition-none"
              style={{
                top: shelfTop - 22,
                width: Math.max(4, lastX - firstX),
                transform: 'translateX(' + firstX + 'px)',
                opacity: isWall ? 0 : 1,
                transitionDelay: isWall ? '0ms' : '650ms',
                transitionTimingFunction: EASE,
              }}
            />

            {run.issues.map((issue, index) => {
              const k = index - first;
              const inWindow = k >= 0 && k < per;
              const x = shelfX(index);
              let transform = 'translate(' + x + 'px,' + shelfTop + 'px)';
              let opacity = 1;
              if (isWall && inWindow) {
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
                opacity = 0;
              } else if (isWall) {
                const edge = k < 0 ? 0 : width;
                transform =
                  'translate(' +
                  edge +
                  'px,' +
                  (shelfTop + shelfH / 2) +
                  'px) scale(0,0)';
                opacity = 0;
              }
              const distance = inWindow
                ? 0
                : Math.min(Math.abs(k < 0 ? k : k - per), 40);
              return (
                <button
                  key={issue.id}
                  type="button"
                  tabIndex={isWall ? -1 : 0}
                  aria-label={run.name + ', ' + issue.label}
                  className="absolute left-0 top-0 origin-top-left transition-[transform,opacity] duration-[900ms] will-change-transform motion-reduce:transition-none"
                  style={{
                    ...atlasStyle(run, index, shelfH, 6, 0.3),
                    width: sliceW + 0.5,
                    height: shelfH,
                    transform,
                    opacity,
                    pointerEvents: isWall ? 'none' : 'auto',
                    transitionTimingFunction: EASE,
                    transitionDelay: (isWall ? 0 : distance * 8) + 'ms',
                  }}
                  onPointerEnter={() => setHover(index)}
                  onPointerLeave={() => setHover(null)}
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

            {shown.map((issue, k) => {
              const box = coverBox(k);
              const x = shelfX(first + k);
              return (
                <div
                  key={'cover-' + issue.id}
                  className="absolute left-0 top-0 origin-top-left transition-[transform,opacity] duration-[900ms] will-change-transform motion-reduce:transition-none"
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
                    transitionTimingFunction: EASE,
                    transitionProperty: 'transform, opacity',
                    transitionDuration: isWall
                      ? '900ms, 200ms'
                      : '900ms, 300ms',
                    transitionDelay: isWall ? '0ms, 0ms' : '0ms, 600ms',
                  }}
                >
                  <motion.button
                    type="button"
                    className="block h-full w-full"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.6,
                      delay: k * 0.05,
                      ease: [0.2, 0.8, 0.1, 1],
                    }}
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
                      className="h-full w-full object-cover shadow-[0_1px_2px_rgba(0,0,0,0.1),0_12px_30px_-12px_rgba(0,0,0,0.25)]"
                      style={{ aspectRatio: 'auto' }}
                    />
                  </motion.button>
                </div>
              );
            })}

            <div
              className="bi-mono absolute left-0 right-0 flex justify-between text-neutral-400 transition-opacity duration-500"
              style={{
                top: shelfTop + shelfH + 10,
                opacity: isWall ? 0 : 1,
                pointerEvents: isWall ? 'none' : 'auto',
                transitionDelay: isWall ? '0ms' : '600ms',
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
              <span className="absolute right-0 text-neutral-900">
                {hovered ? hovered.label : ''}
              </span>
            </div>
          </>
        ) : null}
      </div>

      <div className="bi-mono mt-10 flex flex-wrap items-baseline justify-between gap-4 border-t border-neutral-200 pt-3">
        <div className="flex gap-5">
          <button
            type="button"
            className="bi-link"
            disabled={first === 0}
            onClick={() => go(-1)}
          >
            Prev
          </button>
          <button
            type="button"
            className="bi-link"
            disabled={first >= n - per}
            onClick={() => go(1)}
          >
            Next
          </button>
          <span className="text-neutral-400 tabular-nums">
            {first + 1}–{first + shown.length} / {n}
          </span>
        </div>
        <div className="flex gap-5">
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
        <ul className="bi-mono mt-4 grid grid-cols-2 gap-x-6 gap-y-1 md:flex md:justify-end md:gap-6">
          {runs.map((item, i) => (
            <li key={item.slug}>
              <button
                type="button"
                className="bi-link"
                aria-current={i === runIndex}
                onClick={() => {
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
