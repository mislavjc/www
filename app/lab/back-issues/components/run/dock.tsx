'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { atlasStyle } from '../../lib/atlas';
import { coverUrl, isReadable, type Run } from '../../lib/data';
import { useOpenIssue } from '../reader/context';

import { RunHeader } from './header';

export const DockRun = ({ run }: { run: Run }) => {
  const open = useOpenIssue();
  const shelf = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const ticks = useRef<(HTMLSpanElement | null)[]>([]);
  const [focus, setFocus] = useState(Math.round(run.issues.length * 0.38));
  const [height, setHeight] = useState(360);
  const n = run.issues.length;
  const firsts = useMemo(
    () =>
      run.issues.flatMap((issue, i) =>
        i === 0 || run.issues[i - 1].y !== issue.y ? [{ y: issue.y, i }] : [],
      ),
    [run],
  );

  useEffect(() => {
    const node = shelf.current!;
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const live = {
      width: node.clientWidth,
      h: node.clientWidth < 600 ? 230 : 360,
      target: { x: node.clientWidth * 0.38, amp: 1 },
      frame: 0,
      lastFocus: -1,
    };
    const state = { x: live.target.x, amp: reduce ? 1 : 0 };
    const loaded = new Set<number>();

    const layout = () => {
      const cover = live.h * 0.76;
      const s = live.width / n;
      const sigma = Math.max(1.4 * s, 5);
      const k = Math.floor(state.x / s);
      const frac = state.x / s - k;
      const widths = Array.from({ length: n }, () => 0);
      let best = 0;
      for (let i = 0; i < n; i++) {
        const d = ((i + 0.5) * s - state.x) / sigma;
        const g = Math.exp(-d * d) * state.amp;
        widths[i] = s + (cover - s) * g;
        if (widths[i] > widths[best]) best = i;
      }
      let shift = 0;
      for (let i = 0; i < Math.min(k, n); i++) shift += widths[i] - s;
      if (k < n) shift += (widths[k] - s) * frac;
      let x = -shift;
      const xs = Array.from({ length: n }, () => 0);
      for (let i = 0; i < n; i++) {
        xs[i] = x;
        const el = items.current[i];
        if (el) {
          el.style.transform = 'translate3d(' + x + 'px,0,0)';
          el.style.width = widths[i] + 0.5 + 'px';
          if (widths[i] > cover * 0.45 && !loaded.has(i)) {
            loaded.add(i);
            const img = el.firstElementChild as HTMLImageElement | null;
            if (img) img.src = img.dataset.src!;
          }
          const img = el.firstElementChild as HTMLElement | null;
          if (img)
            img.style.opacity = String(
              Math.min(1, Math.max(0, (widths[i] / cover - 0.35) * 2)),
            );
        }
        x += widths[i];
      }
      for (const [t, { i }] of firsts.entries()) {
        const el = ticks.current[t];
        if (!el) continue;
        el.style.transform = 'translate3d(' + xs[i] + 'px,0,0)';
      }
      if (state.amp > 0.5 && best !== live.lastFocus) {
        live.lastFocus = best;
        setFocus(best);
      }
    };

    const tick = () => {
      const ease = reduce ? 1 : 0.16;
      state.x += (live.target.x - state.x) * ease;
      state.amp += (live.target.amp - state.amp) * (reduce ? 1 : 0.12);
      layout();
      live.frame =
        Math.abs(live.target.x - state.x) > 0.05 ||
        Math.abs(live.target.amp - state.amp) > 0.002
          ? requestAnimationFrame(tick)
          : 0;
    };
    const kick = () => {
      if (!live.frame) live.frame = requestAnimationFrame(tick);
    };

    const point = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      live.target = {
        x: Math.min(live.width - 0.01, Math.max(0, event.clientX - rect.left)),
        amp: 1,
      };
      kick();
    };
    const resize = () => {
      live.width = node.clientWidth;
      live.h = live.width < 600 ? 230 : 360;
      setHeight(live.h);
      live.target.x = Math.min(live.target.x, live.width - 1);
      state.x = Math.min(state.x, live.width - 1);
      layout();
      kick();
    };
    const key = (event: KeyboardEvent) => {
      const s = live.width / n;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        const step =
          (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 12 : 1);
        const index = Math.min(
          n - 1,
          Math.max(0, Math.floor(live.target.x / s) + step),
        );
        live.target = { x: (index + 0.5) * s, amp: 1 };
        kick();
      }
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

  const issue = run.issues[focus];
  const cover = height * 0.76;

  return (
    <>
      <RunHeader run={run} />
      <section className="pb-24 pt-16 md:pt-20">
        <div className="bi-mono flex justify-between px-6 md:px-12">
          <span>The shelf, under a magnifier</span>
          <span className="text-neutral-400">
            <span className="hidden md:inline">
              Move along the shelf, click to open
            </span>
          </span>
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
                className="absolute left-0 top-0 h-full overflow-hidden will-change-transform"
                style={{
                  ...atlasStyle(run, index, height, cover, 0),
                  width: 4,
                }}
                onClick={(event) =>
                  open({
                    run,
                    issue: item,
                    from: event.currentTarget.getBoundingClientRect(),
                    source:
                      event.currentTarget.clientWidth > cover * 0.5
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
                  className="pointer-events-none absolute left-0 top-0 h-full max-w-none object-cover opacity-0"
                  style={{ width: cover }}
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
                className={
                  'bi-mono absolute left-0 top-0 border-l pl-1 tabular-nums will-change-transform ' +
                  (y === issue.y
                    ? 'border-neutral-900 text-neutral-900'
                    : y % 5 === 0
                      ? 'border-neutral-300 text-neutral-400'
                      : 'border-neutral-200 text-transparent')
                }
              >
                {y}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-14 flex flex-col gap-6 px-6 md:flex-row md:items-end md:justify-between md:px-12">
          <p className="bi-display text-[clamp(64px,11vw,176px)] tabular-nums">
            {issue.label}
          </p>
          <dl className="bi-mono mb-3 grid grid-cols-[auto_auto] gap-x-5 gap-y-1">
            <dt className="text-neutral-400">Issue</dt>
            <dd>
              {focus + 1} of {n}
            </dd>
            <dt className="text-neutral-400">Opens</dt>
            <dd>
              {isReadable(issue) ? 'Here, page by page' : 'On archive.org'}
            </dd>
          </dl>
        </div>
      </section>
    </>
  );
};
