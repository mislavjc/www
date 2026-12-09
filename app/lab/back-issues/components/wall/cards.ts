import { coverUrl } from '../../lib/cover';
import type { Sort } from '../../lib/filters';

/** Width over height of the well a cover sits in. */
const WELL = 3 / 4;
/** Aspects outside this are bad metadata (a missing cover); they get the plain well. */
const SANE = [0.5, 1.6] as const;
/**
 * Rendered cover width per grid, gutters and gaps included: 3 columns on
 * phones, 5 from 640px (gutter 48px from 768px), 8 from 1024px. A 1.75x
 * phone lands on 256w, a 1x desktop on 192w.
 */
const SIZES =
  '(min-width: 1024px) calc((100vw - 208px) / 8), (min-width: 768px) calc((100vw - 144px) / 5), (min-width: 640px) calc((100vw - 96px) / 5), calc((100vw - 72px) / 3)';
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

type CardRun = { slug: string; name: string };
type CardIssue = {
  id: string;
  y: number;
  m: number;
  a: number;
  c: string;
  th?: string;
};

/** One wall position: `at` is the issue's index in runs.json order, the search index's key. */
export type WallItem = { run: CardRun; issue: CardIssue; at: number };

/**
 * /lab/back-issues/wall.json: run [slug, name] pairs, and per issue in
 * runs.json order [run, id, year, month, aspect, colour, spine colour,
 * spine share, ThumbHash].
 */
export type WallData = {
  runs: (readonly [slug: string, name: string])[];
  issues: (readonly [
    run: number,
    id: string,
    y: number,
    m: number,
    a: number,
    c: string,
    spine: string,
    share: number,
  ])[];
};

export const WALL_URL = '/lab/back-issues/wall.json';
/** Every cover's ThumbHash in wall.json's issue order, fetched after it. */
export const BLURS_URL = '/lab/back-issues/blurs.json';

/** Every issue, oldest first; ties keep the shelf's run order. */
export const wallItems = (
  runs: (CardRun & { issues: CardIssue[] })[],
): WallItem[] => {
  let at = 0;
  return runs
    .flatMap((run) => run.issues.map((issue) => ({ run, issue, at: at++ })))
    .sort(
      (a, b) => a.issue.y - b.issue.y || a.issue.m - b.issue.m || a.at - b.at,
    );
};

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!,
  );

export type Load = 'priority' | 'eager' | 'lazy';

/**
 * One cover as HTML, shared by the server's first screen and the client's
 * rest. The link carries data-bi-thumb so the Morph flies from it; the
 * captions are for the eye, the image's alt names the link. Each year's
 * grid is one tab stop: only its current cover has tabindex 0. The link's
 * background is the cover's colour and, when given, its blur; a client-built
 * cover (`fade`) fades in over it once loaded.
 */
export const cardHtml = (
  { run, issue }: WallItem,
  load: Load,
  tab = false,
  hidden = false,
  blur = '',
  fade = false,
) => {
  const a = issue.a >= SANE[0] && issue.a <= SANE[1] ? issue.a : WELL;
  const date = (MONTHS[issue.m - 1] ?? '') + ' ' + issue.y;
  const name = escape(run.name);
  return (
    '<li class="bi-cover" data-d="' +
    Math.floor(issue.y / 10) +
    '0s"' +
    (hidden ? ' hidden' : '') +
    '><div class="bi-well"><a class="bi-thumb" tabindex="' +
    (tab ? 0 : -1) +
    '" href="/lab/back-issues/' +
    run.slug +
    '/' +
    encodeURIComponent(issue.id) +
    '" data-bi-thumb="' +
    escape(issue.id) +
    '" style="aspect-ratio:' +
    a +
    (a < WELL ? ';height:100%' : ';width:100%') +
    ';background-color:' +
    issue.c +
    (blur ? ';background-image:url(' + blur + ')' : '') +
    '"><img class="ds-img"' +
    (fade ? ' data-fade' : '') +
    ' src="' +
    coverUrl(issue.id, 192) +
    '" srcset="' +
    coverUrl(issue.id, 192) +
    ' 192w, ' +
    coverUrl(issue.id, 256) +
    ' 256w, ' +
    coverUrl(issue.id, 384) +
    ' 384w" sizes="' +
    SIZES +
    '" alt="' +
    name +
    ', ' +
    date +
    '" loading="' +
    (load === 'lazy' ? 'lazy' : 'eager') +
    '"' +
    (load === 'priority' ? ' fetchpriority="high"' : '') +
    ' decoding="async" draggable="false"></a></div><p class="ds-body tabular-nums" aria-hidden="true">' +
    date +
    '</p><p class="ds-body truncate text-(--ds-muted)" aria-hidden="true">' +
    name +
    '</p></li>'
  );
};

/** 0..n-1 in an order that keeps spreading out: bit-reversed, so 0, n/2, n/4, 3n/4… */
const spread = (n: number) => {
  const bits = Math.max(1, Math.ceil(Math.log2(Math.max(n, 2))));
  const out: number[] = [];
  for (let k = 0; k < 1 << bits; k++) {
    let r = 0;
    for (let b = 0; b < bits; b++) r |= ((k >> b) & 1) << (bits - 1 - b);
    if (r < n) out.push(r);
  }
  return out;
};

/**
 * The mixed order: the six magazines interleaved in proportion to their
 * size, and each magazine's issues taken in an order that spreads them over
 * its years, so neighbours differ in both title and era.
 */
