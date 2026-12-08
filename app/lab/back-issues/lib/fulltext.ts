'use client';

/**
 * Search inside the scans, with the Internet Archive's own full text.
 *
 * 1. Candidates: one collection-level full-text query
 *    (services/search/beta/page_production, service_backend=fts) over our six
 *    collections names the items that mention the words. Hits in items we do
 *    not carry are dropped. The scope (the readable scans, or the issues the
 *    filters leave) is always searched too, since the collection index files
 *    some issues under compilation items.
 * 2. Pages: for each candidate, the item's own search-inside
 *    (https://<server>/fulltext/inside.php) returns every matching page as a
 *    leaf with word boxes. That is what opens the reader on the right page.
 *
 * Both endpoints answer with Access-Control-Allow-Origin: *, so this runs in
 * the browser. Cold queries take 5–12 s; results stream in as items finish.
 */

import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { getFacts } from './facts';

export type Box = {
  l: number;
  t: number;
  r: number;
  b: number;
  /** Page size the box is measured against. */
  width: number;
  height: number;
};

export type FullTextHit = {
  issueId: string;
  /** IA leaf, 0-based, as in archive.org/details/<id>/page/n<leaf>. */
  leaf: number;
  /** Printed page number, when a page map knows it. */
  page?: string;
  /** The matching passage, with markup removed. */
  snippet: string;
  /** Where the query matched inside snippet, as [start, end) offsets. */
  hits: [number, number][];
  boxes: Box[];
};

export type FullTextIssue = { issueId: string; hits: FullTextHit[] };

export type FullTextStatus =
  | 'idle'
  | 'searching'
  | 'done'
  | 'stopped'
  | 'error';

export type FullTextProgress = {
  query: string;
  status: FullTextStatus;
  /** Scans searched so far, and how many will be. */
  done: number;
  total: number;
  /** Milliseconds since the search began. */
  elapsed: number;
  /** Issues with hits, in the order they finished, best first once done. */
  issues: FullTextIssue[];
  /** Total matching pages across issues. */
  pages: number;
  /** performance.now() when the search began, for a live clock. */
  startedAt?: number;
  error?: string;
};

export type FullTextOptions = {
  /** Items to search page by page whatever the collection index says (the readable scans, the filtered issues). */
  scope: string[];
  /** Every item id we carry, so collection hits can be mapped. */
  known: Set<string>;
  /** IA collections to ask the full-text index about. */
  collections: string[];
  /** Printed page for a leaf, when the issue has a page map. */
  pageOf?: (issueId: string, leaf: number) => string | undefined;
  /** Most items to search page by page. */
  limit?: number;
  concurrency?: number;
  signal?: AbortSignal;
  onProgress?: (progress: FullTextProgress) => void;
  fetch?: typeof fetch;
};

const MATCH =
  /<IA_FTS_MATCH>([\s\S]*?)<\/IA_FTS_MATCH>|\{\{\{([\s\S]*?)\}\}\}/g;

/** Strip IA's match markers and keep their offsets. */
export const parseSnippet = (text: string) => {
  const hits: [number, number][] = [];
  let snippet = '';
  let last = 0;
  for (const m of text.matchAll(MATCH)) {
    snippet += text.slice(last, m.index);
    const word = m[1] ?? m[2] ?? '';
    hits.push([snippet.length, snippet.length + word.length]);
    snippet += word;
    last = (m.index ?? 0) + m[0].length;
  }
  snippet += text.slice(last);
  return {
    snippet: snippet.replace(/\s+/g, ' ').trim(),
    hits: shiftForTrim(snippet, hits),
  };
};

const shiftForTrim = (raw: string, hits: [number, number][]) => {
  const map: number[] = [];
  let out = 0;
  let space = false;
  let started = false;
  for (let i = 0; i <= raw.length; i++) {
    map[i] = out;
    const ch = raw[i];
    if (ch === undefined) break;
    if (/\s/.test(ch)) {
      if (started && !space) out++;
      space = true;
    } else {
      out++;
      space = false;
      started = true;
    }
  }
  return hits.map(
    ([s, e]) =>
      [map[s], map[e] - (/\s/.test(raw[e - 1] ?? '') ? 1 : 0)] as [
        number,
        number,
      ],
  );
};

