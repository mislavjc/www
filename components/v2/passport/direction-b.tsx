'use client';

import { useRef, useState } from 'react';
import {
  type AnimationPlaybackControls,
  animate,
  motion,
  type MotionValue,
  useMotionValue,
  useTransform,
} from 'motion/react';

import {
  clamp,
  Cover,
  Hud,
  lightX,
  lightY,
  handleKeys,
  PageArt,
  PW,
  requestTilt,
  SPREADS,
  tracker,
} from './shared';

// B · Editorial slide (WWW-3), phone layout: the cover swings on a shallow perspective,
// then the pages ride one snapping track, one page per snap with its neighbours peeking.
const G = 72;
const STEP = 2 * PW + G;
const PAGES = SPREADS.flat();
const LAST = PAGES.length - 1;
const SNAP = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 40,
  mass: 0.8,
};
const SWING = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 26,
  mass: 0.9,
};
const PAGE_LABELS = [
  'Inside cover',
  'Page 1',
  'Data page · 2',
  'Data page · 3',
  ...[4, 5, 6, 7, 8, 9].map((n) => 'Visas · ' + n),
];

// x of page i's centre on the track; continuous positions interpolate between pages
const centreOf = (i: number) =>
  Math.floor(i / 2) * STEP + (i % 2 ? PW / 2 : -PW / 2);
const centreAt = (p: number) => {
  const a = clamp(Math.floor(p), 0, LAST - 1);
  return centreOf(a) + (centreOf(a + 1) - centreOf(a)) * (p - a);
};
const posAt = (x: number) => {
  for (let a = 0; a < LAST; a++) {
    const x0 = centreOf(a);
    const x1 = centreOf(a + 1);
    if (x <= x1 || a === LAST - 1) return a + (x - x0) / (x1 - x0);
  }
  return LAST;
};

const Slot = ({
  i,
  pos,
  open,
}: {
  i: number;
  pos: MotionValue<number>;
  open: MotionValue<number>;
}) => {
  const dist = useTransform(pos, (p) => Math.abs(i - p));
  const scale = useTransform(dist, (d) => 1 - Math.min(d, 1) * 0.1);
  const opacity = useTransform(
    [dist, open],
    ([d = 0, o = 0]: number[]) =>
      (i === 0 ? (o > 0.98 ? 1 : 0) : 1) * (1 - Math.min(d, 1.4) * 0.45),
  );
  return (
    <motion.div
      className={'pp-slot ' + (i % 2 ? 'pp-right' : 'pp-left')}
      style={{ scale, opacity }}
    >
      <PageArt id={PAGES[i]!} />
    </motion.div>
  );
};

const Spread = ({
  k,
  pos,
  open,
}: {
  k: number;
  pos: MotionValue<number>;
  open: MotionValue<number>;
}) => {
  const swing = useTransform(
    open,
    (o) => 'perspective(2200px) rotateY(' + -o * 180 + 'deg)',
  );
  return (
    <div className="pp-spread-b" style={{ left: k * STEP - PW }}>
      <Slot i={2 * k} pos={pos} open={open} />
      <Slot i={2 * k + 1} pos={pos} open={open} />
      {k === 0 ? (
        <motion.div className="pp-swing-b" style={{ transform: swing }}>
          <div className="pp-face pp-swing-face">
            <Cover />
          </div>
          <div className="pp-face pp-back pp-swing-face">
            <div className="pp-endpaper">
              <PageArt id="ic" />
            </div>
          </div>
        </motion.div>
      ) : null}
    </div>
  );
};

