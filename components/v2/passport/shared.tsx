'use client';

import { type CSSProperties, type RefObject, useEffect } from 'react';
import { motion, motionValue, useTransform } from 'motion/react';

export const PW = 477;
export const PH = 676;
export const CW = 480;
export const CH = 682;
export const STAGE_PAD = 90;

export type PageId =
  | 'ic'
  | 'p1'
  | 'p2'
  | 'p3'
  | 'p4'
  | 'p5'
  | 'p6'
  | 'p7'
  | 'p8'
  | 'p9'
  | 'ib';
export const SPREADS: [PageId, PageId][] = [
  ['ic', 'p1'],
  ['p2', 'p3'],
  ['p4', 'p5'],
  ['p6', 'p7'],
  ['p8', 'p9'],
];
export const SPREAD_LABELS = [
  'Inside cover · 1',
  'Data page · 2–3',
  'Visas · Europe I · 4–5',
  'Visas · Europe II · 6–7',
  'Visas · Further · 8–9',
];

const ASSETS = '/v2/passport/';

export const PageArt = ({
  id,
  style,
}: {
  id: PageId;
  style?: CSSProperties;
}) => (
  <img
    className="pp-page-art"
    src={ASSETS + 'pages/' + id + '@1x.webp'}
    srcSet={
      ASSETS +
      'pages/' +
      id +
      '@1x.webp 1x, ' +
      ASSETS +
      'pages/' +
      id +
      '@2x.webp 2x'
    }
    alt=""
    draggable={false}
    decoding="async"
    style={style}
  />
);

// Global light: pointer or device tilt, -1..1, eased toward the target every frame while the stage is on screen.
export const lightX = motionValue(0);
export const lightY = motionValue(0);
let tx = 0;
let ty = 0;
let hasTilt = false;

export const useLightSource = (
  ref: RefObject<HTMLElement | null>,
  still: boolean,
) => {
  useEffect(() => {
    const el = ref.current;
    if (!el || still) return;
    const frame = { id: 0 };
    const onMove = (e: PointerEvent) => {
      if (hasTilt && e.pointerType !== 'mouse') return;
      tx = (e.clientX / innerWidth) * 2 - 1;
      ty = (e.clientY / innerHeight) * 2 - 1;
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      hasTilt = true;
      tx = clamp(e.gamma / 30, -1, 1);
      ty = clamp((e.beta - 45) / 30, -1, 1);
    };
    const loop = () => {
      const x = lightX.get();
      const y = lightY.get();
      if (Math.abs(tx - x) > 0.0005) lightX.set(x + (tx - x) * 0.12);
      if (Math.abs(ty - y) > 0.0005) lightY.set(y + (ty - y) * 0.12);
      frame.id = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame.id);
      if (entry?.isIntersecting) frame.id = requestAnimationFrame(loop);
    });
    io.observe(el);
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('deviceorientation', onTilt);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame.id);
      removeEventListener('pointermove', onMove);
      removeEventListener('deviceorientation', onTilt);
    };
  }, [ref, still]);
};

// iOS only delivers deviceorientation after a permission prompt, which needs a user gesture.
let tiltAsked = false;
export const requestTilt = () => {
  if (tiltAsked || typeof DeviceOrientationEvent === 'undefined') return;
  tiltAsked = true;
  const D = DeviceOrientationEvent as unknown as {
    requestPermission?: () => Promise<string>;
  };
  D.requestPermission?.().catch(() => undefined);
};

// Silver cover: static foil art plus a pointer-driven glint masked to the foil.
export const Cover = ({ still = false }: { still?: boolean }) => {
  const glint = useTransform(
    [lightX, lightY],
    ([x = 0, y = 0]: number[]) => 50 - x * 46 + '% ' + (50 - y * 40) + '%',
  );
  const sheen = useTransform(
    [lightX, lightY],
    ([x = 0, y = 0]: number[]) =>
      'radial-gradient(120% 80% at ' +
      (50 + x * 45) +
      '% ' +
      (40 + y * 40) +
      '%, rgba(255,255,255,0.075), rgba(255,255,255,0) 60%)',
  );
  return (
    <div className="pp-cover">
      <img
        src={ASSETS + 'cover@1x.webp'}
        srcSet={ASSETS + 'cover@1x.webp 1x, ' + ASSETS + 'cover@2x.webp 2x'}
        alt=""
        draggable={false}
      />
      <motion.div
        className="pp-cover-glint"
        style={still ? undefined : { backgroundPosition: glint }}
      />
      <motion.div
        className="pp-cover-sheen"
        style={still ? undefined : { background: sheen }}
      />
    </div>
  );
};

export type KeyMap = Partial<Record<'next' | 'prev' | 'close', () => void>>;
export const handleKeys = (e: React.KeyboardEvent, map: KeyMap) => {
  const action =
    e.key === 'ArrowRight' ||
    e.key === 'ArrowDown' ||
    e.key === ' ' ||
    e.key === 'Enter'
      ? 'next'
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
        ? 'prev'
        : e.key === 'Escape'
          ? 'close'
          : null;
  const fn = action && map[action];
  if (!fn) return;
  e.preventDefault();
  fn();
};

// Velocity tracker for flicks: samples (t, v) and returns units per second.
export const tracker = () => {
  let s: [number, number][] = [];
  return {
    reset(v: number) {
      s = [[performance.now(), v]];
    },
    push(v: number) {
      const t = performance.now();
      s.push([t, v]);
      while (s.length > 2 && t - s[0]![0] > 90) s.shift();
    },
    velocity() {
      if (s.length < 2) return 0;
      const a = s[0]!;
      const b = s[s.length - 1]!;
      const dt = (b[0] - a[0]) / 1000;
      return dt > 0 ? (b[1] - a[1]) / dt : 0;
    },
  };
};

export const clamp = (v: number, a: number, b: number) =>
  Math.max(a, Math.min(b, v));

export const Hud = ({
  label,
  count,
  children,
}: {
  label: string;
  count: string;
  children?: React.ReactNode;
}) => (
  <div className="pp-hud">
    <span aria-live="polite">{label}</span>
    {children}
    <span className="pp-count">{count}</span>
  </div>
);
