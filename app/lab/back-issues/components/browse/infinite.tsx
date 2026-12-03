'use client';

import { useEffect, useRef, useState } from 'react';
import { animate } from 'motion/react';

import { issueCount, runs } from '../../lib/data';
import { Cover } from '../cover';
import { useOpenIssue } from '../reader/context';

import { clampAspect, useWidth } from './shared';

const mod = (a: number, n: number) => ((a % n) + n) % n;

export const InfiniteBrowse = () => {
  const open = useOpenIssue();
  const [stage, width] = useWidth();
  const plane = useRef<HTMLDivElement>(null);
  const small = width > 0 && width < 640;
  const coverH = small ? 210 : 330;
  const cellW = Math.round(coverH * 0.74) + (small ? 12 : 20);
  const rowH = coverH + (small ? 44 : 56);
  const [origin, setOrigin] = useState({ c: 0, r: 0 });
  const state = useRef({ x: -48, y: 0, moved: 0 });

  useEffect(() => {
    if (!width) return;
    const node = stage.current!;
    const m = state.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const live = {
      last: { x: 0, y: 0, t: 0 },
      vx: 0,
      vy: 0,
      dragging: false,
      c: Math.floor(m.x / cellW),
      r: Math.floor(m.y / rowH),
      glide: [] as { stop: () => void }[],
    };

    const apply = () => {
      const c = Math.floor(m.x / cellW);
      const r = Math.floor(m.y / rowH);
      if (c !== live.c || r !== live.r) {
        live.c = c;
        live.r = r;
        setOrigin({ c, r });
      }
      plane.current!.style.transform =
        'translate3d(' +
        -(m.x - c * cellW) +
        'px,' +
        -(m.y - r * rowH) +
        'px,0)';
    };
    const stop = () => {
      for (const glide of live.glide) glide.stop();
      live.glide = [];
    };
    const snapX = (x: number) => Math.round((x + 48) / cellW) * cellW - 48;
    const snapY = (y: number) => Math.round(y / rowH) * rowH;

    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      stop();
      live.dragging = true;
      live.vx = live.vy = 0;
      m.moved = 0;
      live.last = { x: event.clientX, y: event.clientY, t: performance.now() };
    };
    const move = (event: PointerEvent) => {
      if (!live.dragging) return;
      const dx = event.clientX - live.last.x;
      const dy = event.clientY - live.last.y;
      const now = performance.now();
      const dt = Math.max(1, now - live.last.t);
      m.moved += Math.abs(dx) + Math.abs(dy);
      if (m.moved > 6 && !node.hasPointerCapture(event.pointerId))
        node.setPointerCapture(event.pointerId);
      m.x -= dx;
      m.y -= dy;
      live.vx = live.vx * 0.2 + (-dx / dt) * 1000 * 0.8;
      live.vy = live.vy * 0.2 + (-dy / dt) * 1000 * 0.8;
      live.last = { x: event.clientX, y: event.clientY, t: now };
      apply();
    };
    const up = () => {
      if (!live.dragging) return;
      live.dragging = false;
      if (reduce.matches) return;
      const still = performance.now() - live.last.t > 80;
      const vx = still ? 0 : live.vx;
      const vy = still ? 0 : live.vy;
      const settle = (
        from: number,
        to: number,
        velocity: number,
        set: (v: number) => void,
      ) =>
        animate(from, to, {
          type: 'spring',
          velocity,
          visualDuration: 0.6,
          bounce: 0,
          onUpdate: (v) => {
            set(v);
            apply();
          },
        });
      live.glide = [
        settle(m.x, snapX(m.x + vx * 0.3), vx, (v) => (m.x = v)),
        settle(m.y, snapY(m.y + vy * 0.3), vy, (v) => (m.y = v)),
      ];
    };
    const wheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      stop();
      m.x += event.deltaX;
      apply();
    };
    const key = (event: KeyboardEvent) => {
      const dir = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }[event.key];
      if (!dir) return;
      event.preventDefault();
      stop();
      m.x = snapX(m.x + dir[0] * cellW);
      m.y = snapY(m.y + dir[1] * rowH);
      apply();
    };

    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
    node.addEventListener('wheel', wheel, { passive: false });
    node.addEventListener('keydown', key);
    apply();
    return () => {
      stop();
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', up);
      node.removeEventListener('wheel', wheel);
      node.removeEventListener('keydown', key);
    };
  }, [width, cellW, rowH, stage]);

  const height = small ? 2 * rowH + 20 : Math.round(2.35 * rowH);
  const cols = width ? Math.ceil(width / cellW) + 2 : 0;
  const rows = Math.ceil(height / rowH) + 2;

  return (
    <section id="browse" className="py-24 md:py-32">
      <div className="flex flex-col gap-6 px-6 md:flex-row md:items-end md:justify-between md:px-12">
        <h2 className="bi-display text-[clamp(44px,7vw,112px)]">
          {issueCount} covers,
          <br />
          <span className="text-neutral-300">no end to the rack.</span>
        </h2>
        <p className="bi-mono text-neutral-500">Drag in any direction</p>
      </div>
      <div
        ref={stage}
        tabIndex={0}
        role="group"
        aria-label="Wall of covers, drag or use arrow keys"
        className="relative mt-12 cursor-grab touch-none select-none overflow-hidden outline-none active:cursor-grabbing md:mt-16"
        style={{ height }}
      >
        <div
          ref={plane}
          className="absolute left-0 top-0 will-change-transform"
        >
          {Array.from({ length: rows }, (_, rr) => {
            const r = origin.r + rr - 1;
            const run = runs[mod(r, runs.length)];
            return Array.from({ length: cols }, (_, cc) => {
              const c = origin.c + cc - 1;
              const index = mod(c + r * 7, run.issues.length);
              const issue = run.issues[index];
              return (
                <button
                  key={r + ':' + c}
                  type="button"
                  className="absolute left-0 top-0 flex flex-col"
                  style={{
                    width: cellW - (small ? 12 : 20),
                    transform:
                      'translate(' +
                      (cc - 1) * cellW +
                      'px,' +
                      (rr - 1) * rowH +
                      'px)',
                  }}
                  onClick={(event) => {
                    if (state.current.moved > 6) return;
                    open({
                      run,
                      issue,
                      from: event.currentTarget.firstElementChild!.getBoundingClientRect(),
                      source: 'cover',
                    });
                  }}
                >
                  <span
                    className="flex w-full items-end justify-center"
                    style={{ height: coverH }}
                  >
                    <Cover
                      issue={issue}
                      width={384}
                      className="max-h-full w-full object-cover"
                      style={{ aspectRatio: String(clampAspect(issue.a)) }}
                    />
                  </span>
                  <span className="bi-mono mt-2.5 flex w-full justify-between gap-2 text-left">
                    <span className="truncate">{run.name}</span>
                    <span className="shrink-0 text-neutral-500">
                      {issue.label}
                    </span>
                  </span>
                </button>
              );
            });
          })}
        </div>
      </div>
    </section>
  );
};
