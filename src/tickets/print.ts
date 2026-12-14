import { shows } from './shows';

export type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
const dates = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});
const black = '#10100f';
const blue = '#163ec5';
const lemon = '#fff450';
const blush = '#ffc5da';
const orange = '#ff653e';
const cream = '#fff2ce';
const mint = '#b9ee9e';
type Layout = 'day' | 'list' | 'headline' | 'footer';
const editions: Record<string, [Layout, string, string, string?, boolean?]> = {
  '2026-08-09': ['day', lemon, black, blue, true],
  '2026-08-08': ['day', orange, black, '#471d68', true],
  '2026-08-07': ['list', cream, black],
  '2026-04-16': ['footer', blue, cream, lemon],
  '2025-12-07': ['headline', blush, '#501434', undefined, true],
  '2025-12-01': ['list', mint, black],
  '2025-08-05': ['headline', cream, '#143c89'],
  '2025-08-03': ['list', orange, black, undefined, true],
  '2025-08-02': ['list', mint, black, undefined, true],
  '2025-08-01': ['list', blush, black, undefined, true],
  '2025-05-22': ['day', lemon, black, undefined, true],
  '2025-01-25': ['footer', '#193888', cream],
  '2025-01-22': ['headline', orange, black, undefined, true],
  '2024-11-12': ['list', blush, black],
  '2024-10-21': ['footer', cream, black, '#b12319'],
  '2024-10-17': ['day', '#3d183b', blush, lemon, true],
  '2024-10-15': ['day', lemon, black, '#bc2419'],
};

function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function paper(c: Pen, n: number) {
  const r = random(n * 119);
  c.beginPath();
  c.moveTo(8, 1);
  c.lineTo(780, 0);
  c.lineTo(787, 9);
  c.lineTo(796, 0);
  c.lineTo(995, 2);
  for (let i = 0; i < 45; i++) {
    const y = i * 11;
    c.lineTo(999 - r() * 2, y + 3);
    c.lineTo(996 - r() * 6, y + 6);
    c.lineTo(999 - r() * 3, y + 7);
  }
  c.lineTo(992, 499);
  c.lineTo(794, 499);
  c.lineTo(786, 488);
  c.lineTo(776, 500);
  c.lineTo(14, 499);
  c.lineTo(3, 494);
  for (let i = 44; i >= 0; i--) {
    const y = i * 11;
    c.lineTo(1 + r() * 2, y + 9);
    c.lineTo(2 + r() * 4, y + 5);
    c.lineTo(1 + r() * 2, y + 4);
  }
  c.closePath();
}

let fibers: HTMLCanvasElement | OffscreenCanvas | undefined;
function grain() {
  if (fibers) return fibers;
  const tile = typeof document === 'undefined' ? new OffscreenCanvas(960, 480) : document.createElement('canvas');
  tile.width = 960;
  tile.height = 480;
  const ctx = tile.getContext('2d')!;
  const img = ctx.createImageData(tile.width, tile.height);
  const r = random(712);
  for (let i = 0; i < img.data.length; i += 4) {
    const light = r() > 0.47;
    img.data[i] = light ? 255 : 65;
    img.data[i + 1] = light ? 250 : 48;
    img.data[i + 2] = light ? 222 : 35;
    img.data[i + 3] = r() ** 2 * 50;
  }
  ctx.putImageData(img, 0, 0);
  ctx.lineWidth = 0.95;
  for (let i = 0; i < 3500; i++) {
    const x = r() * 960,
      y = r() * 480;
    ctx.strokeStyle = i % 2 ? '#8763423b' : '#fffde455';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 10 * r() - 5, y + 6 * r() - 3);
    ctx.stroke();
  }
  fibers = tile;
  return tile;
}

function wear(c: Pen, n: number) {
  const r = random(n * 771);
  const mid = 345 + r() * 247;
  const crease = c.createLinearGradient(0, 0, 1000, r() * 88 - 44);
  for (const [x, color] of [
    [0, '#702e0e24'],
    [mid - 72, '#fff4d200'],
    [mid - 6, '#69451d21'],
    [mid, '#49290236'],
    [mid + 3, '#fffae536'],
    [mid + 37, '#fff7df00'],
    [980, '#673c1114'],
    [1000, '#42260036'],
  ] as const)
    crease.addColorStop(x / 1000, color);
  c.fillStyle = crease;
  c.fillRect(0, 0, 1000, 500);
  const curl = c.createLinearGradient(0, 0, 0, 500);
  curl.addColorStop(0, '#5b46262b');
  curl.addColorStop(0.065, '#ffffef10');
  curl.addColorStop(0.63, '#ffffef00');
  curl.addColorStop(0.94, '#4025041b');
  curl.addColorStop(1, '#fffbda24');
  c.fillStyle = curl;
  c.fillRect(0, 0, 1000, 500);
  c.save();
  if (n % 2) c.transform(-1, 0, 0, 1, 1000, 0);
  if (n % 3) c.transform(1, 0, 0, -1, 0, 500);
  c.drawImage(grain(), 0, 0, 1000, 500);
  c.restore();
  c.fillStyle = '#fff8de6b';
  for (let i = 0; i < 490; i++) c.fillRect(r() * 1000, r() * 500, 1 + r() * 3, 0.6 + r());
  c.fillStyle = '#fff8de31';
  for (let i = 0; i < 9; i++) c.fillRect(r() * 600, 70 + r() * 350, r() * 365, 0.6 + r());
}

