import { coverUrl } from '../../lib/cover';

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
type CardIssue = { id: string; y: number; m: number; a: number; c: string };

/** One wall position: `at` is the issue's index in runs.json order, the search index's key. */
export type WallItem = { run: CardRun; issue: CardIssue; at: number };

/**
 * /lab/back-issues/wall.json: run [slug, name] pairs, and per issue in
 * runs.json order [run, id, year, month, aspect, colour, spine colour,
 * spine share].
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
 * grid is one tab stop: only its current cover has tabindex 0.
 */
export const cardHtml = (
  { run, issue }: WallItem,
  load: Load,
  tab = false,
  hidden = false,
) => {
  const a = issue.a >= SANE[0] && issue.a <= SANE[1] ? issue.a : WELL;
  const date = (MONTHS[issue.m - 1] ?? '') + ' ' + issue.y;
  const name = escape(run.name);
  return (
    '<li class="bi-cover"' +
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
    '"><img class="ds-img" src="' +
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
    ' decoding="async" draggable="false" style="background-color:' +
    issue.c +
    '"></a></div><p class="ds-body tabular-nums" aria-hidden="true">' +
    date +
    '</p><p class="ds-body truncate text-(--ds-muted)" aria-hidden="true">' +
    name +
    '</p></li>'
  );
};

/** A year's section around its cards' HTML. */
export const yearHtml = (
  year: number,
  count: number,
  cards: string,
  hidden = false,
) =>
  '<section class="bi-year flex flex-col gap-3"' +
  (hidden ? ' hidden' : '') +
  ' data-y="' +
  year +
  '" style="--n:' +
  count +
  '" aria-labelledby="bi-y' +
  year +
  '"><h2 id="bi-y' +
  year +
  '" class="ds-title tabular-nums">' +
  year +
  '</h2><ul class="bi-grid">' +
  cards +
  '</ul></section>';

/** Items grouped by year, in order. */
export const byYear = (items: WallItem[]) => {
  const years: [number, WallItem[]][] = [];
  for (const item of items) {
    const last = years.at(-1);
    if (last?.[0] === item.issue.y) last[1].push(item);
    else years.push([item.issue.y, [item]]);
  }
  return years;
};

/** Covers the server renders: whole years until this many, enough to fill a desktop screen. */
const FIRST = 40;
/** A phone's first screen loads eagerly (desktop's in-view covers follow at layout); the first two ask for priority. */
const EAGER = 6;
const PRIORITY = 2;

/** How many of the oldest-first items the server renders: whole years, at least FIRST. */
export const firstCount = (items: WallItem[]) => {
  let n = 0;
  for (const [, list] of byYear(items)) {
    if (n >= FIRST) break;
    n += list.length;
  }
  return n;
};

/** How the cover at this wall position loads; only the server's first two ask for priority. */
export const loadFor = (n: number, first: boolean): Load =>
  first && n < PRIORITY ? 'priority' : n < EAGER ? 'eager' : 'lazy';

/** The server's first screen: these items under their year headings. */
export const wallHtml = (items: WallItem[]) => {
  let n = 0;
  return byYear(items)
    .map(([year, list]) =>
      yearHtml(
        year,
        list.length,
        list
          .map((item, i) => cardHtml(item, loadFor(n++, true), i === 0))
          .join(''),
      ),
    )
    .join('');
};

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
  const runs = (params.get('run') ?? '')
    .split(',')
    .filter((slug) => /^[a-z0-9-]+$/.test(slug));
  const decade = /^\d{3}0s$/.test(params.get('decade') ?? '')
    ? params.get('decade')!
    : '';
  if (q) return '#bi-first{display:none}';
  let css = '';
  if (runs.length) {
    const links = runs
      .map((slug) => 'a[href^="/lab/back-issues/' + slug + '/"]')
      .join(',');
    css +=
      '#bi-first li:not(:has(' +
      links +
      ')),#bi-first section:not(:has(' +
      links +
      ')){display:none}';
  }
  if (decade)
    css +=
      '#bi-first section:not([data-y^="' +
      decade.slice(0, 3) +
      '"]){display:none}';
  return css;
};
