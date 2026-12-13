// The room's keyboard. The page scrolls natively, always: arrows, Space, Page Up/Down and Home/End are never taken at
// page level. The room's keys are letters (or numbers, or WASD: ?keys=a|b|c, a by default), shown in the prompt bar;
// arrows act only inside a held thing that doesn't scroll (a pulled record, the open passport). Any modifier, typing in
// a field, or being seated at a live site (only Esc there) leaves the key alone, and nothing that isn't ours is
// prevented. Works from a cold load, no click needed (registered at the first paint).
import { nav, parent, type Place } from '../nav';
import { room, type Target } from '../store';
import { flip, cycleRecord, turnBinder, cyclePrint, cycleTicket } from '../actions';
import { ticketTarget } from '../world/state';
import type { PageSource } from '../engine/pages';
import { registerShortcut } from '@ui-sdk/react/shortcuts';
import { engine } from '../world/client';
import { roomSound } from '../roomSound';

export type Scheme = 'a' | 'b' | 'c';
export const SCHEME: Scheme = (() => {
  const k = new URLSearchParams(location.search).get('keys');
  return k === 'b' || k === 'c' ? k : 'a';
})();
export type Prompt = {
  id: string;
  label: string;
  key: string;
  keys: string[];
  run: (src?: PageSource) => void;
  kind: 'in' | 'up' | 'side' | 'pick';
};

export const AT: Record<Place['at'], string> = {
  desk: 'At the desk',
  screen: 'At the screen',
  shelf: 'At the shelf',
  record: 'Holding a record',
  table: 'At the table',
  shows: 'Shows',
  passport: 'Reading the passport',
  photos: 'Looking at photographs',
  print: 'Holding a print',
};
const UP: Partial<Record<Place['at'], string>> = {
  screen: 'Stand up',
  shelf: 'Desk',
  record: 'Put it back',
  table: 'Desk',
  shows: 'Put back',
  passport: 'Close',
  photos: 'Close',
  print: 'Put it back',
};
const LABEL: Record<string, string> = { tpassport: 'Passport', tphotos: 'Photos' };
// a: the letter of the place (R records, P projects, T table and its passport, F photos (P is taken), D desk); c: WASD
// toward neighbours (the binder lies left of the passport: A), E to use what's in front of you, Q back
const LETTER: Record<string, string> = {
  tickets: 'S',
  ttickets: 'S',
  shelf: 'R',
  monitor: 'P',
  passport: 'T',
  photos: 'F',
  tmonitor: 'P',
  tpassport: 'T',
  tphotos: 'F',
};
const WASD: Record<string, string> = {
  tickets: 'C',
  ttickets: 'C',
  shelf: 'A',
  monitor: 'W',
  passport: 'S',
  photos: 'D',
  tmonitor: 'W',
  tpassport: 'E',
  tphotos: 'A',
};
const ORDER = ['shelf', 'monitor', 'passport', 'photos', 'tickets', 'tmonitor', 'tpassport', 'tphotos', 'ttickets'];

const hoverOf = (list: Target[]) => list.find((t) => t.id === room.get().hover) ?? list[0];
export function pickRecord(d: number) {
  const list = room.targetsIn('shelf');
  if (!list.length) return;
  const i = list.findIndex((t) => t.id === room.get().hover);
  room.set({ hover: list[((i < 0 ? 0 : i) + d + list.length) % list.length].id });
  (window as unknown as { __invalidate?: () => void }).__invalidate?.();
}

