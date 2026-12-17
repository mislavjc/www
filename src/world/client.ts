import { nav, phoneQuery } from '../nav';
import { roomPlace, same } from '../places';
import { room, domRefs } from '../store';
import { cycleTicket, flip, turnBinder } from '../actions';
import { clock } from '../engine/clock';
import { zagrebLabel } from '../engine/zagreb';
import { perf } from '../perf';
import { breakRoom } from '../system/Broken';
import { HIC_OK, Monitor } from '../engine/monitor';
import { deskTargets, ticketTarget } from './state';
import type { Dispatch, Input, Output, Start, KeyFeedback } from './protocol';

const q = new URLSearchParams(location.search);
const t0 = performance.now();
let bottom = 64;
let resized = () => {};
export function pickDesk(event: MouseEvent) {
  if (nav.get().at !== 'desk' || document.documentElement.classList.contains('live')) return;
  const poster = event.currentTarget as HTMLElement;
  const box = poster.getBoundingClientRect();
  const touchLand = poster.hasAttribute('data-touch-land');
  const portrait = box.width < box.height;
  const width = portrait ? 600 : 1920;
  const height = portrait ? 1500 : 600;
  const scale = Math.max(
    box.width / width,
    touchLand ? poster.querySelector('img')!.getBoundingClientRect().height / 900 : box.height / height,
  );
  const x = (event.clientX - box.left - box.width / 2) / scale + width / 2;
  const y = touchLand
    ? (event.clientY - box.top) / scale
    : (event.clientY - box.top - box.height / 2) / scale + height / 2;
  const inside = (l: number, t: number, r: number, b: number) => x >= l && x <= r && y >= t && y <= b;
  if (portrait ? inside(60, 464, 540, 731) : inside(730, 76, 1190, 333)) nav.go(deskTargets.monitor.go);
  else if (portrait ? inside(425, 861, 594, 926) : inside(1082, 461, 1250, 520)) nav.go(ticketTarget.go);
  else if (portrait ? inside(448, 785, 583, 860) : inside(1118, 403, 1235, 457)) nav.go(deskTargets.passport.go);
  else if (portrait ? inside(23, 756, 151, 843) : inside(697, 364, 798, 433)) {
    if (room.get().fallback) nav.go(deskTargets.photos.go);
    else room.set({ sheet: 'recent' });
  } else if (portrait ? inside(0, 818, 23, 883) : inside(428, 428, 680, 549)) nav.go(deskTargets.photos.go);
  else if (portrait ? inside(84, 360, 516, 464) : inside(734, 0, 1185, 76)) nav.go(deskTargets.shelf.go);
}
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
  fuji: (open: boolean) => void;
  display: (image: ImageBitmap) => void;
  ticketDrag: (amount: number, velocity?: number) => void;
  keys: (feedback: KeyFeedback) => void;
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
      phone: phoneQuery.matches,
      dpr: Math.min(devicePixelRatio, q.has('dpr') ? +q.get('dpr')! : 2),
      bottom,
    };
  };
  let camera = roomPlace(nav.get(), phoneQuery.matches);
  const init: Start = {
    canvas,
    size: size(),
    place: camera,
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
    abort.abort();
    if (!worker) {
      breakRoom();
      return;
    }
    worker.terminate();
    document.documentElement.classList.remove('live');
    Object.assign(window, { __ready: false });
    window.dispatchEvent(new Event('room-place'));
    retry();
  };
  const receive = (event: Output) => {
    if (signal.aborted) return;
    switch (event.type) {
      case 'fujiError':
        if (room.get().sheet === 'recent') room.set({ fujiError: true });
        break;
      case 'lcd':
        room.set({ lcd: event.bounds });
        break;
      case 'sheet':
        room.set({ sheet: event.selection });
        break;
      case 'broken':
        fail();
        break;
      case 'ready':
        if (document.documentElement.classList.contains('broken')) return;
        perf.tti = performance.now() - t0;
        performance.mark('first-interactive-frame');
        if (camera.at === 'desk') {
          const poster = document.getElementById('poster')!;
          const shift = poster.hasAttribute('data-clock-shift');
          const lastTap = Number(poster.dataset.clockTap);
          if (shift || lastTap) dispatch({ type: 'clock', lastTap, shift });
          poster.removeAttribute('data-clock-shift');
          delete poster.dataset.clockTap;
        }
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
          fuji: (open) => dispatch({ type: 'fuji', open }),
          display: (image) => dispatch({ type: 'lcd', image }, [image]),
          ticketDrag: (amount, velocity = 0) => dispatch({ type: 'ticketDrag', amount, velocity }),
          keys: (feedback) => dispatch({ type: 'keys', feedback }),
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
        (event.book === 'passport' ? flip : event.book === 'tickets' ? cycleTicket : turnBinder)(event.delta, 'click');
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
          perf.record(event.cpu, event.interval);
          perf.info = event.info;
        }
        engine.moving = event.moving;
        engine.rig = { moving: event.remaining > 0, t0: clock.now(), dur: event.remaining };
        if (monitor.interactive !== event.interactive) monitor.setInteractive(event.interactive);
        monitor.sync(event.quad, event.underlay);
        const prev = domRefs.tagAt;
        domRefs.tagAt = event.tag;
        if (
          event.tag &&
          (prev?.id !== event.tag.id || Math.abs(prev.x - event.tag.x) > 0.5 || Math.abs(prev.y - event.tag.y) > 0.5)
        )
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
      .then(({ start }) => start({ ...init, signal }, receive))
      .then((run) => {
        if (signal.aborted) return;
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
  const syncPlace = () => {
    if (!document.documentElement.classList.contains('live')) window.dispatchEvent(new Event('room-place'));
    const place = nav.get();
    const next = roomPlace(place, phoneQuery.matches);
    if (same(camera, next)) {
      nav.arrived(place);
      return;
    }
    camera = next;
    dispatch({ type: 'place', place: camera });
    if (camera !== place) nav.arrived(place);
  };
  const off = nav.subscribe(syncPlace);
  phoneQuery.addEventListener('change', syncPlace, { signal });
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
    if (phoneQuery.matches && nav.get().at === 'screen') return;
    if (!engine || (n.target !== canvas && n.type !== 'pointerup' && n.type !== 'pointercancel')) return;
    if (n.type === 'pointermove' && n.pointerType !== 'mouse') return;
    const { clientX, clientY, button, pointerId, pointerType, isPrimary } = n;
    const rect = canvas.getBoundingClientRect().toJSON();
    const recent =
      n.type === 'pointerdown'
        ? scrolls.filter((x) => performance.now() - x.t < 180).map((x) => Math.round(scrollY - x.y))
        : [];
    const kind = engine.monitor.el.contains(n.target as Node) ? 'pointercancel' : n.type;
    dispatch({
      type: 'pointer',
      kind,
      clientX,
      clientY,
      button,
      pointerId,
      pointerType,
      isPrimary,
      rect,
      recent,
      timeStamp: n.timeStamp,
    });
  };
  canvas.addEventListener('pointerdown', pointer, { signal });
  canvas.addEventListener('pointermove', pointer, { signal });
  canvas.addEventListener('pointerleave', pointer, { signal });
  addEventListener('pointerup', pointer, { signal, capture: true });
  addEventListener('pointercancel', pointer, { signal, capture: true });
  addEventListener('blur', () => pointer(new PointerEvent('pointercancel')), { signal });
  return () => {
    abort.abort();
    dispatch = () => {};
    off();
    io.disconnect();
    resize.disconnect();
    resized = () => {};
    worker?.terminate();
    engine?.monitor.dispose();
    engine = null;
  };
}
