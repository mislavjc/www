'use client';

import { useSyncExternalStore } from 'react';

import { type Issue, type Run, runs } from '../../lib/data';
import { INK, MUTED_DARK, SURFACE } from '../../tokens';

export { INK };
/** Dark sections are ink with surface text and muted labels. */
export const DARK = INK;
export const DARK_INK = SURFACE;
export const DARK_LABEL = MUTED_DARK;
export const PLANK = INK;
export const LIFT = '0 24px 60px rgba(0,0,0,.28)';
export const SPRING = 'cubic-bezier(0.2, 0.8, 0.1, 1)';
/** Enter and exit, and hover settling. */
export const ENTER = 'cubic-bezier(0.32, 0.72, 0, 1)';
/** Something already on screen moving or resizing. */
export const MOVE = 'cubic-bezier(0.645, 0.045, 0.355, 1)';

const hsl = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return { s, l };
};

/**
 * One solid colour per issue: the spine edge when it carries colour, else the
 * loudest colour on the cover, else the cover mean. Near-white is skipped.
 */
export const spineColor = (issue: Issue) => {
  const edge = hsl(issue.s);
  if (edge.l < 0.9 && edge.s > 0.22) return issue.s;
  const loud = hsl(issue.p);
  if (loud.l < 0.92 && loud.s > 0.3) return issue.p;
  return edge.l < 0.94 ? issue.s : issue.c;
};

/** Height of a colour spine: H × clamp(ar / maxAR, 0.6, 1), ar = height / width. */
export const spineHeights = (issues: Issue[], height: number) => {
  const ars = issues.map((issue) => 1 / Math.max(0.3, issue.a));
  const sorted = ars.toSorted((a, b) => a - b);
  const maxAR = sorted[Math.floor(sorted.length * 0.9)] ?? 1.4;
  return ars.map((ar) => height * Math.min(1, Math.max(0.6, ar / maxAR)));
};

export type Tick = { index: number; year: number; label: string | null };

/**
 * A tick at the first issue of each year. Full years every five years, two
 * digits between, and labels thinned so they never collide at `unit` px/issue.
 */
export const yearTicks = (issues: Issue[], unit: number, minGap = 30) => {
  const ticks: Tick[] = [];
  let lastX = -Infinity;
  issues.forEach((issue, index) => {
    if (index > 0 && issues[index - 1].y === issue.y) return;
    const x = index * unit;
    const full = issue.y % 5 === 0;
    const label = full ? String(issue.y) : String(issue.y).slice(2);
    const room = x - lastX >= (full ? minGap * 1.4 : minGap);
    ticks.push({ index, year: issue.y, label: room ? label : null });
    if (room) lastX = x;
  });
  return ticks;
};

const noop = () => () => {};

/** Index into runs for today, so the shelf changes every day. Null on the server. */
export const useDailyRun = () =>
  useSyncExternalStore(
    noop,
    () => {
      const now = new Date();
      const start = Date.UTC(now.getFullYear(), 0, 0);
      const day = Math.floor((now.getTime() - start) / 86_400_000);
      return day % runs.length;
    },
    () => null,
  );

export const abbreviate = (run: Run) =>
  !run.name.includes(' ')
    ? run.name.length > 5
      ? run.name.slice(0, 4) + '.'
      : run.name
    : run.name
        .split(/\s+/)
        .filter((word) => word !== '&' && word.toLowerCase() !== 'of')
        .map((word) => word[0])
        .join('')
        .toUpperCase();
