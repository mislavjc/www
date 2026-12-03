'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { atlasStyle } from '../../lib/atlas';
import { coverUrl, isReadable, type Run } from '../../lib/data';
import { useOpenIssue } from '../reader/context';

import { RunHeader } from './header';

const tickClass = (y: number, current: number) =>
  'bi-mono absolute left-0 top-0 border-l pl-1 tabular-nums will-change-transform ' +
  (y === current
    ? 'border-neutral-900 text-neutral-900'
    : y % 5 === 0
      ? 'border-neutral-300 text-neutral-500'
      : 'border-neutral-200 text-transparent');

const opens = (run: Run, index: number) =>
  isReadable(run.issues[index]) ? 'Here, page by page' : 'On archive.org';

export const DockRun = ({ run }: { run: Run }) => {
  const open = useOpenIssue();
  const shelf = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const ticks = useRef<(HTMLSpanElement | null)[]>([]);
  const widths = useRef<number[]>([]);
  const label = useRef<HTMLParagraphElement>(null);
  const count = useRef<HTMLElement>(null);
  const opensRef = useRef<HTMLElement>(null);
  const n = run.issues.length;
  const [initial] = useState(() => Math.round(n * 0.38));
  const [height, setHeight] = useState(360);
  const firsts = useMemo(
    () =>
      run.issues.flatMap((issue, i) =>
        i === 0 || run.issues[i - 1].y !== issue.y ? [{ y: issue.y, i }] : [],
      ),
    [run],
  );

  useEffect(() => {
    const node = shelf.current!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const live = {
      width: node.clientWidth,
      h: node.clientWidth < 600 ? 230 : 360,
      target: node.clientWidth * 0.38,
      frame: 0,
      time: 0,
      focus: -1,
    };
    const state = { x: live.target };
    const loaded = new Set<number>();
    const clips: number[] = [];

    const layout = () => {
      const cover = live.h * 0.76;
      const s = live.width / n;
      const sigma = Math.max(1.4 * s, 5);
      const k = Math.floor(state.x / s);
      const frac = state.x / s - k;
      const w = widths.current;
      let best = 0;
      for (let i = 0; i < n; i++) {
        const d = ((i + 0.5) * s - state.x) / sigma;
        w[i] = s + (cover - s) * Math.exp(-d * d);
        if (w[i] > w[best]) best = i;
      }
      w.length = n;
      let shift = 0;
      for (let i = 0; i < Math.min(k, n); i++) shift += w[i] - s;
      if (k < n) shift += (w[k] - s) * frac;
      let x = -shift;
      const xs = Array.from({ length: n }, () => 0);
      for (let i = 0; i < n; i++) {
        xs[i] = x;
        const el = items.current[i];
        if (el) {
          el.style.transform = 'translate3d(' + x + 'px,0,0)';
          const clip = Math.max(0, cover - w[i] - 0.5);
          if (Math.abs(clip - (clips[i] ?? -1)) > 0.05) {
            clips[i] = clip;
            el.style.clipPath = 'inset(0 ' + clip + 'px 0 0)';
            const img = el.firstElementChild as HTMLImageElement | null;
            if (img) {
              if (w[i] > cover * 0.45 && !loaded.has(i)) {
                loaded.add(i);
                img.src = img.dataset.src!;
              }
              img.style.opacity = String(
                Math.min(1, Math.max(0, (w[i] / cover - 0.35) * 2)),
              );
            }
          }
        }
        x += w[i];
      }
      for (const [t, { i }] of firsts.entries()) {
        const el = ticks.current[t];
        if (el) el.style.transform = 'translate3d(' + xs[i] + 'px,0,0)';
      }
      if (best !== live.focus) {
        const year = run.issues[best].y;
        if (live.focus < 0 || run.issues[live.focus].y !== year)
          for (const [t, { y }] of firsts.entries()) {
            const el = ticks.current[t];
            if (el) el.className = tickClass(y, year);
          }
        live.focus = best;
        label.current!.textContent = run.issues[best].label;
        count.current!.textContent = best + 1 + ' of ' + n;
        opensRef.current!.textContent = opens(run, best);
      }
    };

    const tick = (now: number) => {
      const dt = live.time ? Math.min(64, now - live.time) : 16.7;
      live.time = now;
      const follow = reduce.matches ? 1 : 1 - Math.pow(0.84, dt / 16.7);
      state.x += (live.target - state.x) * follow;
      if (Math.abs(live.target - state.x) < 0.05) state.x = live.target;
      layout();
      live.frame = state.x === live.target ? 0 : requestAnimationFrame(tick);
      if (!live.frame) live.time = 0;
    };
    const kick = () => {
      if (!live.frame) live.frame = requestAnimationFrame(tick);
    };

    const point = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      live.target = Math.min(
        live.width - 0.01,
        Math.max(0, event.clientX - rect.left),
      );
      kick();
    };
    const resize = () => {
      live.width = node.clientWidth;
      live.h = live.width < 600 ? 230 : 360;
      setHeight(live.h);
      live.target = Math.min(live.target, live.width - 1);
      state.x = Math.min(state.x, live.width - 1);
      clips.length = 0;
      layout();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const s = live.width / n;
      const step =
        (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 12 : 1);
      const index = Math.min(
        n - 1,
        Math.max(0, Math.floor(live.target / s) + step),
      );
      cancelAnimationFrame(live.frame);
      live.frame = 0;
      live.time = 0;
      live.target = state.x = (index + 0.5) * s;
      layout();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(node);
    node.addEventListener('pointermove', point);
    node.addEventListener('pointerdown', point);
    node.addEventListener('keydown', key);
    resize();
    return () => {
      cancelAnimationFrame(live.frame);
      observer.disconnect();
      node.removeEventListener('pointermove', point);
      node.removeEventListener('pointerdown', point);
      node.removeEventListener('keydown', key);
    };
  }, [run, n, firsts]);

  const cover = height * 0.76;
  const issue = run.issues[initial];

  return (
    <>
      <RunHeader run={run} />
      <section className="pb-24 pt-16 md:pt-20">
        <div className="bi-mono px-6 md:px-12">
          The shelf, under a magnifier
        </div>
        <div className="mt-8 px-6 md:px-12">
          <div
            ref={shelf}
            tabIndex={0}
            role="group"
            aria-label={run.name + ' shelf, use arrow keys'}
            className="relative touch-pan-y overflow-hidden outline-none focus-visible:ring-1 focus-visible:ring-neutral-900"
            style={{ height }}
          >
            {run.issues.map((item, index) => (
              <button
                key={item.id}
                ref={(el) => {
                  items.current[index] = el;
                }}
                type="button"
                tabIndex={-1}
                aria-label={run.name + ', ' + item.label}
                className="absolute left-0 top-0 h-full will-change-transform"
                style={{
                  ...atlasStyle(run, index, height, cover, 0),
                  width: cover,
                  clipPath: 'inset(0 100% 0 0)',
                }}
                onClick={(event) =>
                  open({
                    run,
                    issue: item,
                    from: event.currentTarget.getBoundingClientRect(),
                    source:
                      (widths.current[index] ?? 0) > cover * 0.5
                        ? 'cover'
                        : 'spine',
                  })
                }
              >
                {/* oxlint-disable-next-line nextjs/no-img-element */}
                <img
                  alt=""
                  data-src={coverUrl(item.id, 384)}
                  decoding="async"
                  draggable={false}
                  className="pointer-events-none absolute left-0 top-0 h-full w-full max-w-none object-cover opacity-0"
                />
              </button>
            ))}
          </div>
          <div className="relative mt-3 h-4 overflow-hidden">
            {firsts.map(({ y }, t) => (
              <span
                key={y}
                ref={(el) => {
                  ticks.current[t] = el;
                }}
                className={tickClass(y, issue.y)}
              >
                {y}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-14 flex flex-col gap-6 px-6 md:flex-row md:items-end md:justify-between md:px-12">
          <p
            ref={label}
            className="bi-display text-[clamp(64px,11vw,176px)] tabular-nums"
          >
            {issue.label}
          </p>
          <dl className="bi-mono mb-3 grid grid-cols-[auto_auto] gap-x-5 gap-y-1">
            <dt className="text-neutral-500">Issue</dt>
            <dd ref={count}>
              {initial + 1} of {n}
            </dd>
            <dt className="text-neutral-500">Opens</dt>
            <dd ref={opensRef}>{opens(run, initial)}</dd>
          </dl>
        </div>
      </section>
    </>
  );
};
