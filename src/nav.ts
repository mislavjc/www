import { useSyncExternalStore } from 'react';

// Places and their URLs, matching WWW-9's prototype (src/nav.ts there):
//   desk      /                  the room at rest
//   screen    /<site>            seated at the monitor on that tab (/constellator, /stamped, /doseg, …)
//   shelf     /top-artists       the record shelf
//   record    /top-artists/:n    record n pulled off the shelf
//   passport  /passport          the passport, open on the table
//   table     /table             desk-down view: the passport and the photo binder
//   photos    /photographs       the photo binder, open on the table (WWW-40)
//   print     /photographs/:n    print n lifted out of its sleeve
export const SITES = ['photography', 'doseg', 'stamped', 'logokod', 'acj', 'constellator', 'cadro'] as const;
export type Site = (typeof SITES)[number];
export type Place =
  | { at: 'desk' }
  | { at: 'screen'; tab: Site }
  | { at: 'shelf' }
  | { at: 'record'; n: number }
  | { at: 'table' }
  | { at: 'passport' }
  | { at: 'photos' }
  | { at: 'print'; n: number };

export function parse(u: Location | URL = location): Place {
  const [a = '', b = ''] = u.pathname.split('/').filter(Boolean);
  if (!a) return { at: 'desk' };
  if ((SITES as readonly string[]).includes(a)) return { at: 'screen', tab: a as Site };
  if (a === 'top-artists') {
    const n = Number(b);
    return n >= 1 && n <= 8 ? { at: 'record', n } : { at: 'shelf' };
  }
  if (a === 'passport') return { at: 'passport' };
  if (a === 'photographs') {
    const n = Number(b);
    return n >= 1 && n <= 12 ? { at: 'print', n } : { at: 'photos' };
  }
  if (a === 'table') return { at: 'table' };
  if (a === 'projects') return { at: 'screen', tab: 'photography' };
  return { at: 'desk' };
}
export function href(p: Place): string {
  switch (p.at) {
    case 'desk':
      return '/';
    case 'screen':
      return '/' + p.tab;
    case 'shelf':
      return '/top-artists';
    case 'record':
      return '/top-artists/' + p.n;
    case 'table':
      return '/table';
    case 'passport':
      return '/passport';
    case 'photos':
      return '/photographs';
    case 'print':
      return '/photographs/' + p.n;
  }
}
export const same = (a: Place, b: Place) => href(a) === href(b);
export const parent = (p: Place): Place | null =>
  p.at === 'record'
    ? { at: 'shelf' }
    : p.at === 'passport' || p.at === 'photos'
      ? { at: 'table' }
      : p.at === 'print'
        ? { at: 'photos' }
        : p.at === 'desk'
          ? null
          : { at: 'desk' };
const TITLES: Record<Place['at'], string> = {
  desk: 'Mislav Jovanic',
  screen: 'Projects',
  shelf: 'Top artists',
  record: 'Top artists',
  table: 'Table',
  passport: 'Passport',
  photos: 'Photographs',
  print: 'Photographs',
};

type Entry = { place: Place };
const keep = location.search + location.hash;
let cur: Place = parse();
// cur: where the visitor asked to be (UI follows at once). here: where the camera has arrived (title follows it).
let here: Place = cur;
const subs = new Set<() => void>(),
  hereSubs = new Set<() => void>();
const emit = (s: Set<() => void>) => s.forEach((f) => f());
history.replaceState({ place: cur } satisfies Entry, '', href(cur) + keep);
addEventListener('popstate', (e) => {
  const p = (e.state as Entry | null)?.place ?? parse();
  if (!same(p, cur)) {
    cur = p;
    emit(subs);
  }
});

export const nav = {
  get: () => cur,
  here: () => here,
  // push: a new step back can return from; replace: the same step refined (another record, another tab)
  go(p: Place, mode: 'push' | 'replace' = 'push') {
    if (same(p, cur)) return;
    const st = history.state as Entry | null;
    if (mode === 'push') history.pushState({ place: p } satisfies Entry, '', href(p) + keep);
    else history.replaceState({ ...st, place: p }, '', href(p) + keep);
    cur = p;
    emit(subs);
  },
  up() {
    const u = parent(cur);
    if (u) nav.go(u);
  },
  arrived(p: Place) {
    if (!same(p, cur) || same(p, here)) return;
    here = p;
    document.title = p.at === 'desk' ? TITLES.desk : TITLES[p.at] + ' · Mislav Jovanic';
    emit(hereSubs);
  },
  subscribe: (f: () => void) => {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
  subscribeHere: (f: () => void) => {
    hereSubs.add(f);
    return () => {
      hereSubs.delete(f);
    };
  },
};
export const usePlace = () => useSyncExternalStore(nav.subscribe, nav.get);
export const useHere = () => useSyncExternalStore(nav.subscribeHere, nav.here);
