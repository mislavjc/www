'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';

import { coverUrl, iaUrl, isReadable, pageUrl } from '../../lib/data';
import { useVariant } from '../../lib/variants';

import { PageGrid } from './grid';
import { LetterUp } from './letter-up';
import { zoomWidth } from './magazine';
import { CoverMeta } from './meta';
import { paperSound } from './sound';
import { longDate, progressLabel, spreadOf, type ReaderProps } from './types';
import { flies } from './variants';

const ZOOM = 2.2;
/** Storyboard S1 keyframe times within its 820ms of movement. */
const S1_TIMES = [0, 120 / 820, 420 / 820, 620 / 820, 1];
const S1_EASE = ['easeOut', 'easeInOut', 'easeOut', 'easeOut'] as const;

/** CSS keyframes for storyboard S1, from a shelf rect to the landed rect. */
const s1Frames = (from: Box, to: Box, spine: boolean) => {
  const k = to.height / 610;
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  const s0 = from.height / to.height;
  const sPull = s0 + (1 - s0) * 0.28;
  const yPull = dy - 194 * k;
  return {
    x: [dx, dx, dx, dx * 0.25, 0],
    y: [dy, dy - 24 * k, yPull, yPull * 0.25, 0],
    scale: [s0, s0, sPull, sPull + (1 - sPull) * 0.75, 1],
    rotateY: spine ? [90, 90, 72, 28, 0] : [0, 0, -14, -6, 0],
  };
};

type Box = { left: number; top: number; width: number; height: number };
type Flight = { from: Box; to: Box; dir: 'in' | 'out' };

const box = (r: DOMRect): Box => ({
  left: r.left,
  top: r.top,
  width: r.width,
  height: r.height,
});

