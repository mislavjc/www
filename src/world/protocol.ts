import type { Place, Site } from '../nav';
import type { Target } from '../store';
import type { perf } from '../perf';

export type Mode = 'hic' | 'css3d' | 'snap';
export type Size = { width: number; height: number; dpr: number; bottom: number; phone: boolean };
export type Start = {
  canvas: OffscreenCanvas | HTMLCanvasElement;
  place: Place;
  size: Size;
  model: string;
  hic: boolean;
  coarse: boolean;
  fine: boolean;
  reduced: boolean;
  phone: boolean;
  search: string;
};
export type Point = { x: number; y: number };
export type Lcd = { left: number; top: number; width: number; height: number };
export type Pointer = {
  type: 'pointer';
  kind: string;
  pointerType: string;
  timeStamp: number;
  pointerId: number;
  button: number;
  isPrimary: boolean;
  clientX: number;
  clientY: number;
  rect: { left: number; top: number; width: number; height: number; right: number; bottom: number };
  recent: number[];
};
export type Picture = {
  type: 'picture';
  image: ImageBitmap | (Transferable & { close(): void }) | HTMLElement;
  width: number;
  height: number;
};
export type KeyFeedback = { kind: 'down' | 'up'; key: string } | { kind: 'hint'; keys: string[] } | { kind: 'reset' };
export type Input =
  | { type: 'fuji'; open: boolean }
  | { type: 'lcd'; image: ImageBitmap }
  | { type: 'clock'; lastTap: number; shift: boolean }
  | { type: 'ticketDrag'; amount: number; velocity: number }
  | { type: 'keys'; feedback: KeyFeedback }
  | Pointer
  | Picture
  | { type: 'resize'; size: Size }
  | { type: 'visible'; value: boolean }
  | { type: 'place'; place: Place }
  | { type: 'page'; book: 'passport' | 'binder'; k: number }
  | { type: 'invalidate'; hover: string | null }
  | { type: 'screenLight'; site: Site }
  | { type: 'night' | 'step'; value: number };
export type Output =
  | { type: 'fujiError' }
  | { type: 'lcd'; bounds: Lcd | null }
  | { type: 'sheet'; selection: string }
  | { type: 'ready' | 'broken' | 'stepped' | 'painted' }
  | { type: 'targets'; targets: Target[]; count: number; mode: Mode }
  | { type: 'go' | 'arrived'; place: Place }
  | { type: 'turn'; book: 'passport' | 'binder' | 'tickets'; delta: number }
  | { type: 'state'; state: Partial<{ hover: string | null; spread: number; bspread: number; turning: boolean }> }
  | { type: 'cursor'; value: string }
  | { type: 'night'; value: boolean }
  | {
      type: 'frame';
      tag: (Point & { id: string }) | null;
      control?: { id: 'pp' | 'bp'; transform: string };
      quad: Point[] | null;
      underlay: boolean;
      interactive: boolean;
      moving: boolean;
      remaining: number;
      cpu: number;
      interval?: number;
      info: typeof perf.info;
    };
export type Send = (event: Output) => void;
export type Dispatch = (event: Input, transfer?: Transferable[]) => void;
export const options = {
  search: typeof location === 'undefined' ? '' : location.search,
  reduced: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
};
