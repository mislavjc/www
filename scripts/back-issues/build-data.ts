/**
 * Builds app/lab/back-issues/data/runs.json from the WWW-23 handoff
 * (runs_norm.json): one item per issue (year + month), colours sampled from
 * each cover, and leaf counts for the public-domain reader run.
 *
 *   bun scripts/back-issues/build-data.ts <path/to/runs_norm.json>
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

type Raw = {
  identifier: string;
  title: string;
  imagecount?: number;
  _y: number | null;
  _m: number | null;
};

const UA = 'BackIssuesLab/0.1 (+https://mislavjc.com; build script)';

const RUNS = [
  {
    key: 'artsarch',
    slug: 'arts-architecture',
    name: 'Arts & Architecture',
    place: 'Los Angeles',
    collection: 'usmodernist',
    range: [1945, 1967],
  },
  {
    key: 'weirdtales',
    slug: 'weird-tales',
    name: 'Weird Tales',
    place: 'Chicago',
    collection: 'weirdtalesmagazine',
    range: [1923, 1954],
  },
  {
    key: 'amazing',
    slug: 'amazing-stories',
    name: 'Amazing Stories',
    place: 'New York',
    collection: 'amazingstoriesmagazine',
    range: [1926, 1960],
  },
  {
    key: 'if',
    slug: 'worlds-of-if',
    name: 'Worlds of If',
    place: 'New York',
    collection: 'ifmagazine',
    range: [1952, 1974],
  },
  {
    key: 'byte',
    slug: 'byte',
    name: 'Byte',
    place: 'Peterborough, NH',
    collection: 'byte-magazine',
    range: [1975, 1998],
  },
  {
    key: 'gradjevinar',
    slug: 'gradjevinar',
    name: 'Građevinar',
    place: 'Zagreb',
    collection: 'gradjevinar',
    range: [1953, 1968],
  },
] as const;

const PUBLIC_DOMAIN_BEFORE = 1931;
const READER_RUN = 'weirdtales';
const SKIP =
  /serial|special|yearbook|annual|index|extract|handbook|guide|catalog|supplement|reprint/i;
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

const hex = (r: number, g: number, b: number) =>
  '#' +
  [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

const fetchBuffer = async (url: string, tries = 3): Promise<Buffer | null> => {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(20_000),
      });
      if (res.ok) return Buffer.from(await res.arrayBuffer());
      if (res.status === 404) return null;
    } catch {}
    await new Promise((r) => setTimeout(r, 800 * (i + 1)));
  }
  return null;
};

const sample = async (id: string) => {
  const buf = await fetchBuffer('https://archive.org/services/img/' + id);
  if (!buf) return null;
  const img = sharp(buf).removeAlpha();
  const { width, height } = await img.metadata();
  const mean = await img.clone().resize(1, 1).raw().toBuffer();
  const strip = await img
    .clone()
    .extract({
      left: 0,
      top: 0,
      width: Math.max(2, Math.round(width * 0.12)),
      height,
    })
    .resize(1, 1)
    .raw()
    .toBuffer();
  const grid = await img
    .clone()
    .resize(8, 10, { fit: 'fill' })
    .raw()
    .toBuffer();
  let best = 0;
  let pop = [mean[0], mean[1], mean[2]];
  for (let i = 0; i < grid.length; i += 3) {
    const [r, g, b] = [grid[i], grid[i + 1], grid[i + 2]];
    const max = Math.max(r, g, b);
    const score = (max - Math.min(r, g, b)) * (max / 255);
    if (score > best) {
      best = score;
      pop = [r, g, b];
    }
  }
  return {
    c: hex(mean[0], mean[1], mean[2]),
    s: hex(strip[0], strip[1], strip[2]),
    p: hex(pop[0], pop[1], pop[2]),
    a: Math.round((width / height) * 1000) / 1000,
  };
};

const leaves = async (id: string) => {
  const buf = await fetchBuffer(
    'https://iiif.archive.org/iiif/3/' + id + '/manifest.json',
  );
  if (!buf) return null;
  const manifest = JSON.parse(buf.toString()) as {
    items: { width: number; height: number }[];
  };
  const first = manifest.items[0];
  return {
    n: manifest.items.length,
    ar: Math.round((first.width / first.height) * 1000) / 1000,
  };
};

const pool = async <T, R>(
  items: T[],
  size: number,
  fn: (t: T) => Promise<R>,
) => {
  const out: R[] = Array.from({ length: items.length });
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
};

const main = async () => {
  const source = process.argv[2];
  if (!source) throw new Error('usage: build-data.ts <runs_norm.json>');
  const all = JSON.parse(await readFile(source, 'utf8')) as Record<
    string,
    Raw[]
  >;

  const runs = [];
  for (const run of RUNS) {
    const raw = all[run.key];
    const byIssue = new Map<string, Raw>();
    for (const item of raw) {
      if (!item._y || !item._m) continue;
      if (item._y < run.range[0] || item._y > run.range[1]) continue;
      if (SKIP.test(item.title)) continue;
      const key = item._y + '-' + item._m;
      const seen = byIssue.get(key);
      const better =
        !seen ||
        (item.imagecount ?? 0) > (seen.imagecount ?? 0) ||
        ((item.imagecount ?? 0) === (seen.imagecount ?? 0) &&
          item.identifier.length < seen.identifier.length);
      if (better) byIssue.set(key, item);
    }
    const picked = [...byIssue.values()].sort(
      (a, b) => a._y! - b._y! || a._m! - b._m!,
    );
    console.log(
      run.name + ': ' + picked.length + ' issues of ' + raw.length + ' items',
    );

    const sampled = await pool(picked, 8, async (item) => {
      const colours = await sample(item.identifier);
      if (!colours) return null;
      const pd = run.key === READER_RUN && item._y! < PUBLIC_DOMAIN_BEFORE;
      const book = pd ? await leaves(item.identifier) : null;
      return {
        id: item.identifier,
        y: item._y!,
        m: item._m!,
        label: MONTHS[item._m! - 1] + ' ' + item._y,
        ...colours,
        ...(book ? { leaves: book.n, pageAspect: book.ar } : {}),
      };
    });
    const issues = sampled.filter((i) => i !== null);
    console.log('  kept ' + issues.length);
    runs.push({
      slug: run.slug,
      name: run.name,
      place: run.place,
      collection: run.collection,
      from: issues[0].y,
      to: issues.at(-1)!.y,
      items: raw.length,
      issues,
    });
  }

  const out = new URL('../../app/lab/back-issues/data/', import.meta.url);
  await mkdir(out, { recursive: true });
  await writeFile(
    new URL('runs.json', out),
    JSON.stringify({
      generated: new Date().toISOString().slice(0, 10),
      publicDomainBefore: PUBLIC_DOMAIN_BEFORE,
      runs,
    }) + '\n',
  );
};

await main();
