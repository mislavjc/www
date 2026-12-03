'use client';

import { Fragment } from 'react';
import { motion, useReducedMotion } from 'motion/react';

/**
 * Storyboard "letter up" in the DOM: each letter rises from its own baseline
 * mask, translateY 100% → 0 and opacity 0 → 1. The stagger shrinks with the
 * text so the whole line, delay included, lands within the budget. Reduced
 * motion keeps a short fade and drops the rise. Words stay unbroken so lines
 * wrap where the text would.
 */
export const LetterUp = ({
  text,
  delay = 0,
  budget = 500,
  duration = 260,
}: {
  text: string;
  /** Milliseconds before the first letter. */
  delay?: number;
  /** Milliseconds from the start until the last letter has landed. */
  budget?: number;
  duration?: number;
}) => {
  const reduced = useReducedMotion() ?? false;
  const words = text.split(' ');
  const starts = words.map((_, w) =>
    words.slice(0, w).reduce((n, word) => n + word.length, 0),
  );
  const count = starts[words.length - 1] + words[words.length - 1].length;
  const stagger = Math.min(
    30,
    Math.max(0, budget - delay - duration) / Math.max(1, count - 1),
  );
  return (
    <span aria-label={text}>
      {words.map((word, w) => (
        <Fragment key={w}>
          <span aria-hidden className="whitespace-nowrap">
            {word.split('').map((char, c) => (
              <span
                key={c}
                className="inline-block overflow-hidden pb-[0.08em] align-bottom"
                style={{ marginBottom: '-0.08em' }}
              >
                <motion.span
                  className="inline-block"
                  initial={{ y: reduced ? '0%' : '100%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={
                    reduced
                      ? { duration: 0.15, ease: 'easeOut' }
                      : {
                          duration: duration / 1000,
                          delay: (delay + (starts[w] + c) * stagger) / 1000,
                          ease: [0.32, 0.72, 0, 1],
                        }
                  }
                >
                  {char}
                </motion.span>
              </span>
            ))}
          </span>
          {w < words.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </span>
  );
};
