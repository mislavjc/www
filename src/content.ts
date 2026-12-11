export type ProjectId = 'stamped' | 'doseg' | 'constellator' | 'photography' | 'cadro' | 'acj' | 'logokod';

export type Kind = 'site' | 'object' | 'job' | 'social' | 'mail';
export type ObjectId = 'passport' | 'globe' | 'artists' | 'photos' | 'tickets' | 'receipt';

export type Item = {
  id: string;
  word: string;
  kind: Kind;
  href: string;
  title: string;
  extract?: string;
  meta?: string;
  thumb?: string;
  thumbs?: string[];
  side?: string;
  sideBg?: string;
  before?: string;
  after?: string;
  project?: ProjectId;
  object?: ObjectId;
  caption?: string;
};

const site = (id: ProjectId, word: string, url: string, extract: string, meta: string): Item => ({
  id,
  word,
  kind: 'site',
  href: url,
  title: word,
  extract,
  meta,
  thumb: '/shots/' + (id === 'constellator' ? 'constellator-card' : id) + '.jpg',
  project: id,
});

export const items: Item[] = [
  {
    id: 'preview',
    word: 'Preview.io',
    kind: 'job',
    href: 'https://preview.io',
    title: 'Preview.io',
    extract: 'Founding Engineer, since 2025. Where I work now.',
    meta: 'Before: Steel, Rubric Labs, CoreLine, Glassnode / Accointing',
  },
  {
    id: 'before',
    word: 'before that',
    kind: 'job',
    href: 'https://www.linkedin.com/in/mislavjc',
    title: 'Before that',
    extract:
      'Founding Applied AI Engineer at Steel, Applied AI Engineer at Rubric Labs, Frontend Engineer at CoreLine and Glassnode / Accointing.',
    meta: '2021–2025',
  },
  {
    id: 'steel',
    word: 'Steel',
    kind: 'job',
    href: 'https://steel.dev',
    title: 'Steel',
    extract: 'Founding Applied AI Engineer.',
    meta: '2025',
  },
  {
    id: 'rubric',
    word: 'Rubric Labs',
    kind: 'job',
    href: 'https://rubriclabs.com',
    title: 'Rubric Labs',
    extract: 'Applied AI Engineer.',
    meta: '2024–25',
  },
  {
    id: 'coreline',
    word: 'CoreLine',
    kind: 'job',
    href: 'https://coreline.agency',
    title: 'CoreLine',
    extract: 'Frontend Engineer, first in 2021 and again in 2024.',
    meta: '2021 · 2024',
  },
  {
    id: 'glassnode',
    word: 'Glassnode',
    kind: 'job',
    href: 'https://glassnode.com',
    title: 'Glassnode / Accointing',
    extract: 'Frontend Engineer.',
    meta: '2021–23',
  },

  site(
    'photography',
    'Photography',
    'https://photography.mislavjc.com',
    'My personal photography portfolio.',
    '2025 · photos, design and code · Next.js, Cloudflare R2, Effect',
  ),
  site(
    'doseg',
    'Doseg',
    'https://doseg.hr',
    'A map of how far Zagreb’s public transport gets you. Type an address and see where trams, buses, trains and bikes take you in 30 minutes.',
    '2026 · solo, design and code · Next.js, Rust, OpenTripPlanner, MapLibre',
  ),
  site(
    'stamped',
    'stamped.today',
    'https://stamped.today',
    'Collect stamps of your favorite artists, with their monthly listener count frozen in time.',
    '2025 · solo, design and code · Next.js, Spotify, Cloudflare',
  ),
  site(
    'logokod',
    'Logokod',
    'https://logokod.hr',
    'Redesign and rebuild of the website for Logokod, a Zagreb industrial coding, marking and labelling company.',
    '2026 · client work, design and code · Astro, Cloudflare Workers + R2 · Lighthouse 100 · 190+ pages',
  ),
  site(
    'acj',
    'ACJ AIMS',
    'https://www.acj-aims.hr',
    'Site for a consultancy that writes business plans and helps companies find funding.',
    '2024 · client work, design and code · Next.js, Prismic',
  ),
  site(
    'constellator',
    'Constellator',
    'https://github.com/mislavjc/constellator',
    'A CLI that turns your GitHub stars into a clean, categorized Awesome list, sorted by AI in four passes.',
    '2025 · solo · TypeScript, Ink, Effect, AI SDK',
  ),
  site(
    'cadro',
    'Cadro',
    'https://cadro.us',
    'Add clean borders to images, with precise controls and a live preview.',
    '2025 · solo, design and code · Next.js, React, Tailwind CSS',
  ),

  {
    id: 'passport',
    word: 'passport',
    kind: 'object',
    object: 'passport',
    href: '/passport',
    title: 'Passport',
    before: 'a ',
    after: ' with 54 countries',
    extract: 'Every country I’ve been to, stamped into a passport. Open it on the table and turn the pages.',
    meta: '54 countries · 5 continents',
    side: '/passport/cover.svg',
    sideBg: '#F2EFE9',
    caption: 'Passport, 54 countries',
  },
  {
    id: 'globe',
    word: 'globe',
    kind: 'object',
    object: 'globe',
    href: '/globe',
    title: 'Globe',
    before: 'a ',
    after: ' across 5 continents',
    extract: 'The same 54 countries on an ASCII globe. Drag it to turn it.',
    meta: '54 countries · 5 continents',
    side: '/globe/fallback-ascii-mono.jpg',
    sideBg: '#FAFAF9',
    caption: 'Globe, 5 continents. Drag to turn it.',
  },
  {
    id: 'artists',
    word: 'top artists',
    kind: 'object',
    object: 'artists',
    href: '/top-artists',
    title: 'Top artists',
    before: 'my all-time ',
    after: '',
    extract: 'My most-played albums on Spotify, all time, standing on a wall shelf. Click one to pull it closer.',
    meta: 'Bladee, fakemink, Jane Remover and more',
    side: '/records/01.webp',
    sideBg: '#6E655C',
    caption: 'Top artists, on the shelf',
  },
  {
    id: 'photos',
    word: '3,262 photographs',
    kind: 'object',
    object: 'photos',
    href: '/photographs',
    title: 'Photographs',
    caption:
      new URLSearchParams(location.search).get('photos') === 'wall'
        ? 'Photographs, all 3,262'
        : 'Photographs, a selection',
    meta: '3,262 photographs · 16 Oct 2024 – 11 Apr 2026',
    thumbs: ['/photo/t1.jpg', '/photo/t2.jpg', '/photo/t3.jpg'],
  },
  {
    id: 'tickets',
    word: '19 ticket stubs',
    kind: 'object',
    object: 'tickets',
    href: '/shows',
    title: 'Shows',
    before: '',
    after: '',
    extract: 'Stubs from the shows I went to, kept flat on the table.',
    meta: '19 shows · Xiu Xiu, Röyksopp, Snow Strippers',
    side: '/objects/ticket2.webp',
    sideBg: '#E2D5BF',
    caption: 'Shows, 19 ticket stubs',
  },
  {
    id: 'receipt',
    word: 'receipt for my gear',
    kind: 'object',
    object: 'receipt',
    href: '/gear',
    title: 'The gear',
    before: 'a ',
    after: '',
    extract: 'Everything I shoot with, printed as a receipt issued to myself.',
    meta: '5 items · 2 cameras, 3 lenses',
    side: '/objects/receipt.webp',
    sideBg: '#ECE9E3',
    caption: 'The gear, 5 items on one receipt',
  },

  {
    id: 'mail',
    word: 'm@mislavjc.com',
    kind: 'mail',
    href: 'mailto:m@mislavjc.com',
    title: 'm@mislavjc.com',
    meta: 'Write to me. I read everything.',
  },
  {
    id: 'github',
    word: 'GitHub',
    kind: 'social',
    href: 'https://github.com/mislavjc',
    title: 'GitHub · @mislavjc',
    meta: 'github.com/mislavjc',
  },
  {
    id: 'linkedin',
    word: 'LinkedIn',
    kind: 'social',
    href: 'https://www.linkedin.com/in/mislavjc',
    title: 'LinkedIn · mislavjc',
    meta: 'linkedin.com/in/mislavjc',
  },
  {
    id: 'x',
    word: 'X',
    kind: 'social',
    href: 'https://x.com/mislavjc',
    title: 'X · @mislavjc',
    meta: 'x.com/mislavjc',
  },
  {
    id: 'instagram',
    word: 'Instagram',
    kind: 'social',
    href: 'https://instagram.com/mislavjc',
    title: 'Instagram · @mislavjc',
    meta: 'instagram.com/mislavjc',
  },
];

