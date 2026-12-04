'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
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

import { PageGrid } from './grid';
import { LetterUp } from './letter-up';
import { zoomWidth } from './magazine';
import { CoverMeta } from './meta';
import { saveLeaf, savedLeaf } from './persist';
import { paperSound } from './sound';
import { longDate, progressLabel, spreadOf, type ReaderProps } from './types';

const ZOOM = 2.2;
const ENTER = [0.32, 0.72, 0, 1] as const;
/**
 * Flight seconds. Exits run ~27% faster than enters; the veil uses the same
 * numbers and curve so it moves with the cover.
 */
const FLY = { in: 0.4, out: 0.3 };
const S1_FLY = { in: 0.66, out: 0.48 };
/** Storyboard S1 keyframe times, matching the 3D pull: lift, pull, turn, land. */
const S1_TIMES = [0, 0.12, 0.48, 0.74, 1];
const S1_EASE = ['easeOut', 'easeInOut', 'easeOut', 'easeOut'] as const;
/** The same keyframes played back as an exact rewind. */
const S1_TIMES_BACK = S1_TIMES.map((t) => 1 - t).reverse();
const S1_EASE_BACK = S1_EASE.map((e) => (e === 'easeOut' ? 'easeIn' : e))
  .slice()
  .reverse();
const ZOOM_SPRING = {
  type: 'spring',
  visualDuration: 0.35,
  bounce: 0,
} as const;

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
/**
 * The cover's flight between its shelf rect and its rect in the reader. The
 * flying element always sits on the reader rect and moves by transform only.
 * reversed: closed mid-flight, so it turns back from where it is.
 */
type Flight = { shelf: Box; reader: Box; dir: 'in' | 'out'; reversed: boolean };

