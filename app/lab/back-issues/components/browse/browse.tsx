'use client';

import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import IconCrossSmall from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconCrossSmall';
import IconMagnifyingGlass from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconMagnifyingGlass';
import { useRouter, useSearchParams } from 'next/navigation';

import { decadeOf, SORTS, type BrowseState } from '../../lib/filters';
import { hoverIntent } from '../../lib/hover-intent';
import { loadIndex, matchAll, onIndex, parseQuery } from '../../lib/search';
import { notifySearch, useBrowseState } from '../../lib/use-filters';
import type { Wall } from '../wall/client';

import './browse.css';

export type ShelfRun = {
  slug: string;
  name: string;
  /** The name on a phone's shelf. */
  short: string;
  from: number;
  to: number;
  count: number;
};

const SORT_NAMES = { mixed: 'Mixed', oldest: 'Oldest', newest: 'Newest' };

const fmt = (n: number) => n.toLocaleString('en-US');

/**
 * The wall's data and renderer: asked for as soon as this module runs in
 * the browser, so they load beside hydration rather than after it.
 */
let wallReady: Promise<Wall> | undefined;
/** The wall's client, once per wall element: a soft navigation that swaps the page's tree gets a new one. */
const loadWall = (): Promise<Wall> => {
  wallReady ??= import('../wall/client').then((mod) => mod.loadWall());
  return wallReady.then((wall) => {
    if (wall.alive()) return wall;
    wallReady = undefined;
    return loadWall();
  });
};
if (typeof window !== 'undefined') void loadWall();

/**
 * Back or Forward onto the page: a soft one (popstate while this module is
 * loaded) or a hard one (a back_forward document load, first mount only).
 */
const back = { pop: false, hard: true };
if (typeof window !== 'undefined')
  window.addEventListener('popstate', () => {
    back.pop = true;
  });
const scrollKey = () => 'bi-scroll:' + location.pathname + location.search;

/**
 * The wall grows after load, so the browser's own restore lands short. Keep
 * the offset per URL and put it back on Back, frame by frame as the wall
 * grows, until it fits or the reader scrolls.
 */
