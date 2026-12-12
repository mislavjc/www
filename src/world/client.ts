import { nav } from '../nav';
import { room, domRefs } from '../store';
import { flip, turnBinder } from '../actions';
import { clock } from '../engine/clock';
import { zagrebLabel } from '../engine/zagreb';
import { perf } from '../perf';
import { breakRoom } from '../system/Broken';
import { HIC_OK, Monitor } from '../engine/monitor';
import { phoneQuery } from '../screen/Screen';
import type { Dispatch, Input, Output, Start } from './protocol';

const q = new URLSearchParams(location.search);
const t0 = performance.now();
let bottom = 64;
let resized = () => {};
export const ui2d = {
  get bottom() {
    return bottom;
  },
  set bottom(value: number) {
    bottom = value;
    resized();
  },
};
export let engine: {
  moving: boolean;
  monitor: Monitor;
  rig: { moving: boolean; t0: number; dur: number };
  passport: { go: (k: number) => void };
  binder: { count: number; go: (k: number) => void };
} | null = null;

export function mountRoom(canvas: HTMLCanvasElement, local: boolean, retry: () => void) {
  const abort = new AbortController(),
    { signal } = abort;
  const size = () => {
    const { width, height } = canvas.getBoundingClientRect();
    return {
      width: Math.max(1, width),
      height: Math.max(1, height),
      dpr: Math.min(devicePixelRatio, q.has('dpr') ? +q.get('dpr')! : 2),
      bottom,
    };
  };
  const init: Start = {
    canvas,
    size: size(),
    place: nav.get(),
    search: location.search,
    hic: HIC_OK,
    model: document.querySelector<HTMLMetaElement>('meta[name="room-model"]')?.content ?? '/assets/room/room.glb',
    phone: phoneQuery.matches,
    coarse: matchMedia('(pointer: coarse)').matches,
    fine: matchMedia('(pointer: fine)').matches,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
  let worker: Worker | undefined;
  const queue: Input[] = [];
  let dispatch: Dispatch = (event) => queue.push(event);
  const steps: Array<() => void> = [];
  const fail = () => {
    if (signal.aborted) return;
    if (worker && !engine) retry();
    else breakRoom();
  };
  const receive = (event: Output) => {
    if (signal.aborted) return;
    switch (event.type) {
      case 'broken':
        fail();
        break;
      case 'ready':
        if (document.documentElement.classList.contains('broken')) return;
        perf.tti = performance.now() - t0;
        performance.mark('first-interactive-frame');
        document.documentElement.classList.add('live');
        Object.assign(window, { __ready: true });
        break;
      case 'stepped':
        steps.shift()?.();
        break;
      case 'painted':
        engine?.monitor.painted();
        break;
      case 'targets': {
        const monitor = new Monitor(canvas, event.mode, (msg, transfer) => dispatch(msg, transfer), !!worker);
        engine = {
          monitor,
          moving: false,
          rig: { moving: false, t0: 0, dur: 0 },
          passport: { go: (k) => dispatch({ type: 'page', book: 'passport', k }) },
          binder: { count: event.count, go: (k) => dispatch({ type: 'page', book: 'binder', k }) },
        };
        const time = event.targets.find((t) => t.id === 'clock');
        if (time) Object.defineProperty(time, 'label', { get: zagrebLabel });
        room.set({ targets: event.targets });
        break;
      }
      case 'go':
        nav.go(event.place);
        break;
      case 'arrived':
        nav.arrived(event.place);
        break;
      case 'turn':
        (event.book === 'passport' ? flip : turnBinder)(event.delta, 'click');
        break;
      case 'state':
        room.set(event.state);
        break;
      case 'cursor':
        canvas.style.cursor = event.value;
        break;
      case 'night':
        document.documentElement.toggleAttribute('data-night', event.value);
        break;
      case 'frame': {
        if (!engine) return;
        const { monitor } = engine;
        if (worker) {
          perf.renders++;
          perf.cpu.push(event.cpu);
          if (event.interval !== undefined) perf.frames.push(event.interval);
          perf.info = event.info;
        }
        engine.moving = event.moving;
        engine.rig = { moving: event.remaining > 0, t0: clock.now(), dur: event.remaining };
        if (monitor.interactive !== event.interactive) monitor.setInteractive(event.interactive);
        monitor.sync(event.quad);
        const prev = domRefs.tagAt;
        domRefs.tagAt = event.tag;
        if (event.tag && (!prev || Math.abs(prev.x - event.tag.x) > 0.5 || Math.abs(prev.y - event.tag.y) > 0.5))
          domRefs.tagMoved?.();
        if (event.control) {
          const el = domRefs[event.control.id];
          if (el) el.style.transform = event.control.transform;
        }
      }
    }
  };
  if (
    !local &&
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    canvas.transferControlToOffscreen &&
    (!HIC_OK || 'captureElementImage' in canvas)
  ) {
    try {
      worker = new Worker(new URL('./room.worker.ts', import.meta.url), { type: 'module' });
      worker.addEventListener('message', ({ data }: MessageEvent<Output>) => receive(data));
      worker.addEventListener('error', fail);
      init.canvas = canvas.transferControlToOffscreen();
      worker.postMessage(init, [init.canvas]);
      dispatch = (event, transfer = []) => worker!.postMessage(event, transfer);
    } catch {
      worker?.terminate();
      retry();
      return;
    }
  } else {
    void import('./World')
      .then(({ start }) => start(init, receive))
      .then((run) => {
        dispatch = run;
        queue.forEach((event) => run(event));
      })
      .catch((err: unknown) => {
        console.error(err);
        fail();
      });
  }
  Object.assign(window, {
    __invalidate: () => dispatch({ type: 'invalidate', hover: room.get().hover }),
    __daynight: (value: number) => dispatch({ type: 'night', value }),
    __step: (n = 1) =>
      new Promise<void>((resolve) => {
        const value = (1000 * n) / 60;
        clock.step(value);
        if (canvas.querySelector('.scr iframe'))
          (canvas as HTMLCanvasElement & { requestPaint?: () => void }).requestPaint?.();
        steps.push(resolve);
        dispatch({ type: 'step', value });
      }),
  });
  const off = nav.subscribe(() => {
    if (!document.documentElement.classList.contains('live')) window.dispatchEvent(new Event('room-place'));
    dispatch({ type: 'place', place: nav.get() });
  });
  resized = () => dispatch({ type: 'resize', size: size() });
  const resize = new ResizeObserver(resized);
  resize.observe(canvas);
  addEventListener('resize', resized, { signal });
  let onScreen = true;
  const visibility = () => dispatch({ type: 'visible', value: onScreen && !document.hidden });
  const io = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    visibility();
  });
  io.observe(canvas);
  document.addEventListener('visibilitychange', visibility, { signal });
  const scrolls: { t: number; y: number }[] = [];
  let lastY = scrollY;
  addEventListener(
    'scroll',
    () => {
      scrolls.push({ t: performance.now(), y: lastY });
      if (scrolls.length > 4) scrolls.shift();
      lastY = scrollY;
    },
    { signal, passive: true },
  );
  const pointer = (n: PointerEvent) => {
    if (!engine || (n.target !== canvas && n.type !== 'pointerup' && n.type !== 'pointercancel')) return;
    if (n.type === 'pointermove' && n.pointerType !== 'mouse') return;
    const { clientX, clientY, button, pointerId, pointerType, isPrimary } = n;
    const rect = canvas.getBoundingClientRect().toJSON();
    const recent =
      n.type === 'pointerdown'
        ? scrolls.filter((x) => performance.now() - x.t < 180).map((x) => Math.round(scrollY - x.y))
        : [];
    const kind = engine.monitor.el.contains(n.target as Node) ? 'pointercancel' : n.type;
    dispatch({ type: 'pointer', kind, clientX, clientY, button, pointerId, pointerType, isPrimary, rect, recent });
  };
  canvas.addEventListener('pointerdown', pointer, { signal });
  canvas.addEventListener('pointermove', pointer, { signal });
  canvas.addEventListener('pointerleave', pointer, { signal });
  addEventListener('pointerup', pointer, { signal, capture: true });
  addEventListener('pointercancel', pointer, { signal, capture: true });
  addEventListener('blur', () => pointer(new PointerEvent('pointercancel')), { signal });
  return () => {
    abort.abort();
    off();
    io.disconnect();
    resize.disconnect();
    resized = () => {};
    worker?.terminate();
    engine?.monitor.layer.remove();
    engine = null;
  };
}
