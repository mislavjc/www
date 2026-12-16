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
import { href, parse, parent, same, type Place } from './places';
import { shows, ticketPath } from './tickets/shows';
export { href, parse, parent, same, SITES, type Site, type Place } from './places';
const TITLES: Record<Place['at'], string> = {
  desk: 'Mislav Jovanic',
  screen: 'Projects',
  shelf: 'Top artists',
  record: 'Top artists',
  table: 'Table',
  shows: 'Shows',
  passport: 'Passport',
  photos: 'Photographs',
  print: 'Photographs',
};

type Entry = { place: Place };
export const phoneQuery = matchMedia('(max-width: 759px), (pointer: coarse) and (max-height: 540px)');
const keep = location.search + location.hash;
let cur: Place = parse();
// cur: where the visitor asked to be (UI follows at once). here: where the camera has arrived (title follows it).
let here: Place = cur;
let projectOrigin: { place: Place; y: number } | undefined;
const subs = new Set<() => void>(),
  hereSubs = new Set<() => void>();
const emit = (s: Set<() => void>) => s.forEach((f) => f());
const shared = cur.at === 'shows' && location.pathname === ticketPath(shows[cur.n - 1]);
history.replaceState({ place: cur } satisfies Entry, '', (shared ? location.pathname : href(cur)) + keep);
addEventListener('popstate', (e) => {
  const p = (e.state as Entry | null)?.place ?? parse();
  if (!same(p, cur)) {
    const origin = projectOrigin;
    projectOrigin = undefined;
    cur = p;
    emit(subs);
    if (origin && same(origin.place, p))
      requestAnimationFrame(() => {
        if (cur === p) scrollTo({ top: origin.y, behavior: 'instant' });
      });
  }
});

export const nav = {
  get: () => cur,
  here: () => here,
  // push: a new step back can return from; replace: the same step refined (another record, another tab)
  go(p: Place, mode: 'push' | 'replace' = 'push') {
    if (same(p, cur)) return;
    const st = history.state as Entry | null;
    if (mode === 'push') {
      projectOrigin =
        phoneQuery.matches && p.at === 'screen' && cur.at !== 'screen' ? { place: cur, y: scrollY } : undefined;
      history.pushState({ place: p } satisfies Entry, '', href(p) + keep);
    } else history.replaceState({ ...st, place: p }, '', href(p) + keep);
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
    const title = p.at === 'shows' ? shows[p.n - 1].artist : TITLES[p.at];
    document.title = p.at === 'desk' ? TITLES.desk : title + ' · Mislav Jovanic';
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
