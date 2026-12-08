'use client';

import {
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useSyncExternalStore,
} from 'react';
import IconCrossSmall from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconCrossSmall';
import IconMagnifyingGlass from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconMagnifyingGlass';
import { useRouter } from 'next/navigation';

import { decadeOf, type BrowseState } from '../../lib/filters';
import {
  loadIndex,
  matchAll,
  onIndex,
  parseQuery,
  type Fact,
} from '../../lib/search';
import { useBrowseState } from '../../lib/use-filters';

import './browse.css';

export type ShelfRun = {
  slug: string;
  name: string;
  from: number;
  to: number;
  count: number;
};

type Dom = {
  facts: Fact[];
  covers: HTMLElement[];
  spines: Element[];
  years: HTMLElement[];
};

const fmt = (n: number) => n.toLocaleString('en-US');

/** Read what the server-rendered wall carries, once per wall element. */
const readDom = (): Dom => {
  const covers = [
    ...document.querySelectorAll<HTMLElement>('#bi-wall [data-i]'),
  ];
  const byIndex: HTMLElement[] = [];
  const facts: Fact[] = [];
  for (const el of covers) {
    const i = Number(el.dataset.i);
    byIndex[i] = el;
    facts[i] = {
      run: el.dataset.run!,
      y: Number(el.dataset.y),
      m: Number(el.dataset.m),
    };
  }
  const spines: Element[] = [];
  for (const el of document.querySelectorAll('[data-s]'))
    spines[Number(el.getAttribute('data-s'))] = el;
  return {
    facts,
    covers: byIndex,
    spines,
    years: [...document.querySelectorAll<HTMLElement>('#bi-wall [data-year]')],
  };
};

let cached: { wall: Element; dom: Dom } | undefined;
const domSnapshot = () => {
  const wall = document.getElementById('bi-wall');
  if (!wall) return null;
  if (cached?.wall !== wall) cached = { wall, dom: readDom() };
  return cached.dom;
};
const noSubscribe = () => () => {};

/** Hide what doesn't match: covers, their empty years, and dim their spines. */
const show = (dom: Dom, matches: Set<number>) => {
  dom.covers.forEach((el, i) => {
    const off = !matches.has(i);
    if (el.hidden !== off) el.hidden = off;
  });
  dom.spines.forEach((el, i) => {
    const off = !matches.has(i);
    if (el.hasAttribute('data-off') !== off)
      el.toggleAttribute('data-off', off);
  });
  for (const section of dom.years) {
    const any = section.querySelector('[data-i]:not([hidden])');
    if (section.hidden !== !any) section.hidden = !any;
  }
};

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/**
 * The magazine toggles, search, the decade select, the count and its chips.
 * The wall itself is server HTML; this flips `hidden` on covers and year
 * sections and dims spines, so filtering never re-renders 1,456 cards.
 */
