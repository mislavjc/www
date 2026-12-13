import { concerts } from '../../lib/data';

export const shows = concerts.flatMap(({ artist, acts, location, date }) =>
  (acts ?? [artist]).map((name) => ({ artist: name, location, date })),
);
export const ticketCount = `${shows.length} ticket stubs`;

export function showLabel(n: number) {
  const { artist, location, date } = shows[n - 1];
  return `${artist}, ${location}, ${date}. Ticket ${n} of ${shows.length}`;
}
