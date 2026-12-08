import {
  attachStories,
  buildFacts,
  valuesOf,
  type RunRow,
} from 'app/lab/back-issues/lib/facts';
import {
  EMPTY,
  FIELDS,
  facetCounts,
  matches,
  parse,
  serialize,
  type Field,
  type Filter,
  type FilterState,
  type ListField,
  type Operator,
} from 'app/lab/back-issues/lib/filters';
import { parseSnippet } from 'app/lab/back-issues/lib/fulltext';
import { score } from 'app/lab/back-issues/lib/search';
import { resultsSentence } from 'app/lab/back-issues/lib/sentence';
import { createFilterStore } from 'app/lab/back-issues/lib/use-filters';
import assert from 'node:assert/strict';
import { describe, it } from 'vite-plus/test';

/** Values as the URL carries them: slugs, decades, hues, with dashes and digits. */
const SAMPLE: Record<ListField, string[]> = {
  run: ['weird-tales', 'amazing-stories', 'byte'],
  decade: ['1930s', '1920s', '1950s'],
  colour: ['red', 'orange', 'neutral'],
  artist: ['virgil-finlay', 'c-c-senf', 'hugh-rankin'],
  writer: ['h-p-lovecraft', 'seabury-quinn', 'eli-colter'],
  story: ['the-call-of-cthulhu', 'the-werewolf-of-ponkert', 'finger'],
};

const filterFor = (field: Field, op: Operator, n: number, salt = 0): Filter => {
  if (field === 'read' || field === 'first') return { field };
  if (field === 'month') return { field, value: ((n + salt) % 12) + 1 };
  return { field, op, values: SAMPLE[field].slice(0, n) };
};

const roundTrip = (state: FilterState) => parse(serialize(state));

describe('back issues filter URL', () => {
  it('round-trips every field with every operator and value count', () => {
    for (const field of FIELDS)
      for (const op of ['is', 'not'] as const)
        for (const n of [1, 2, 3]) {
          const state: FilterState = {
            ...EMPTY,
            filters: [filterFor(field, op, n)],
          };
          assert.deepEqual(roundTrip(state), state, serialize(state));
        }
  });

  it('round-trips every month', () => {
    for (let value = 1; value <= 12; value++) {
      const state: FilterState = {
        ...EMPTY,
        filters: [{ field: 'month', value }],
      };
      assert.equal(serialize(state), '?month=' + value);
      assert.deepEqual(roundTrip(state), state);
    }
  });

  it('round-trips every combination of fields, operators, sort, layout and shuffle, in chip order', () => {
    let checked = 0;
    for (let mask = 1; mask < 1 << FIELDS.length; mask++) {
      const fields = FIELDS.filter((_, i) => mask & (1 << i));
      for (const flip of [0, 1]) {
        const filters = fields.map((field, i) =>
          filterFor(field, (i + flip) % 2 ? 'not' : 'is', (i % 3) + 1, mask),
        );
        const ordered = flip ? filters.slice().reverse() : filters;
        const state: FilterState = {
          filters: ordered,
          sort: mask % 2 ? 'newest' : 'oldest',
          layout: mask % 3 ? 'calendar' : 'wall',
          ...(mask % 5 ? {} : { shuffle: 'seed' + mask }),
        };
        assert.deepEqual(roundTrip(state), state, serialize(state));
        checked++;
      }
    }
    assert.equal(checked, ((1 << FIELDS.length) - 1) * 2);
  });

  it('keeps the URL readable: names, ! for not, commas for any of, defaults omitted', () => {
    const state: FilterState = {
      ...EMPTY,
      filters: [
        { field: 'run', op: 'is', values: ['weird-tales', 'amazing-stories'] },
        { field: 'decade', op: 'not', values: ['1930s'] },
        { field: 'read' },
      ],
    };
    assert.equal(
      serialize(state),
      '?run=weird-tales,amazing-stories&decade!=1930s&read=1',
    );
    assert.equal(serialize(EMPTY), '');
  });
});

