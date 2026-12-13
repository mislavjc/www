import { nav } from './nav';
import { room } from './store';
import { engine } from './world/client';
import { SPREAD_COUNT } from './passport40/spreads';
import { pager, repeatGate, type PageSource } from './engine/pages';
import { roomSound } from './roomSound';
import { stepTicket } from './places';

// the few verbs the scene, the keyboard and the controls share
const passportPages = pager(
  () =>
    engine && {
      count: SPREAD_COUNT,
      get: () => room.get().spread,
      set: (k) => {
        engine!.passport.go(k);
        room.set({ spread: k });
        roomSound.play('page');
      },
      turnMs: 420,
    },
);
const binderPages = pager(
  () =>
    engine && {
      count: engine.binder.count,
      get: () => room.get().bspread,
      set: (k) => {
        engine!.binder.go(k);
        room.set({ bspread: k });
        roomSound.play('page');
      },
      turnMs: 420,
    },
);
const printGate = repeatGate(420);
const ticketGate = repeatGate(240);
export function cycleTicket(d: number, src: PageSource = 'button') {
  const p = nav.get();
  if (p.at !== 'shows' || !ticketGate(src)) return;
  const next = stepTicket(p.n, d);
  nav.go(next, 'replace');
  engine?.ticketCue(next.n);
}
// back from the first spread closes the book (it stays here, closed, until turned open again or left)
export function flip(d: number, src: PageSource = 'button') {
  passportPages.step(d, src);
}
const recordGate = repeatGate(420);
export function cycleRecord(d: number, src: PageSource = 'button') {
  const p = nav.get();
  if (p.at !== 'record' || !recordGate(src)) return;
  const list = room.targetsIn('shelf');
  const k = list.findIndex((t) => t.id === 'rec' + p.n);
  const next = list[(k + d + list.length) % list.length];
  if (next?.go) nav.go(next.go, 'replace');
}
// the photo binder: a sleeve at a time, through the same model
export function turnBinder(d: number, src: PageSource = 'button') {
  binderPages.step(d, src);
}
// a lifted print steps through all twelve, the binder turning to each one's sleeve on the way
export function cyclePrint(d: number, src: PageSource = 'button') {
  const p = nav.get();
  if (p.at !== 'print' || !printGate(src)) return;
  nav.go({ at: 'print', n: ((p.n - 1 + d + 12) % 12) + 1 }, 'replace');
}
