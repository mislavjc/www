'use client';

import { type RefObject, useEffect, useState } from 'react';

import { atlasStyle } from '../../lib/atlas';
import { ATLAS, atlasUrl, type Issue, type Run, runs } from '../../lib/data';

/**
 * atlasStyle with a sharper atlas (2x or 4x cells) layered over the 1x one,
 * which paints first and stays as the fallback, for spines taller than ~200px.
 */
export const hiAtlasStyle = (
  scale: 2 | 4,
  ...args: Parameters<typeof atlasStyle>
) => {
  const style = atlasStyle(...args);
  return {
    ...style,
    backgroundImage:
      'url(' +
      atlasUrl(args[0].slug) +
      '?h=' +
      ATLAS.cellH * scale +
      '), ' +
      style.backgroundImage,
  };
};

export const useBox = (
  ref: RefObject<HTMLElement | null>,
  fallback: { width: number; height: number },
) => {
  const [box, setBox] = useState(fallback);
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

/** The page scrolls inside .bi-root, not window. */
export const scrollRoot = (el: Element | null) =>
  (el?.closest('.bi-root') as HTMLElement | null) ?? null;

export type Entry = { run: Run; issue: Issue; index: number };

export const chronological: Entry[] = runs
  .flatMap((run) => run.issues.map((issue, index) => ({ run, issue, index })))
  .sort((a, b) => a.issue.y * 12 + a.issue.m - (b.issue.y * 12 + b.issue.m));

export const span = {
  from: Math.min(...runs.map((run) => run.from)),
  to: Math.max(...runs.map((run) => run.to)),
};