const useScrollRestore = (ready: boolean) => {
  useEffect(() => {
    const state = { timer: 0, key: '', y: 0 };
    const flush = () => {
      window.clearTimeout(state.timer);
      if (state.key) sessionStorage.setItem(state.key, String(state.y));
      state.key = '';
    };
    const onScroll = () => {
      state.key = scrollKey();
      state.y = scrollY;
      window.clearTimeout(state.timer);
      state.timer = window.setTimeout(flush, 150);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', flush);
    return () => {
      flush();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', flush);
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const nav = performance.getEntriesByType('navigation')[0] as
      | PerformanceNavigationTiming
      | undefined;
    const wasBack = back.pop || (back.hard && nav?.type === 'back_forward');
    back.pop = false;
    back.hard = false;
    const target = Number(sessionStorage.getItem(scrollKey()) ?? 0);
    if (!wasBack || !target) return;
    const state = { frame: 0, until: performance.now() + 3000 };
    const stop = () => {
      cancelAnimationFrame(state.frame);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('keydown', stop);
    };
    const place = () => {
      window.scrollTo(0, target);
      if (Math.abs(scrollY - target) < 2 || performance.now() > state.until)
        return stop();
      state.frame = requestAnimationFrame(place);
    };
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchstart', stop, { passive: true });
    window.addEventListener('keydown', stop);
    place();
    return stop;
  }, [ready]);
};

const PHONE = '(max-width: 639px)';
const onPhoneChange = (fn: () => void) => {
  const query = window.matchMedia(PHONE);
  query.addEventListener('change', fn);
  return () => query.removeEventListener('change', fn);
};
const isPhone = () => window.matchMedia(PHONE).matches;

/** Router navigations to ?q= or ?run= (links in the issue overlay) re-read the URL. */
const SearchSync = () => {
  const params = useSearchParams().toString();
  useEffect(notifySearch, [params]);
  return null;
};

/** Milliseconds a typed query rests before the wall follows it. */
const QUERY_SETTLE = 150;

const issues = (n: number) => fmt(n) + (n === 1 ? ' issue' : ' issues');

/**
 * Next's route announcer is an assertive alert; on these pages it speaks
 * politely, like every other status here.
 */
const politeAnnouncer = () => {
  const fix = () => {
    const box = document
      .querySelector('next-route-announcer')
      ?.shadowRoot?.querySelector('[aria-live]');
    if (!box) return false;
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');
    return true;
  };
  if (fix()) return;
  const observer = new MutationObserver(() => {
    if (fix()) observer.disconnect();
  });
  observer.observe(document.body, { childList: true });
  return () => observer.disconnect();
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
  decades,
  total,
  served,
}: {
  runs: ShelfRun[];
  decades: { decade: string; count: number }[];
  total: number;
  /** The filter this page was served for, and its count, before the wall loads. */
  served?: { search: string; count: number };
}) => {
  const router = useRouter();
  const { state, set, search } = useBrowseState(served?.search);
  const narrow = useSyncExternalStore(onPhoneChange, isPhone, () => false);
  const [wall, setWall] = useState<Wall | null>(null);
  const wallRef = useRef<Wall | null>(null);
  useEffect(() => {
    wallRef.current = wall;
  }, [wall]);
  const [version, indexLanded] = useReducer((n: number) => n + 1, 0);
  const input = useRef<HTMLInputElement>(null);
  /** The search box's own text; the URL keeps it trimmed, so typing a space between words survives. */
  const [text, setText] = useState(state.q);
  const [seen, setSeen] = useState(state.q);
  if (seen !== state.q) {
    setSeen(state.q);
    if (text.trim() !== state.q.trim()) setText(state.q);
  }
  /** One-off notes for screen readers, such as a filter a click cleared. */
  const [notice, setNotice] = useState('');
  useEffect(politeAnnouncer, []);
  /**
   * The query the wall shows. Typing reaches it a beat (QUERY_SETTLE) after the last
   * keystroke, so the wall settles once instead of rebuilding (and fading
   * covers in) per letter; the box and the URL stay instant. Any other
   * change to the query (clearing it, a chip, a link, Back) applies at once.
   */
  const [q, setQ] = useState(state.q);
  const [typing, setTyping] = useState<string | null>(null);
  const typingTimer = useRef(0);
  if (state.q.trim() !== q.trim() && state.q.trim() !== (typing ?? '').trim())
    setQ(state.q);
  useEffect(() => () => window.clearTimeout(typingTimer.current), []);
  const typeQuery = (value: string) => {
    setTyping(value);
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => {
      setTyping(null);
      const now = new URLSearchParams(window.location.search).get('q') ?? '';
      if (now === value.trim()) setQ(value);
    }, QUERY_SETTLE);
  };
  const runKey = state.runs.join(',');

  useEffect(() => onIndex(indexLanded), []);
  useScrollRestore(wall !== null);

  useEffect(() => {
    let live = true;
    void loadWall().then((next) => {
      if (!live) return;
      setWall(next);
      requestAnimationFrame(() => setTimeout(next.drawStrips, 0));
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const text = state.q.trim();
    if (text) void loadIndex();
    if (text) sessionStorage.setItem('bi:q', text);
    else sessionStorage.removeItem('bi:q');
  }, [state.q]);

  const result = useMemo(() => {
    if (!wall) return null;
    const query = parseQuery(q, runs);
    const base = matchAll(wall.facts, query, { runs: [], decade: '' });
    const perRun: Record<string, number> = {};
    const perDecade: Record<string, number> = {};
    const matches = new Set<number>();
    for (const i of base.matches) {
      const f = wall.facts[i];
      const decade = decadeOf(f.y);
      const inRuns = !runKey || runKey.split(',').includes(f.run);
      const inDecade = !state.decade || state.decade === decade;
      if (inDecade) perRun[f.run] = (perRun[f.run] ?? 0) + 1;
      if (inRuns) perDecade[decade] = (perDecade[decade] ?? 0) + 1;
      if (inRuns && inDecade) matches.add(i);
    }
    const filter = {
      runs: runKey ? runKey.split(',') : [],
      decade: state.decade,
      text: Boolean(q.trim()),
    };
    const any = base.matches.size > 0;
    return { ...base, matches, perRun, perDecade, filter, any, version };
  }, [wall, q, runKey, state.decade, runs, version]);

  /**
   * The wall shows only a result for the URL as it is: not hydration's first
   * render (the server's empty URL), nor a deferred query still catching up.
   * Either would show every cover when the wall lands before the search
   * index.
   */
  useLayoutEffect(() => {
    if (search !== window.location.search || q.trim() !== state.q.trim())
      return;
    if (wall && result && !result.pending)
      wall.show(result.matches, result.filter, state.sort);
  }, [wall, result, state.sort, search, q, state.q]);

  /** Cover links: soft navigation into the Morph modal, prefetched on intent. */
  useEffect(() => {
    const el = document.getElementById('bi-wall');
    if (!el) return;
    const seen = new Set<string>();
    const linkOf = (target: EventTarget | null) =>
      target instanceof Element
        ? target.closest<HTMLAnchorElement>('a[data-bi-thumb]')
        : null;
    const prefetch = (a: Element | null) => {
      const href = a?.getAttribute('href');
      if (!href || seen.has(href)) return;
      seen.add(href);
      router.prefetch(href);
    };
    const onIntent = (event: Event) => prefetch(linkOf(event.target));
    const stopHover = hoverIntent(el, linkOf, prefetch);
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
    const onKey = (event: KeyboardEvent) => {
      const link = linkOf(event.target);
      const grid = link?.closest('ul');
      if (!link || !grid || event.altKey || event.metaKey || event.ctrlKey)
        return;
      const links = [
        ...grid.querySelectorAll<HTMLAnchorElement>('li:not([hidden]) a'),
      ];
      const at = links.indexOf(link);
      const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const to =
        {
          ArrowLeft: at - 1,
          ArrowRight: at + 1,
          ArrowUp: at - cols,
          ArrowDown: at + cols,
          Home: 0,
          End: links.length - 1,
        }[event.key] ?? null;
      if (to === null) return;
      event.preventDefault();
      const next = links[Math.max(0, Math.min(links.length - 1, to))];
      if (next === link) return;
      link.tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
      wallRef.current?.describeFirst();
    };
    const onFocus = (event: FocusEvent) => {
      const link = linkOf(event.target);
      if (!link || link.tabIndex === 0) return;
      for (const other of link
        .closest('ul')!
        .querySelectorAll<HTMLAnchorElement>('a[tabindex="0"]'))
        other.tabIndex = -1;
      link.tabIndex = 0;
      wallRef.current?.describeFirst();
    };
    el.addEventListener('keydown', onKey);
    el.addEventListener('focusin', onFocus);
    el.addEventListener('pointerdown', onIntent);
    el.addEventListener('focusin', onIntent);
    el.addEventListener('click', onClick);
    return () => {
      stopHover();
      el.removeEventListener('keydown', onKey);
      el.removeEventListener('focusin', onFocus);
      el.removeEventListener('pointerdown', onIntent);
      el.removeEventListener('focusin', onIntent);
      el.removeEventListener('click', onClick);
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
  const shown =
    count ??
    (served && search === served.search
      ? served.count
      : filtered
        ? null
        : total);
  const runName = (slug: string) =>
    runs.find((r) => r.slug === slug)?.name ?? slug;

  /**
   * With nothing shown, the filter standing in the way: the decade if the
   * rest match without it, else the magazines, else both.
   */
  const blocker = (() => {
    if (count !== 0 || !result) return null;
    const sum = (counts: Record<string, number>) =>
      Object.values(counts).reduce((a, b) => a + b, 0);
    const names = state.runs.map(runName).join(' and ');
    if (state.decade && sum(result.perDecade) > 0)
      return {
        label: state.decade + ' is still on',
        action: 'Clear ' + state.decade,
        clear: { decade: '' },
      };
    if (state.runs.length && sum(result.perRun) > 0)
      return {
        label: names + (state.runs.length > 1 ? ' are' : ' is') + ' still on',
        action: 'Clear ' + names,
        clear: { runs: [] },
      };
    if (state.runs.length && state.decade && result.any)
      return {
        label: names + ' and ' + state.decade + ' are still on',
        action: 'Clear both',
        clear: { runs: [], decade: '' },
      };
    return null;
  })();

  /** With nothing shown: what's missing, why, and the one action that brings covers back. */
  const empty = (() => {
    if (count !== 0) return null;
    const names = state.runs.map(runName).join(' and ');
    const text = state.q.trim();
    const title =
      'No ' +
      (names ? names + ' ' : '') +
      'issues' +
      (text ? ' match “' + text + '”' : '') +
      (state.decade ? (text ? ' in the ' : ' from the ') + state.decade : '');
    const only =
      state.runs.length === 1
        ? runs.find((r) => r.slug === state.runs[0])
        : undefined;
    const why = !blocker
      ? 'Try a magazine, a year, a person or a story title.'
      : 'decade' in blocker.clear && !('runs' in blocker.clear)
        ? only
          ? only.name + ' ran ' + only.from + '–' + only.to + '.'
          : 'Other decades have matches.'
        : 'runs' in blocker.clear && !('decade' in blocker.clear)
          ? 'Other magazines have matches.'
          : 'Each filter has matches on its own.';
    const action = blocker
      ? { label: blocker.action, clear: blocker.clear }
      : { label: 'Clear search', clear: { q: '' } };
    return { title, why, action };
  })();

  return (
    <div className="relative flex flex-col gap-6">
      <Suspense fallback={null}>
        <SearchSync />
      </Suspense>
      <fieldset className="bi-shelf">
        <legend className="bi-sr">Magazines</legend>
        {runs.map((run) => {
          const pressed = state.runs.includes(run.slug);
          const n = result ? (result.perRun[run.slug] ?? 0) : run.count;
          const off = n === 0 && !pressed;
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
                issues(run.count) +
                (n === run.count ? '' : ', ' + fmt(n) + ' shown')
              }
              className="bi-run"
              data-off={off || undefined}
              style={{ flexGrow: run.count }}
              onClick={() => {
                if (off && state.decade) {
                  setNotice(
                    run.name + ' selected, ' + state.decade + ' cleared',
                  );
                  update({ runs: [...state.runs, run.slug], decade: '' });
                  return;
                }
                setNotice('');
                update({ runs: toggle(state.runs, run.slug) });
              }}
            >
              <svg
                className="bi-strip"
                data-strip={run.slug}
                viewBox={'0 0 ' + run.count + ' 1'}
                preserveAspectRatio="none"
                aria-hidden="true"
              />
              <span className="ds-body bi-run-name">
                <span className="bi-run-long">{run.name}</span>
                <span className="bi-run-short">{run.short}</span>
              </span>
              <span className="ds-num text-(--ds-muted)">
                <span className="bi-run-years">
                  {run.from + '–' + run.to + ' · '}
                </span>
                {fmt(n)}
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
            placeholder={
              narrow ? 'Search' : 'Search magazines, years, people, stories'
            }
            aria-label="Search issues by magazine, year, person or story"
            value={text}
            onFocus={() => void loadIndex()}
            onChange={(event) => {
              setText(event.target.value);
              typeQuery(event.target.value);
              update({ q: event.target.value }, false);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && state.q) update({ q: '' }, false);
            }}
          />
        </label>
      </div>

      <fieldset className="bi-decades">
        <legend className="bi-sr">Decade</legend>
        {decades.map(({ decade, count: all }) => {
          const pressed = state.decade === decade;
          const n = result ? (result.perDecade[decade] ?? 0) : all;
          const off = n === 0 && !pressed;
          return (
            <button
              key={decade}
              type="button"
              className="bi-run bi-decade"
              aria-pressed={pressed}
              aria-disabled={off || undefined}
              aria-label={
                decade +
                ', ' +
                issues(all) +
                (n === all ? '' : ', ' + fmt(n) + ' shown')
              }
              onClick={() => {
                setNotice('');
                if (!off) update({ decade: pressed ? '' : decade });
              }}
            >
              <span className="ds-body bi-run-name">{decade}</span>
              <span className="ds-num text-(--ds-muted)">{fmt(n)}</span>
            </button>
          );
        })}
      </fieldset>

      <div data-bi-results tabIndex={-1} className="flex flex-col gap-2">
        <div className="flex min-h-7 flex-wrap items-center gap-2">
          <output
            className="ds-body inline-flex min-h-7 items-center tabular-nums"
            aria-live="polite"
            aria-atomic="true"
          >
            <span>
              {shown === null
                ? 'Searching…'
                : issues(shown) +
                  (result?.person ? ' with ' + result.person : '')}
            </span>
            <span className="bi-sr">
              {[state.q.trim(), ...state.runs.map(runName), state.decade]
                .filter(Boolean)
                .map((part) => ', ' + part)
                .join('') +
                (empty ? '. ' + empty.title + '. ' + empty.why : '')}
            </span>
          </output>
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
          <fieldset className="bi-sort">
            <legend className="bi-sr">Order</legend>
            {SORTS.map((sort, i) => (
              <span key={sort} className="contents">
                {i ? (
                  <span aria-hidden="true" className="text-(--ds-faint)">
                    ·
                  </span>
                ) : null}
                <button
                  type="button"
                  className="ds-body bi-sort-b"
                  aria-pressed={state.sort === sort}
                  onClick={() => update({ sort })}
                >
                  {SORT_NAMES[sort]}
                </button>
              </span>
            ))}
          </fieldset>
        </div>
      </div>
      <output className="bi-sr">{notice}</output>
      {empty ? (
        <section className="bi-empty" aria-labelledby="bi-empty-title">
          <h2 id="bi-empty-title" className="ds-title">
            {empty.title}
          </h2>
          <p className="ds-body text-(--ds-muted)">{empty.why}</p>
          <button
            type="button"
            className="ds-body ds-press mt-2 inline-flex h-11 items-center self-start rounded-(--ds-radius-object) bg-(--ds-ink) px-6 text-(--ds-paper)"
            onClick={() => {
              setNotice('');
              update(empty.action.clear);
            }}
          >
            {empty.action.label}
          </button>
        </section>
      ) : null}
      <a href="#bi-footer" className="bi-skip bi-skip-end ds-body">
        Skip to footer
      </a>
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