const quote = (q: string) =>
  /[\s"]/.test(q.trim()) ? '"' + q.trim().replace(/"/g, '') + '"' : q.trim();

/** Item ids the collection-level index says mention the query. */
export const candidates = async (
  query: string,
  {
    collections,
    known,
    signal,
    fetch: f = fetch,
  }: Pick<FullTextOptions, 'collections' | 'known' | 'signal' | 'fetch'>,
) => {
  const user =
    quote(query) +
    ' AND (' +
    collections.map((c) => 'collection:' + c).join(' OR ') +
    ')';
  const url =
    'https://archive.org/services/search/beta/page_production/?service_backend=fts&hits_per_page=200&user_query=' +
    encodeURIComponent(user);
  const res = await f(url, { signal });
  if (!res.ok) throw new Error('IA full-text index answered ' + res.status);
  const body = (await res.json()) as {
    response?: {
      body?: { hits?: { hits?: { fields?: { identifier?: string } }[] } };
    };
  };
  const ids: string[] = [];
  for (const hit of body.response?.body?.hits?.hits ?? []) {
    const id = hit.fields?.identifier;
    if (id && known.has(id) && !ids.includes(id)) ids.push(id);
  }
  return ids;
};

type Located = { server: string; dir: string; doc: string };
const located = new Map<string, Promise<Located | undefined>>();

/** Where an item's text lives: its server, directory and book file. */
export const locate = (
  id: string,
  { signal, fetch: f = fetch }: Pick<FullTextOptions, 'signal' | 'fetch'> = {},
) => {
  let p = located.get(id);
  if (!p) {
    p = f('https://archive.org/metadata/' + encodeURIComponent(id), { signal })
      .then((res) => (res.ok ? res.json() : undefined))
      .then(
        (md?: {
          server?: string;
          dir?: string;
          files?: { name: string }[];
        }) => {
          if (!md?.server || !md.dir) return undefined;
          const names = (md.files ?? []).map((file) => file.name);
          const book =
            names.find((n) => n.endsWith('_djvu.xml')) ??
            names.find((n) => n.endsWith('_hocr.html')) ??
            names.find((n) => n.endsWith('_chocr.html.gz')) ??
            names.find((n) => n.endsWith('_jp2.zip'));
          if (!book) return undefined;
          return {
            server: md.server,
            dir: md.dir,
            doc: book.replace(
              /(_djvu\.xml|_hocr\.html|_chocr\.html\.gz|_jp2\.zip)$/,
              '',
            ),
          };
        },
      )
      .catch((error) => {
        located.delete(id);
        throw error;
      });
    located.set(id, p);
  }
  return p;
};

type Inside = {
  matches?: {
    text: string;
    par: {
      page: number;
      page_width: number;
      page_height: number;
      boxes: { l: number; t: number; r: number; b: number; page: number }[];
    }[];
  }[];
};

/** Every page of one item that mentions the query. */
export const searchInside = async (
  id: string,
  query: string,
  {
    pageOf,
    signal,
    fetch: f = fetch,
  }: Pick<FullTextOptions, 'pageOf' | 'signal' | 'fetch'> = {},
): Promise<FullTextHit[]> => {
  const where = await locate(id, { signal, fetch: f });
  if (!where) return [];
  const url =
    'https://' +
    where.server +
    '/fulltext/inside.php?item_id=' +
    encodeURIComponent(id) +
    '&doc=' +
    encodeURIComponent(where.doc) +
    '&path=' +
    encodeURIComponent(where.dir) +
    '&q=' +
    encodeURIComponent(quote(query));
  const res = await f(url, { signal });
  if (!res.ok) return [];
  const body = (await res.json()) as Inside;
  const byLeaf = new Map<number, FullTextHit>();
  for (const match of body.matches ?? []) {
    const par = match.par[0];
    if (!par) continue;
    const leaf = par.page;
    const boxes = match.par.flatMap((p) =>
      p.boxes.map((b) => ({
        l: b.l,
        t: b.t,
        r: b.r,
        b: b.b,
        width: p.page_width,
        height: p.page_height,
      })),
    );
    const prev = byLeaf.get(leaf);
    if (prev) {
      prev.boxes.push(...boxes);
      continue;
    }
    const { snippet, hits } = parseSnippet(match.text);
    byLeaf.set(leaf, {
      issueId: id,
      leaf,
      page: pageOf?.(id, leaf),
      snippet,
      hits,
      boxes,
    });
  }
  return [...byLeaf.values()].sort((a, b) => a.leaf - b.leaf);
};

/** Run the whole search, streaming progress as each scan finishes. */
export const searchFullText = async (
  query: string,
  options: FullTextOptions,
): Promise<FullTextProgress> => {
  const { scope, limit = 100, concurrency = 10, signal, onProgress } = options;
  const start = performance.now();
  const progress: FullTextProgress = {
    query,
    status: 'searching',
    done: 0,
    total: 0,
    elapsed: 0,
    issues: [],
    pages: 0,
    startedAt: start,
  };
  const emit = () =>
    onProgress?.({
      ...progress,
      issues: progress.issues.slice(),
      elapsed: performance.now() - start,
    });
  emit();
  let fromIndex: string[] = [];
  try {
    fromIndex = await candidates(query, options);
  } catch (error) {
    if (signal?.aborted) throw error;
  }
  const queue = [...new Set([...fromIndex, ...scope])].slice(0, limit);
  progress.total = queue.length;
  emit();
  let next = 0;
  const worker = async () => {
    while (next < queue.length) {
      if (signal?.aborted) return;
      const id = queue[next++];
      try {
        const hits = await searchInside(id, query, options);
        if (hits.length) {
          progress.issues.push({ issueId: id, hits });
          progress.pages += hits.length;
        }
      } catch {
        if (signal?.aborted) return;
      }
      progress.done++;
      emit();
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(concurrency, queue.length) }, worker),
  );
  progress.status = signal?.aborted ? 'stopped' : 'done';
  progress.issues.sort((a, b) => b.hits.length - a.hits.length);
  progress.elapsed = performance.now() - start;
  emit();
  return progress;
};

