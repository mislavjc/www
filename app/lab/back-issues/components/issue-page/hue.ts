import type { Issue } from '../../lib/data';
import type { Hue } from '../../lib/model';

const parts = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return { h: (h * 60 + 360) % 360, s, l };
};

/** The pipeline's hue bucket, or one worked out from the loudest cover colour. */
export const hueOf = (issue: Issue): Hue => {
  const given = (issue as Issue & { h?: Hue }).h;
  if (given) return given;
  const { h, s, l } = parts(issue.p);
  if (l < 0.15) return 'black';
  if (s < 0.2) return 'neutral';
  if (h < 15 || h >= 345) return 'red';
  if (h < 40) return l < 0.45 ? 'brown' : 'orange';
  if (h < 70) return 'yellow';
  if (h < 170) return 'green';
  if (h < 260) return 'blue';
  if (h < 300) return 'purple';
  return 'pink';
};
