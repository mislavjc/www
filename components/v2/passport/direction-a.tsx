'use client';

import { useEffect, useRef, useState } from 'react';
import {
  type AnimationPlaybackControls,
  animate,
  motion,
  type MotionValue,
  motionValue,
  useTransform,
} from 'motion/react';

import {
  clamp,
  Cover,
  CW,
  Hud,
  lightX,
  lightY,
  handleKeys,
  PageArt,
  type PageId,
  PW,
  requestTilt,
  SPREAD_LABELS,
  tracker,
} from './shared';

// A · Physical (WWW-3): each leaf hinges on the spine; paper leaves bend in three
// chained strips so the free edge leads, the cover is a stiff board with thickness.
const LEAVES: { f: PageId | 'cover'; b: PageId }[] = [
  { f: 'cover', b: 'ic' },
  { f: 'p1', b: 'p2' },
  { f: 'p3', b: 'p4' },
  { f: 'p5', b: 'p6' },
  { f: 'p7', b: 'p8' },
  { f: 'p9', b: 'ib' },
];
const TURNABLE = 5;
const STRIPS = [0.46, 0.3, 0.24];
const OFFSETS = STRIPS.map(
  (_, k) => STRIPS.slice(0, k).reduce((a, c) => a + c, 0) * PW,
);
const GAP = 3;
const PAGE_SPRING = {
  type: 'spring' as const,
  stiffness: 150,
  damping: 21,
  mass: 1,
};
const COVER_SPRING = {
  type: 'spring' as const,
  stiffness: 120,
  damping: 20,
  mass: 1.35,
};

type Leaf = { p: MotionValue<number>; bend: MotionValue<number> };

const Strip = ({
  leaf,
  f,
  b,
  k,
}: {
  leaf: Leaf;
  f: PageId;
  b: PageId;
  k: number;
}) => {
  const rot = useTransform(leaf.bend, (v) => 'rotateY(' + -v + 'deg)');
  const shadeF = useTransform(leaf.p, (v) => Math.min(0.55, v * 0.7));
  const shadeB = useTransform(leaf.p, (v) => Math.min(0.55, (1 - v) * 0.7));
  const glossF = useTransform(
    [leaf.p, leaf.bend],
    ([p = 0, bd = 0]: number[]) =>
      Math.abs(bd) / 40 + Math.sin(p * Math.PI) * 0.15,
  );
  const w = STRIPS[k]! * PW;
  return (
    <motion.div
      className="pp-strip"
      style={{
        width: w,
        left: k === 0 ? 0 : STRIPS[k - 1]! * PW,
        transform: k === 0 ? undefined : rot,
      }}
    >
      <div className="pp-face" style={{ width: w }}>
        <PageArt id={f} style={{ left: -OFFSETS[k]! }} />
        <motion.div
          className="pp-shade"
          style={{
            opacity: shadeF,
            background:
              'linear-gradient(90deg, rgba(10,12,30,' +
              (0.25 + k * 0.08) +
              '), rgba(10,12,30,' +
              (0.4 + k * 0.1) +
              '))',
          }}
        />
        <motion.div className="pp-gloss" style={{ opacity: glossF }} />
      </div>
      <div className="pp-face pp-back" style={{ width: w }}>
        <PageArt id={b} style={{ left: -(PW - OFFSETS[k]! - w) }} />
        <motion.div
          className="pp-shade"
          style={{
            opacity: shadeB,
            background:
              'linear-gradient(270deg, rgba(10,12,30,0.3), rgba(10,12,30,0.45))',
          }}
        />
      </div>
      {k < STRIPS.length - 1 ? (
        <Strip leaf={leaf} f={f} b={b} k={k + 1} />
      ) : null}
    </motion.div>
  );
};

const LeafView = ({ leaf, i, n }: { leaf: Leaf; i: number; n: number }) => {
  const t = useTransform([leaf.p, leaf.bend], ([p = 0, bend = 0]: number[]) => {
    const z =
      (n - i) * GAP * (1 - p) + i * GAP * p + Math.sin(p * Math.PI) * 14;
    const bendLead = i === 0 ? 0 : -bend * 0.4;
    return 'translateZ(' + z + 'px) rotateY(' + (-p * 180 + bendLead) + 'deg)';
  });
  const { f, b } = LEAVES[i]!;
  if (f === 'cover') {
    return (
      <motion.div className="pp-leaf pp-cover-leaf" style={{ transform: t }}>
        <div className="pp-board pp-board-front">
          <Cover />
        </div>
        <div className="pp-board pp-board-edge" />
        <div className="pp-board pp-board-back">
          <div className="pp-endpaper">
            <PageArt id={b} />
          </div>
        </div>
      </motion.div>
    );
  }
  return (
    <motion.div className="pp-leaf" style={{ transform: t }}>
      <Strip leaf={leaf} f={f} b={b} k={0} />
    </motion.div>
  );
};

