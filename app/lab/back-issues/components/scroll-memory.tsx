'use client';

import { useEffect, useLayoutEffect } from 'react';
import { usePathname } from 'next/navigation';

const key = () => 'bi-scroll:' + window.location.pathname;
const memory = { pop: false };

/**
 * The lab scrolls inside .bi-root rather than the window, so the browser's
 * own scroll restoration never sees it. Each page's offset is kept in
 * sessionStorage by path, and Back or Forward puts it back once the page
 * underneath is tall enough to hold it.
 */
export const ScrollMemory = () => {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.bi-root');
    if (!root) return;
    let timer = 0;
    let pending: [string, number] | null = null;
    const flush = () => {
      window.clearTimeout(timer);
      if (pending) sessionStorage.setItem(pending[0], String(pending[1]));
      pending = null;
    };
    const onScroll = () => {
      pending = [key(), root.scrollTop];
      window.clearTimeout(timer);
      timer = window.setTimeout(flush, 150);
    };
    const onPop = () => {
      memory.pop = true;
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('popstate', onPop);
    window.addEventListener('pagehide', flush);
    return () => {
      flush();
      root.removeEventListener('scroll', onScroll);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  useLayoutEffect(() => {
    if (!memory.pop) return;
    memory.pop = false;
    const root = document.querySelector<HTMLElement>('.bi-root');
    const target = Number(sessionStorage.getItem(key()) ?? 0);
    if (!root || Math.abs(root.scrollTop - target) < 2) return;
    let tries = 0;
    let frame = 0;
    const place = () => {
      root.scrollTop = target;
      if (Math.abs(root.scrollTop - target) >= 2 && ++tries < 30)
        frame = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return null;
};
