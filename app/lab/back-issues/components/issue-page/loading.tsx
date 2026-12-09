'use client';

import { useEffect, useRef } from 'react';

/**
 * A quiet indeterminate line: a short ink segment sweeping a hairline while
 * the reader gets its first pages. Transform only; a slow opacity pulse
 * under reduced motion.
 */
export const LoadingLine = ({ className = '' }: { className?: string }) => {
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const anim = reduced
      ? el.animate([{ opacity: 0.3 }, { opacity: 1 }, { opacity: 0.3 }], {
          duration: 1600,
          iterations: Infinity,
        })
      : el.animate(
          [
            { transform: 'translateX(-100%)' },
            { transform: 'translateX(300%)' },
          ],
          { duration: 1200, iterations: Infinity, easing: 'ease-in-out' },
        );
    return () => anim.cancel();
  }, []);
  return (
    <span
      aria-hidden
      className={'block h-px overflow-hidden bg-(--ds-rule) ' + className}
    >
      <span ref={bar} className="block h-full w-1/3 bg-(--ds-ink)" />
    </span>
  );
};
