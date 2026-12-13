import { shows } from './shows';

export type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
const dates = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  weekday: 'short',
});
const paperMill = [
  ['#fff6e2', '#e9c9ac', '#ad3823'],
  ['#fcf8e8', '#b0cece', '#1b5860'],
  ['#f6eedb', '#eac578', '#604135'],
  ['#fff5e3', '#c1c7da', '#364577'],
  ['#faf2dd', '#dcafa7', '#7b3647'],
];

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

const bars = [
  '111221211',
  '211211112',
  '112211112',
  '212211111',
  '111221112',
  '211221111',
  '112221111',
  '111211212',
  '211211211',
  '112211211',
  '121121211',
];

function stub(c: Pen, date: string, ink: string, classic: boolean) {
  c.save();
  c.translate(826, classic ? 478 : 456);
  c.rotate(-Math.PI / 2);
  c.fillStyle = ink;
  c.font = 'bold 34px monospace';
  c.letterSpacing = '4px';
  c.textAlign = 'center';
  c.fillText(date, 206, 132);
  let x = 7;
  for (const digit of `*${date.replaceAll('-', '')}*`) {
    const code = bars[digit === '*' ? 10 : Number(digit)];
    for (let i = 0; i < code.length; i++) {
      const w = Number(code[i]) * 2.55;
      if (!(i % 2)) c.fillRect(x, 0, w, 89);
      x += w;
    }
    x += 2.55;
  }
  c.restore();
  for (let y = 11; y < 488; y += 14) {
    c.fillStyle = '#573c258a';
    c.fillRect(785, y, 3.3, 9);
    c.fillStyle = '#fffbe4ce';
    c.fillRect(788, y + 1, 1.9, 9);
  }
}

export function face(c: Pen, n: number, top: boolean) {
  const { artist, location, date } = shows[n - 1];
  const printed = dates.format(new Date(date)).replace(',', '').toUpperCase();
  const series =
    location === 'Katowice'
      ? date.startsWith('2026')
        ? 0
        : 3
      : location === 'Milano'
        ? 1
        : location === 'NYC'
          ? 2
          : n % 5;
  const [white, tint, accent] = paperMill[series];
  const ink = series === 3 ? '#202139' : '#211e1a';
  const classic = series === 1 || series === 4;
  const lines = artist
    .replace(' Search ', ' Search\n')
    .replace(' & ', ' &\n')
    .replace(', ', ',\n')
    .replaceAll(' / ', '\n')
    .split('\n');
  c.save();
  paper(c, n);
  c.clip();
  const stock = c.createLinearGradient(60, 0, 155, 490);
  stock.addColorStop(0, tint);
  stock.addColorStop(0.31, white);
  stock.addColorStop(0.74, white);
  stock.addColorStop(1, tint);
  c.fillStyle = stock;
  c.fillRect(0, 0, 1000, 500);
  c.fillStyle = accent;
  const number = 'Nº ' + String(n).padStart(2, '0');
  if (classic) {
    c.fillRect(0, 0, 22, 500);
    c.fillRect(976, 0, 24, 500);
    c.lineWidth = 2;
    c.strokeRect(43, 28, 709, 440);
    c.strokeRect(49, 34, 697, 428);
    c.font = 'bold 46px serif';
    c.letterSpacing = '5px';
    c.textAlign = 'center';
    c.fillText(location.toUpperCase(), 395, 108, 603);
    c.font = 'bold 32px monospace';
    c.letterSpacing = '1.5px';
    c.fillText(number, 890, 60);
  } else {
    c.fillRect(0, 0, 1000, 10);
    c.fillRect(0, 488, 1000, 12);
    c.fillRect(48, 111, 689, 2.3);
    c.fillRect(48, 376, 689, 2.3);
    c.font = 'bold 51px monospace';
    c.letterSpacing = '2.5px';
    c.fillText(location.toUpperCase(), 48, 84, 482);
    c.font = 'bold 41px monospace';
    c.textAlign = 'right';
    c.fillText(number, 737, 81);
  }
  c.fillStyle = ink;
  c.font = classic ? 'bold 50px monospace' : 'bold 55px monospace';
  c.textAlign = classic ? 'center' : 'left';
  c.fillText(printed, classic ? 395 : 46, classic ? 419 : 451, classic ? 622 : 694);
  c.letterSpacing = '0px';
  const size = lines.length === 1 ? 119 : lines.length === 2 ? 86 : 68;
  c.font = `bold ${size}px ${classic ? 'serif' : 'sans-serif'}`;
  c.textAlign = classic ? 'center' : 'left';
  const leading = size * 1.02;
  lines.forEach((line, i) =>
    c.fillText(
      classic ? line : line.toUpperCase(),
      classic ? 392 : 43,
      243 + (i - (lines.length - 1) / 2) * leading + size * 0.35,
      classic ? 630 : 692,
    ),
  );
  stub(c, date, ink, classic);
  if (top && c.canvas.width >= 1000) wear(c, n);
  c.restore();
}
