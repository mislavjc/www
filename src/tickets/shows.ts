import { concerts } from '../../lib/data';

export const shows = concerts;

export function showLabel(n: number) {
  const { artist, location, date } = shows[n - 1];
  return `${artist}, ${location}, ${date}. Ticket ${n} of ${shows.length}`;
}
