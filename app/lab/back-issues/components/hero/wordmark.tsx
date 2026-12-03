'use client';

import { useEffect, useRef, useState } from 'react';

import { atlasUrl } from '../../lib/atlas-files';
import { ATLAS, runs } from '../../lib/data';
import { useOpenIssue } from '../reader/context';
import { preloadIssue } from '../reader/gl-store';

import { markInput, useBox } from './util';
import { ENTER, PLANK, spineColor, useDailyRun, yearTicks } from './v5';

const loaded = new Map<string, Promise<HTMLImageElement>>();
const loadAtlas = (slug: string, scale: 1 | 2) => {
  const key = slug + '@' + scale;
  const cached = loaded.get(key);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.fetchPriority = 'high';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = atlasUrl(slug, scale);
  });
  loaded.set(key, promise);
  return promise;
};

export const WordmarkHero = () => {
  const daily = useDailyRun();
  const [shift, setShift] = useState(0);
  const run = runs[((daily ?? 0) + shift) % runs.length];
  const n = run.issues.length;
  const open = useOpenIssue();
  const mark = useRef<HTMLHeadingElement>(null);
  const box = useBox(mark, { width: 1440, height: 300 }, run.slug);
  const unit = box.width / n;
  const [shelf, setShelf] = useState<{ slug: string; url: string } | null>(
    null,
  );
  const [hover, setHover] = useState<number | null>(null);
  const rail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!box.width || !box.height) return;
    const job = { cancelled: false, best: 0 };
    /** Slice the atlas into the wordmark; the 1x shows first, the 2x replaces it. */
    const draw = (image: HTMLImageElement, scale: 1 | 2) => {
      const cellW = ATLAS.cellW * scale;
      const cellH = ATLAS.cellH * scale;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
      const ctx = canvas.getContext('2d')!;
      const w = canvas.width / n;
      const srcW = Math.max(1, Math.min(cellW, (w * cellH) / canvas.height));
      run.issues.forEach((issue, index) => {
        const col = index % ATLAS.cols;
        const row = Math.floor(index / ATLAS.cols);
        const x = Math.floor(index * w);
        ctx.fillStyle = issue.s;
        ctx.fillRect(x, 0, Math.ceil(w) + 1, canvas.height);
        ctx.drawImage(
          image,
          col * cellW + cellW / 2 - srcW / 2,
          row * cellH,
          srcW,
          cellH,
          x,
          0,
          Math.ceil(w) + 1,
          canvas.height,
        );
      });
      canvas.toBlob((blob) => {
        if (!blob || job.cancelled || scale < job.best) return;
        const url = URL.createObjectURL(blob);
        /** Swap only a decoded image in, so the sharper pass never blinks. */
        const next = new Image();
        next.src = url;
        next.decode().then(
          () => {
            if (job.cancelled || scale < job.best) {
              URL.revokeObjectURL(url);
              return;
            }
            job.best = scale;
            setShelf((previous) => {
              if (previous) URL.revokeObjectURL(previous.url);
              return { slug: run.slug, url };
            });
          },
          () => URL.revokeObjectURL(url),
        );
      }, 'image/png');
    };
    const timer = setTimeout(() => {
      for (const scale of [1, 2] as const)
        loadAtlas(run.slug, scale).then(
          (image) => {
            if (!job.cancelled && scale > job.best) draw(image, scale);
          },
          () => {},
        );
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

  useEffect(() => {
    if (hover !== null) preloadIssue(run.issues[hover]);
  }, [hover, run]);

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
    'block w-full select-none whitespace-nowrap px-4 pb-[0.06em] md:px-8 bi-display bi-wordmark';

  return (
    <section
      className="relative pt-12 md:pt-16"
      style={{ opacity: daily === null ? 0 : 1 }}
    >
      <div className="bi-label flex items-baseline justify-between gap-6 px-6 md:px-12">
        <span className="text-(--bi-muted)">
          Today&rsquo;s shelf{' '}
          <span className="text-(--bi-ink)">{run.name}</span>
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
        className={
          'relative mt-6 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-(--bi-ink) focus-visible:ring-inset md:mt-8' +
          (shift ? ' bi-wipe' : '')
        }
        role="button"
        tabIndex={0}
        aria-label={'Open an issue of ' + run.name + ', arrow keys to choose'}
        onPointerMove={(event) => {
          markInput(rail.current, false);
          setHover(pick(event.clientX));
        }}
        onPointerLeave={() => setHover(null)}
        onPointerDown={(event) =>
          preloadIssue(run.issues[pick(event.clientX)], 0)
        }
        onBlur={() => setHover(null)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            markInput(rail.current, true);
            const step = event.key === 'ArrowRight' ? 1 : -1;
            setHover((h) => Math.max(0, Math.min(n - 1, (h ?? -step) + step)));
          }
          if (event.key === 'Enter' && hover !== null) openAt(hover);
        }}
        onClick={(event) => openAt(pick(event.clientX))}
      >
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
          className={
            type +
            ' absolute inset-0 transition-opacity duration-300 ease-out motion-reduce:duration-200'
          }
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

      <div
        ref={rail}
        className="relative mt-3 [--pad:16px] md:mt-4 md:[--pad:32px]"
        aria-hidden
      >
        <div className="h-[2px] w-full" style={{ background: PLANK }} />
        <div className="relative h-9">
          {ticks.map((tick) => (
            <span
              key={tick.index}
              className="absolute top-0 flex flex-col"
              style={{
                left: 'calc(' + tick.index / n + ' * (100% - 2 * var(--pad)))',
              }}
            >
              <span
                className="w-px bg-(--bi-muted)"
                style={{ height: tick.label ? 8 : 4 }}
              />
              {tick.label ? (
                <span className="bi-label mt-1 -translate-x-px text-(--bi-muted) tabular-nums">
                  {tick.label}
                </span>
              ) : null}
            </span>
          ))}
          {hover !== null ? (
            <span
              className="pointer-events-none absolute -top-[2px] left-0 h-[12px] w-[calc(100%-2*var(--pad))] motion-reduce:!transition-none"
              style={{
                transform: 'translateX(' + (hover / n) * 100 + '%)',
                transition: 'transform 120ms ' + ENTER,
              }}
            >
              <span
                className="block h-full bg-(--bi-ink)"
                style={{ width: 'max(2px, 100% / ' + n + ')' }}
              />
            </span>
          ) : null}
        </div>
      </div>

      <div className="bi-label flex flex-col gap-2 px-6 pt-4 sm:flex-row sm:items-baseline sm:justify-between md:px-12">
        <span className="tabular-nums" aria-live="polite">
          {issue ? (
            <>
              {issue.label}{' '}
              <span className="text-(--bi-muted)">
                · No. {hover! + 1} of {n}
              </span>
            </>
          ) : (
            <span className="text-(--bi-muted)">One slice per issue.</span>
          )}
        </span>
      </div>
    </section>
  );
};
