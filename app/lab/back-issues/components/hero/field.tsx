'use client';

import { useEffect, useRef, useState } from 'react';

import { coverUrl, runs } from '../../lib/data';
import { DISPLAY_LEADING, DISPLAY_TRACKING, INK } from '../../tokens';
import { useOpenIssue } from '../reader/context';

import { chronological, span, useBox } from './util';

type Mode = 's' | 'p';

const hex = (value: string) => {
  const n = parseInt(value.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const light = ([r, g, b]: number[]) =>
  0.2126 * r + 0.7152 * g + 0.0722 * b > 225;
const solid = (value: string, fallback: string) =>
  light(hex(value)) ? hex(fallback) : hex(value);
const colours = {
  s: chronological.map((e) => solid(e.issue.s, e.issue.c)),
  p: chronological.map((e) => solid(e.issue.p, e.issue.c)),
};

const LINES = ['1,456 issues,', 'one colour each.'];

export const FieldHero = () => {
  const open = useOpenIssue();
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = useBox(wrap, { width: 1440, height: 760 });
  const [mode, setMode] = useState<Mode>('s');
  const [hover, setHover] = useState<number | null>(null);
  const tip = useRef<HTMLDivElement>(null);
  const tipAt = useRef('');
  const mix = useRef(0);
  const narrow = width < 640;
  const rows = narrow ? 12 : 6;
  const cols = Math.ceil(chronological.length / rows);
  const gap = 3;
  const rowH = (height - gap * (rows - 1)) / rows;

  const cell = (i: number) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x0 = Math.round((col / cols) * width);
    const x1 = Math.round(((col + 1) / cols) * width);
    return { x: x0, y: row * (rowH + gap), w: x1 - x0, h: rowH };
  };

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.round(width * dpr);
    el.height = Math.round(height * dpr);
    const family = getComputedStyle(el).fontFamily;
    const goal = mode === 'p' ? 1 : 0;
    const from = mix.current;
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const duration = Math.abs(goal - from) * (reduced ? 150 : 300);
    let start = 0;
    let frame = 0;
    let live = true;
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, width, height);
      const t = mix.current;
      chronological.forEach((_, i) => {
        const a = colours.s[i];
        const b = colours.p[i];
        const { x, y, w, h } = cell(i);
        ctx.fillStyle =
          'rgb(' +
          (a[0] + (b[0] - a[0]) * t) +
          ',' +
          (a[1] + (b[1] - a[1]) * t) +
          ',' +
          (a[2] + (b[2] - a[2]) * t) +
          ')';
        ctx.fillRect(x, y, w, h);
      });
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      const tracked = (line: string, x: number, y: number, size: number) => {
        let cursor = x;
        for (const char of line) {
          ctx.fillText(char, cursor, y);
          cursor += ctx.measureText(char).width + DISPLAY_TRACKING * size;
        }
        return cursor - x;
      };
      ctx.font = '600 100px ' + family;
      ctx.textBaseline = 'alphabetic';
      const widest = Math.max(
        ...LINES.map((line) => {
          let w = 0;
          for (const char of line)
            w += ctx.measureText(char).width + DISPLAY_TRACKING * 100;
          return w;
        }),
      );
      const size = Math.min((100 * width * 0.94) / widest, height / 2.2);
      ctx.font = '600 ' + size + 'px ' + family;
      const lineH = size * DISPLAY_LEADING;
      const top = (height - lineH * LINES.length) / 2 + size * 0.74;
      LINES.forEach((line, l) =>
        tracked(line, width * 0.03, top + l * lineH, size),
      );
      ctx.globalCompositeOperation = 'source-over';
      if (hover !== null) {
        const { x, y, w, h } = cell(hover);
        ctx.fillStyle = INK;
        ctx.fillRect(x, y - 3, Math.max(w, 2), h + 6);
      }
    };
    const animate = (now: number) => {
      start ||= now;
      const p = duration ? Math.min(1, (now - start) / duration) : 1;
      const eased = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
      mix.current = from + (goal - from) * eased;
      draw();
      if (p < 1) frame = requestAnimationFrame(animate);
    };
    void document.fonts.ready.then(() => {
      if (live) frame = requestAnimationFrame(animate);
    });
    return () => {
      live = false;
      cancelAnimationFrame(frame);
    };
    // cell depends only on width/height/rows
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, mode, hover, rows]);

  const indexAt = (clientX: number, clientY: number) => {
    const rect = canvas.current!.getBoundingClientRect();
    const col = Math.floor(((clientX - rect.left) / rect.width) * cols);
    const row = Math.floor((clientY - rect.top) / (rowH + gap));
    const i = row * cols + col;
    return i >= 0 && i < chronological.length && col < cols ? i : null;
  };

  const entry = hover === null ? null : chronological[hover];

  return (
    <section className="px-0 pt-12 md:pt-16">
      <div className="bi-label flex items-baseline justify-between gap-4 px-6 pb-4 md:px-12">
        <span>
          {span.from}–{span.to} · {runs.length} runs
        </span>
        <span className="flex gap-4">
          <button
            type="button"
            className="bi-link"
            aria-current={mode === 's'}
            onClick={() => setMode('s')}
          >
            Spine colour
          </button>
          <button
            type="button"
            className="bi-link"
            aria-current={mode === 'p'}
            onClick={() => setMode('p')}
          >
            Loudest colour
          </button>
        </span>
      </div>
      <div
        ref={wrap}
        className="relative h-[84vh] min-h-[440px] w-full cursor-crosshair"
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const x = Math.min(event.clientX - rect.left + 16, width - 136);
          const y = Math.max(
            0,
            Math.min(event.clientY - rect.top - 90, height - 210),
          );
          tipAt.current = 'translate3d(' + x + 'px,' + y + 'px,0)';
          if (tip.current) tip.current.style.transform = tipAt.current;
          setHover(indexAt(event.clientX, event.clientY));
        }}
        onPointerLeave={() => setHover(null)}
        onClick={(event) => {
          const i = indexAt(event.clientX, event.clientY);
          if (i === null) return;
          const rect = canvas.current!.getBoundingClientRect();
          const c = cell(i);
          const { run, issue } = chronological[i];
          open({
            run,
            issue,
            from: new DOMRect(rect.left + c.x, rect.top + c.y, c.w, c.h),
            source: 'spine',
          });
        }}
      >
        <canvas
          ref={canvas}
          role="img"
          aria-label="Every issue of every run as a single colour, in date order"
          className="absolute inset-0 h-full w-full"
          style={{ fontFamily: 'var(--bi-sans), system-ui, sans-serif' }}
        />
        {entry ? (
          <div
            ref={(el) => {
              tip.current = el;
              if (el) el.style.transform = tipAt.current;
            }}
            className="pointer-events-none absolute top-0 left-0 z-10 w-[120px] bg-(--bi-paper) p-2 shadow-[0_10px_40px_rgba(0,0,0,0.18)]"
          >
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img
              src={coverUrl(entry.issue.id, 192)}
              alt=""
              className="block w-full"
              style={{
                aspectRatio: String(entry.issue.a),
                background: entry.issue.c,
              }}
            />
            <div className="bi-label mt-2">
              {entry.run.name}
              <br />
              <span className="text-(--bi-muted)">{entry.issue.label}</span>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};
