/**
 * Bakes each run's cover atlases into static AVIFs under
 * public/lab/back-issues/atlas/, so the page never waits on a cold atlas
 * build. It fetches the atlases from a deployment's /api/back-issues/atlas
 * route (which composes them from archive.org thumbnails) and re-encodes them.
 *
 *   bun scripts/back-issues/build-atlases.ts [base-url]
 *
 * 1x and 2x for every run; 4x only for Arts & Architecture (hero a).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

import { ATLAS, runs } from '../../app/lab/back-issues/lib/data';

const BASE =
  process.argv[2] ??
  'https://www-git-lab-back-issues-mislavjcs-projects.vercel.app';
const OUT = join(process.cwd(), 'public/lab/back-issues/atlas');
const QUALITY = 40;

const jobs = runs.flatMap((run) =>
  ([1, 2, 4] as const)
    .filter((scale) => scale < 4 || run.slug === 'arts-architecture')
    .map((scale) => ({ run, scale })),
);

const fetchAtlas = async (slug: string, scale: number) => {
  const url =
    BASE +
    '/api/back-issues/atlas/' +
    slug +
    (scale > 1 ? '?h=' + ATLAS.cellH * scale : '');
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    console.warn(slug, scale + 'x', response.status, 'retrying');
  }
  throw new Error('Could not fetch ' + url);
};

await mkdir(OUT, { recursive: true });
let total = 0;
for (const { run, scale } of jobs) {
  const source = await fetchAtlas(run.slug, scale);
  const body = await sharp(source)
    .avif({ quality: QUALITY, effort: 6 })
    .toBuffer();
  const name = run.slug + (scale > 1 ? '@' + scale + 'x' : '') + '.avif';
  await writeFile(join(OUT, name), body);
  total += body.length;
  console.log(name, Math.round(body.length / 1024) + 'KB');
}
console.log('total', Math.round(total / 1024) + 'KB');
