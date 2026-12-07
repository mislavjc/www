'use client';

import { type RefObject, useEffect, useState } from 'react';

/** The content box of an element, kept current by a ResizeObserver. */
export const useBox = (ref: RefObject<HTMLElement | null>) => {
  const [box, setBox] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setBox({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return box;
};
