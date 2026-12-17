import { shows, ticketPath } from './tickets/shows';

export const SITES = [
  'photography',
  'ferry',
  'rack',
  'doseg',
  'stamped',
  'logokod',
  'acj',
  'constellator',
  'cadro',
] as const;
export type Site = (typeof SITES)[number];
export type Place =
  | { at: 'desk' }
  | { at: 'screen'; tab: Site; issue?: string }
  | { at: 'shelf' }
  | { at: 'record'; n: number }
  | { at: 'table' }
  | { at: 'shows'; n: number }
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
  if (a === 'shows') {
    const index = shows.findIndex((show) => ticketPath(show) === `/shows/${b}`);
    if (index !== -1) return { at: 'shows', n: index + 1 };
    const n = Number(b);
    return { at: 'shows', n: Number.isInteger(n) && n >= 1 && n <= shows.length ? n : 1 };
  }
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
    case 'shows':
      return p.n === 1 ? '/shows' : `/shows/${p.n}`;
    case 'photos':
      return '/photographs';
    case 'print':
      return '/photographs/' + p.n;
  }
}
export const same = (a: Place, b: Place) => href(a) === href(b);
export const stepTicket = (n: number, d: number): Place => ({
  at: 'shows',
  n: ((n - 1 + d + shows.length) % shows.length) + 1,
});
export const roomPlace = (place: Place, phone: boolean): Place =>
  phone && place.at === 'screen' ? { at: 'desk' } : place;
export const parent = (p: Place): Place | null =>
  p.at === 'record'
    ? { at: 'shelf' }
    : p.at === 'passport' || p.at === 'photos' || p.at === 'shows'
      ? { at: 'table' }
      : p.at === 'print'
        ? { at: 'photos' }
        : p.at === 'desk'
          ? null
          : { at: 'desk' };
