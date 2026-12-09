/**
 * Search over the wall. A query is read for dates and magazine names first
 * ("feb 1928", "1955", "1950s", "weird tales"); whatever text is left matches
 * people and story titles from the lazy index. Every match shows; no cap.
 */

/** What matching needs per issue; the wall's covers carry it as data attributes. */
export type Fact = { run: string; y: number; m: number };

export type RunName = { slug: string; name: string };

/** The lazy index (public/lab/back-issues/data/search.json). Issues are wall positions. */
export type SearchIndex = {
  people: [name: string, issues: number[]][];
  stories: [title: string, issue: number][];
};

export const INDEX_URL = '/lab/back-issues/data/search.json';

let index: SearchIndex | undefined;
let loading: Promise<SearchIndex> | undefined;
const waiting = new Set<() => void>();

/** Fetch the index once; callers subscribe to hear when it lands. */
export const loadIndex = () =>
  (loading ??= fetch(INDEX_URL)
    .then((r) => r.json() as Promise<SearchIndex>)
    .then((data) => {
      index = data;
      waiting.forEach((fn) => fn());
      return data;
    }));

export const onIndex = (fn: () => void) => {
  waiting.add(fn);
  return () => {
    waiting.delete(fn);
  };
};

export const normalize = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, ' ')
    .trim();

const MONTHS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];

const monthOf = (word: string) => {
  if (word.length < 3) return 0;
  const at = MONTHS.findIndex((m) => word.startsWith(m));
  return at < 0 ? 0 : at + 1;
};

/** Extra names a magazine answers to; "if" only on its own, it is a common word. */
const ALIASES: Record<string, string[]> = {
  'arts-architecture': ['arts and architecture', 'arts & architecture', 'a&a'],
  'weird-tales': ['weird'],
  'amazing-stories': ['amazing'],
  'worlds-of-if': ['worlds of if'],
  gradjevinar: ['gradevinar', 'gradjevinar'],
};

export type Query = {
  year?: number;
  month?: number;
  decade?: number;
  run?: string;
  /** Left over for people and story titles, normalized. */
  text: string;
};

export const parseQuery = (raw: string, runs: RunName[]): Query => {
  let rest = ' ' + normalize(raw) + ' ';
  const query: Query = { text: '' };

  const decade = rest.match(/ (1[89]\d)0 ?s /) ?? rest.match(/ (\d)0s /);
  if (decade) {
    query.decade =
      decade[1].length === 1
        ? 1900 + Number(decade[1]) * 10
        : Number(decade[1]) * 10;
    rest = rest.replace(decade[0], ' ');
  }
  const year = rest.match(/ (1[89]\d\d) /);
  if (year) {
    query.year = Number(year[1]);
    rest = rest.replace(year[0], ' ');
    for (const word of rest.trim().split(' ')) {
      const month = monthOf(word);
      if (month && MONTHS[month - 1] && word.length <= 9) {
        query.month = month;
        rest = rest.replace(' ' + word + ' ', ' ');
        break;
      }
    }
  }
  const text = rest.trim();
  for (const run of runs) {
    const names = [normalize(run.name), ...(ALIASES[run.slug] ?? [])];
    if (run.slug === 'worlds-of-if' && text === 'if') names.push('if');
    const hit = names.find((n) => (' ' + rest + ' ').includes(' ' + n + ' '));
    if (hit) {
      query.run = run.slug;
      rest = (' ' + rest + ' ').replace(' ' + hit + ' ', ' ');
      break;
    }
  }
  query.text = rest.replace(/\s+/g, ' ').trim();
  return query;
};

export type TextMatch = {
  issues: Set<number>;
  /** Set when the text names one person: the heading reads "Issues with …". */
  person?: string;
};

const wordsMatch = (name: string, words: string[]) => {
  const parts = normalize(name).split(' ');
  return words.every((w) => parts.some((p) => p.startsWith(w)));
};

/** Credits a person needs, and how far ahead of the next, to own a bare surname. */
const OWNS = { credits: 3, lead: 4 };

/**
 * The person a name like "lovecraft" means: whole-word matches only, the
 * most-credited of them, well ahead of the next. H. P. Lovecraft's 115
 * issues own "lovecraft" over Edgar Lovecraft's one.
 */
const dominant = (people: [string, number[]][], words: string[]) => {
  const whole = people
    .filter(([name]) => {
      const parts = normalize(name).split(' ');
      return words.every((w) => parts.includes(w));
    })
    .toSorted((a, b) => b[1].length - a[1].length);
  const [top, next] = whole;
  if (!top || top[1].length < OWNS.credits) return undefined;
  return !next || top[1].length >= next[1].length * OWNS.lead ? top : undefined;
};

/** People and story titles for the leftover text; undefined until the index lands. */
export const matchText = (
  text: string,
  data = index,
): TextMatch | undefined => {
  if (!data) return undefined;
  const words = text.split(' ').filter(Boolean);
  const issues = new Set<number>();
  const people = data.people.filter(([name]) => wordsMatch(name, words));
  const exact = people.find(([name]) => normalize(name) === text);
  const one =
    exact ?? (people.length === 1 ? people[0] : dominant(people, words));
  if (one) return { issues: new Set(one[1]), person: one[0] };
  for (const [, list] of people) for (const i of list) issues.add(i);
  for (const [title, i] of data.stories)
    if (normalize(title).includes(text)) issues.add(i);
  return { issues };
};

/**
 * Which wall positions match. `pending` is true while text waits on the index.
 */
export const matchAll = (
  facts: Fact[],
  query: Query,
  filter: { runs: string[]; decade: string },
) => {
  const decade = filter.decade ? Number(filter.decade.slice(0, 4)) : undefined;
  const text = query.text.length >= 2 ? matchText(query.text) : null;
  const pending = text === undefined;
  const out = new Set<number>();
  facts.forEach((f, i) => {
    if (filter.runs.length && !filter.runs.includes(f.run)) return;
    if (decade !== undefined && Math.floor(f.y / 10) * 10 !== decade) return;
    if (query.run && f.run !== query.run) return;
    if (
      query.decade !== undefined &&
      Math.floor(f.y / 10) * 10 !== query.decade
    )
      return;
    if (query.year !== undefined && f.y !== query.year) return;
    if (query.month !== undefined && f.m !== query.month) return;
    if (text && !text.issues.has(i)) return;
    if (pending) return;
    out.add(i);
  });
  return { matches: out, pending, person: text?.person };
};
