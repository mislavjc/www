'use client';

import { useEffect, useMemo, useRef } from 'react';
import {
  animate,
  motion,
  type MotionValue,
  motionValue,
  useMotionValue,
  useTransform,
} from 'motion/react';

import { bookFaces, type Face } from './data';
import { FaceView } from './faces';

const SPRING = {
  type: 'spring' as const,
  stiffness: 150,
  damping: 22,
  mass: 1,
};
const COVER = {
  type: 'spring' as const,
  stiffness: 120,
  damping: 20,
  mass: 1.3,
};
const L = bookFaces.length / 2;
const STORY = bookFaces.findIndex((f) => f.t === 'story');

const Staples = ({ side }: { side: 'l' | 'r' }) => (
  <>
    <i className={'staple ' + side} style={{ top: '23%' }} />
    <i className={'staple ' + side} style={{ top: '70%' }} />
  </>
);

const Leaf = ({
  j,
  p,
  front,
  back,
  pw,
  live,
}: {
  j: number;
  p: MotionValue<number>;
  front: Face;
  back: Face;
  pw: number;
  live: boolean;
}) => {
  const rotateY = useTransform(p, (v) => -180 * v);
  const zIndex = useTransform(p, (v) =>
    v > 0.002 && v < 0.998 ? 2000 + j : v >= 0.5 ? 10 + j : 1000 - j,
  );
  const z = useTransform(
    p,
    (v) => Math.sin(Math.PI * Math.min(1, Math.max(0, v))) * 18,
  );
  const shadeF = useTransform(p, (v) => Math.min(0.5, Math.max(0, v) * 0.9));
  const shadeB = useTransform(p, (v) =>
    Math.min(0.5, Math.max(0, 1 - v) * 0.9),
  );
  const staple =
    2 * j + 1 === STORY ? 'back' : 2 * j === STORY + 1 ? 'front' : null;
  return (
    <motion.div
      className={'leaf' + (j === 0 || j === L - 1 ? ' board' : '')}
      style={{ rotateY, zIndex, z }}
    >
      <div className={'face front' + (front.t === 'cover' ? ' isCover' : '')}>
        <FaceView f={front} side="r" pw={pw} n={2 * j} live={live} />
        {staple === 'front' ? <Staples side="r" /> : null}
        <motion.div className="shade" style={{ opacity: shadeF }} />
      </div>
      <div className="face back">
        <FaceView f={back} side="l" pw={pw} n={2 * j + 1} live={live} />
        {staple === 'back' ? <Staples side="l" /> : null}
        <motion.div className="shade" style={{ opacity: shadeB }} />
      </div>
    </motion.div>
  );
};

type Drag = {
  x0: number;
  y0: number;
  side: 'l' | 'r';
  j: number;
  on: boolean;
  last: [number, number][];
};

export const LEAVES = L;

