import { clock } from './clock';
// One input model for every book in the room (the passport, the photo binder). Arrow keys, the pill's ‹ ›, a click or
// tap on a page and a swipe all write to one target page; the book animates toward it continuously (both engines
// retarget mid-turn: a second press fans the next leaf out behind the first instead of queueing). The pill and the
// caption read the target, so they change on the press, not after the turn. A held arrow key repeats no faster than a
// turn; separate presses are never dropped.
export type PageSource = 'key' | 'repeat' | 'button' | 'click' | 'swipe';
export interface PagedBook {
  count: number;
  get(): number;
  set(k: number): void;
  turnMs: number;
}
// every accepted turn, with how long the press took to land on the main thread (read by the stress test)
export const log: { t: number; src: PageSource; k: number; ms: number }[] = [];
(window as unknown as { __pageLog?: typeof log }).__pageLog = log;
export function pager(book: () => PagedBook | null) {
  let lastRepeat = -1e9;
  return {
    step(d: number, src: PageSource = 'button') {
      const b = book();
      if (!b) return false;
      const now = clock.now();
      if (src === 'repeat' && now - lastRepeat < b.turnMs) return false;
      lastRepeat = now;
      const k = Math.max(0, Math.min(b.count, b.get() + d));
      if (k === b.get()) return false;
      const t0 = performance.now();
      b.set(k);
      // the room renders on demand: a turn asks for the next frame itself, whatever else is (or isn't) moving
      (window as unknown as { __invalidate?: () => void }).__invalidate?.();
      log.push({ t: t0, src, k, ms: performance.now() - t0 });
      if (log.length > 2000) log.shift();
      return true;
    },
  };
}
// the same rate for a held key on things that aren't books (a lifted print stepping through the twelve)
export function repeatGate(ms: number) {
  let last = -1e9;
  return (src: PageSource) => {
    const now = clock.now();
    if (src === 'repeat' && now - last < ms) return false;
    last = now;
    return true;
  };
}