const mixed = (items: WallItem[]) => {
  const byRun = new Map<string, WallItem[]>();
  for (const item of items) {
    const list = byRun.get(item.run.slug) ?? [];
    list.push(item);
    byRun.set(item.run.slug, list);
  }
  const lanes = [...byRun.values()].map((list) => ({
    list: spread(list.length).map((i) => list[i]),
    taken: 0,
  }));
  const out: WallItem[] = [];
  while (out.length < items.length) {
    let best = lanes[0];
    let score = Infinity;
    for (const lane of lanes) {
      if (lane.taken >= lane.list.length) continue;
      const next = (lane.taken + 0.5) / lane.list.length;
      if (next < score) {
        score = next;
        best = lane;
      }
    }
    out.push(best.list[best.taken++]);
  }
  return out;
};

/** Items (oldest first, from wallItems) in a sort's order. */
export const ordered = (items: WallItem[], sort: Sort) =>
  sort === 'mixed'
    ? mixed(items)
    : sort === 'newest'
      ? items.toSorted(
          (a, b) =>
            b.issue.y - a.issue.y || b.issue.m - a.issue.m || a.at - b.at,
        )
      : items;

/** A run of the wall under one heading: a year, or the whole mixed wall (key 0, no heading). */
export type Group = { key: number; items: WallItem[] };

export const groupsOf = (list: WallItem[], sort: Sort): Group[] => {
  if (sort === 'mixed') return [{ key: 0, items: list }];
  const groups: Group[] = [];
  for (const item of list) {
    const last = groups.at(-1);
    if (last?.key === item.issue.y) last.items.push(item);
    else groups.push({ key: item.issue.y, items: [item] });
  }
  return groups;
};

/** A group's section around its cards' HTML: a year under its heading, or the mixed wall bare. */
export const groupHtml = (
  key: number,
  count: number,
  cards: string,
  hidden = false,
) =>
  '<section class="' +
  (key ? 'bi-year' : 'bi-mix') +
  ' flex flex-col gap-3"' +
  (hidden ? ' hidden' : '') +
  ' data-g="' +
  key +
  '" style="--n:' +
  count +
  '"' +
  (key
    ? ' aria-labelledby="bi-y' +
      key +
      '"><h2 id="bi-y' +
      key +
      '" class="ds-title tabular-nums">' +
      key +
      '</h2>'
    : '>') +
  '<ul class="bi-grid">' +
  cards +
  '</ul></section>';

/** Covers the server renders, in the default order: two desktop screens, a multiple of 3 and 8. */
export const FIRST = 48;
/** A phone's first screen loads eagerly (desktop's in-view covers follow at layout); the first two ask for priority. */
/** Server covers with an inline blur: three rows at desktop width, past any first screen. */
export const BLURRED = 24;
const EAGER = 6;
const PRIORITY = 2;

/** How the cover at this wall position loads; only the server's first two ask for priority. */
export const loadFor = (n: number, first: boolean): Load =>
  first && n < PRIORITY ? 'priority' : n < EAGER ? 'eager' : 'lazy';

/**
 * The server's first screen: the default order's first covers, in the group
 * the client keeps filling, each over its blur (`blurs`, by issue id). Only
 * the first two load eagerly: a filtered URL hides these covers, and a
 * hidden lazy image never downloads.
 */
export const wallHtml = (
  list: WallItem[],
  total: number,
  blurs: Map<string, string>,
) =>
  groupHtml(
    0,
    total,
    list
      .slice(0, FIRST)
      .map((item, i) =>
        cardHtml(
          item,
          i < PRIORITY ? 'priority' : 'lazy',
          i === 0,
          false,
          blurs.get(item.issue.id),
        ),
      )
      .join(''),
  );

/** Covers in a filter's first-screen hint (first/[key]). */
export const HINT = 8;
export const HINT_URL = '/lab/back-issues/first/';

/** A hint's first row on a phone asks for priority; the rest load as they show. */
const HINT_PRIORITY = 3;

/** A hint's cards: the first screen of a filter. */
export const hintCards = (list: WallItem[], blurs: Map<string, string>) =>
  list
    .map((item, i) =>
      cardHtml(
        item,
        i < HINT_PRIORITY ? 'priority' : 'lazy',
        i === 0,
        false,
        blurs.get(item.issue.id),
      ),
    )
    .join('');

/**
 * CSS that narrows the server's first screen to a URL's filter, so a
 * filtered page shows its oldest matches straight from the HTML: covers of
 * other runs and years of other decades hide. Text search can't be matched
 * in CSS, so it hides the whole first screen. Self-contained, because the
 * page also inlines it as a head script that runs before the covers parse.
 */
export const firstCss = (search: string) => {
  const params = new URLSearchParams(search);
  const q = (params.get('q') ?? '').trim();
  const sort = params.get('sort');
  const runs = (params.get('run') ?? '')
    .split(',')
    .filter((slug) => /^[a-z0-9-]+$/.test(slug));
  const decade = /^\d{3}0s$/.test(params.get('decade') ?? '')
    ? params.get('decade')!
    : '';
  if (q || (sort && sort !== 'mixed')) return '#bi-first{display:none}';
  let match = '';
  if (runs.length)
    match +=
      ':is(' +
      runs
        .map((slug) => ':has(a[href^="/lab/back-issues/' + slug + '/"])')
        .join(',') +
      ')';
  if (decade) match += '[data-d="' + decade + '"]';
  if (!match) return '';
  return (
    '#bi-first li:not(' +
    match +
    '),#bi-first section:not(:has(li' +
    match +
    ')){display:none}'
  );
};