export const Browse = ({
  runs,
  strips,
  decades,
  total,
}: {
  runs: ShelfRun[];
  strips: Record<string, React.ReactNode>;
  decades: { decade: string; count: number }[];
  total: number;
}) => {
  const router = useRouter();
  const { state, set } = useBrowseState();
  const dom = useSyncExternalStore(noSubscribe, domSnapshot, () => null);
  const [version, indexLanded] = useReducer((n: number) => n + 1, 0);
  const input = useRef<HTMLInputElement>(null);
  const q = useDeferredValue(state.q);
  const runKey = state.runs.join(',');

  useEffect(() => onIndex(indexLanded), []);

  useEffect(() => {
    if (state.q.trim()) void loadIndex();
  }, [state.q]);

  const result = useMemo(() => {
    if (!dom) return null;
    const query = parseQuery(q, runs);
    const base = matchAll(dom.facts, query, { runs: [], decade: '' });
    const perRun: Record<string, number> = {};
    const perDecade: Record<string, number> = {};
    const matches = new Set<number>();
    for (const i of base.matches) {
      const f = dom.facts[i];
      const decade = decadeOf(f.y);
      const inRuns = !runKey || runKey.split(',').includes(f.run);
      const inDecade = !state.decade || state.decade === decade;
      if (inDecade) perRun[f.run] = (perRun[f.run] ?? 0) + 1;
      if (inRuns) perDecade[decade] = (perDecade[decade] ?? 0) + 1;
      if (inRuns && inDecade) matches.add(i);
    }
    return { ...base, matches, perRun, perDecade, version };
  }, [dom, q, runKey, state.decade, runs, version]);

  useLayoutEffect(() => {
    if (dom && result && !result.pending) show(dom, result.matches);
  }, [dom, result]);

  /** Cover links: soft navigation into the Morph modal, prefetched on intent. */
  useEffect(() => {
    const wall = document.getElementById('bi-wall');
    if (!wall) return;
    const seen = new Set<string>();
    const linkOf = (target: EventTarget | null) =>
      target instanceof Element
        ? target.closest<HTMLAnchorElement>('a[data-bi-thumb]')
        : null;
    const onIntent = (event: Event) => {
      const a = linkOf(event.target);
      const href = a?.getAttribute('href');
      if (!href || seen.has(href)) return;
      seen.add(href);
      router.prefetch(href);
    };
    const onClick = (event: MouseEvent) => {
      const a = linkOf(event.target);
      if (
        !a ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      event.preventDefault();
      router.push(a.getAttribute('href')!, { scroll: false });
    };
    wall.addEventListener('pointerover', onIntent);
    wall.addEventListener('focusin', onIntent);
    wall.addEventListener('click', onClick);
    return () => {
      wall.removeEventListener('pointerover', onIntent);
      wall.removeEventListener('focusin', onIntent);
      wall.removeEventListener('click', onClick);
    };
  }, [router]);

  /** "/" focuses search. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key !== '/' ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTyping(event.target)
      )
        return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const update = (next: Partial<BrowseState>, push = true) =>
    set({ ...state, ...next }, push);

  const count = result && !result.pending ? result.matches.size : null;
  const filtered = state.q.trim() || state.runs.length || state.decade;
  const shown = count ?? (filtered ? null : total);
  const runName = (slug: string) =>
    runs.find((r) => r.slug === slug)?.name ?? slug;

  return (
    <div className="flex flex-col gap-6">
      <fieldset className="bi-shelf">
        <legend className="bi-sr">Magazines</legend>
        {runs.map((run) => {
          const pressed = state.runs.includes(run.slug);
          const n = result ? (result.perRun[run.slug] ?? 0) : run.count;
          return (
            <button
              key={run.slug}
              type="button"
              aria-pressed={pressed}
              aria-label={
                run.name +
                ', ' +
                run.from +
                ' to ' +
                run.to +
                ', ' +
                fmt(n) +
                (n === 1 ? ' issue' : ' issues')
              }
              className="bi-run"
              style={{ flexGrow: run.count }}
              onClick={() => update({ runs: toggle(state.runs, run.slug) })}
            >
              {strips[run.slug]}
              <span className="ds-body bi-run-name">{run.name}</span>
              <span className="ds-num text-(--ds-muted)">
                {run.from}–{run.to} · {fmt(n)}
              </span>
            </button>
          );
        })}
      </fieldset>

      <div className="bi-search-row">
        <label className="bi-search">
          <IconMagnifyingGlass size={16} aria-hidden="true" />
          <input
            ref={input}
            type="search"
            className="ds-body"
            placeholder="Search magazines, years, people, stories"
            aria-label="Search issues"
            value={state.q}
            onFocus={() => void loadIndex()}
            onChange={(event) => update({ q: event.target.value }, false)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && state.q) update({ q: '' }, false);
            }}
          />
        </label>
        <select
          className="ds-body bi-decade"
          aria-label="Decade"
          value={state.decade}
          onChange={(event) => update({ decade: event.target.value })}
        >
          <option value="">All decades</option>
          {decades.map(({ decade, count: all }) => (
            <option key={decade} value={decade}>
              {decade} ({fmt(result ? (result.perDecade[decade] ?? 0) : all)})
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        {result?.person ? (
          <h2 className="ds-title">Issues with {result.person}</h2>
        ) : null}
        <div className="flex flex-wrap items-center gap-2" aria-live="polite">
          <p className="ds-body tabular-nums">
            {shown === null
              ? 'Searching…'
              : fmt(shown) + (shown === 1 ? ' issue' : ' issues')}
          </p>
          {state.runs.map((slug) => (
            <Chip
              key={slug}
              label={runName(slug)}
              onRemove={() => update({ runs: toggle(state.runs, slug) })}
            />
          ))}
          {state.decade ? (
            <Chip
              label={state.decade}
              onRemove={() => update({ decade: '' })}
            />
          ) : null}
          {state.q.trim() ? (
            <Chip
              label={'“' + state.q.trim() + '”'}
              onRemove={() => update({ q: '' })}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
};

const Chip = ({ label, onRemove }: { label: string; onRemove: () => void }) => (
  <span className="bi-chip">
    <span className="ds-body truncate" title={label}>
      {label}
    </span>
    <button
      type="button"
      className="bi-chip-x"
      aria-label={'Remove ' + label}
      onClick={onRemove}
    >
      <IconCrossSmall size={16} aria-hidden="true" />
    </button>
  </span>
);
