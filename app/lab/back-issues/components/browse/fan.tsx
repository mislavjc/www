'use client';

import { useEffect, useRef, useState } from 'react';

import { atlasStyle } from '../../lib/atlas';
import { coverUrl, runs } from '../../lib/data';
import { useOpenIssue } from '../reader/context';

const smooth = (t: number) => t * t * (3 - 2 * t);

export const FanBrowse = () => {
  const open = useOpenIssue();
  const [runIndex, setRunIndex] = useState(1);
  const run = runs[runIndex];
  const n = run.issues.length;
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLDivElement | null)[]>([]);
  const ticks = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const node = section.current!;
    const root = node.closest('.bi-root') ?? document.scrollingElement!;
    const raf = { id: 0 };

    const draw = () => {
      raf.id = 0;
      const width = stage.current!.clientWidth;
      const height = Math.min(
        520,
        window.innerHeight * (width < 640 ? 0.42 : 0.56),
      );
      if (width !== size.width || height !== size.height)
        setSize({ width, height });
      const rect = node.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      const p = Math.min(1, Math.max(0, -rect.top / Math.max(1, span)));
      const e = smooth(Math.min(1, Math.max(0, (p - 0.08) / 0.8)));
      const theta = (e * Math.PI) / 2;
      const cover = height * 0.72;
      const t = width / n;
      const gap = (width < 640 ? 10 : 18) * (1 - Math.sin(theta));
      const step = t * Math.sin(theta) + cover * Math.cos(theta) + gap;
      const origin = t * Math.sin(theta);
      for (let i = 0; i < n; i++) {
        const el = items.current[i];
        if (!el) continue;
        const x = origin + i * step;
        const visible = x - t < width + 40;
        el.style.visibility = visible ? 'visible' : 'hidden';
        if (!visible) continue;
        el.style.transform =
          'translate3d(' +
          x +
          'px,0,0) rotateY(' +
          (theta * 180) / Math.PI +
          'deg)';
        if (i < 24) {
          const img = el.querySelector('img');
          if (img && !img.src && x < width) img.src = img.dataset.src!;
        }
      }
      if (ticks.current)
        ticks.current.style.opacity = String(Math.max(0, (e - 0.85) / 0.15));
      if (label.current)
        label.current.textContent =
          e < 0.02
            ? 'Face out'
            : e > 0.98
              ? 'Spines, edge to edge'
              : Math.round(e * 90) + '°';
    };
    const schedule = () => {
      if (!raf.id) raf.id = requestAnimationFrame(draw);
    };
    root.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    draw();
    return () => {
      cancelAnimationFrame(raf.id);
      root.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [n, size.width, size.height]);

  const { width, height } = size;
  const cover = height * 0.72;
  const t = width / n || 4;

  return (
    <section id="browse" ref={section} className="relative h-[340vh]">
      <div className="sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden px-6 md:px-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <h2 className="bi-display text-[clamp(44px,7vw,112px)]">
            Face out,
            <br />
            <span className="text-neutral-300">then spine out.</span>
          </h2>
          <div className="bi-mono flex flex-col gap-2 md:items-end">
            <span className="flex flex-wrap gap-x-4 gap-y-1">
              {runs.map((item, i) => (
                <button
                  key={item.slug}
                  type="button"
                  className="bi-link"
                  aria-current={i === runIndex}
                  onClick={() => setRunIndex(i)}
                >
                  {item.name}
                </button>
              ))}
            </span>
            <span className="text-neutral-400">
              {n} issues · <span ref={label}>Face out</span>
            </span>
          </div>
        </div>
        <div
          ref={stage}
          className="relative mt-10 md:mt-14"
          style={{
            height: height || '50vh',
            perspective: 1800,
            perspectiveOrigin: '50% 40%',
          }}
        >
          {width
            ? run.issues.map((issue, index) => (
                <div
                  key={issue.id}
                  ref={(el) => {
                    items.current[index] = el;
                  }}
                  className="absolute left-0 top-0 h-full will-change-transform"
                  style={{
                    width: cover,
                    transformOrigin: '0 50%',
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <button
                    type="button"
                    aria-label={run.name + ', ' + issue.label}
                    className="absolute inset-0 overflow-hidden [backface-visibility:hidden]"
                    style={atlasStyle(run, index, height, cover)}
                    onClick={(event) =>
                      open({
                        run,
                        issue,
                        from: event.currentTarget.getBoundingClientRect(),
                        source: 'cover',
                      })
                    }
                  >
                    {index < 24 ? (
                      // oxlint-disable-next-line nextjs/no-img-element
                      <img
                        alt=""
                        data-src={coverUrl(issue.id, 384)}
                        decoding="async"
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={run.name + ', ' + issue.label + ' spine'}
                    className="absolute top-0 h-full [backface-visibility:hidden]"
                    style={{
                      ...atlasStyle(run, index, height, Math.max(2, t), 0.02),
                      left: -t,
                      width: t + 0.4,
                      transformOrigin: '100% 50%',
                      transform: 'rotateY(-90deg)',
                    }}
                    onClick={(event) =>
                      open({
                        run,
                        issue,
                        from: event.currentTarget.getBoundingClientRect(),
                        source: 'spine',
                      })
                    }
                  />
                </div>
              ))
            : null}
        </div>
        <div
          ref={ticks}
          className="bi-mono relative mt-4 h-4 text-neutral-400 opacity-0"
        >
          {width
            ? run.issues
                .filter(
                  (issue, i) =>
                    i === 0 ||
                    (issue.y % 5 === 0 && run.issues[i - 1].y !== issue.y),
                )
                .map((issue) => (
                  <span
                    key={issue.id}
                    className="absolute tabular-nums"
                    style={{ left: run.issues.indexOf(issue) * t }}
                  >
                    {issue.y}
                  </span>
                ))
            : null}
        </div>
        <p className="bi-mono mt-8 text-neutral-400">Scroll to close the fan</p>
      </div>
    </section>
  );
};