/** Transform that lays an element sitting on the reader rect over a box. */
const over = (b: Box, reader: Box) => ({
  x: b.left - reader.left,
  y: b.top - reader.top,
  scaleX: b.width / reader.width,
  scaleY: b.height / reader.height,
});
const settled = { x: 0, y: 0, scaleX: 1, scaleY: 1 };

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
  const storyboard = true;
  const { W, H } = useSize();
  const narrow = W < 768;
  const leaves = issue.leaves ?? 1;
  const sheets = Math.ceil(leaves / 2);
  const max = narrow ? leaves - 1 : sheets;

  const [at, setAt] = useState(0);
  /** Direction of the last page change, and whether a key made it. */
  const [nav, setNav] = useState({ dir: 1, key: false });
  const [landed, setLanded] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [grid, setGrid] = useState(false);
  const [gridInstant, setGridInstant] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const zoomInstant = useRef(false);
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
    setFlight({
      shelf: box(from),
      reader: box(to),
      dir: 'in',
      reversed: false,
    });
  }, [source, reduced]);

  useEffect(() => () => source.hide(false), [source]);

  const close = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    setGridInstant(false);
    setGrid(false);
    setZoomed(false);
    if (flight) {
      const shelf = source.rect();
      setFlight({
        ...flight,
        shelf: shelf ? box(shelf) : flight.shelf,
        dir: 'out',
        reversed: true,
      });
      return;
    }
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
      setFlight({
        shelf: box(to),
        reader: box(from),
        dir: 'out',
        reversed: false,
      });
    });
  }, [leaving, flight, source, onClose, reduced]);

  /**
   * Keyboard close from rest: no flight, the issue is simply back on the
   * shelf. Mid-flight, Escape reverses the flight instead.
   */
  const closeNow = useCallback(() => {
    source.hide(false);
    onClose();
  }, [source, onClose]);

  const go = useCallback(
    (step: number, key = false) => {
      if (!readable || leaving) return;
      setAt((current) => {
        const next = Math.min(max, Math.max(0, current + step));
        if (next !== current) paperSound(0.6);
        return next;
      });
      setNav({ dir: step, key });
    },
    [readable, leaving, max],
  );

  const jump = useCallback(
    (leaf: number) => {
      setGridInstant(false);
      setGrid(false);
      setAt((current) => {
        const next = narrow ? leaf : Math.min(max, spreadOf(leaf));
        if (next !== current) {
          paperSound(0.6);
          setNav({ dir: next > current ? 1 : -1, key: false });
        }
        return next;
      });
    },
    [narrow, max],
  );

  /** Reopen at the page in the URL or where this issue was left, then keep both current. */
  const restored = useRef(false);
  useEffect(() => {
    if (!landed || !readable || restored.current) return;
    restored.current = true;
    const leaf = savedLeaf(issue.id);
    if (leaf <= 0) return;
    const id = requestAnimationFrame(() => jump(leaf));
    return () => cancelAnimationFrame(id);
  }, [landed, readable, jump, issue.id]);
  useEffect(() => {
    if (restored.current && at > 0)
      saveLeaf(issue.id, narrow ? at : 2 * at - 1);
  }, [at, narrow, issue.id]);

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
        setGridInstant(true);
        zoomInstant.current = true;
        if (grid) setGrid(false);
        else if (zoomed) setZoomed(false);
        else if (flight) close();
        else closeNow();
        return;
      }
      if (!readable || !landed || leaving) return;
      if (event.key === 'g') {
        zoomInstant.current = true;
        setZoomed(false);
        setGridInstant(true);
        setGrid((g) => !g);
      }
      if (grid) return;
      if (event.key === 'z') {
        zoomInstant.current = true;
        setZoomed((z) => !z);
      }
      if (event.key === 'ArrowRight') go(1, true);
      if (event.key === 'ArrowLeft') go(-1, true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, closeNow, flight, go, grid, zoomed, readable, landed, leaving]);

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
      if (!(p > 0 && p < leaves)) continue;
      const img = new Image();
      img.src = pageUrl(issue.id, p, 800);
      img.decode().catch(() => {});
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
  const fly = storyboard ? S1_FLY : FLY;
  /**
   * Targets live in one memo per flight so onAnimationComplete can tell the
   * current flight's finish from an interrupted one's.
   */
  const motionPlan = useMemo(() => {
    if (!flight) return null;
    const into = flight.dir === 'in';
    const ease = ENTER;
    if (!storyboard) {
      const shelf = over(flight.shelf, flight.reader);
      return {
        initial: into ? shelf : settled,
        animate: into ? settled : shelf,
        transition: { duration: into ? fly.in : fly.out, ease },
      };
    }
    const f = s1Frames(flight.shelf, flight.reader, request.source === 'spine');
    const start = {
      x: f.x[0],
      y: f.y[0],
      scale: f.scale[0],
      rotateY: f.rotateY[0],
    };
    if (into)
      return {
        initial: start,
        animate: f,
        transition: { duration: fly.in, times: S1_TIMES, ease: [...S1_EASE] },
      };
    if (flight.reversed)
      return {
        initial: start,
        animate: start,
        transition: { duration: fly.out, ease },
      };
    const back = {
      x: [...f.x].reverse(),
      y: [...f.y].reverse(),
      scale: [...f.scale].reverse(),
      rotateY: [...f.rotateY].reverse(),
    };
    return {
      initial: {
        x: back.x[0],
        y: back.y[0],
        scale: back.scale[0],
        rotateY: back.rotateY[0],
      },
      animate: back,
      transition: {
        duration: fly.out,
        times: S1_TIMES_BACK,
        ease: [...S1_EASE_BACK],
      },
    };
  }, [flight, storyboard, fly, request.source]);
  const finishFlight = (definition: unknown) => {
    if (!flight || definition !== motionPlan?.animate) return;
    if (flight.dir === 'in') {
      setLanded(true);
      setFlight(null);
      return;
    }
    source.hide(false);
    onClose();
  };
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
      if (reduced || zoomInstant.current) {
        zoomInstant.current = false;
        zoomScale.jump(on ? ZOOM : 1);
        panX.jump(x);
        panY.jump(y);
        return;
      }
      void animate(zoomScale, on ? ZOOM : 1, ZOOM_SPRING);
      void animate(panX, x, ZOOM_SPRING);
      void animate(panY, y, ZOOM_SPRING);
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
        className="fixed inset-0 bg-(--bi-paper)"
        initial={{ opacity: 0 }}
        animate={{ opacity: leaving ? 0 : 0.985 }}
        transition={{
          duration: reduced ? 0.15 : leaving ? fly.out : fly.in,
          ease: ENTER,
        }}
      />
      <div className="relative min-h-full">
        <div
          inert={!visible}
          className="bi-label relative z-[3] flex items-baseline justify-end bg-(--bi-paper) px-6 py-4 transition-opacity duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] md:px-12"
          style={{ opacity: visible ? 1 : 0 }}
        >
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
            <button type="button" className="bi-link bi-label" onClick={close}>
              Close
            </button>
          </span>
        </div>

        {readable ? (
          <>
            <div
              className="bi-title flex flex-col px-6 md:mx-auto md:flex-row md:items-baseline md:justify-between md:gap-6 md:px-0"
              style={{ width: narrow ? undefined : pageW * 2 }}
            >
              {visible ? (
                <>
                  <LetterUp text={run.name} />
                  <span className="text-(--bi-muted)">
                    <LetterUp text={longDate(issue)} delay={60} />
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
                <AnimatePresence initial={false} custom={nav}>
                  <motion.div
                    key={at}
                    className="absolute inset-0 flex"
                    custom={nav}
                    variants={{
                      enter: (n: typeof nav) => ({
                        opacity: 0,
                        x: reduced ? 0 : n.dir * 8,
                      }),
                      center: {
                        opacity: 1,
                        x: 0,
                        transition: {
                          duration: nav.key ? 0.12 : 0.18,
                          ease: ENTER,
                        },
                      },
                      exit: (n: typeof nav) => ({
                        opacity: 0,
                        x: reduced ? 0 : n.dir * -6,
                        transition: {
                          duration: n.key ? 0.09 : 0.13,
                          ease: ENTER,
                        },
                      }),
                    }}
                    initial="enter"
                    animate="center"
                    exit="exit"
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
              inert={!visible}
              className="bi-label relative z-[3] mx-auto mt-4 bg-(--bi-paper) px-6 pb-4 transition-opacity duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] md:px-0"
              style={{
                width: narrow ? undefined : pageW * 2,
                opacity: visible ? 1 : 0,
              }}
            >
              <div className="h-px w-full bg-(--bi-rule)">
                <div
                  className="h-px origin-left bg-(--bi-ink) transition-transform duration-200 ease-[cubic-bezier(0.645,0.045,0.355,1)]"
                  style={{
                    transform: 'scaleX(' + (max > 0 ? at / max : 0) + ')',
                  }}
                />
              </div>
              <div className="mt-3 flex justify-between gap-4">
                <span className="tabular-nums">{label}</span>
                <span className="flex gap-4">
                  {zoomed ? (
                    <button
                      type="button"
                      className="bi-link bi-label"
                      onClick={() => setZoomed(false)}
                    >
                      Zoom out
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="bi-link bi-label"
                        onClick={() => go(-1)}
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        className="bi-link bi-label"
                        onClick={() => go(1)}
                      >
                        Next
                      </button>
                      <button
                        type="button"
                        className="bi-link bi-label"
                        onClick={() => setZoomed(true)}
                      >
                        Zoom
                      </button>
                      <button
                        type="button"
                        className="bi-link bi-label"
                        onClick={() => {
                          setGridInstant(false);
                          setGrid(true);
                        }}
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
          <div className="flex flex-col gap-12 px-6 pb-16 pt-4 md:flex-row md:items-center md:justify-center md:gap-16 md:px-12 md:pt-12">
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
              style={{
                opacity: visible ? 1 : 0,
                transition: 'opacity 200ms cubic-bezier(0.32, 0.72, 0, 1)',
              }}
            >
              <h2 className="bi-display">
                {visible ? (
                  <>
                    <LetterUp text={run.name} />
                    <br />
                    <span className="text-(--bi-muted)">
                      <LetterUp text={longDate(issue)} delay={60} />
                    </span>
                  </>
                ) : (
                  <span className="opacity-0">{run.name}</span>
                )}
              </h2>
              <div className="mt-8">
                <CoverMeta run={run} issue={issue} />
              </div>
            </div>
          </div>
        )}
      </div>

      <AnimatePresence custom={gridInstant}>
        {grid ? (
          <PageGrid
            issue={issue}
            current={pages.filter((p): p is number => p !== null)}
            instant={gridInstant}
            onJump={jump}
            onClose={() => {
              setGridInstant(false);
              setGrid(false);
            }}
          />
        ) : null}
      </AnimatePresence>

      {flight && motionPlan && storyboard ? (
        <div
          className="pointer-events-none fixed inset-0 z-[1]"
          style={{ perspective: 2000 }}
        >
          <motion.div
            className="absolute will-change-transform"
            style={{
              left: flight.reader.left,
              top: flight.reader.top,
              width: flight.reader.width,
              height: flight.reader.height,
              transformStyle: 'preserve-3d',
            }}
            initial={motionPlan.initial}
            animate={motionPlan.animate}
            transition={motionPlan.transition}
            onAnimationComplete={finishFlight}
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
                width: Math.max(4, flight.reader.width * 0.022),
                backgroundColor: issue.s,
                transform: 'translateX(-50%) rotateY(-90deg)',
                backfaceVisibility: 'hidden',
              }}
            />
          </motion.div>
        </div>
      ) : flight && motionPlan ? (
        // oxlint-disable-next-line nextjs/no-img-element
        <motion.img
          src={coverUrl(issue.id, 600)}
          alt=""
          className="pointer-events-none fixed z-[1] object-cover will-change-transform"
          style={{
            left: flight.reader.left,
            top: flight.reader.top,
            width: flight.reader.width,
            height: flight.reader.height,
            backgroundColor: issue.c,
            transformOrigin: '0 0',
            boxShadow: '0 24px 50px -28px rgba(0,0,0,0.45)',
          }}
          initial={motionPlan.initial}
          animate={motionPlan.animate}
          transition={motionPlan.transition}
          onAnimationComplete={finishFlight}
        />
      ) : null}
    </div>
  );
}
