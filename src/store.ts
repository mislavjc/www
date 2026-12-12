import { useSyncExternalStore } from 'react';
import { createRoom, deskTargets } from './world/state';
export type { Target } from './world/state';

export const room = createRoom();
room.set({ targets: Object.values(deskTargets) });
export function useRoom<T>(sel: (s: ReturnType<typeof room.get>) => T): T {
  return useSyncExternalStore(room.subscribe, () => sel(room.get()));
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
