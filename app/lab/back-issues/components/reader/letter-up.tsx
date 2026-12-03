'use client';

import { Fragment } from 'react';
import { motion, useReducedMotion } from 'motion/react';

/**
 * Storyboard "letter up" in the DOM: each letter rises from its own baseline
 * mask, translateY 100% → 0 and opacity 0 → 1, 500ms each, 40ms apart.
 * Words stay unbroken so lines wrap where the text would.
 */
export const LetterUp = ({
  text,
  delay = 0,
  stagger = 40,
  duration = 500,
}: {
  text: string;
  /** Milliseconds before the first letter. */
  delay?: number;
  stagger?: number;
  duration?: number;
}) => {
  const reduced = useReducedMotion() ?? false;
  const words = text.split(' ');
  const starts = words.map((_, w) =>
    words.slice(0, w).reduce((n, word) => n + word.length, 0),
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
                  initial={reduced ? false : { y: '100%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{
                    duration: duration / 1000,
                    delay: (delay + (starts[w] + c) * stagger) / 1000,
                    ease: [0.2, 0.8, 0.2, 1],
                  }}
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