export const Book = ({
  pw,
  ph,
  reduced,
  t,
  setT,
}: {
  pw: number;
  ph: number;
  reduced: boolean;
  t: number;
  setT: (n: number) => void;
}) => {
  const leaves = useMemo(
    () => Array.from({ length: L }, () => motionValue(0)),
    [],
  );
  const bx = useMotionValue(-pw / 2);
  const tilt = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const fade = useMotionValue(1);
  const prevT = useRef(t);
  const drag = useRef<Drag | null>(null);

  useEffect(() => {
    const from = prevT.current;
    prevT.current = t;
    const moves: number[] = [];
    for (let j = 0; j < L; j++) {
      if (leaves[j].get() !== (j < t ? 1 : 0)) moves.push(j);
    }
    const closing = t === 0 && from > 1;
    if (reduced) {
      for (const j of moves) leaves[j].set(j < t ? 1 : 0);
      bx.set(t === 0 ? -pw / 2 : 0);
      fade.set(0.35);
      animate(fade, 1, { duration: 0.18, ease: 'easeOut' });
      return;
    }
    const order = t < from ? moves.toSorted((a, b) => b - a) : moves;
    order.forEach((j, i) => {
      const delay = closing ? i * 0.055 : Math.min(i, 6) * 0.04;
      animate(leaves[j], j < t ? 1 : 0, {
        ...(j === 0 ? COVER : SPRING),
        delay,
        velocity: leaves[j].getVelocity() || 0,
      });
    });
    animate(bx, t === 0 ? -pw / 2 : 0, {
      ...COVER,
      delay: closing ? order.length * 0.055 : 0,
    });
  }, [t, pw, reduced, leaves, bx, fade]);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const side = e.clientX > r.left + r.width / 2 ? 'r' : 'l';
    if (t === 0 && side === 'l') return;
    drag.current = {
      x0: e.clientX,
      y0: e.clientY,
      side,
      j: side === 'r' ? t : t - 1,
      on: false,
      last: [[e.clientX, performance.now()]],
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) {
      if (t === 0 && e.pointerType === 'mouse' && !reduced) {
        const r = e.currentTarget.getBoundingClientRect();
        tilt.set(((e.clientY - r.top) / r.height - 0.5) * -6);
        tiltY.set(((e.clientX - r.left) / r.width - 0.5) * 6);
      }
      return;
    }
    const dx = e.clientX - d.x0;
    if (!d.on && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - d.y0))
      d.on = true;
    if (!d.on || d.j < 0 || d.j >= L || reduced) return;
    d.last.push([e.clientX, performance.now()]);
    if (d.last.length > 6) d.last.shift();
    const k = Math.min(
      1,
      Math.max(0, d.side === 'r' ? -dx / (1.25 * pw) : 1 - dx / (1.25 * pw)),
    );
    leaves[d.j].set(k);
    if (d.j === 0) bx.set((-pw / 2) * (1 - k));
  };

  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.on) {
      if (t === 0) setT(1);
      else if (d.side === 'r') setT(Math.min(L - 1, t + 1));
      else setT(t - 1);
      return;
    }
    if (d.j < 0 || d.j >= L || reduced) return;
    const a = d.last[0];
    const b = d.last[d.last.length - 1];
    const v = (b[0] - a[0]) / Math.max(1, b[1] - a[1]);
    const p = leaves[d.j].get();
    let n = t;
    if (d.side === 'r' && (v < -0.35 || (v < 0.35 && p > 0.5))) n = t + 1;
    if (d.side === 'l' && (v > 0.35 || (v > -0.35 && p < 0.5))) n = t - 1;
    n = Math.max(0, Math.min(L - 1, n));
    if (n !== t) {
      setT(n);
      return;
    }
    animate(leaves[d.j], d.side === 'r' ? 0 : 1, SPRING);
    animate(bx, t === 0 ? -pw / 2 : 0, COVER);
  };

  const rotateX = useTransform(tilt, (v) => (t === 0 ? v : 0));
  const rotateY = useTransform(tiltY, (v) => (t === 0 ? v : 0));

  return (
    <motion.div
      className="book"
      style={{
        width: pw * 2,
        height: ph,
        x: bx,
        rotateX,
        rotateY,
        opacity: fade,
      }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onPointerLeave={() => {
        if (drag.current) return;
        animate(tilt, 0, SPRING);
        animate(tiltY, 0, SPRING);
      }}
    >
      <div className="block l" style={{ opacity: t >= 1 ? 1 : 0 }} />
      <div className="block r" style={{ opacity: t < L - 1 ? 1 : 0 }} />
      {leaves.map((p, j) => (
        <Leaf
          key={j}
          j={j}
          p={p}
          front={bookFaces[2 * j]}
          back={bookFaces[2 * j + 1]}
          pw={pw}
          live={Math.abs(j - t) <= 2 || j === 0}
        />
      ))}
    </motion.div>
  );
};
