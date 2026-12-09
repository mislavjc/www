/**
 * Renders the reader's page-turn rustles to static files, so the page never
 * opens an AudioContext. Same recipe the reader used to synthesise live:
 * filtered noise through a 900 → 3200 Hz band-pass sweep.
 *
 *   bun scripts/back-issues/build-rustles.ts
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const RATE = 44100;
const OUT = 'public/lab/back-issues/sound';
const COUNT = 4;

let seed = 7;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const render = (duration: number) => {
  const length = Math.floor(RATE * duration);
  const out = new Float32Array(length);
  let last = 0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < length; i++) {
    const white = random() * 2 - 1;
    last = last * 0.86 + white * 0.14;
    const t = i / length;
    const envelope = Math.min(1, t * 18) * Math.pow(1 - t, 2.4);
    const grain = random() < 0.004 ? 2.5 : 1;
    const x = (white * 0.55 + last * 0.9) * envelope * grain;
    const f = 900 * Math.pow(3200 / 900, t);
    const w = (2 * Math.PI * f) / RATE;
    const alpha = Math.sin(w) / (2 * 0.7);
    const a0 = 1 + alpha;
    const y =
      (alpha * x - alpha * x2 + 2 * Math.cos(w) * y1 - (1 - alpha) * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[i] = y * 0.05;
  }
  return out;
};

const wav = (samples: Float32Array, gain: number) => {
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + samples.length * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) =>
    data.writeInt16LE(
      Math.round(Math.max(-1, Math.min(1, s * gain)) * 32767),
      44 + i * 2,
    ),
  );
  return data;
};

const takes = Array.from({ length: COUNT }, () =>
  render(0.32 + random() * 0.12),
);
const peak = Math.max(...takes.flatMap((t) => [...t].map(Math.abs)));
const gain = 0.9 / peak;
mkdirSync(OUT, { recursive: true });
const scratch = mkdtempSync(join(tmpdir(), 'rustle-'));
takes.forEach((take, i) => {
  const source = join(scratch, i + '.wav');
  writeFileSync(source, wav(take, gain));
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    source,
    '-c:a',
    'libmp3lame',
    '-b:a',
    '64k',
    join(OUT, 'rustle-' + i + '.mp3'),
  ]);
});
console.log('gain', gain.toFixed(3), '→ play at volume', (1 / gain).toFixed(3));
