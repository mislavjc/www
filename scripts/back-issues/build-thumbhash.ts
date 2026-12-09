/**
 * Adds a ThumbHash (`th`, base64) to every issue in runs.json: the blurred
 * stand-in the wall, the issue page and the reader paint before a cover
 * loads. It fetches each cover's small archive.org thumbnail (the cover
 * route's own source), cached under $BI_CACHE/thumbs, and hashes it at
 * 100px. build.py keeps the field, since it rebuilds from runs.json.
 *
 *   bun scripts/back-issues/build-thumbhash.ts
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { rgbaToThumbHash } from 'thumbhash';

const RUNS = join(process.cwd(), 'app/lab/back-issues/data/runs.json');
const CACHE = join(
  process.env.BI_CACHE ?? join(homedir(), '.capy/work/bi'),
  'thumbs',
);
const SIDE = 100;
const PARALLEL = 6;

type Row = { id: string; th?: string };
const data = JSON.parse(await readFile(RUNS, 'utf8')) as {
  runs: { issues: Row[] }[];
};
const rows = data.runs.flatMap((run) => run.issues);
await mkdir(CACHE, { recursive: true });

const thumbnail = async (id: string) => {
  const path = join(CACHE, id + '.jpg');
  if (existsSync(path)) return readFile(path);
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(
      'https://archive.org/services/img/' + encodeURIComponent(id),
      { signal: AbortSignal.timeout(30_000) },
    ).catch(() => null);
    if (response?.ok) {
      const body = Buffer.from(await response.arrayBuffer());
      await writeFile(path, body);
      return body;
    }
  }
  return null;
};

const hash = async (image: Buffer) => {
  const { data: rgba, info } = await sharp(image)
    .resize(SIDE, SIDE, { fit: 'inside' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return Buffer.from(rgbaToThumbHash(info.width, info.height, rgba))
    .toString('base64')
    .replace(/=+$/, '');
};

let next = 0;
let missing = 0;
const worker = async () => {
  while (next < rows.length) {
    const row = rows[next++];
    const image = await thumbnail(row.id);
    if (image) row.th = await hash(image);
    else missing++;
  }
};
await Promise.all(Array.from({ length: PARALLEL }, worker));

await writeFile(RUNS, JSON.stringify(data, null, 2) + '\n');
console.log(rows.length - missing, 'hashed,', missing, 'missing');