type FakeWindow = Parameters<typeof createFilterStore>[0] & {
  entries: string[];
  index: number;
  back(): void;
};

const fakeWindow = (search = ''): FakeWindow => {
  const listeners = new Set<() => void>();
  const win: FakeWindow = {
    entries: ['/lab/back-issues' + search],
    index: 0,
    location: { pathname: '/lab/back-issues', search, hash: '' },
    history: {
      state: null,
      pushState(_data, _unused, url) {
        win.entries = win.entries.slice(0, win.index + 1).concat(String(url));
        win.index++;
        win.location.search = new URL(String(url), 'https://x.test').search;
      },
      replaceState(_data, _unused, url) {
        win.entries[win.index] = String(url);
        win.location.search = new URL(String(url), 'https://x.test').search;
      },
    },
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
    back() {
      win.index--;
      win.location.search = new URL(
        win.entries[win.index],
        'https://x.test',
      ).search;
      for (const listener of listeners) listener();
    },
  };
  return win;
};

describe('back issues filter store (the hook’s URL writes)', () => {
  it('writes every combination to the URL and reads the same state back', () => {
    const win = fakeWindow();
    const store = createFilterStore(win);
    for (let mask = 1; mask < 1 << FIELDS.length; mask += 7) {
      const filters = FIELDS.filter((_, i) => mask & (1 << i)).map((field, i) =>
        filterFor(field, i % 2 ? 'not' : 'is', (i % 3) + 1, mask),
      );
      const state: FilterState = { ...EMPTY, filters };
      store.set(state);
      assert.equal(win.location.search, serialize(state));
      assert.deepEqual(store.get(), parse(win.location.search));
      assert.deepEqual(store.get(), state);
    }
  });

  it('pushes one entry per chip decision so Back removes the last filter', () => {
    const win = fakeWindow();
    const store = createFilterStore(win);
    let heard = 0;
    store.subscribe(() => heard++);
    const run: Filter = { field: 'run', op: 'is', values: ['weird-tales'] };
    const decade: Filter = { field: 'decade', op: 'is', values: ['1930s'] };
    store.set({ ...EMPTY, filters: [run] });
    store.set({ ...EMPTY, filters: [run, decade] });
    assert.equal(win.entries.length, 3);
    assert.equal(win.location.search, '?run=weird-tales&decade=1930s');
    win.back();
    assert.deepEqual(store.get().filters, [run]);
    win.back();
    assert.deepEqual(store.get().filters, []);
    assert.equal(heard, 4);
  });

  it('replaces the entry while typing and skips writes that change nothing', () => {
    const win = fakeWindow('?colour=red');
    const store = createFilterStore(win);
    store.set(
      {
        ...EMPTY,
        filters: [{ field: 'colour', op: 'is', values: ['red', 'orange'] }],
      },
      { push: false },
    );
    assert.equal(win.entries.length, 1);
    assert.equal(win.location.search, '?colour=red,orange');
    store.set(store.get());
    assert.equal(win.entries.length, 1);
    assert.equal(store.get(), store.get());
  });
});

const runs: RunRow[] = [
  {
    slug: 'weird-tales',
    name: 'Weird Tales',
    from: 1923,
    to: 1954,
    issues: [
      {
        id: 'wt-1923-03',
        y: 1923,
        m: 3,
        label: 'Mar 1923',
        c: '#c62d21',
        s: '#000000',
        p: '#c62d21',
        a: 0.7,
        leaves: 100,
        t: 'A',
        h: 'red',
      },
      {
        id: 'wt-1932-05',
        y: 1932,
        m: 5,
        label: 'May 1932',
        c: '#c62d21',
        s: '#000000',
        p: '#c62d21',
        a: 0.7,
        t: 'C',
        h: 'red',
      },
      {
        id: 'wt-1933-06',
        y: 1933,
        m: 6,
        label: 'Jun 1933',
        c: '#2a5fb0',
        s: '#000000',
        p: '#2a5fb0',
        a: 0.7,
        t: 'C',
        h: 'blue',
      },
    ],
  },
  {
    slug: 'worlds-of-if',
    name: 'Worlds of If',
    from: 1952,
    to: 1974,
    issues: [
      {
        id: 'if-1952-03',
        y: 1952,
        m: 3,
        label: 'Mar 1952',
        c: '#e07a1f',
        s: '#000000',
        p: '#e07a1f',
        a: 0.7,
        t: 'D',
        h: 'orange',
      },
    ],
  },
];