export const DirectionB = ({ scale }: { scale: number }) => {
  const open = useMotionValue(0);
  const pos = useMotionValue(1);
  const [idx, setIdx] = useState(-1);
  const ctl = useRef<{
    o?: AnimationPlaybackControls;
    p?: AnimationPlaybackControls;
  }>({});
  const stageRef = useRef<HTMLDivElement>(null);
  const x = useTransform(pos, (p) => -centreAt(p));
  const ty = useTransform(lightY, (v) => v * -4);
  const tx = useTransform(lightX, (v) => v * 6);
  const rail = useTransform(pos, (p) => (p / LAST) * 100 + '%');

  const toOpen = (v: 0 | 1, velocity = 0, delay = 0) => {
    ctl.current.o?.stop();
    ctl.current.o = animate(open, v, { ...SWING, velocity, delay });
  };
  const toPos = (v: number, velocity = 0) => {
    ctl.current.p?.stop();
    ctl.current.p = animate(pos, v, { ...SNAP, velocity });
  };
  const close = () => {
    const d = Math.abs(pos.get() - 1);
    toPos(1);
    toOpen(0, 0, Math.min(0.22, d * 0.03));
    setIdx(-1);
  };
  const goTo = (i: number) => {
    if (idx < 0) {
      toOpen(1);
      setIdx(1);
      return;
    }
    if (i < 0) {
      close();
      return;
    }
    const t = clamp(i, 0, LAST);
    toPos(t);
    setIdx(t);
  };

  const drag = useRef<{
    x0: number;
    p0: number;
    o0: number;
    moved: boolean;
    tr: ReturnType<typeof tracker>;
    mode: 'open' | 'pos';
  } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const mode = idx < 0 ? 'open' : 'pos';
    ctl.current.o?.stop();
    ctl.current.p?.stop();
    const tr = tracker();
    tr.reset(mode === 'open' ? open.get() : pos.get());
    drag.current = {
      x0: e.clientX,
      p0: pos.get(),
      o0: open.get(),
      moved: false,
      tr,
      mode,
    };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.x0) / scale;
    if (!d.moved && Math.abs(dx) > 4) {
      d.moved = true;
      (e.target as Element).setPointerCapture?.(e.pointerId);
    }
    if (!d.moved) return;
    if (d.mode === 'open') {
      const o = clamp(d.o0 - dx / PW, 0, 1);
      open.set(o);
      d.tr.push(o);
      return;
    }
    let p = posAt(centreAt(d.p0) - dx);
    if (p < 0) p = -Math.pow(-p, 0.7) * 0.35;
    else if (p > LAST) p = LAST + Math.pow(p - LAST, 0.7) * 0.35;
    if (p < -0.12) {
      d.mode = 'open';
      d.o0 = 1;
      d.x0 = e.clientX;
      d.tr.reset(1);
      toPos(1);
      return;
    }
    pos.set(p);
    d.tr.push(p);
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) {
      if (e.type === 'pointercancel') {
        if (d.mode === 'pos') toPos(Math.round(d.p0));
        else toOpen(d.o0 > 0.5 ? 1 : 0);
        return;
      }
      requestTilt();
      const r = stageRef.current!.getBoundingClientRect();
      goTo(idx + (e.clientX < r.left + r.width / 2 ? -1 : 1));
      return;
    }
    const v = d.tr.velocity();
    if (d.mode === 'open') {
      const o = open.get();
      const to = v > 1.2 ? 1 : v < -1.2 ? 0 : o > 0.5 ? 1 : 0;
      toOpen(to, v);
      toPos(1);
      setIdx(to ? 1 : -1);
      return;
    }
    const target = clamp(
      Math.round(pos.get() + clamp(v, -8, 8) * 0.18),
      0,
      LAST,
    );
    toPos(target, v);
    setIdx(target);
  };

  return (
    <div
      className="pp-stage pp-stage-b"
      ref={stageRef}
      tabIndex={0}
      role="group"
      aria-roledescription="passport"
      aria-label="Passport. Swipe or use the arrow keys to turn pages."
      onKeyDown={(e) =>
        handleKeys(e, {
          next: () => goTo(idx + 1),
          prev: () => goTo(idx - 1),
          close,
        })
      }
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div className="pp-scaler" style={{ transform: 'scale(' + scale + ')' }}>
        <motion.div className="pp-parallax" style={{ x: tx, y: ty }}>
          <motion.div className="pp-track-b" style={{ x }}>
            {SPREADS.map((_, k) => (
              <Spread key={k} k={k} pos={pos} open={open} />
            ))}
          </motion.div>
        </motion.div>
      </div>
      <Hud
        label={idx < 0 ? 'Closed. Swipe the cover' : PAGE_LABELS[idx]!}
        count={String(idx + 1).padStart(2, '0') + ' / ' + (LAST + 1)}
      >
        <motion.span className="pp-rail" style={{ opacity: open }}>
          <motion.i style={{ left: rail }} />
        </motion.span>
      </Hud>
    </div>
  );
};