/** archive.org's own viewer on that page, with the words highlighted. */
export const hitHref = (issueId: string, leaf: number, query: string) =>
  'https://archive.org/details/' +
  issueId +
  '/page/n' +
  leaf +
  '/mode/2up?q=' +
  encodeURIComponent(query);

/** "23 of 87 scans · 3.8 s · 2 issues so far" */
export const progressLine = (p: FullTextProgress) => {
  const secs = (p.elapsed / 1000).toFixed(1) + ' s';
  const issues =
    p.issues.length + (p.issues.length === 1 ? ' issue' : ' issues');
  if (p.status === 'searching')
    return p.total
      ? p.done +
          ' of ' +
          p.total +
          ' scans · ' +
          secs +
          ' · ' +
          issues +
          ' so far'
      : 'Asking the archive’s index · ' + secs;
  return (
    p.pages +
    (p.pages === 1 ? ' page' : ' pages') +
    ' in ' +
    issues +
    ' · ' +
    p.total +
    ' scans · ' +
    secs
  );
};

const cache = new Map<string, FullTextProgress>();
const idle = (query: string): FullTextProgress => ({
  query,
  status: 'idle',
  done: 0,
  total: 0,
  elapsed: 0,
  issues: [],
  pages: 0,
});

export type UseFullTextOptions = Omit<FullTextOptions, 'signal' | 'onProgress'>;

/** The default scope: every scan you can read here, mapped against every issue we carry. */
export const defaultFullTextOptions = (
  scope?: string[],
): UseFullTextOptions => {
  const index = getFacts();
  return {
    scope: scope ?? index.facts.filter((f) => f.readable).map((f) => f.id),
    known: new Set(index.byId.keys()),
    collections: [
      ...new Set(
        index.runs
          .map((r) => (r as { collection?: string }).collection)
          .filter((c): c is string => Boolean(c)),
      ),
    ],
  };
};

const subscribeTick = (searching: boolean) => (cb: () => void) => {
  if (!searching) return () => {};
  const id = window.setInterval(cb, 100);
  return () => window.clearInterval(id);
};

/**
 * Full-text search for a query as React state. Results stay cached for the
 * session, so going back to the results page is instant. stop() keeps what
 * has landed.
 */
export const useFullText = (
  query: string,
  options?: Partial<UseFullTextOptions>,
) => {
  const q = query.trim();
  const key = q.toLowerCase() + '|' + (options?.scope?.length ?? 0);
  const [live, setLive] = useState<{
    key: string;
    progress: FullTextProgress;
  } | null>(null);
  const controller = useRef<AbortController | null>(null);
  const readOptions = useEffectEvent(
    () =>
      ({
        ...defaultFullTextOptions(options?.scope),
        ...options,
      }) as UseFullTextOptions,
  );
  useEffect(() => {
    if (!q || cache.get(key)?.status === 'done') return;
    const ac = new AbortController();
    controller.current = ac;
    let last = 0;
    searchFullText(q, {
      ...readOptions(),
      signal: ac.signal,
      onProgress: (p) => {
        const now = performance.now();
        if (p.status === 'searching' && now - last < 100 && p.done !== p.total)
          return;
        last = now;
        setLive({ key, progress: p });
      },
    })
      .then((p) => {
        if (p.status === 'done') cache.set(key, p);
        setLive({ key, progress: p });
      })
      .catch((error: unknown) => {
        if (ac.signal.aborted) return;
        setLive((prev) => ({
          key,
          progress: {
            ...(prev?.key === key ? prev.progress : idle(q)),
            status: 'error',
            error: error instanceof Error ? error.message : String(error),
          },
        }));
      });
    return () => ac.abort();
  }, [key, q]);
  const cached = cache.get(key);
  const progress: FullTextProgress = !q
    ? idle(query)
    : cached?.status === 'done'
      ? cached
      : live?.key === key
        ? live.progress
        : { ...idle(q), status: 'searching' };
  const searching = progress.status === 'searching';
  const tick = useSyncExternalStore(
    useMemo(() => subscribeTick(searching), [searching]),
    () => (searching ? Math.floor(performance.now() / 100) * 100 : 0),
    () => 0,
  );
  const stop = () => {
    controller.current?.abort();
    setLive((prev) =>
      prev?.key === key
        ? { key, progress: { ...prev.progress, status: 'stopped' } }
        : prev,
    );
  };
  const elapsed =
    searching && progress.startedAt && tick
      ? Math.max(progress.elapsed, tick - progress.startedAt)
      : progress.elapsed;
  return { ...progress, elapsed, stop };
};
