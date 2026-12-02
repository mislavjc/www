import { photographyContent } from 'lib/site-content';

import raw from './issue.json';

type Photo = {
  key: string;
  id: string;
  w: number;
  h: number;
  date: string;
  camera: string;
  focal: string;
  aperture: string;
  shutter: string;
  iso: string;
  place: string;
  sample: boolean;
};

export const photos: Photo[] = raw;
export const byKey: Record<string, Photo> = Object.fromEntries(
  photos.map((p) => [p.key, p]),
);
export const landscape = (k: string) => byKey[k].w > byKey[k].h;

const R2 = 'https://r2.photography.mislavjc.com/variants';
const GRID = [320, 480, 640, 800, 960];
const LARGE = [1024, 1280, 1536, 1920];

export const src = (k: string, cssWidth: number) => {
  const id = byKey[k].id;
  const need = cssWidth * 2;
  const large = need > 960;
  const widths = large ? LARGE : GRID;
  const url = (w: number) =>
    `${R2}/${large ? 'large' : 'grid'}/webp/${w}/${id}.webp`;
  const pick = widths.find((w) => w >= need) ?? widths[widths.length - 1];
  return {
    src: url(pick),
    srcSet: widths.map((w) => `${url(w)} ${w}w`).join(', '),
    sizes: `${Math.round(cssWidth)}px`,
  };
};

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const month = (d: string) =>
  `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

export const caption = (k: string) => {
  const p = byKey[k];
  const d = p.date;
  return {
    where: p.place || 'No location',
    when: `${Number(d.slice(8, 10))} ${month(d)}, ${d.slice(11, 16)}`,
    exif: `${p.camera.replace('FUJIFILM ', '')}, ${p.focal.replace('.0 mm', ' mm')}, ${p.aperture}, ${p.shutter}, ISO ${p.iso}`,
  };
};

const dates = photos.map((p) => p.date).toSorted();

export const issue = {
  number: 'Nº 01',
  title: 'Just walking and looking',
  span: `${month(dates[0])} — ${month(dates[dates.length - 1])}`,
  count: photos.length,
};

export const words = {
  intro: photographyContent.intro,
  subjects: photographyContent.subjects,
  favourite: photographyContent.favoriteShot,
  process: photographyContent.process,
  gear: [
    ['Fuji X100VI', '07/24'],
    ['TTArtisan 50mm f/1.2', '11/24'],
    ['Voigtlander 35mm f/1.2', '12/24'],
    ['Sigma 12mm f/1.4', '12/24'],
    ['Fuji X-E5', '11/25'],
  ],
};

export type Face =
  | { t: 'cover' }
  | { t: 'intro' }
  | { t: 'bleed'; k: string }
  | { t: 'framed'; k: string }
  | { t: 'acrossL'; k: string }
  | { t: 'acrossR'; k: string }
  | { t: 'story' }
  | { t: 'contact'; keys: string[]; title: string }
  | { t: 'colophon' };

const fr = (k: string): Face => ({ t: 'framed', k });
const bl = (k: string): Face => ({ t: 'bleed', k });
const ac = (k: string): Face[] => [
  { t: 'acrossL', k },
  { t: 'acrossR', k },
];
const sample = photos
  .filter((p) => p.sample && p.key !== 'fav')
  .map((p) => p.key);

const spreads: Face[][] = [
  [{ t: 'intro' }, bl('p6')],
  [fr('p8'), fr('p63')],
  ac('p34'),
  [fr('p76'), bl('dune')],
  [fr('p127'), fr('japanese')],
  [bl('p122'), fr('p157')],
  [fr('p165'), fr('p179')],
  ac('coastal'),
  [{ t: 'story' }, bl('fav')],
  [
    { t: 'contact', keys: sample, title: 'Archive sample, 12 frames' },
    fr('construction'),
  ],
  ac('p226'),
  [fr('riverside'), fr('crossing')],
  ac('p262'),
  [fr('metro'), bl('cable')],
  [fr('whitehouse'), fr('p290')],
  [fr('p318'), fr('assembly')],
  [fr('winding'), bl('p362')],
  [fr('coffee'), { t: 'colophon' }],
];

export const PAGE_COUNT = spreads.length * 2;

// Book faces: leaf j carries faces 2j (front) and 2j + 1 (back).
export const bookFaces: Face[] = [{ t: 'cover' }, ...spreads.flat()];
if (bookFaces.length % 2) bookFaces.push({ t: 'colophon' });

// Phones read single pages: a landscape across the gutter becomes one framed page.
export const mobileFaces: Face[] = spreads
  .flat()
  .flatMap((f): Face[] =>
    f.t === 'acrossL' ? [fr(f.k)] : f.t === 'acrossR' ? [] : [f],
  );
