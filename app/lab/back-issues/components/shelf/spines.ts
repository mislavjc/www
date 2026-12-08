import type { Issue } from '../../lib/data';

const tone = (hex: string) => {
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
  const edge = tone(issue.s);
  if (edge.l < 0.9 && edge.s > 0.22) return issue.s;
  const loud = tone(issue.p);
  if (loud.l < 0.92 && loud.s > 0.3) return issue.p;
  return edge.l < 0.94 ? issue.s : issue.c;
};

/**
 * Spine height as a share of the shelf, from the cover's real aspect:
 * clamp(ar / maxAR, 0.6, 1) with maxAR the 90th percentile of the run,
 * so a run's odd tall or squat issue stands out against its neighbours.
 */
export const spineShares = (issues: Issue[]) => {
  const ars = issues.map((issue) => 1 / Math.max(0.3, issue.a));
  const sorted = ars.toSorted((a, b) => a - b);
  const maxAR = sorted[Math.floor(sorted.length * 0.9)] ?? 1.4;
  return ars.map((ar) => Math.min(1, Math.max(0.6, ar / maxAR)));
};
