'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useMotionValue } from 'motion/react';

import { atlasUrl } from '../../lib/atlas-files';
import { ATLAS, runs } from '../../lib/data';
import { useOpenIssue } from '../reader/context';
import { preloadIssue } from '../reader/gl-store';

import { markInput, useBox } from './util';
import { PLANK, spineColor, useDailyRun, yearTicks } from './v5';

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

/**
 * The finished 2x wordmark of each run, by size. Coming back to the page
 * shows it at once instead of slicing the atlas and encoding a PNG again,
 * which in Chrome runs on the main thread right as the page returns.
 */
const drawn = new Map<string, { size: string; url: string }>();
const isDrawn = (url: string) =>
  [...drawn.values()].some((entry) => entry.url === url);

export const WordmarkHero = () => {
  const daily = useDailyRun();
  const [shift, setShift] = useState(0);
  const run = runs[((daily ?? 0) + shift) % runs.length];
  const n = run.issues.length;
  const open = useOpenIssue();
  const mark = useRef<HTMLDivElement>(null);
  const box = useBox(mark, { width: 1440, height: 300 }, run.slug);
  const unit = box.width / n;
  const [shelf, setShelf] = useState<{ slug: string; url: string } | null>(
    () => {
      const hit = drawn.get(run.slug);
      return hit ? { slug: run.slug, url: hit.url } : null;
    },
  );
  const [hover, setHover] = useState<number | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  /** The rail's marker follows the pointer in the same frame, outside React. */
  const caretX = useMotionValue(0);
  const caretOpacity = useMotionValue(0);

  useEffect(() => {
    if (!box.width || !box.height) return;
    const size = box.width + 'x' + box.height;
    if (drawn.get(run.slug)?.size === size) return;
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
            const stale = scale === 2 ? drawn.get(run.slug) : undefined;
            if (scale === 2) drawn.set(run.slug, { size, url });
            setShelf((previous) => {
              if (previous && !isDrawn(previous.url))
                URL.revokeObjectURL(previous.url);
              return { slug: run.slug, url };
            });
            if (stale) setTimeout(() => URL.revokeObjectURL(stale.url), 1000);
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

  /**
   * The slices span the heading's whole box, padding included, so every
   * position here is a fraction of that box: picking, the marker and the
   * slice an issue opens from.
   */
  const pick = (clientX: number) => {
    const rect = mark.current!.getBoundingClientRect();
    return Math.max(
      0,
      Math.min(n - 1, Math.floor(((clientX - rect.left) / rect.width) * n)),
    );
  };

  /** Reads layout only for a shown marker, so mounting never forces one. */
  const moveCaret = (index: number | null) => {
    caretOpacity.set(index === null ? 0 : 1);
    if (index === null) return;
    caretX.set((index * (mark.current?.offsetWidth ?? 0)) / n);
  };

  useLayoutEffect(() => moveCaret(hover));

  /**
   * The slice itself, for the cover to grow out of: a fixed window over the
   * slice holding a copy of the wordmark, so the first frame of the morph is
   * the same pixels, glyph edges included.
   */
  const slice = (index: number) => () => {
    const wrap = mark.current?.parentElement;
    if (!wrap) return undefined;
    const rect = wrap.getBoundingClientRect();
    const w = rect.width / n;
    const box = document.createElement('div');
    box.setAttribute('aria-hidden', 'true');
    Object.assign(box.style, {
      position: 'fixed',
      left: rect.left + index * w + 'px',
      top: rect.top + 'px',
      width: w + 'px',
      height: rect.height + 'px',
      overflow: 'hidden',
      pointerEvents: 'none',
      zIndex: '1',
    });
    const copy = wrap.cloneNode(true) as HTMLElement;
    for (const name of ['role', 'tabindex', 'aria-label'])
      copy.removeAttribute(name);
    copy.className = 'absolute';
    Object.assign(copy.style, {
      left: -index * w + 'px',
      top: '0',
      width: rect.width + 'px',
    });
    box.append(copy);
    (wrap.closest('.bi-root') ?? document.body).append(box);
    return box;
  };

  const openAt = (index: number) => {
    const rect = mark.current!.getBoundingClientRect();
    const w = rect.width / n;
    open({
      run,
      issue: run.issues[index],
      from: new DOMRect(rect.left + index * w, rect.top, w, rect.height),
      source: 'spine',
      stand: slice(index),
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
      <h1 className="sr-only">Back Issues</h1>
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
          const index = pick(event.clientX);
          moveCaret(index);
          setHover(index);
        }}
        onPointerLeave={() => {
          moveCaret(null);
          setHover(null);
        }}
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
          if ((event.key === 'Enter' || event.key === ' ') && hover !== null) {
            event.preventDefault();
            openAt(hover);
          }
        }}
        onClick={(event) => openAt(pick(event.clientX))}
      >
        <div
          ref={mark}
          aria-hidden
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
        </div>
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

      <div ref={rail} className="relative mt-3 md:mt-4" aria-hidden>
        <div className="h-[2px] w-full" style={{ background: PLANK }} />
        <div className="relative h-9">
          {ticks.map((tick) => (
            <span
              key={tick.index}
              className="absolute top-0 flex flex-col"
              style={{
                left: (tick.index / n) * 100 + '%',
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
          <motion.span
            className="pointer-events-none absolute -top-[2px] left-0 block h-[12px] bg-(--bi-ink)"
            style={{
              x: caretX,
              opacity: caretOpacity,
              width: 'max(2px, ' + 100 / n + '%)',
            }}
          />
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