const index = () =>
  buildFacts({
    runs,
    credits: {
      'wt-1932-05': { cover: [1], writer: [2] },
      'if-1952-03': { artist: [1] },
    },
    people: [
      {
        id: 1,
        slug: 'virgil-finlay',
        name: 'Virgil Finlay',
        n: { cover: 1, artist: 1 },
        total: 2,
      },
      {
        id: 2,
        slug: 'seabury-quinn',
        name: 'Seabury Quinn',
        n: { writer: 1 },
        total: 1,
      },
    ],
  });

describe('back issues facts, matching and the results sentence', () => {
  it('builds facts: first issues, readable tier A, people by slug', () => {
    const facts = index();
    const wt = facts.byId.get('wt-1923-03')!;
    assert.equal(wt.first, true);
    assert.equal(wt.readable, true);
    assert.equal(facts.byId.get('wt-1932-05')!.readable, false);
    assert.deepEqual(
      [...facts.byId.get('wt-1932-05')!.artists],
      ['virgil-finlay'],
    );
    assert.deepEqual(
      [...facts.byId.get('if-1952-03')!.artists],
      ['virgil-finlay'],
    );
  });

  it('matches is, is not and any-of, and counts facets minus themselves', () => {
    const facts = index();
    const state = parse('?colour=red&run!=worlds-of-if');
    assert.deepEqual(
      facts.facts.filter((f) => matches(state, f)).map((f) => f.id),
      ['wt-1923-03', 'wt-1932-05'],
    );
    const counts = facetCounts(
      state,
      facts.facts,
      'colour',
      valuesOf('colour'),
    );
    assert.equal(counts.get('red'), 2);
    assert.equal(counts.get('blue'), 1);
    assert.equal(counts.get('orange'), undefined);
  });

  it('matches stories once stories.json is attached', () => {
    const facts = attachStories(index(), [
      ['The Werewolf of Ponkert', 'wt-1932-05', [2]],
    ]);
    const state = parse('?story=the-werewolf-of-ponkert');
    assert.deepEqual(
      facts.facts.filter((f) => matches(state, f)).map((f) => f.id),
      ['wt-1932-05'],
    );
  });

  it('writes direction B’s sentence', () => {
    const facts = index();
    assert.equal(
      resultsSentence(
        parse('?run=weird-tales&decade=1930s&colour=red'),
        116,
        facts,
      ),
      '116 issues of Weird Tales from the 1930s in red by anyone',
    );
    assert.equal(
      resultsSentence(
        parse('?run!=worlds-of-if&artist=virgil-finlay&read=1'),
        1,
        facts,
      ),
      '1 issue you can read here of every run but Worlds of If drawn by Virgil Finlay',
    );
    assert.equal(
      resultsSentence(EMPTY, 1456, facts),
      '1,456 issues of every run by anyone',
    );
  });
});

describe('back issues search helpers', () => {
  it('needs every word of the query to land', () => {
    assert.ok(score('The Werewolf of Ponkert', 'were'));
    assert.ok(score('Weird Tales May 1924', 'weird 1924'));
    assert.equal(score('Weird Tales May 1924', 'were'), undefined);
  });

  it('strips IA match markers and keeps their offsets', () => {
    const { snippet, hits } = parseSnippet(
      'the <IA_FTS_MATCH>werewolf</IA_FTS_MATCH>\nof   {{{Ponkert}}}',
    );
    assert.equal(snippet, 'the werewolf of Ponkert');
    assert.deepEqual(
      hits.map(([s, e]) => snippet.slice(s, e)),
      ['werewolf', 'Ponkert'],
    );
  });
});
