import { useSyncExternalStore } from 'react';
import type * as THREE from 'three';
import type { Place } from './nav';

// A picked thing in the room. World components register targets; the UI layer (labels, keyboard, WWW-9's record
// card) reads them. Nothing here re-renders per frame: positions go straight to DOM refs.
export interface Target {
  id: string;
  in: Place['at']; // the place where it is pickable
  order: number; // ←/→ order
  label: string;
  sub?: string;
  object: THREE.Object3D; // hover outline + label anchor
  outline?: THREE.Object3D; // drawn for the outline and label instead (a proxy for shapes bent on the GPU)
  quiet?: boolean; // pickable, but no prompt of its own (a second way into a place that already has one)
  go?: Place; // where a click takes you (none: a label only, like the clock)
}
type State = {
  targets: Target[];
  hover: string | null;
  spread: number;
  bspread: number;
  tti: number;
  turning: boolean;
};
let s: State = { targets: [], hover: null, spread: 0, bspread: 0, tti: 0, turning: false };
const subs = new Set<() => void>();
export const room = {
  get: () => s,
  set(p: Partial<State>) {
    s = { ...s, ...p };
    subs.forEach((f) => f());
  },
  subscribe: (f: () => void) => {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
  register(t: Target) {
    room.set({ targets: [...s.targets.filter((x) => x.id !== t.id), t].toSorted((a, b) => a.order - b.order) });
    return () => room.set({ targets: s.targets.filter((x) => x !== t) });
  },
  targetsIn: (at: Place['at']) => s.targets.filter((t) => t.in === at),
  hovered: () => s.targets.find((t) => t.id === s.hover) ?? null,
};
export function useRoom<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(room.subscribe, () => sel(s));
}

// DOM nodes the render loop writes to directly (label position), set by the UI layer
// the scene tag's point (canvas px, set by the frame loop) and the hook that re-places the tag when it moves
export const domRefs: {
  tagAt: { x: number; y: number } | null;
  tagMoved: (() => void) | null;
  pp: HTMLElement | null;
  rec: HTMLElement | null;
  bp: HTMLElement | null;
} = { tagAt: null, tagMoved: null, pp: null, rec: null, bp: null };
