import { decadeOf } from '../../lib/filters';
import type { Fact } from '../../lib/search';

import {
  cardHtml,
  firstCount,
  loadFor,
  WALL_URL,
  wallItems,
  yearHtml,
  type WallData,
  type WallItem,
} from './cards';

/** Longest a build task runs, in milliseconds, before it yields: well under a long task on a slow phone. */
const BUDGET = 6;
/** Covers parsed per insert; the budget is checked between inserts. */
const BATCH = 8;

const nextTask = (fn: () => void) => {
  const s = (
    globalThis as { scheduler?: { postTask?: (f: () => void) => void } }
  ).scheduler;
  if (s?.postTask) s.postTask(fn);
  else setTimeout(fn, 0);
};

/** What the wall is filtered by, for the spine dimming's cheapest form. */
export type WallFilter = { runs: string[]; decade: string; text: boolean };

/**
 * The wall's client half, from wall.json (which the page preloads): the
 * filter's facts, the shelf strips, and every cover the server didn't send.
 * Each cover is built once; filtering flips `hidden` on covers and years.
 */
export const loadWall = async () => {
  const data = (await (
    await fetch(WALL_URL, { priority: 'low' } as RequestInit)
  ).json()) as WallData;
  const runs = data.runs.map(([slug, name]) => ({
    slug,
    name,
    issues: [] as { id: string; y: number; m: number; a: number; c: string }[],
  }));
  const facts: Fact[] = [];
  for (const [r, id, y, m, a, c] of data.issues) {
    runs[r].issues.push({ id, y, m, a, c });
    facts.push({ run: runs[r].slug, y, m });
  }
  const items = wallItems(runs);
  const first = firstCount(items);
  const years = new Map<number, WallItem[]>();
  for (const item of items) {
    const list = years.get(item.issue.y) ?? [];
    list.push(item);
    years.set(item.issue.y, list);
  }

  /** Built covers and year sections, by wall position and year. */
  const covers: HTMLElement[] = [];
  const sections = new Map<number, HTMLElement>();
  const built = new Set<number>();
  /** Years whose covers are all in; a year shows only once complete, so the wall grows at its end. */
  const ready = new Set<number>();
  const state = {
    matches: null as Set<number> | null,
    filter: { runs: [], decade: '', text: false } as WallFilter,
    queue: [] as number[],
    running: false,
  };
  const on = (at: number) => !state.matches || state.matches.has(at);

  /** Keep one tab stop per year: the current cover if it's shown, else the first shown. */
  const settleTab = (year: number) => {
    const grid = sections.get(year)?.querySelector('ul');
    if (!grid) return;
    const links = grid.querySelectorAll<HTMLAnchorElement>('a[data-bi-thumb]');
    let current: HTMLAnchorElement | null = null;
    let firstShown: HTMLAnchorElement | null = null;
    for (const link of links) {
      const shown = !link.closest('li')!.hidden;
      if (shown && !firstShown) firstShown = link;
      if (link.tabIndex === 0) {
        if (shown && !current) current = link;
        else link.tabIndex = -1;
      }
    }
    if (!current && firstShown) firstShown.tabIndex = 0;
  };

  /**
   * The arrow-key hint, on the wall's first tab stop only, so it is read
   * once on the way in rather than at every year.
   */
  const describeFirst = () => {
    const stop = [...sections.values()]
      .find((section) => !section.hidden)
      ?.querySelector('a[tabindex="0"]');
    for (const el of document.querySelectorAll('#bi-wall [aria-describedby]'))
      if (el !== stop) el.removeAttribute('aria-describedby');
    stop?.setAttribute('aria-describedby', 'bi-wall-help');
  };

  const yearShown = (year: number) =>
    years.get(year)!.some((item) => on(item.at));

  /**
   * The head script's style holds the wall's height while the shown years
   * build; let it go once every shown year is in. Its filter rules give way
   * to `hidden` as soon as the client takes over.
   */
  const release = () => {
    const prehide = document.getElementById('bi-prehide');
    if (!prehide) return;
    if (state.queue.some((y) => yearShown(y)) || (state.running && cursor.year))
      prehide.textContent = '#bi-rest{min-height:100vh}';
    else prehide.remove();
  };
  const cursor = { year: 0, i: 0 };

  /** Build the queued years' covers a few at a time, years with matches first. */
  const build = () => {
    if (state.running) return;
    state.running = true;
    const step = () => {
      const t0 = performance.now();
      while (performance.now() - t0 < BUDGET) {
        if (!cursor.year) {
          const at = state.queue.findIndex((y) => yearShown(y));
          const year = state.queue.splice(Math.max(at, 0), 1)[0];
          if (year === undefined) {
            state.running = false;
            release();
            return;
          }
          cursor.year = year;
          cursor.i = 0;
        }
        const list = years.get(cursor.year)!;
        const grid = sections.get(cursor.year)!.querySelector('ul')!;
        const start = cursor.i;
        const end = Math.min(start + BATCH, list.length);
        let html = '';
        for (let k = start; k < end; k++)
          html += cardHtml(
            list[k],
            loadFor(Infinity, false),
            false,
            !on(list[k].at),
          );
        grid.insertAdjacentHTML('beforeend', html);
        for (let k = start; k < end; k++) {
          covers[list[k].at] = grid.children[k] as HTMLElement;
          built.add(list[k].at);
        }
        cursor.i = end;
        if (end >= list.length) {
          ready.add(cursor.year);
          sections.get(cursor.year)!.hidden = !yearShown(cursor.year);
          settleTab(cursor.year);
          cursor.year = 0;
          release();
        }
      }
      nextTask(step);
    };
    step();
  };

  /** Take over the server's first screen and lay out empty years for the rest. */
  const mount = () => {
    const firstLis = document.querySelectorAll<HTMLElement>('#bi-first li');
    items.slice(0, first).forEach((item, i) => {
      covers[item.at] = firstLis[i];
      built.add(item.at);
    });
    for (const section of document.querySelectorAll<HTMLElement>(
      '#bi-first section',
    )) {
      sections.set(Number(section.dataset.y), section);
      ready.add(Number(section.dataset.y));
    }
    const rest = document.getElementById('bi-rest')!;
    const later = [...years.keys()].filter((y) => !sections.has(y));
    rest.innerHTML = later
      .map((y) => yearHtml(y, years.get(y)!.length, '', true))
      .join('');
    for (const section of rest.querySelectorAll<HTMLElement>('section'))
      sections.set(Number(section.dataset.y), section);
    state.queue = later;
  };

  const spines: Element[] = [];
  const strips = new Map<string, SVGElement>();
  const decadeGroups: Element[] = [];

  /** Each run's spines into its shelf strip, grouped by decade, one rect per issue keyed by wall position. A run per task. */
  const drawStrips = () => {
    const html = new Map<string, string>();
    const last = new Map<string, { x: number; decade: string }>();
    data.issues.forEach(([r, , y, , , , spine, share], at) => {
      const slug = runs[r].slug;
      const prev = last.get(slug);
      const decade = decadeOf(y);
      let out = html.get(slug) ?? '';
      if (prev?.decade !== decade)
        out += (prev ? '</g>' : '') + '<g data-d="' + decade + '">';
      const x = prev ? prev.x + 1 : 0;
      last.set(slug, { x, decade });
      out +=
        '<rect data-s="' +
        at +
        '" x="' +
        x +
        '" y="' +
        (1 - share) +
        '" width="1.06" height="' +
        share +
        '" fill="' +
        spine +
        '"/>';
      html.set(slug, out);
    });
    const queue = [...html];
    const next = () => {
      const entry = queue.shift();
      if (!entry) return dim();
      const svg = document.querySelector<SVGElement>(
        '[data-strip="' + entry[0] + '"]',
      );
      if (svg) {
        svg.innerHTML = entry[1] + '</g>';
        strips.set(entry[0], svg);
        for (const g of svg.children) {
          decadeGroups.push(g);
          for (const rect of g.children)
            spines[Number(rect.getAttribute('data-s'))] = rect;
        }
      }
      nextTask(next);
    };
    next();
  };

  const flip = (el: Element, off: boolean) => {
    if (el.hasAttribute('data-off') !== off)
      el.toggleAttribute('data-off', off);
  };

  /**
   * Dim the spines that don't match. Runs and decades dim whole strips and
   * decade groups, a handful of attributes; only text search marks rects.
   */
  const dim = () => {
    const { matches, filter } = state;
    const perRect = Boolean(matches) && filter.text;
    for (const [slug, svg] of strips)
      flip(
        svg,
        !perRect && filter.runs.length > 0 && !filter.runs.includes(slug),
      );
    for (const g of decadeGroups) {
      const run = (g.parentElement as Element).getAttribute('data-strip')!;
      const runOff = filter.runs.length > 0 && !filter.runs.includes(run);
      flip(
        g,
        !perRect &&
          !runOff &&
          Boolean(filter.decade) &&
          g.getAttribute('data-d') !== filter.decade,
      );
    }
    spines.forEach((rect, i) => flip(rect, perRect && !matches!.has(i)));
  };

  /** Show the matching covers and their years; dim the rest of the spines. */
  const show = (matches: Set<number>, filter: WallFilter) => {
    state.matches = matches.size === items.length ? null : matches;
    state.filter = filter;
    for (const at of built) {
      const el = covers[at];
      const off = !on(at);
      if (el.hidden !== off) el.hidden = off;
    }
    for (const [year, section] of sections) {
      const off = !ready.has(year) || !yearShown(year);
      if (section.hidden !== off) section.hidden = off;
      if (!off) settleTab(year);
    }
    dim();
    describeFirst();
    if (state.queue.length) build();
    release();
  };

  return { facts, mount, drawStrips, show, describeFirst };
};

export type Wall = Awaited<ReturnType<typeof loadWall>>;
