'use client';

import { useEffect, useRef, useState } from 'react';

export const EASE = 'cubic-bezier(0.7, 0, 0.2, 1)';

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
