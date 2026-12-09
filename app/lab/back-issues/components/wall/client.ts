import { placeholder } from '../../lib/cover';
import { decadeOf, DEFAULT_SORT, type Sort } from '../../lib/filters';
import type { Fact } from '../../lib/search';

import {
  cardHtml,
  FIRST,
  groupHtml,
  groupsOf,
  loadFor,
  ordered,
  WALL_URL,
  wallItems,
  type Group,
  type WallData,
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
  const w = window as Window & { __biWall?: Promise<Response> };
  const early = w.__biWall;
  w.__biWall = undefined;
  const data = (await (
    await (early ?? fetch(WALL_URL, { priority: 'low' } as RequestInit))
  ).json()) as WallData;
  const runs = data.runs.map(([slug, name]) => ({
    slug,
    name,
    issues: [] as {
      id: string;
      y: number;
      m: number;
      a: number;
      c: string;
    }[],
  }));
  const facts: Fact[] = [];
  for (const [r, id, y, m, a, c] of data.issues) {
    runs[r].issues.push({ id, y, m, a, c });
    facts.push({ run: runs[r].slug, y, m });
  }
  const items = wallItems(runs);

  /**
   * Client-built covers get their blur as they near the viewport (the same
   * reach as lazy loading), so only covers about to load decode a ThumbHash;
   * each image then fades in over it.
   */
  const blurs = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const link = entry.target as HTMLElement;
        blurs.unobserve(link);
        const th = hashes.get(link.dataset.biThumb ?? '');
        const img = link.querySelector('img');
        if (th && !img?.hasAttribute('data-in') && !img?.complete)
          link.style.backgroundImage = 'url(' + placeholder(th) + ')';
      }
    },
    { rootMargin: '1500px 0px' },
  );
  /** Covers waiting on the blur list, which loads after the wall so it never holds the wall up. */
  let pending: HTMLElement[] | null = [];
  const hashes = new Map<string, string>();
  const watch = (link: HTMLElement) => {
    if (pending) pending.push(link);
    else blurs.observe(link);
  };
  void fetch(data.blurs, { priority: 'low' } as RequestInit)
    .then((response) => response.json() as Promise<string[]>)
    .then((list) => {
      data.issues.forEach(([, id], i) => {
        if (list[i]) hashes.set(id, list[i]);
      });
      for (const link of pending ?? []) blurs.observe(link);
      pending = null;
    })
    .catch(() => {
      pending = null;
    });
  const wallEl = document.getElementById('bi-wall');
  const fadeIn = (event: Event) => {
    const img = event.target as HTMLElement;
    if (img.hasAttribute?.('data-fade')) img.setAttribute('data-in', '');
  };
  wallEl?.addEventListener('load', fadeIn, true);
  wallEl?.addEventListener('error', fadeIn, true);

  /** The current sort's groups and their sections, by key (a year, or 0 for the mixed wall). */
  let groups = new Map<number, Group>();
  const sections = new Map<number, HTMLElement>();
  /** Built covers by wall position. */
  const covers: HTMLElement[] = [];
  const built = new Set<number>();
  /** Groups whose covers are all in; a year shows only once complete, so the wall grows at its end. */
  const ready = new Set<number>();
  const state = {
    sort: '' as Sort | '',
    matches: null as Set<number> | null,
    filter: { runs: [], decade: '', text: false } as WallFilter,
    queue: [] as { key: number; from: number }[],
    running: false,
    layout: 0,
  };
  const on = (at: number) => !state.matches || state.matches.has(at);

  /** Keep one tab stop per group: the current cover if it's shown, else the first shown. */
  const settleTab = (key: number) => {
    const grid = sections.get(key)?.querySelector('ul');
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
   * once on the way in rather than at every group.
   */
  const describeFirst = () => {
    const stop = [...sections.values()]
      .find((section) => !section.hidden)
      ?.querySelector('a[tabindex="0"]');
    for (const el of document.querySelectorAll('#bi-wall [aria-describedby]'))
      if (el !== stop) el.removeAttribute('aria-describedby');
    stop?.setAttribute('aria-describedby', 'bi-wall-help');
  };

  const groupShown = (key: number) =>
    groups.get(key)!.items.some((item) => on(item.at));

  /**
   * The head script's style holds the wall's height while the shown groups
   * build; let it go once every shown group is in. Its filter rules give way
   * to `hidden` as soon as the client takes over.
   */
  const release = () => {
    const prehide = document.getElementById('bi-prehide');
    if (!prehide) return;
    if (document.getElementById('bi-hint')?.firstChild) {
      prehide.textContent = '#bi-first{display:none}#bi-rest{min-height:100vh}';
      return;
    }
    if (state.queue.some((job) => groupShown(job.key)) || cursor.key !== null)
      prehide.textContent = '#bi-rest,#bi-first{min-height:100vh}';
    else prehide.remove();
  };
  const cursor = { key: null as number | null, i: 0 };

  /**
   * The head script's first-screen hint stands in for the wall until the
   * wall has as many of the filter's covers in, then gives way in one frame,
   * the same covers in the same places.
   */
  const settleHint = () => {
    const hint = document.getElementById('bi-hint');
    if (!hint || hint.hasAttribute('data-done')) return;
    const want = hint.querySelectorAll('li').length;
    if (want && state.sort === DEFAULT_SORT && !ready.has(0)) {
      let n = 0;
      for (const at of built) if (on(at)) n++;
      if (n < want) return;
    }
    hint.setAttribute('data-done', '');
    hint.textContent = '';
    release();
  };

  /** Build the queued groups' covers a few at a time, groups with matches first. */
  const build = () => {
    if (state.running) return;
    state.running = true;
    const layout = state.layout;
    const step = () => {
      if (layout !== state.layout) {
        state.running = false;
        return;
      }
      const t0 = performance.now();
      while (performance.now() - t0 < BUDGET) {
        if (cursor.key === null) {
          const at = state.queue.findIndex((job) => groupShown(job.key));
          const job = state.queue.splice(Math.max(at, 0), 1)[0];
          if (!job) {
            state.running = false;
            release();
            return;
          }
          cursor.key = job.key;
          cursor.i = job.from;
        }
        const key = cursor.key;
        const list = groups.get(key)!.items;
        const grid = sections.get(key)!.querySelector('ul')!;
        const start = cursor.i;
        const end = Math.min(start + BATCH, list.length);
        let html = '';
        for (let k = start; k < end; k++)
          html += cardHtml(
            list[k],
            loadFor(Infinity, false),
            false,
            !on(list[k].at),
            '',
            true,
          );
        grid.insertAdjacentHTML('beforeend', html);
        for (let k = start; k < end; k++) {
          const li = grid.children[k] as HTMLElement;
          covers[list[k].at] = li;
          built.add(list[k].at);
          watch(li.querySelector('a')!);
        }
        cursor.i = end;
        settleHint();
        if (end >= list.length) {
          ready.add(key);
          sections.get(key)!.hidden = !groupShown(key);
          settleTab(key);
          describeFirst();
          cursor.key = null;
          release();
        }
      }
      nextTask(step);
    };
    step();
  };

  /**
   * Lay the wall out in a sort's order. The default sort keeps the server's
   * first screen and fills its group; other sorts hide it and build every
   * group from empty shells.
   */
  const layout = (sort: Sort) => {
    if (sort === state.sort) return;
    state.sort = sort;
    state.layout++;
    state.running = false;
    cursor.key = null;
    sections.clear();
    ready.clear();
    built.clear();
    const list = ordered(items, sort);
    groups = new Map(groupsOf(list, sort).map((g) => [g.key, g]));
    const firstEl = document.getElementById('bi-first')!;
    const rest = document.getElementById('bi-rest')!;
    rest.textContent = '';
    if (sort === DEFAULT_SORT) {
      firstEl.style.display = '';
      const section = firstEl.querySelector<HTMLElement>('section')!;
      const grid = section.querySelector('ul')!;
      while (grid.children.length > FIRST) grid.lastElementChild!.remove();
      list.slice(0, FIRST).forEach((item, i) => {
        covers[item.at] = grid.children[i] as HTMLElement;
        built.add(item.at);
        const link = covers[item.at].querySelector('a')!;
        if (!link.style.backgroundImage) watch(link);
      });
      sections.set(0, section);
      ready.add(0);
      state.queue = [{ key: 0, from: FIRST }];
    } else {
      firstEl.style.display = 'none';
      rest.innerHTML = [...groups.values()]
        .map((g) => groupHtml(g.key, g.items.length, '', true))
        .join('');
      for (const section of rest.querySelectorAll<HTMLElement>('section'))
        sections.set(Number(section.dataset.g), section);
      state.queue = [...groups.keys()].map((key) => ({ key, from: 0 }));
    }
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
  const show = (matches: Set<number>, filter: WallFilter, sort: Sort) => {
    layout(sort);
    state.matches = matches.size === items.length ? null : matches;
    state.filter = filter;
    for (const at of built) {
      const el = covers[at];
      const off = !on(at);
      if (el.hidden !== off) el.hidden = off;
    }
    for (const [key, section] of sections) {
      const off = !ready.has(key) || !groupShown(key);
      if (section.hidden !== off) section.hidden = off;
      if (!off) settleTab(key);
    }
    dim();
    describeFirst();
    if (state.queue.length) build();
    settleHint();
    release();
  };

  /** Whether this client's wall is still the page's. */
  const alive = () => !wallEl || wallEl.isConnected;

  return { facts, drawStrips, show, describeFirst, alive };
};

export type Wall = Awaited<ReturnType<typeof loadWall>>;
