'use client';

import { useEffect, useRef } from 'react';

/**
 * A quiet indeterminate line: a short ink segment sweeping a hairline at a
 * constant speed while the reader gets its first pages. Transform only;
 * under reduced motion the segment holds still.
 */
export const LoadingLine = ({
  active,
  className = '',
}: {
  /** Sweeping; once false it keeps going through its parent's fade, then stops. */
  active: boolean;
  className?: string;
}) => {
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el || !active) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const anim = el.animate(
      [{ transform: 'translateX(-100%)' }, { transform: 'translateX(300%)' }],
      { duration: 1000, iterations: Infinity, easing: 'linear' },
    );
    return () => {
      window.setTimeout(() => anim.cancel(), 400);
    };
  }, [active]);
  return (
    <span
      aria-hidden
      className={'block h-px overflow-hidden bg-(--ds-rule) ' + className}
    >
      <span ref={bar} className="block h-full w-1/3 bg-(--ds-ink)" />
    </span>
  );
};
