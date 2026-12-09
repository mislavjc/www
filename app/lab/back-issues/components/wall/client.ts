import type { Fact } from '../../lib/search';

import {
  cardHtml,
  firstCount,
  firstCss,
  loadFor,
  WALL_URL,
  wallItems,
  yearHtml,
  type WallData,
} from './cards';

/** Longest a render task runs, in milliseconds, before it yields: well under a long task on a slow phone. */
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

/**
 * The wall's client half, from wall.json (which the page preloads): the
 * filter's facts, the shelf strips, and the renderer for the covers the
 * server didn't send.
 */
export const loadWall = async () => {
  const data = (await (await fetch(WALL_URL)).json()) as WallData;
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
  const firstStyle = () => {
    let el = document.getElementById('bi-first-filter');
    if (!el) {
      el = document.createElement('style');
      el.id = 'bi-first-filter';
      document.head.append(el);
    }
    return el;
  };
  const first = firstCount(items);
  const spines: Element[] = [];
  const job = { id: 0, key: '' };
  let matched: Set<number> | null = null;
  const dim = () => {
    if (!matched) return;
    const on = matched;
    spines.forEach((rect, i) => {
      const off = !on.has(i);
      if (rect.hasAttribute('data-off') !== off)
        rect.toggleAttribute('data-off', off);
    });
  };

  /** Each run's spines into its shelf strip, one rect per issue keyed by wall position, a run per task. */
  const drawStrips = () => {
    const html = new Map<string, string[]>();
    data.issues.forEach(([r, , , , , , spine, share], at) => {
      const slug = runs[r].slug;
      const list = html.get(slug) ?? [];
      list.push(
        '<rect data-s="' +
          at +
          '" x="' +
          list.length +
          '" y="' +
          (1 - share) +
          '" width="1.06" height="' +
          share +
          '" fill="' +
          spine +
          '"/>',
      );
      html.set(slug, list);
    });
    const queue = [...html];
    const next = () => {
      const entry = queue.shift();
      if (!entry) return dim();
      const svg = document.querySelector('[data-strip="' + entry[0] + '"]');
      if (svg) {
        svg.innerHTML = entry[1].join('');
        for (const rect of svg.children)
          spines[Number(rect.getAttribute('data-s'))] = rect;
      }
      nextTask(next);
    };
    next();
  };

  /**
   * Put the matching covers on the wall and dim the other spines.
   * Unfiltered, the server's first screen stays and the rest of the years
   * follow it; filtered, the first screen hides and only the matches
   * render. Cards go in a few at a time in short tasks, the first right
   * away so a filter shows at once.
   */
  const show = (matches: Set<number>, search: string) => {
    const all = matches.size === items.length;
    const css = all ? '' : firstCss(search);
    const keepFirst = all || !css.startsWith('#bi-first{');
    matched = matches;
    dim();
    const key = all ? 'all' : css + [...matches].join(',');
    if (key === job.key) return;
    job.key = key;
    const id = ++job.id;
    const rest = document.getElementById('bi-rest');
    if (!rest) return;
    firstStyle().textContent = css;
    document.getElementById('bi-prehide')?.remove();
    rest.textContent = '';
    const shown = keepFirst
      ? items.slice(0, first).filter((i) => matches.has(i.at)).length
      : 0;
    const list = (keepFirst ? items.slice(first) : items).filter((i) =>
      matches.has(i.at),
    );
    const counts = new Map<number, number>();
    for (const { issue } of list)
      counts.set(issue.y, (counts.get(issue.y) ?? 0) + 1);
    const state = {
      at: 0,
      n: shown,
      year: 0,
      grid: null as Element | null,
    };
    const step = () => {
      if (id !== job.id) return;
      const t0 = performance.now();
      while (state.at < list.length && performance.now() - t0 < BUDGET) {
        const y = list[state.at].issue.y;
        if (y !== state.year || !state.grid) {
          rest.insertAdjacentHTML('beforeend', yearHtml(y, counts.get(y)!, ''));
          state.year = y;
          state.grid = rest.lastElementChild!.querySelector('ul');
        }
        const end = Math.min(state.at + BATCH, list.length);
        let html = '';
        while (state.at < end && list[state.at].issue.y === y)
          html += cardHtml(list[state.at++], loadFor(state.n++, false));
        state.grid!.insertAdjacentHTML('beforeend', html);
      }
      if (state.at < list.length) requestAnimationFrame(() => nextTask(step));
    };
    step();
  };

  return { facts, drawStrips, show };
};

export type Wall = Awaited<ReturnType<typeof loadWall>>;