export const DirectionA = ({ scale }: { scale: number }) => {
  const [leaves] = useState<Leaf[]>(() =>
    LEAVES.map(() => ({ p: motionValue(0), bend: motionValue(0) })),
  );
  const targets = useRef<number[]>(LEAVES.map(() => 0));
  const ctls = useRef<(AnimationPlaybackControls | undefined)[]>([]);
  const [turned, setTurned] = useState(0);
  const shift = useTransform(leaves[0]!.p, (p) => (-CW / 2) * (1 - p));
  const bookT = useTransform(
    [shift, lightX, lightY],
    ([s = 0, lx = 0, ly = 0]: number[]) =>
      'translateX(' +
      s +
      'px) rotateX(' +
      (7 - ly * 5) +
      'deg) rotateY(' +
      lx * 7 +
      'deg)',
  );
  const leftShadow = useTransform(leaves[0]!.p, (p) =>
    clamp((p - 0.82) / 0.18, 0, 1),
  );
  const stageRef = useRef<HTMLDivElement>(null);

  // bend follows motion: the edge leads in the direction of travel and relaxes at rest
  useEffect(() => {
    const offs = leaves.slice(1).map((l) => {
      let sv = 0;
      return l.p.on('change', (p) => {
        sv += (l.p.getVelocity() - sv) * 0.25;
        const amt =
          clamp(0.3 + Math.abs(sv) / 2.5, 0, 1) *
          (Math.abs(sv) > 0.02 ? Math.sign(sv) : Math.sign(l.bend.get()) || 1);
        l.bend.set(Math.sin(clamp(p, 0, 1) * Math.PI) * 24 * amt);
      });
    });
    return () => offs.forEach((off) => off());
  }, [leaves]);

  const count = () => targets.current.filter((t) => t === 1).length;
  const go = (i: number, to: 0 | 1, velocity = 0, delay = 0) => {
    const l = leaves[i]!;
    ctls.current[i]?.stop();
    targets.current[i] = to;
    ctls.current[i] = animate(l.p, to, {
      ...(i === 0 ? COVER_SPRING : PAGE_SPRING),
      velocity,
      delay,
    });
    setTurned(count());
  };
  const next = () => {
    const c = count();
    if (c < TURNABLE) go(c, 1);
  };
  const prev = () => {
    const c = count();
    if (c > 0) go(c - 1, 0);
  };
  const close = () => {
    const c = count();
    for (let i = c - 1; i >= 0; i--) go(i, 0, 0, (c - 1 - i) * 0.07);
  };

  // drag: the grabbed page edge follows the pointer (x = W·cos θ), a flick decides
  const drag = useRef<{
    i: number;
    x0: number;
    p0: number;
    moved: boolean;
    side: number;
    tr: ReturnType<typeof tracker>;
  } | null>(null);
  const localX = (cx: number) => {
    const r = stageRef.current!.getBoundingClientRect();
    return (cx - (r.left + r.width / 2)) / scale - shift.get();
  };
  const pOf = (x: number, w: number) =>
    Math.acos(clamp(x / w, -1, 1)) / Math.PI;
  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const x = localX(e.clientX);
    const c = count();
    const i = x >= 0 ? c : c - 1;
    if (i < 0 || i >= TURNABLE) {
      drag.current = null;
      return;
    }
    (e.target as Element).setPointerCapture?.(e.pointerId);
    ctls.current[i]?.stop();
    const tr = tracker();
    tr.reset(leaves[i]!.p.get());
    drag.current = {
      i,
      x0: x,
      p0: leaves[i]!.p.get(),
      moved: false,
      side: Math.sign(x) || 1,
      tr,
    };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const x = localX(e.clientX);
    if (Math.abs(x - d.x0) > 4) d.moved = true;
    if (!d.moved) return;
    const w = d.i === 0 ? CW : PW;
    const p = clamp(d.p0 + pOf(x, w) - pOf(d.x0, w), 0, 1);
    leaves[d.i]!.p.set(p);
    d.tr.push(p);
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) {
      if (e.type === 'pointercancel') return;
      requestTilt();
      if (d.side > 0) next();
      else prev();
      return;
    }
    const v = d.tr.velocity();
    const p = leaves[d.i]!.p.get();
    const to = v > 0.9 ? 1 : v < -0.9 ? 0 : p > 0.5 ? 1 : 0;
    go(d.i, to, clamp(v, -6, 6));
  };

  return (
    <div
      className="pp-stage pp-stage-a"
      ref={stageRef}
      tabIndex={0}
      role="group"
      aria-roledescription="passport"
      aria-label="Passport. Use the arrow keys to turn pages, Escape to close."
      onKeyDown={(e) => handleKeys(e, { next, prev, close })}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div className="pp-scaler" style={{ transform: 'scale(' + scale + ')' }}>
        <motion.div className="pp-book-a" style={{ transform: bookT }}>
          <div className="pp-drop pp-right" />
          <motion.div
            className="pp-drop pp-left"
            style={{ opacity: leftShadow }}
          />
          <div className="pp-backboard" />
          <div className="pp-block-edge pp-right" />
          <motion.div
            className="pp-block-edge pp-left"
            style={{ opacity: leftShadow }}
          />
          {leaves.map((l, i) => (
            <LeafView key={i} leaf={l} i={i} n={LEAVES.length} />
          ))}
        </motion.div>
      </div>
      <Hud
        label={
          turned === 0
            ? 'Closed. Drag the cover or press →'
            : SPREAD_LABELS[turned - 1]!
        }
        count={String(turned).padStart(2, '0') + ' / 05'}
      />
    </div>
  );
};
