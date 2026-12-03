'use client';

import { type RefObject, useEffect, useState } from 'react';

import { atlasStyle } from '../../lib/atlas';
import { atlasUrl } from '../../lib/atlas-files';
import { type Issue, type Run, runs } from '../../lib/data';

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
      'url(' + atlasUrl(args[0].slug, scale) + '), ' + style.backgroundImage,
  };
};

export const useBox = (
  ref: RefObject<HTMLElement | null>,
  fallback: { width: number; height: number },
  element?: unknown,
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
  }, [ref, element]);
  return box;
};

/**
 * Marks el data-instant while a change comes from the keyboard, so transitions
 * under it land at once (back-issues.css), and clears it for pointer input.
 */
export const markInput = (el: HTMLElement | null, keyboard: boolean) => {
  if (!el) return;
  if (keyboard) el.dataset.instant = '';
  else delete el.dataset.instant;
};

/**
 * Turns true once el comes within a screen of the viewport, and stays true:
 * below-the-fold atlases wait for it so the first paint only fetches what is
 * on screen.
 */
export const useNear = (ref: RefObject<HTMLElement | null>) => {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: '100% 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, near]);
  return near;
};

/** Pauses .bi-marquee and .bi-drift loops under el while it is off screen. */
export const usePauseOffscreen = (ref: RefObject<HTMLElement | null>) => {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) delete el.dataset.paused;
      else el.dataset.paused = '';
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
};

/** Frame-rate independent share of the way to a target, for a lerp per frame. */
export const approach = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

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