const useSize = () => {
  const [size, setSize] = useState(() => ({
    W: typeof window === 'undefined' ? 1440 : window.innerWidth,
    H: typeof window === 'undefined' ? 900 : window.innerHeight,
  }));
  useEffect(() => {
    const onResize = () =>
      setSize({ W: window.innerWidth, H: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
};

/** Quiet 2D reader: a spread (or one page on phones) that crossfades. */
export default function FlatReader({ request, source, onClose }: ReaderProps) {
  const { run, issue } = request;
  const readable = isReadable(issue);
  const reduced = useReducedMotion() ?? false;
  const storyboard = useVariant('fly', flies) === 'd';
  const { W, H } = useSize();
  const narrow = W < 768;
  const leaves = issue.leaves ?? 1;
  const sheets = Math.ceil(leaves / 2);
  const max = narrow ? leaves - 1 : sheets;

  const [at, setAt] = useState(0);
  const [dir, setDir] = useState(1);
  const [landed, setLanded] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [grid, setGrid] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [sharp, setSharp] = useState<Set<number>>(() => new Set());
  const target = useRef<HTMLImageElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const pan = useRef<{
    id: number;
    x: number;
    y: number;
    px: number;
    py: number;
  } | null>(null);
  const pendingTap = useRef<number | null>(null);
  const zoomScale = useMotionValue(1);
  const panX = useMotionValue(0);
  const panY = useMotionValue(0);

  useLayoutEffect(() => {
    const to = target.current?.getBoundingClientRect();
    const from = source.rect();
    if (!to || !from || reduced) {
      setLanded(true);
      return;
    }
    source.hide(true);
    setFlight({ from: box(from), to: box(to), dir: 'in' });
  }, [source, reduced]);

  useEffect(() => () => source.hide(false), [source]);

  const close = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    setGrid(false);
    setZoomed(false);
    setAt(0);
    requestAnimationFrame(() => {
      const from = target.current?.getBoundingClientRect();
      const to = source.rect();
      if (!from || !to || reduced) {
        window.setTimeout(
          () => {
            source.hide(false);
            onClose();
          },
          reduced ? 150 : 0,
        );
        return;
      }
      setFlight({ from: box(from), to: box(to), dir: 'out' });
    });
  }, [leaving, source, onClose, reduced]);

  const go = useCallback(
    (step: number) => {
      if (!readable || leaving) return;
      setAt((current) => {
        const next = Math.min(max, Math.max(0, current + step));
        if (next !== current) paperSound(0.6);
        return next;
      });
      setDir(step);
    },
    [readable, leaving, max],
  );

  const jump = useCallback(
    (leaf: number) => {
      setGrid(false);
      setAt((current) => {
        const next = narrow ? leaf : Math.min(max, spreadOf(leaf));
        if (next !== current) {
          paperSound(0.6);
          setDir(next > current ? 1 : -1);
        }
        return next;
      });
    },
    [narrow, max],
  );

  useEffect(
    () => () => {
      if (pendingTap.current) clearTimeout(pendingTap.current);
    },
    [],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape') {
        if (grid) setGrid(false);
        else if (zoomed) setZoomed(false);
        else close();
        return;
      }
      if (!readable || !landed || leaving) return;
      if (event.key === 'g') {
        setZoomed(false);
        setGrid((g) => !g);
      }
      if (grid) return;
      if (event.key === 'z') setZoomed((z) => !z);
      if (event.key === 'ArrowRight') go(1);
      if (event.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, go, grid, zoomed, readable, landed, leaving]);

  const pages: (number | null)[] = narrow
    ? [at]
    : [
        at > 0 && 2 * at - 1 < leaves ? 2 * at - 1 : null,
        at < sheets && 2 * at < leaves ? 2 * at : null,
      ];

  useEffect(() => {
    if (!readable) return;
    const around = narrow
      ? [at - 1, at + 1, at + 2]
      : [2 * at + 1, 2 * at + 2, 2 * at - 3, 2 * at - 2];
    for (const p of around) {
      if (p > 0 && p < leaves) new Image().src = pageUrl(issue.id, p, 800);
    }
  }, [at, narrow, readable, leaves, issue.id]);

  const visibleKey = pages.join(',');
  useEffect(() => {
    if (!zoomed) return;
    const loaders: HTMLImageElement[] = [];
    for (const p of visibleKey.split(',').map(Number)) {
      if (!(p > 0)) continue;
      const img = new Image();
      img.onload = () => setSharp((s) => new Set(s).add(p));
      img.src = pageUrl(issue.id, p, zoomWidth(issue));
      loaders.push(img);
    }
    return () => {
      for (const img of loaders) {
        img.onload = null;
        img.src = '';
      }
    };
  }, [zoomed, visibleKey, issue]);

  const src = (p: number) =>
    p === 0
      ? coverUrl(issue.id, 600)
      : pageUrl(issue.id, p, zoomed && sharp.has(p) ? zoomWidth(issue) : 800);
  const aspect = readable ? (issue.pageAspect ?? issue.a) : issue.a;
  const spineTop = narrow ? 170 : 150;
  const stageH = Math.max(200, H - spineTop - (narrow ? 72 : 84));
  const pageH = Math.round(
    narrow
      ? Math.min(stageH, (W - 48) / aspect)
      : Math.min(stageH, (W * 0.88) / 2 / aspect),
  );
  const pageW = Math.round(pageH * aspect);
  const visible = landed && !leaving;
  const s1 = (() => {
    if (!flight || !storyboard) return null;
    const into = flight.dir === 'in';
    const reader = into ? flight.to : flight.from;
    const f = s1Frames(
      into ? flight.from : flight.to,
      reader,
      request.source === 'spine',
    );
    const back = {
      x: [...f.x].reverse(),
      y: [...f.y].reverse(),
      scale: [...f.scale].reverse(),
      rotateY: [...f.rotateY].reverse(),
    };
    const start = into ? f : back;
    return {
      reader,
      animate: start,
      initial: {
        x: start.x[0],
        y: start.y[0],
        scale: start.scale[0],
        rotateY: start.rotateY[0],
      },
    };
  })();
  const stageW = narrow ? pageW : pageW * 2;

  const clampPan = (x: number, y: number) => {
    const mx = (stageW / 2) * (ZOOM - 1);
    const my = (pageH / 2) * (ZOOM - 1);
    return [Math.min(mx, Math.max(-mx, x)), Math.min(my, Math.max(-my, y))];
  };

  const zoomTo = useCallback(
    (on: boolean, ox = 0, oy = 0) => {
      const mx = (stageW / 2) * (ZOOM - 1);
      const my = (pageH / 2) * (ZOOM - 1);
      const x = on ? Math.min(mx, Math.max(-mx, -ox * (ZOOM - 1))) : 0;
      const y = on ? Math.min(my, Math.max(-my, -oy * (ZOOM - 1))) : 0;
      const t = reduced
        ? { duration: 0.2 }
        : { duration: 0.5, ease: [0.3, 0.7, 0.2, 1] as const };
      void animate(zoomScale, on ? ZOOM : 1, t);
      void animate(panX, x, t);
      void animate(panY, y, t);
    },
    [stageW, pageH, reduced, zoomScale, panX, panY],
  );
  const zoomOrigin = useRef({ x: 0, y: 0 });
  useEffect(() => {
    zoomTo(zoomed, zoomOrigin.current.x, zoomOrigin.current.y);
    zoomOrigin.current = { x: 0, y: 0 };
  }, [zoomed, zoomTo]);
  const label = readable
    ? narrow
      ? at === 0
        ? 'Cover · ' + leaves + ' pages'
        : 'Page ' + (at + 1) + ' of ' + leaves
      : progressLabel(at, leaves)
    : '';

  return (
    <div
      data-reader-overlay
      className="fixed inset-0 z-[120] overflow-x-hidden overflow-y-auto overscroll-contain"
    >
      <motion.div
        className="fixed inset-0 bg-white"
        initial={{ opacity: 0 }}
        animate={{ opacity: leaving && flight ? 0 : 0.985 }}
        transition={{
          duration: reduced ? 0.15 : 0.5,
          ease: [0.2, 0.8, 0.2, 1],
        }}
      />
      <div className="relative min-h-full">
        <div
          className="bi-mono relative z-[3] flex items-baseline justify-between bg-white px-6 py-5 transition-opacity duration-500 md:px-12"
          style={{ opacity: visible ? 1 : 0 }}
        >
          <span>
            {run.name}{' '}
            <span className="hidden text-neutral-500 sm:inline">
              · {issue.label}
            </span>
          </span>
          <span className="flex gap-6">
            {readable ? (
              <a
                className="bi-link"
                href={iaUrl(issue.id)}
                target="_blank"
                rel="noreferrer"
              >
                archive.org ↗
              </a>
            ) : null}
            <button type="button" className="bi-link uppercase" onClick={close}>
              Close
            </button>
          </span>
        </div>

        {readable ? (
          <>
            <div
              className="bi-display flex flex-col px-6 text-[30px] md:mx-auto md:flex-row md:items-baseline md:justify-between md:gap-6 md:px-0 md:text-[44px]"
              style={{ width: narrow ? undefined : pageW * 2 }}
            >
              {visible ? (
                <>
                  <LetterUp text={run.name} />
                  <span className="text-neutral-500">
                    <LetterUp text={longDate(issue)} delay={120} />
                  </span>
                </>
              ) : (
                <>
                  <span className="opacity-0">{run.name}</span>
                  <span className="opacity-0">{longDate(issue)}</span>
                </>
              )}
            </div>
            <div
              className="relative z-[2] mx-auto mt-4 select-none"
              style={{
                width: stageW,
                height: pageH,
                touchAction: zoomed ? 'none' : 'pan-y',
                cursor: zoomed ? 'move' : undefined,
              }}
              onDoubleClick={(event) => {
                if (!visible) return;
                if (zoomed) {
                  setZoomed(false);
                  return;
                }
                const r = event.currentTarget.getBoundingClientRect();
                zoomOrigin.current = {
                  x: event.clientX - (r.left + r.width / 2),
                  y: event.clientY - (r.top + r.height / 2),
                };
                setZoomed(true);
              }}
              onPointerDown={(event) => {
                if (zoomed) {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  pan.current = {
                    id: event.pointerId,
                    x: event.clientX,
                    y: event.clientY,
                    px: panX.get(),
                    py: panY.get(),
                  };
                  return;
                }
                if (pendingTap.current) {
                  clearTimeout(pendingTap.current);
                  pendingTap.current = null;
                  return;
                }
                swipe.current = { x: event.clientX, y: event.clientY };
              }}
              onPointerMove={(event) => {
                const p = pan.current;
                if (!p || p.id !== event.pointerId) return;
                const [x, y] = clampPan(
                  p.px + event.clientX - p.x,
                  p.py + event.clientY - p.y,
                );
                panX.set(x);
                panY.set(y);
              }}
              onPointerUp={(event) => {
                if (pan.current) {
                  pan.current = null;
                  return;
                }
                const s = swipe.current;
                swipe.current = null;
                if (!s) return;
                const dx = event.clientX - s.x;
                if (
                  Math.abs(dx) > 40 &&
                  Math.abs(dx) > Math.abs(event.clientY - s.y)
                ) {
                  go(dx < 0 ? 1 : -1);
                  return;
                }
                if (Math.abs(dx) < 6) {
                  const r = event.currentTarget.getBoundingClientRect();
                  const step = event.clientX > r.left + r.width / 2 ? 1 : -1;
                  pendingTap.current = window.setTimeout(() => {
                    pendingTap.current = null;
                    go(step);
                  }, 240);
                }
              }}
            >
              <motion.div
                className="absolute inset-0"
                style={{ scale: zoomScale, x: panX, y: panY }}
              >
                <AnimatePresence initial={false} custom={dir}>
                  <motion.div
                    key={at}
                    className="absolute inset-0 flex"
                    initial={{ opacity: 0, x: reduced ? 0 : dir * 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: reduced ? 0 : dir * -10 }}
                    transition={{
                      duration: reduced ? 0.2 : 0.45,
                      ease: [0.3, 0.7, 0.2, 1],
                    }}
                  >
                    {pages.map((p, i) => (
                      <div
                        key={i}
                        className="relative"
                        style={{ width: pageW, height: pageH }}
                      >
                        {p !== null ? (
                          // oxlint-disable-next-line nextjs/no-img-element
                          <img
                            ref={p === 0 ? target : undefined}
                            src={src(p)}
                            alt={issue.label + ', page ' + (p + 1)}
                            draggable={false}
                            className="h-full w-full object-cover"
                            style={{
                              backgroundColor: '#f4f1ea',
                              visibility:
                                p === 0 && (!landed || leaving) && flight
                                  ? 'hidden'
                                  : 'visible',
                              boxShadow: narrow
                                ? '0 18px 40px -24px rgba(0,0,0,0.35)'
                                : undefined,
                            }}
                          />
                        ) : null}
                        {!narrow && p !== null ? (
                          <div
                            className="pointer-events-none absolute inset-y-0 w-10"
                            style={{
                              [i === 0 ? 'right' : 'left']: 0,
                              background:
                                'linear-gradient(' +
                                (i === 0 ? 'to left' : 'to right') +
                                ', rgba(0,0,0,0.16), rgba(0,0,0,0))',
                            }}
                          />
                        ) : null}
                      </div>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </div>
            <div
              className="bi-mono relative z-[3] mx-auto mt-5 bg-white px-6 pb-4 transition-opacity duration-500 md:px-0"
              style={{
                width: narrow ? undefined : pageW * 2,
                opacity: visible ? 1 : 0,
              }}
            >
              <div className="h-px w-full bg-neutral-200">
                <div
                  className="h-px bg-neutral-900 transition-[width] duration-500"
                  style={{ width: (max > 0 ? at / max : 0) * 100 + '%' }}
                />
              </div>
              <div className="mt-3 flex justify-between gap-4">
                <span>{label}</span>
                <span className="flex gap-4 md:gap-5">
                  {zoomed ? (
                    <button
                      type="button"
                      className="bi-link uppercase"
                      onClick={() => setZoomed(false)}
                    >
                      Zoom out
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="bi-link uppercase"
                        onClick={() => go(-1)}
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        className="bi-link uppercase"
                        onClick={() => go(1)}
                      >
                        Next
                      </button>
                      <button
                        type="button"
                        className="bi-link uppercase"
                        onClick={() => setZoomed(true)}
                      >
                        Zoom
                      </button>
                      <button
                        type="button"
                        className="bi-link uppercase"
                        onClick={() => setGrid(true)}
                      >
                        Pages
                      </button>
                    </>
                  )}
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-10 px-6 pb-16 pt-4 md:flex-row md:items-center md:justify-center md:gap-16 md:px-12 md:pt-10">
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img
              ref={target}
              src={coverUrl(issue.id, 600)}
              alt={issue.label}
              draggable={false}
              className="self-center shadow-[0_24px_50px_-28px_rgba(0,0,0,0.45)] md:self-auto"
              style={{
                width: Math.round(
                  Math.min(
                    narrow ? H * 0.52 : H * 0.66,
                    narrow ? W - 48 : (W * 0.38) / issue.a,
                  ) * issue.a,
                ),
                aspectRatio: String(issue.a),
                backgroundColor: issue.c,
                visibility:
                  (!landed || leaving) && flight ? 'hidden' : 'visible',
              }}
            />
            <div
              className="min-w-0 md:max-w-[480px]"
              style={{ opacity: visible ? 1 : 0, transition: 'opacity 500ms' }}
            >
              <h2 className="bi-display text-[44px] md:text-[88px]">
                {visible ? (
                  <>
                    <LetterUp text={run.name} />
                    <br />
                    <span className="text-neutral-500">
                      <LetterUp text={longDate(issue)} delay={160} />
                    </span>
                  </>
                ) : (
                  <span className="opacity-0">{run.name}</span>
                )}
              </h2>
              <div className="mt-8">
                <CoverMeta run={run} issue={issue} onClose={close} />
              </div>
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {grid ? (
          <PageGrid
            issue={issue}
            current={pages.filter((p): p is number => p !== null)}
            onJump={jump}
            onClose={() => setGrid(false)}
          />
        ) : null}
      </AnimatePresence>

      {flight && s1 ? (
        <div
          className="pointer-events-none fixed inset-0 z-[1]"
          style={{ perspective: 2000 }}
        >
          <motion.div
            className="absolute"
            style={{
              left: s1.reader.left,
              top: s1.reader.top,
              width: s1.reader.width,
              height: s1.reader.height,
              transformStyle: 'preserve-3d',
            }}
            initial={s1.initial}
            animate={s1.animate}
            transition={{
              duration: 0.82,
              times: S1_TIMES,
              ease: [...S1_EASE],
            }}
            onAnimationComplete={() => {
              if (flight.dir === 'in') {
                setLanded(true);
                setFlight(null);
              } else {
                source.hide(false);
                onClose();
              }
            }}
          >
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img
              src={coverUrl(issue.id, 600)}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              style={{
                backgroundColor: issue.c,
                backfaceVisibility: 'hidden',
                boxShadow: '0 6px 20px rgba(0,0,0,0.16)',
              }}
            />
            <div
              className="absolute left-0 top-0 h-full"
              style={{
                width: Math.max(4, s1.reader.width * 0.022),
                backgroundColor: issue.s,
                transform: 'translateX(-50%) rotateY(-90deg)',
                backfaceVisibility: 'hidden',
              }}
            />
          </motion.div>
        </div>
      ) : flight ? (
        // oxlint-disable-next-line nextjs/no-img-element
        <motion.img
          src={coverUrl(issue.id, 600)}
          alt=""
          className="pointer-events-none fixed left-0 top-0 z-[1] object-cover"
          style={{ backgroundColor: issue.c, transformOrigin: '0 0' }}
          initial={{
            x: flight.from.left,
            y: flight.from.top,
            width: flight.from.width,
            height: flight.from.height,
          }}
          animate={{
            x: flight.to.left,
            y: flight.to.top,
            width: flight.to.width,
            height: flight.to.height,
            boxShadow:
              flight.dir === 'in'
                ? [
                    '0 0 0 rgba(0,0,0,0)',
                    '0 40px 80px -30px rgba(0,0,0,0.45)',
                    '0 0 0 rgba(0,0,0,0)',
                  ]
                : '0 0 0 rgba(0,0,0,0)',
          }}
          transition={{
            default: { type: 'spring', stiffness: 160, damping: 24, mass: 1 },
            boxShadow: { duration: 0.8, ease: [0.2, 0.8, 0.2, 1] },
          }}
          onAnimationComplete={() => {
            if (flight.dir === 'in') {
              setLanded(true);
              setFlight(null);
            } else {
              source.hide(false);
              onClose();
            }
          }}
        />
      ) : null}
    </div>
  );
}
