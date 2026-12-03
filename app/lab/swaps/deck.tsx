'use client';

import { useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import {
  animate,
  type AnimationPlaybackControls,
  m,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';

import { Card, type Direction } from './cards';
import { photoSrc, swaps } from './data';
import type { Shown } from './reveal';

export type DeckHandle = { go: (step: 1 | -1) => void; stop: () => void };

const SPRING = { type: 'spring', visualDuration: 0.42, bounce: 0 } as const;

/**
 * Three slots (previous, current, next) share one grid cell; the track
 * follows the finger. On release the projected position (offset plus a fifth
 * of a second of velocity) picks the target, and a spring that inherits the
 * release velocity carries it there. Grabbing mid-flight interrupts it.
 */
export function Deck({
  ref,
  index,
  direction,
  shownFor,
  onCommit,
  onTouch,
}: {
  ref: React.Ref<DeckHandle>;
  index: number;
  direction: Direction;
  shownFor: (slug: string) => Shown;
  onCommit: (step: 1 | -1) => void;
  onTouch: () => void;
}) {
  const x = useMotionValue(0);
  const box = useRef<HTMLDivElement>(null);
  const flight = useRef<AnimationPlaybackControls | null>(null);
  const reduce = useReducedMotion();

  useLayoutEffect(() => {
    x.jump(0);
  }, [index, x]);

  useEffect(() => {
    for (const offset of [2, -2]) {
      const swap = swaps[(index + offset + swaps.length) % swaps.length];
      new Image().src = photoSrc(swap.slug);
    }
  }, [index]);

  const settle = (step: -1 | 0 | 1, velocity: number) => {
    flight.current?.stop();
    if (reduce) {
      flight.current = null;
      if (step === 0) x.jump(0);
      else onCommit(step);
      return;
    }
    const width = box.current?.offsetWidth ?? 1;
    flight.current = animate(x, -step * width, {
      ...SPRING,
      velocity,
      onComplete: () => {
        flight.current = null;
        if (step !== 0) onCommit(step);
      },
    });
  };

  useImperativeHandle(ref, () => ({
    go: (step) => settle(step, 0),
    stop: () => {
      flight.current?.stop();
      flight.current = null;
    },
  }));

  const n = swaps.length;

  return (
    <div className="sw-deck" ref={box}>
      <m.div
        className="sw-track"
        style={{ x }}
        drag="x"
        dragMomentum={false}
        dragDirectionLock
        onPointerDown={onTouch}
        onDragStart={() => flight.current?.stop()}
        onDragEnd={(_, info) => {
          const width = box.current?.offsetWidth ?? 1;
          const projected = x.get() + info.velocity.x * 0.2;
          const step =
            projected < -width * 0.25 ? 1 : projected > width * 0.25 ? -1 : 0;
          settle(step, info.velocity.x);
        }}
      >
        {([-1, 0, 1] as const).map((offset) => {
          const swap = swaps[(index + offset + n) % n];
          return (
            <div
              key={swap.slug}
              className="sw-slot"
              style={{ transform: `translateX(${offset * 100}%)` }}
              aria-hidden={offset !== 0}
              inert={offset !== 0}
            >
              <Card
                direction={direction}
                swap={swap}
                shown={shownFor(swap.slug)}
                current={offset === 0}
              />
            </div>
          );
        })}
      </m.div>
    </div>
  );
}
