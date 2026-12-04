'use client';

import { useEffect, useRef } from 'react';

import type { Issue } from '../../lib/data';

import { useBox } from './util';
import { spineColor, spineHeights } from './v5';

/**
 * Colour spines drawn into one canvas, so a 1px-per-issue shelf of every run
 * costs one element. Fills its parent; `shaped` applies the height rule.
 */
export const SpineCanvas = ({
  issues,
  shaped = false,
  gap = 0,
  className,
}: {
  issues: Issue[];
  shaped?: boolean;
  gap?: number;
  className?: string;
}) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useBox(canvas, { width: 0, height: 0 });

  useEffect(() => {
    const el = canvas.current;
    if (!el || !box.width || !box.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.round(box.width * dpr);
    el.height = Math.round(box.height * dpr);
    const ctx = el.getContext('2d')!;
    ctx.clearRect(0, 0, el.width, el.height);
    const unit = el.width / issues.length;
    const space = unit - gap * dpr >= 1.5 * dpr ? gap * dpr : 0;
    const heights = shaped
      ? spineHeights(issues, el.height)
      : issues.map(() => el.height);
    issues.forEach((issue, i) => {
      const x = i * unit;
      ctx.fillStyle = spineColor(issue);
      ctx.fillRect(
        space ? Math.round(x) : x,
        el.height - heights[i],
        space
          ? Math.max(1, Math.round(x + unit - space) - Math.round(x))
          : unit + 0.5,
        heights[i],
      );
    });
  }, [issues, shaped, gap, box.width, box.height]);

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={'block h-full w-full ' + (className ?? '')}
    />
  );
};
