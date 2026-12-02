'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

import { coverUrl, iaUrl, isReadable, pageUrl } from '../../lib/data';
import { Letters } from '../letters';

import { CoverMeta } from './meta';
import { paperSound } from './sound';
import { longDate, progressLabel, type ReaderProps } from './types';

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
  const target = useRef<HTMLImageElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);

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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowRight') go(1);
      if (event.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, go]);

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

  const src = (p: number) =>
    p === 0 ? coverUrl(issue.id, 600) : pageUrl(issue.id, p, 800);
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
      className="fixed inset-0 z-[120] overflow-y-auto overscroll-contain"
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
          className="bi-mono flex items-baseline justify-between px-6 py-5 transition-opacity duration-500 md:px-12"
          style={{ opacity: visible ? 1 : 0 }}
        >
          <span>
            {run.name} <span className="text-neutral-400">· {issue.label}</span>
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
                  <Letters text={run.name} />
                  <span className="text-neutral-400">
                    <Letters text={longDate(issue)} delay={120} />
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
              className="relative mx-auto mt-4 select-none"
              style={{
                width: narrow ? pageW : pageW * 2,
                height: pageH,
                touchAction: 'pan-y',
              }}
              onPointerDown={(event) => {
                swipe.current = { x: event.clientX, y: event.clientY };
              }}
              onPointerUp={(event) => {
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
                  go(event.clientX > r.left + r.width / 2 ? 1 : -1);
                }
              }}
            >
              <AnimatePresence initial={false} custom={dir}>
                <motion.div
                  key={at}
                  className="absolute inset-0 flex"
                  initial={{ opacity: 0, x: reduced ? 0 : dir * 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: reduced ? 0 : dir * -10 }}
                  transition={{
                    duration: reduced ? 0.12 : 0.35,
                    ease: [0.2, 0.8, 0.2, 1],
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
            </div>
            <div
              className="bi-mono mx-auto mt-5 px-6 transition-opacity duration-500 md:px-0"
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
                <span className="flex gap-5">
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
                    <Letters text={run.name} />
                    <br />
                    <span className="text-neutral-400">
                      <Letters text={longDate(issue)} delay={160} />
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

      {flight ? (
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
