'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

import { subscribe } from '../lib/variants';

type Stats = { times: number[]; over: number; frames: number };

const WINDOW = 240;
const SLOW = 1000 / 60;

/** Which surface is on screen: the reader or issue page over everything, else what is under the middle of the viewport. */
const surface = () => {
  const depth = window.location.pathname
    .replace(/^\/lab\/back-issues/, '')
    .split('/')
    .filter(Boolean).length;
  const page = ['home', 'run', 'issue'][Math.min(2, depth)];
  for (const name of ['reader', 'issue'])
    if (document.querySelector('[data-fps-surface="' + name + '"]'))
      return page + ':' + name;
  const hit = document
    .elementFromPoint(window.innerWidth / 2, window.innerHeight / 2)
    ?.closest<HTMLElement>('[data-fps-surface]');
  return page + ':' + (hit?.dataset.fpsSurface ?? 'page');
};

const p95 = (times: number[]) => {
  if (!times.length) return 0;
  const sorted = [...times].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
};

/** The meter's loop, kept outside React: one rAF for the times, a 250ms timer for the panel. */
const meter = (
  all: Map<string, Stats>,
  panel: { current: HTMLPreElement | null },
) => {
  let label = surface();
  let last = performance.now();
  let frame = 0;
  let recent: number[] = [];
  const tick = (now: number) => {
    const dt = now - last;
    last = now;
    if (document.visibilityState === 'visible' && dt < 1000) {
      const entry = all.get(label) ?? { times: [], over: 0, frames: 0 };
      entry.frames++;
      entry.times.push(dt);
      if (entry.times.length > WINDOW) entry.times.shift();
      if (dt > SLOW + 0.5) entry.over++;
      all.set(label, entry);
      recent.push(dt);
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  const paint = setInterval(() => {
    label = surface();
    const sum = recent.reduce((a, b) => a + b, 0);
    const fps = sum ? Math.round((recent.length * 1000) / sum) : 0;
    const worst = recent.length ? Math.max(...recent) : 0;
    recent = [];
    const rows = [...all].map(
      ([name, s]) =>
        name.padEnd(16) +
        ' p95 ' +
        p95(s.times).toFixed(1).padStart(5) +
        '  >16.7 ' +
        String(s.over).padStart(4) +
        ' / ' +
        s.frames,
    );
    if (panel.current)
      panel.current.textContent =
        label +
        '  ' +
        fps +
        ' fps  worst ' +
        worst.toFixed(1) +
        'ms\n' +
        rows.join('\n');
  }, 250);
  return () => {
    cancelAnimationFrame(frame);
    clearInterval(paint);
  };
};

/**
 * ?fps=1 (kept for the session, ?fps=0 turns it off): logs every frame's time against the surface on screen and shows the
 * live rate, p95 and frames over 16.7ms per surface. It is the only rAF loop
 * on the page while idle, and only with the flag; it writes the panel's text
 * straight to the DOM four times a second. window.__fps holds the raw stats,
 * and the Copy button puts them on the clipboard as JSON.
 */
export const FpsOverlay = () => {
  const on = useSyncExternalStore(
    subscribe,
    () => {
      const flag = new URLSearchParams(window.location.search).get('fps');
      if (flag) sessionStorage.setItem('bi-fps', flag);
      return (flag ?? sessionStorage.getItem('bi-fps')) === '1';
    },
    () => false,
  );
  const panel = useRef<HTMLPreElement>(null);
  const stats = useRef(new Map<string, Stats>());

  useEffect(() => {
    if (!on) return;
    const all = stats.current;
    (window as unknown as { __fps: unknown }).__fps = all;
    return meter(all, panel);
  }, [on]);

  if (!on) return null;
  return (
    <div className="bi-label pointer-events-auto fixed bottom-2 left-2 z-[200] bg-(--bi-ink) p-2 text-(--bi-paper) opacity-90">
      <pre ref={panel} className="m-0 text-[10px] leading-[1.35]" />
      <div className="mt-1 flex gap-3">
        <button
          type="button"
          className="underline"
          onClick={() =>
            navigator.clipboard?.writeText(
              JSON.stringify(
                Object.fromEntries(
                  [...stats.current].map(([name, s]) => [
                    name,
                    { frames: s.frames, over: s.over, p95: p95(s.times) },
                  ]),
                ),
              ),
            )
          }
        >
          Copy
        </button>
        <button
          type="button"
          className="underline"
          onClick={() => stats.current.clear()}
        >
          Reset
        </button>
      </div>
    </div>
  );
};