function line(c: Pen, text: string, x: number, y: number, width: number, height: number, skew = 0, weight = 8) {
  c.save();
  c.font = '900 200px Arial, sans-serif';
  const m = c.measureText(text);
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight + weight;
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + weight;
  c.translate(x + skew, y);
  c.transform((width - skew) / w, 0, -skew / h, height / h, 0, 0);
  const left = m.actualBoundingBoxLeft + weight / 2;
  const baseline = m.actualBoundingBoxAscent + weight / 2;
  if (weight) {
    c.lineJoin = 'round';
    c.lineWidth = weight;
    c.strokeStyle = c.fillStyle;
    c.strokeText(text, left, baseline);
  }
  c.fillText(text, left, baseline);
  c.restore();
}

function bill(c: Pen, lines: string[], x: number, y: number, w: number, h: number, slant = false) {
  const gap = lines.length > 1 ? 12 : 0;
  const height = (h + gap) / lines.length - gap;
  lines.forEach((text, i) => {
    const width = lines.length === 3 ? Math.min(w, text.length * 78) : w;
    line(c, text, x, y + (height + gap) * i, width, height, slant ? height * 0.18 : 0, 10);
  });
}

function breakName(name: string) {
  return name
    .toUpperCase()
    .replace('NINAJIRACHI', 'NINA\nJIRACHI')
    .replace(' AND THE SEARCH ', ' AND\nTHE SEARCH\n')
    .replace('YUNG ', 'YUNG\n')
    .replace('HAVE A ', 'HAVE A\n')
    .replace(', ', ',\n')
    .replace('SEGA ', 'SEGA\n')
    .replace('SNOW ', 'SNOW\n')
    .replace('XIU ', 'XIU\n')
    .split('\n');
}

export function face(c: Pen, n: number, top: boolean) {
  const { artist, location, date } = shows[n - 1];
  const city = location.toUpperCase();
  const day = date.slice(-2);
  const printed = dates.format(new Date(date)).toUpperCase();
  const lines = breakName(artist);
  const [layout, stock, ink, accent = ink, italic] = editions[date] ?? ['list', cream, black];
  c.save();
  paper(c, n);
  c.clip();
  c.fillStyle = stock;
  c.fillRect(0, 0, 1000, 500);
  c.fillStyle = ink;
  if (layout === 'day') {
    const lower = shows[n - 2]?.date === date && shows[n - 3]?.date !== date;
    const split = lower || (shows[n - 2]?.date !== date && shows[n]?.date === date);
    line(c, city, 36, 30, Math.min(470, city.length * 44), 40, 0, 2);
    bill(c, lines, 33, 100, 525, 294, italic);
    line(c, printed, 36, 428, 435, 39, 0, 1);
    c.fillStyle = accent;
    line(c, day, 580, lower ? -468 : 32, 388, split ? 936 : 436, 0, 9);
  } else if (layout === 'list') {
    c.fillRect(0, 0, 1000, 96);
    c.fillStyle = stock;
    line(c, city, 34, 23, Math.min(465, city.length * 52), 50, 0, 4);
    line(c, printed, 550, 30, 416, 38, 0, 1);
    c.fillStyle = ink;
    bill(c, lines, 32, 122, 936, 347, italic);
  } else {
    const footer = layout === 'footer';
    const y = footer ? 419 : 34;
    line(c, city, 35, y, Math.min(420, city.length * 53), 48, 0, 3);
    c.fillStyle = accent;
    line(c, printed, 510, y, 456, 48, 0, 3);
    c.fillStyle = ink;
    line(c, artist.toUpperCase(), 30, footer ? 30 : 111, 940, 356, italic ? 55 : 0, 9);
  }
  if (top && c.canvas.width >= 1000) wear(c, n);
  c.restore();
}
