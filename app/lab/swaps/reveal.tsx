'use client';

import { m, useReducedMotion } from 'motion/react';

export type Shown = 'hidden' | 'animate' | 'instant';

/**
 * Masks its child until shown. 'animate' rises it out of the mask on a
 * bounce-free spring; 'instant' (keyboard, repeat visits) skips the motion.
 * Reduced motion keeps a short fade and drops the travel.
 */
export function Reveal({
  shown,
  delay = 0,
  fade = false,
  children,
}: {
  shown: Shown;
  delay?: number;
  fade?: boolean;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const travel = fade || reduce ? '0%' : '105%';
  const visible = shown !== 'hidden';

  return (
    <span className="sw-reveal">
      <m.span
        initial={false}
        animate={visible ? { y: '0%', opacity: 1 } : { y: travel, opacity: 0 }}
        transition={
          shown === 'animate'
            ? reduce || fade
              ? { duration: 0.2, ease: [0.23, 1, 0.32, 1], delay }
              : { type: 'spring', visualDuration: 0.5, bounce: 0, delay }
            : { duration: 0 }
        }
      >
        {children}
      </m.span>
    </span>
  );
}