export function prompts(place: Place): Prompt[] {
  const out: Prompt[] = [];
  const add = (p: Omit<Prompt, 'key'> & { key?: string }) => out.push({ ...p, key: p.key ?? p.keys[0] });
  if (place.at === 'desk' || place.at === 'table') {
    const list = room
      .targetsIn(place.at)
      .filter((t) => t.go && !t.quiet)
      .toSorted((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
    if (place.at === 'desk' && !list.some((t) => t.id === ticketTarget.id)) list.push(ticketTarget);
    list.forEach((t, i) => {
      const k = SCHEME === 'a' ? LETTER[t.id] : SCHEME === 'b' ? String(i + 1) : WASD[t.id];
      add({
        id: t.id,
        label: LABEL[t.id] ?? t.label,
        keys: [k ?? String(i + 1)],
        run: () => nav.go(t.go!),
        kind: 'in',
      });
    });
  } else if (place.at === 'shelf') {
    const list = room.targetsIn('shelf'),
      t = hoverOf(list);
    if (SCHEME === 'c')
      add({
        id: 'choose',
        label: `${list.length} records`,
        key: 'A D',
        keys: ['A', 'D'],
        run: () => pickRecord(1),
        kind: 'pick',
      });
    else
      add({ id: 'choose', label: 'Next', keys: [SCHEME === 'a' ? 'N' : '1'], run: () => pickRecord(1), kind: 'pick' });
    if (t)
      add({
        id: t.id,
        label: t.label,
        keys: [SCHEME === 'a' ? 'O' : SCHEME === 'b' ? '2' : 'E'],
        run: () => nav.go(t.go!),
        kind: 'in',
      });
  } else if (place.at === 'shows' || place.at === 'record') {
    const cycle = place.at === 'shows' ? cycleTicket : cycleRecord;
    add({
      id: 'prev',
      label: 'Previous',
      keys: SCHEME === 'c' ? ['←', 'A'] : ['←'],
      run: (src) => cycle(-1, src),
      kind: 'side',
    });
    add({
      id: 'next',
      label: 'Next',
      keys: SCHEME === 'c' ? ['→', 'D'] : ['→'],
      run: (src) => cycle(1, src),
      kind: 'side',
    });
  } else if (place.at === 'photos') {
    add({
      id: 'prev',
      label: 'Back',
      keys: SCHEME === 'c' ? ['←', 'A'] : ['←'],
      run: (src) => turnBinder(-1, src),
      kind: 'side',
    });
    add({
      id: 'next',
      label: 'Turn',
      keys: SCHEME === 'c' ? ['→', 'D'] : ['→'],
      run: (src) => turnBinder(1, src),
      kind: 'side',
    });
  } else if (place.at === 'print') {
    add({
      id: 'prev',
      label: 'Previous',
      keys: SCHEME === 'c' ? ['←', 'A'] : ['←'],
      run: (src) => cyclePrint(-1, src),
      kind: 'side',
    });
    add({
      id: 'next',
      label: 'Next',
      keys: SCHEME === 'c' ? ['→', 'D'] : ['→'],
      run: (src) => cyclePrint(1, src),
      kind: 'side',
    });
  } else if (place.at === 'passport') {
    add({
      id: 'prev',
      label: 'Back',
      keys: SCHEME === 'c' ? ['←', 'A'] : ['←'],
      run: (src) => flip(-1, src),
      kind: 'side',
    });
    add({
      id: 'next',
      label: 'Turn',
      keys: SCHEME === 'c' ? ['→', 'D'] : ['→'],
      run: (src) => flip(1, src),
      kind: 'side',
    });
  }
  const up = parent(place);
  if (up) {
    const keys = [
      'Esc',
      ...(SCHEME === 'a' && up.at === 'desk' && place.at !== 'screen' ? ['D'] : []),
      ...(SCHEME === 'c' && place.at !== 'screen' ? ['Q'] : []),
    ];
    add({
      id: 'up',
      label: UP[place.at] ?? 'Back',
      key: keys[keys.length - 1] === 'Esc' ? 'Esc' : keys[1],
      keys,
      run: () => nav.up(),
      kind: 'up',
    });
  }
  return out;
}
export const holding = (p: Place) =>
  p.at === 'record' || p.at === 'passport' || p.at === 'screen' || p.at === 'photos' || p.at === 'print';

// the bar lights the prompt a key ran
type Pressed = (id: string) => void;
const listeners = new Set<Pressed>();
export const onPressed = (f: Pressed) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};
// a prompt run from its key or its button: the bar hears it first (press state, then the hand-off into travel)
export function runPrompt(p: Prompt, src?: PageSource) {
  listeners.forEach((f) => f(p.id));
  p.run(src);
}

// keys go through UI SDK's shared shortcuts (one listener, our keys only, modifiers and text fields left alone): the
// keys this place answers are read on every press, so nothing else is ever registered or prevented
const SDK: Record<string, string> = { Esc: 'escape', '←': 'arrowleft', '→': 'arrowright' };
export const sdkKey = (k: string) => SDK[k] ?? k.toLowerCase();
const fromEvent = (e: KeyboardEvent) =>
  e.key === 'Escape' ? 'Esc' : e.key === 'ArrowLeft' ? '←' : e.key === 'ArrowRight' ? '→' : e.key.toUpperCase();
function live(place: Place) {
  const list = prompts(place);
  // seated at a site, only the way out; arrows only inside a held thing (prompts() lists them only there)
  return place.at === 'screen' ? list.filter((p) => p.keys.includes('Esc')) : list;
}
let focused = '',
  hovered = '';
const held = new Map<string, string>();
function hint() {
  const key = hovered || focused;
  engine?.keys({ kind: 'hint', keys: key ? key.split(' ') : [] });
}
function clearHints() {
  if (!focused && !hovered) return;
  focused = hovered = '';
  hint();
}
export function keyHint(key: string) {
  return {
    onFocus: () => {
      focused = key;
      hint();
    },
    onBlur: () => {
      if (focused === key) focused = '';
      hint();
    },
    onMouseEnter: () => {
      if (!matchMedia('(hover: hover)').matches) return;
      hovered = key;
      hint();
    },
    onMouseLeave: () => {
      if (hovered === key) hovered = '';
      hint();
    },
  };
}
export function pressKey(e: KeyboardEvent) {
  if (e.repeat) return;
  const key = fromEvent(e);
  held.set(e.code || key, key);
  engine?.keys({ kind: 'down', key });
}
function reset() {
  if (!held.size && !focused && !hovered) return;
  held.clear();
  focused = hovered = '';
  engine?.keys({ kind: 'reset' });
}
let on = false;
export function installKeys() {
  if (on) return;
  on = true;
  nav.subscribe(clearHints);
  addEventListener(
    'keyup',
    (e) => {
      if (!held.size) return;
      const code = e.code || fromEvent(e);
      const key = held.get(code);
      if (key && held.delete(code)) engine?.keys({ kind: 'up', key });
    },
    true,
  );
  addEventListener('blur', reset);
  addEventListener('pagehide', reset);
  addEventListener('pointercancel', reset);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) reset();
  });
  registerShortcut(
    () => [...new Set(live(nav.get()).flatMap((p) => p.keys.map(sdkKey)))].join(' ') || null,
    (e) => {
      const place = nav.get(),
        k = fromEvent(e);
      // a held key repeats only the page turns (rate-limited to a turn by the page model); letters fire once per press
      if (place.at === 'shelf' && e.repeat) return;
      if (place.at === 'shelf' && SCHEME === 'c' && (k === 'A' || k === 'D')) {
        pressKey(e);
        listeners.forEach((f) => f('choose'));
        pickRecord(k === 'D' ? 1 : -1);
        return;
      }
      const p = live(place).find((x) => x.keys.includes(k));
      if (p && e.repeat && p.kind !== 'side') return;
      if (p) {
        if (place.at === 'desk' && p.id !== 'monitor') roomSound.play('key');
        pressKey(e);
        runPrompt(p, e.repeat ? 'repeat' : 'key');
      }
    },
    { description: 'Move around the room', repeat: true },
  );
}
(window as unknown as { __keys?: () => string }).__keys = () =>
  prompts(nav.get())
    .map((p) => `${p.keys.join('/')} ${p.label}`)
    .join(' · ');
