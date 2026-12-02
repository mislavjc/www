'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { DirectionA } from './direction-a';
import { DirectionB } from './direction-b';
import { Reduced } from './reduced';
import { CH, CW, PW, STAGE_PAD, useLightSource } from './shared';

const media = (q: string) => ({
  subscribe: (cb: () => void) => {
    const m = matchMedia(q);
    m.addEventListener('change', cb);
    return () => m.removeEventListener('change', cb);
  },
  get: () => matchMedia(q).matches,
});
const PHONE = media('(max-width: 759px)');
const REDUCED = media('(prefers-reduced-motion: reduce)');
const useMedia = (m: ReturnType<typeof media>) =>
  useSyncExternalStore(m.subscribe, m.get, () => false);

// Desktop gets A · Physical, phones B · Editorial slide, reduced motion the flat viewer.
const PassportBook = () => {
  const phone = useMedia(PHONE);
  const reduced = useMedia(REDUCED);
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLightSource(ref, reduced);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = Math.min((size.h - STAGE_PAD) / CH, 1);
  const scale = reduced
    ? Math.min(fit, size.w / (2 * PW + 8))
    : phone
      ? Math.min(fit, (size.w - 48) / CW)
      : fit;

  return (
    <div ref={ref} className="pp-root">
      {size.w === 0 ? null : reduced ? (
        <Reduced scale={scale} />
      ) : phone ? (
        <DirectionB scale={scale} />
      ) : (
        <DirectionA scale={scale} />
      )}
    </div>
  );
};

export default PassportBook;