export const byId = Object.fromEntries(items.map((i) => [i.id, i])) as Record<string, Item>;
export const sites = items.filter((i) => i.kind === 'site');
export const objects = items.filter((i) => i.kind === 'object');
// the one order of the places past the desk: the shelf first (it's in the room), then the things on the table in the
// sentence's order. The places bar and the caption's "object N of 6" both read it.
export const objectOrder = [
  ...objects.filter((o) => o.object === 'artists'),
  ...objects.filter((o) => o.object !== 'artists'),
];
export const jobs = items.filter((i) => i.kind === 'job');
export const socials = items.filter((i) => i.kind === 'social');

export type Run = string | { ref: string; before?: string; after?: string };
const list = (xs: Item[], clause = false): Run[] =>
  xs.flatMap((x, i) => {
    const sep = i === 0 ? '' : i === xs.length - 1 ? ' and ' : ', ';
    const runs: Run[] = [];
    if (sep) runs.push(sep);
    if (clause && x.before) runs.push(x.before);
    runs.push({ ref: x.id });
    if (clause && x.after) runs.push(x.after);
    return runs;
  });

export const paragraphs: Run[][] = [
  [
    'I’m Mislav Jovanic, a software engineer in Zagreb, currently founding engineer at ',
    { ref: jobs[0].id },
    '. Before that: ',
    ...list(jobs.slice(1)),
    '.',
  ],
  ['I made ', ...list(sites), '. They open in the browser below.'],
  ['I also keep things: ', ...list(objects, true), '. They go on the table.'],
  ['Write to ', { ref: 'mail' }, ', or find me on ', ...list(socials), '.'],
];

export const slug = (it: Item) => (it.kind === 'site' ? it.id : it.href.replace('/', ''));
