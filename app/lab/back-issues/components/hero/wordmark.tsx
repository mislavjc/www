'use client';

import { useEffect, useRef, useState } from 'react';

import { ATLAS, atlasUrl, runs } from '../../lib/data';
import { useOpenIssue } from '../reader/context';

import { useBox } from './util';
import { PLANK, SPRING, spineColor, useDailyRun, yearTicks } from './v5';

const CELL_W = ATLAS.cellW * 2;
const CELL_H = ATLAS.cellH * 2;

const loaded = new Map<string, Promise<HTMLImageElement>>();
const loadAtlas = (slug: string) => {
  const cached = loaded.get(slug);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = atlasUrl(slug) + '?h=' + CELL_H;
  });
  loaded.set(slug, promise);
  return promise;
};

export const WordmarkHero = () => {
  const daily = useDailyRun();
  const [shift, setShift] = useState(0);
  const run = runs[((daily ?? 0) + shift) % runs.length];
  const n = run.issues.length;
  const open = useOpenIssue();
  const mark = useRef<HTMLHeadingElement>(null);
  const box = useBox(mark, { width: 1440, height: 300 });
  const unit = box.width / n;
  const [shelf, setShelf] = useState<{ slug: string; url: string } | null>(
    null,
  );
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (!box.width || !box.height) return;
    const job = { cancelled: false };
    const timer = setTimeout(async () => {
      const image = await loadAtlas(run.slug).catch(() => null);
      if (!image || job.cancelled) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
      const ctx = canvas.getContext('2d')!;
      const w = canvas.width / n;
      const srcW = Math.max(1, Math.min(CELL_W, (w * CELL_H) / canvas.height));
      run.issues.forEach((issue, index) => {
        const col = index % ATLAS.cols;
        const row = Math.floor(index / ATLAS.cols);
        const x = Math.floor(index * w);
        ctx.fillStyle = issue.s;
        ctx.fillRect(x, 0, Math.ceil(w) + 1, canvas.height);
        ctx.drawImage(
          image,
          col * CELL_W + CELL_W / 2 - srcW / 2,
          row * CELL_H,
          srcW,
          CELL_H,
          x,
          0,
          Math.ceil(w) + 1,
          canvas.height,
        );
      });
      canvas.toBlob((blob) => {
        if (!blob || job.cancelled) return;
        const url = URL.createObjectURL(blob);
        setShelf((previous) => {
          if (previous) URL.revokeObjectURL(previous.url);
          return { slug: run.slug, url };
        });
      }, 'image/png');
    }, 120);
    return () => {
      job.cancelled = true;
      clearTimeout(timer);
    };
  }, [run, n, box.width, box.height]);

  const stops = run.issues
    .map((issue, index) => {
      const color = spineColor(issue);
      return (
        color +
        ' ' +
        ((index / n) * 100).toFixed(3) +
        '% ' +
        (((index + 1) / n) * 100).toFixed(3) +
        '%'
      );
    })
    .join(', ');

  const ticks = yearTicks(run.issues, unit, box.width < 640 ? 26 : 34);
  const issue = hover === null ? null : run.issues[hover];
  const ready = shelf?.slug === run.slug;

  const pick = (clientX: number) => {
    const rect = mark.current!.getBoundingClientRect();
    return Math.max(
      0,
      Math.min(n - 1, Math.floor(((clientX - rect.left) / rect.width) * n)),
    );
  };

  const openAt = (index: number) => {
    const rect = mark.current!.getBoundingClientRect();
    open({
      run,
      issue: run.issues[index],
      from: new DOMRect(
        rect.left + index * unit,
        rect.top,
        Math.max(unit, 4),
        rect.height,
      ),
      source: 'spine',
    });
  };

  const text = (
    <>
      <span className="md:hidden">
        Back
        <br />
        Issues
      </span>
      <span className="hidden md:inline">Back Issues</span>
    </>
  );
  const type =
    'block w-full select-none whitespace-nowrap px-4 pb-[0.06em] font-bold leading-[0.8] tracking-[-0.065em] text-[27vw] md:px-9 md:text-[18vw]';

  return (
    <section
      className="relative pt-10 md:pt-14"
      style={{ opacity: daily === null ? 0 : 1, transition: 'opacity 400ms' }}
    >
      <div className="bi-mono flex items-baseline justify-between gap-6 px-6 md:px-12">
        <span className="text-neutral-600">
          Today&rsquo;s shelf <span className="text-[#0a0a0a]">{run.name}</span>
          <span className="hidden sm:inline">
            {' '}
            · {run.from}–{run.to} · {n} issues
          </span>
        </span>
        <button
          type="button"
          className="bi-link shrink-0"
          onClick={() => setShift((s) => s + 1)}
        >
          Next run →
        </button>
      </div>

      <div
        key={run.slug}
        className="relative mt-6 cursor-pointer md:mt-8 [animation:bi-wipe_1100ms_cubic-bezier(0.7,0,0.2,1)_both] motion-reduce:[animation:none]"
        role="button"
        tabIndex={0}
        aria-label={'Open an issue of ' + run.name + ', arrow keys to choose'}
        onPointerMove={(event) => setHover(pick(event.clientX))}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            const step = event.key === 'ArrowRight' ? 1 : -1;
            setHover((h) => Math.max(0, Math.min(n - 1, (h ?? -step) + step)));
          }
          if (event.key === 'Enter' && hover !== null) openAt(hover);
        }}
        onClick={(event) => openAt(pick(event.clientX))}
      >
        <style>
          {
            '@keyframes bi-wipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}'
          }
        </style>
        <h1
          ref={mark}
          className={type}
          style={{
            backgroundImage: 'linear-gradient(90deg, ' + stops + ')',
            backgroundSize: '100% 100%',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
          }}
        >
          {text}
        </h1>
        <div
          aria-hidden
          className={type + ' absolute inset-0 transition-opacity duration-700'}
          style={{
            backgroundImage: ready ? 'url(' + shelf.url + ')' : undefined,
            backgroundSize: '100% 100%',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            opacity: ready ? 1 : 0,
          }}
        >
          {text}
        </div>
      </div>

      <div className="relative mt-3 md:mt-4" aria-hidden>
        <div className="h-[2px] w-full" style={{ background: PLANK }} />
        <div className="relative h-9">
          {ticks.map((tick) => (
            <span
              key={tick.index}
              className="absolute top-0 flex flex-col"
              style={{ left: tick.index * unit }}
            >
              <span
                className="w-px bg-neutral-400"
                style={{ height: tick.label ? 8 : 4 }}
              />
              {tick.label ? (
                <span className="bi-mono mt-1 -translate-x-px text-neutral-600 tabular-nums">
                  {tick.label}
                </span>
              ) : null}
            </span>
          ))}
          {hover !== null ? (
            <span
              className="pointer-events-none absolute -top-[2px] h-[12px] bg-[#0a0a0a]"
              style={{
                left: hover * unit,
                width: Math.max(2, unit),
                transition: 'left 120ms ' + SPRING,
              }}
            />
          ) : null}
        </div>
      </div>

      <div className="bi-mono flex flex-col gap-2 px-6 pt-4 sm:flex-row sm:items-baseline sm:justify-between md:px-12">
        <span className="tabular-nums" aria-live="polite">
          {issue ? (
            <>
              {issue.label}{' '}
              <span className="text-neutral-600">
                · No. {hover! + 1} of {n} · click to open
              </span>
            </>
          ) : (
            <span className="text-neutral-600">
              The shelf is the logo. One slice per issue, {run.from} to {run.to}
              .
            </span>
          )}
        </span>
        <span className="text-neutral-600">
          A different run every day · {runs.length} runs
        </span>
      </div>
    </section>
  );
};
