const hash = (seed: string) => {
  let h = 2166136261;
  for (const char of seed) {
    h ^= char.codePointAt(0) ?? 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** Deterministic PRNG so server and client agree on generated furniture. */
export const random = (seed: string) => {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export type Bar = { x: number; width: number };

export const barcode = (seed: string, width: number): Bar[] => {
  const next = random(seed);
  const widths = [0.8, 1.6, 2.4];
  const bars: Bar[] = [];
  let x = 0;
  while (x < width) {
    const bar = widths[Math.floor(next() * 3)] ?? 0.8;
    if (x + bar > width) break;
    bars.push({ x: Math.round(x * 10) / 10, width: bar });
    x += bar + (widths[Math.floor(next() * 2)] ?? 0.8);
  }
  return bars;
};

const QR_SIZE = 21;

const inFinder = (x: number, y: number) =>
  (x < 8 && y < 8) || (x > QR_SIZE - 9 && y < 8) || (x < 8 && y > QR_SIZE - 9);

const finderModule = (x: number, y: number) => {
  const fx = x > QR_SIZE - 9 ? x - (QR_SIZE - 7) : x;
  const fy = y > QR_SIZE - 9 ? y - (QR_SIZE - 7) : y;
  if (fx < 0 || fy < 0 || fx > 6 || fy > 6) return false;
  const ring = Math.min(fx, fy, 6 - fx, 6 - fy);
  return ring !== 1;
};

/** Generic QR-looking matrix: real finder patterns, random data modules. */
export const qrModules = (seed: string) => {
  const next = random(seed);
  const modules: [number, number][] = [];
  for (let y = 0; y < QR_SIZE; y++) {
    for (let x = 0; x < QR_SIZE; x++) {
      const on = inFinder(x, y) ? finderModule(x, y) : next() > 0.5;
      if (on) modules.push([x, y]);
    }
  }
  return modules;
};
