'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

type LazyMountProps = {
  children: ReactNode;
  placeholder?: ReactNode;
  minHeight?: number | string;
  rootMargin?: string;
};

/**
 * Mounts its children only once the slot is near the viewport, so a section's
 * heavy chunk (three.js, frame sequences, textures) is fetched on approach and
 * never on first load.
 */
export const LazyMount = ({
  children,
  placeholder,
  minHeight,
  rootMargin = '800px 0px',
}: LazyMountProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setVisible(true);
        observer.disconnect();
      },
      { rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);

  return (
    <div ref={ref} style={{ minHeight }}>
      {visible ? children : placeholder}
    </div>
  );
};
