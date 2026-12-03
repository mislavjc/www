'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

import { atlasStyle } from '../../lib/atlas';
import { runs } from '../../lib/data';
import { useOpenIssue } from '../reader/context';

import { approach, scrollRoot, useBox } from './util';

const SPINE = 12;
const SPEEDS = [0.9, 1.25, 0.7, 1.1, 0.8, 1.35];

export const BandsHero = () => {
  const open = useOpenIssue();
  const section = useRef<HTMLElement>(null);
  const first = useRef<HTMLDivElement>(null);
  const tracks = useRef<(HTMLDivElement | null)[]>([]);
  const { width, height } = useBox(first, { width: 1440, height: 128 });
  const reduced = useReducedMotion();
  const [hover, setHover] = useState<{ run: number; index: number } | null>(
    null,
  );

  useEffect(() => {
    const el = section.current;
    const root = scrollRoot(el);
    if (!el || !root) return;
    const pointer = { x: 0.5 };
    const current = runs.map(() => 0.5);
    const loop = { frame: 0, last: 0 };
    const target = (i: number) => {
      const rect = el.getBoundingClientRect();
      const scroll = Math.max(0, Math.min(1, -rect.top / rect.height));
      const dir = i % 2 === 0 ? 1 : -1;
      const value =
        0.5 +
        dir * (pointer.x - 0.5) * 0.55 * SPEEDS[i] +
        dir * scroll * 0.9 * SPEEDS[i];
      return Math.max(0, Math.min(1, value));
    };
    const tick = (now: number) => {
      const dt = loop.last ? Math.min(0.05, (now - loop.last) / 1000) : 1 / 60;
      loop.last = now;
      const share = approach(4.5, dt);
      let moving = false;
      runs.forEach((run, i) => {
        const track = tracks.current[i];
        if (!track) return;
        const goal = reduced ? 0.5 : target(i);
        current[i] += (goal - current[i]) * share;
        if (Math.abs(goal - current[i]) > 0.0005) moving = true;
        const overflow = run.issues.length * SPINE - width;
        track.style.transform =
          'translate3d(' + -Math.max(0, overflow) * current[i] + 'px,0,0)';
      });
      loop.frame = moving ? requestAnimationFrame(tick) : 0;
      if (!moving) loop.last = 0;
    };
    const kick = () => {
      if (!loop.frame) loop.frame = requestAnimationFrame(tick);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || reduced) return;
      pointer.x = event.clientX / window.innerWidth;
      kick();
    };
    tick(0);
    root.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      cancelAnimationFrame(loop.frame);
      root.removeEventListener('scroll', kick);
      window.removeEventListener('pointermove', onMove);
    };
  }, [width, reduced]);

  const hovered = hover && runs[hover.run].issues[hover.index];

  return (
    <section ref={section} className="pt-10 md:pt-14">
      <div className="bi-mono flex items-baseline justify-between px-6 pb-5 md:px-12">
        <span>Six runs, start to finish</span>
        <span className="hidden md:inline" aria-live="polite">
          {hovered ? runs[hover.run].name + ' · ' + hovered.label : null}
        </span>
        <span>{runs.reduce((n, run) => n + run.issues.length, 0)} issues</span>
      </div>
      <div className="flex h-[86vh] min-h-[480px] flex-col gap-[3px]">
        {runs.map((run, r) => (
          <div
            key={run.slug}
            ref={r === 0 ? first : undefined}
            className="relative min-h-0 flex-1 overflow-hidden"
          >
            <div
              ref={(el) => {
                tracks.current[r] = el;
              }}
              className="flex h-full will-change-transform"
              style={{ width: run.issues.length * SPINE }}
            >
              {run.issues.map((issue, index) => (
                <button
                  key={issue.id}
                  type="button"
                  aria-label={run.name + ', ' + issue.label}
                  className="h-full shrink-0 transition-[filter] duration-[120ms] ease-out hover:brightness-110"
                  style={{
                    width: SPINE,
                    ...atlasStyle(run, index, height, SPINE, 0.4),
                    boxShadow: 'inset -1px 0 rgba(0,0,0,0.18)',
                  }}
                  onPointerEnter={() => setHover({ run: r, index })}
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
              ))}
            </div>
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-between px-6 text-white md:px-12"
              style={{ textShadow: '0 2px 40px rgba(0,0,0,0.45)' }}
            >
              <span
                className="bi-display whitespace-nowrap"
                style={{ fontSize: Math.min(height * 0.82, width * 0.16) }}
              >
                {run.name}
              </span>
              <span className="bi-mono hidden bg-white px-1.5 py-0.5 text-[#0a0a0a] [text-shadow:none] md:inline">
                {run.from}–{run.to} · {run.issues.length}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
