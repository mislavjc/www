'use client';

import { useEffect, useRef, useState } from 'react';

/** On-screen movement: an element already in view moving or morphing. */
export const EASE = 'cubic-bezier(0.645, 0.045, 0.355, 1)';

/** Enters, exits and hovers. */
export const ENTER = 'cubic-bezier(0.32, 0.72, 0, 1)';

export const useWidth = <T extends HTMLElement = HTMLDivElement>() => {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current!;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
};

export const clampAspect = (a: number) => Math.min(0.86, Math.max(0.64, a));
