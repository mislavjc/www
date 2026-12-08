/**
 * Filter state, its URL form, and matching. One source of truth for the
 * filter bar, the shelf, the wall and the results sentence.
 *
 * URL form (names, not ids; readable and shareable):
 *   ?run=weird-tales                    run is Weird Tales
 *   ?run=weird-tales,amazing-stories    run is any of …
 *   ?run!=byte                          run is not Byte (any of the list)
 *   &decade=1930s &colour=red &read=1 &artist=virgil-finlay &writer=… &story=…
 *   &month=12 &first=1 &shuffle=<seed>  the views row
 *   &sort=newest &layout=wall           how the results show (defaults omitted)
 * Chip order is the param order, so the bar reads back the way it was built.
 */

export const FIELDS = [
  'run',
  'decade',
  'colour',
  'artist',
  'writer',
  'story',
  'read',
  'month',
  'first',
] as const;
export type Field = (typeof FIELDS)[number];

/** Fields that take a value list and an operator; the rest are toggles or a single value. */
export const LIST_FIELDS = [
  'run',
  'decade',
  'colour',
  'artist',
  'writer',
  'story',
] as const;
export type ListField = (typeof LIST_FIELDS)[number];
export const isListField = (field: Field): field is ListField =>
  (LIST_FIELDS as readonly string[]).includes(field);

export type Operator = 'is' | 'not';

export type ListFilter = { field: ListField; op: Operator; values: string[] };
export type ToggleFilter = { field: 'read' | 'first' };
export type MonthFilter = { field: 'month'; value: number };
export type Filter = ListFilter | ToggleFilter | MonthFilter;

export const isList = (f: Filter): f is ListFilter => isListField(f.field);

export type Sort = 'oldest' | 'newest';
export type Layout = 'calendar' | 'wall';

export type FilterState = {
  filters: Filter[];
  sort: Sort;
  layout: Layout;
  shuffle?: string;
};

export const EMPTY: FilterState = {
  filters: [],
  sort: 'oldest',
  layout: 'calendar',
};

/** "is", "is not", "is any of", "is none of" as the chip's operator reads. */
export const operatorLabel = (op: Operator, count: number) =>
  op === 'is'
    ? count > 1
      ? 'is any of'
      : 'is'
    : count > 1
      ? 'is none of'
      : 'is not';

export const parse = (search: string | URLSearchParams): FilterState => {
  const params =
    typeof search === 'string' ? new URLSearchParams(search) : search;
  const state: FilterState = { ...EMPTY, filters: [] };
  for (const [rawKey, raw] of params) {
    const not = rawKey.endsWith('!');
    const key = not ? rawKey.slice(0, -1) : rawKey;
    if (key === 'sort') {
      if (raw === 'newest') state.sort = 'newest';
      continue;
    }
    if (key === 'layout') {
      if (raw === 'wall') state.layout = 'wall';
      continue;
    }
    if (key === 'shuffle') {
      if (raw) state.shuffle = raw;
      continue;
    }
    if (!(FIELDS as readonly string[]).includes(key)) continue;
    const field = key as Field;
    if (state.filters.some((f) => f.field === field)) continue;
    if (field === 'read' || field === 'first') {
      if (raw === '1') state.filters.push({ field });
      continue;
    }
    if (field === 'month') {
      const value = Number(raw);
      if (value >= 1 && value <= 12) state.filters.push({ field, value });
      continue;
    }
    const values = raw
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
    if (values.length)
      state.filters.push({ field, op: not ? 'not' : 'is', values });
  }
  return state;
};

export const serialize = (state: FilterState): string => {
  const parts: string[] = [];
  const enc = (v: string) => encodeURIComponent(v).replace(/%2C/gi, ',');
  for (const f of state.filters) {
    if (isList(f))
      parts.push(
        f.field +
          (f.op === 'not' ? '!' : '') +
          '=' +
          f.values.map(enc).join(','),
      );
    else if (f.field === 'month') parts.push('month=' + f.value);
    else parts.push(f.field + '=1');
  }
  if (state.shuffle) parts.push('shuffle=' + enc(state.shuffle));
  if (state.sort !== 'oldest') parts.push('sort=' + state.sort);
  if (state.layout !== 'calendar') parts.push('layout=' + state.layout);
  return parts.length ? '?' + parts.join('&') : '';
};

/** The filter type a field holds: getFilter(state, 'run') is a ListFilter. */
export type FilterFor<F extends Field> = F extends ListField
  ? ListFilter
  : F extends 'month'
    ? MonthFilter
    : ToggleFilter;

export const getFilter = <F extends Field>(state: FilterState, field: F) =>
  state.filters.find((f) => f.field === field) as FilterFor<F> | undefined;

/** Put a filter in place of the one on the same field, or append it. */
export const setFilter = (state: FilterState, filter: Filter): FilterState => {
  const i = state.filters.findIndex((f) => f.field === filter.field);
  const filters = state.filters.slice();
  if (i === -1) filters.push(filter);
  else filters[i] = filter;
  return { ...state, filters };
};

export const removeFilter = (
  state: FilterState,
  field: Field,
): FilterState => ({
  ...state,
  filters: state.filters.filter((f) => f.field !== field),
});

/** What matching needs to know about one issue, built once from runs, credits and stories. */
export type Facts = {
  id: string;
  run: string;
  y: number;
  m: number;
  hue: string;
  readable: boolean;
  first: boolean;
  artists: Set<string>;
  writers: Set<string>;
  stories: Set<string>;
};

export const decadeOf = (y: number) => Math.floor(y / 10) * 10 + 's';

const valueMatches = (field: ListField, facts: Facts, value: string) => {
  switch (field) {
    case 'run':
      return facts.run === value;
    case 'decade':
      return decadeOf(facts.y) === value;
    case 'colour':
      return facts.hue === value;
    case 'artist':
      return facts.artists.has(value);
    case 'writer':
      return facts.writers.has(value);
    case 'story':
      return facts.stories.has(value);
  }
};

export const matchOne = (filter: Filter, facts: Facts): boolean => {
  if (!isList(filter)) {
    if (filter.field === 'month') return facts.m === filter.value;
    return filter.field === 'read' ? facts.readable : facts.first;
  }
  const any = filter.values.some((v) => valueMatches(filter.field, facts, v));
  return filter.op === 'is' ? any : !any;
};

export const matches = (state: FilterState, facts: Facts, skip?: Field) =>
  state.filters.every((f) => f.field === skip || matchOne(f, facts));

/**
 * Counts per value of one field with every other filter applied (facet minus
 * itself), so a picker shows what each choice would give.
 */
export const facetCounts = (
  state: FilterState,
  all: Facts[],
  field: ListField,
  valuesOf: (facts: Facts) => Iterable<string>,
) => {
  const counts = new Map<string, number>();
  for (const facts of all) {
    if (!matches(state, facts, field)) continue;
    for (const v of valuesOf(facts)) counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return counts;
};
