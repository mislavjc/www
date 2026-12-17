import type * as THREE from 'three';
import type { Place } from '../nav';
import type { Lcd } from './protocol';
import { ticketCount } from '../tickets/shows';

// A picked thing in the room. World components register targets; the UI layer (labels, keyboard, WWW-9's record
// card) reads them. Nothing here re-renders per frame: positions go straight to DOM refs.
export interface Target {
  id: string;
  in: Place['at']; // the place where it is pickable
  order: number; // ←/→ order
  label: string;
  sub?: string;
  quiet?: boolean; // pickable, but no prompt of its own (a second way into a place that already has one)
  go?: Place; // where a click takes you (none: a label only, like the clock)
}
export interface SceneTarget extends Target {
  object: THREE.Object3D;
  outline?: THREE.Object3D;
}
export const ticketTarget = {
  id: 'tickets',
  in: 'desk',
  order: 4,
  label: 'Shows',
  sub: ticketCount,
  go: { at: 'shows', n: 1 },
} satisfies Target;
export const deskTargets = {
  shelf: { id: 'shelf', in: 'desk', order: 0, label: 'Records', sub: 'Top artists', go: { at: 'shelf' } },
  monitor: {
    id: 'monitor',
    in: 'desk',
    order: 1,
    label: 'Projects',
    sub: 'Photography',
    go: { at: 'screen', tab: 'photography' },
  },
  passport: { id: 'passport', in: 'desk', order: 2, label: 'Passport', sub: '54 countries', go: { at: 'passport' } },
  photos: { id: 'photos', in: 'desk', order: 3, label: 'Photos', sub: '12 prints', go: { at: 'photos' } },
} satisfies Record<string, Target>;
type State<T extends Target> = {
  lcd: Lcd | null;
  fujiError: boolean;
  sheet: string | null;
  fallback: boolean;
  targets: T[];
  hover: string | null;
  spread: number;
  bspread: number;
  tti: number;
  turning: boolean;
};
export function createRoom<T extends Target = Target>() {
  let s: State<T> = {
    lcd: null,
    fujiError: false,
    sheet: null,
    fallback: false,
    targets: [],
    hover: null,
    spread: 0,
    bspread: 0,
    tti: 0,
    turning: false,
  };
  const subs = new Set<() => void>();
  const room = {
    get: () => s,
    set(p: Partial<State<T>>) {
      s = { ...s, ...p };
      subs.forEach((f) => f());
    },
    subscribe: (f: () => void) => {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
    targetsIn: (at: Place['at']) => s.targets.filter((t) => t.in === at),
    hovered: () => s.targets.find((t) => t.id === s.hover) ?? null,
  };
  return room;
}
