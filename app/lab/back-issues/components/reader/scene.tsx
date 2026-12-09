'use client';

import {
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { IconArrowLeft } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconArrowLeft';
import { IconArrowRight } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconArrowRight';
import { useFrame, useThree } from '@react-three/fiber';
import { AnimatePresence } from 'motion/react';
import {
  CanvasTexture,
  PerspectiveCamera,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from 'three';

import { hex } from 'lib/lab/tokens';

import {
  bezier,
  CURVE,
  easing,
  MORPH,
  READER,
  slowRate,
} from '../../lib/morph';
import { iaUrl } from '../../lib/read';

import { readerStore } from './context';
import { glStore } from './gl-store';
import { PageGrid } from './grid';
import { Z } from './layers';
import {
  backKey,
  createCtl,
  FLIP,
  coverKey,
  frontKey,
  lowKey,
  lowKeys,
  Magazine,
  nearKeys,
  revealKeys,
  settleAt,
  spreadKeys,
  windowKeys,
  zoomKeys,
  type Ctl,
} from './magazine';
import {
  faceOf,
  leafCount,
  leafOfPage,
  pageName,
  pageOffset,
  pageProgress,
  progressLabel,
  sideLeaf,
  spreadLeaves,
  spreadNames,
  spreadOf,
} from './pages';
import { bendRow, isTurning, PAPER_PHYSICS } from './paper';
import { clearPage, saveLeaf, saveSound, soundOn, urlLeaf } from './persist';
import { paperSound, setSound } from './sound';
import { CHROME, readerLayout, type ReaderLayout } from './stage';
import { setBusy, setNear, trimTo, useFailed, useTextures } from './textures';
import { longDate, type ReaderProps } from './types';

/** fly: the closed magazine travels from the issue page's cover; back: it returns there. */
type Phase = 'fly' | 'read' | 'back';

type Timeline = { t: number; dir: -1 | 0 | 1 };

/** Pose of the closed magazine, CSS px in world space (y up). */
type Pose = {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  /** Uniform scale relative to the reading size. */
  s: number;
  /** Extra scale on the thickness axis. */
  dz: number;
};

/** One leg of travel: from a to b over dur seconds. */
type Ends = { a: Pose; b: Pose; dur: number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const noop = () => {};
/** Presses kept waiting at most: a held key stops turning soon after it is let go. */
const QUEUE = 6;
/** Write the pose between a and b into out, so the frame loop allocates nothing. */
const mixInto = (out: Pose, a: Pose, b: Pose, t: number) => {
  out.x = lerp(a.x, b.x, t);
  out.y = lerp(a.y, b.y, t);
  out.z = lerp(a.z, b.z, t);
  out.rx = lerp(a.rx, b.rx, t);
  out.ry = lerp(a.ry, b.ry, t);
  out.rz = lerp(a.rz, b.rz, t);
  out.s = lerp(a.s, b.s, t);
  out.dz = lerp(a.dz, b.dz, t);
  return out;
};

/** The Morph's out-quint, so the reader's travel reads as the same object. */
const travel = bezier(CURVE.cover);

/**
 * Camera zoom: target, current amount (0..1) and pan in world px, with
 * velocities so a zoom reversed mid-way carries on from where it is.
 */
type Zoom = {
  on: boolean;
  k: number;
  x: number;
  y: number;
  cx: number;
  cy: number;
  vk: number;
  vx: number;
  vy: number;
  /** One page at a time: the page in view, -1 left or 1 right; 0 shows the whole spread. */
  side: -1 | 0 | 1;
  /** A finger is panning between a spread's two pages: the camera sits here. */
  hold: number | null;
};

const ZOOM = 2.2;
/** Zoom spring: visualDuration 0.35s, bounce 0 (critically damped). */
const ZOOM_ROOT = (2 * Math.PI) / (0.35 * 1.2);

/**
 * How far a zoomed page pans up or down, world px: far enough that its top
 * and bottom edges clear the zoomed chrome's bars, which sit over the scan.
 */
const zoomRoom = (h: number, H: number, single: boolean) =>
  Math.max(0, h / 2 - H / (2 * ZOOM)) +
  ((single ? 2 : 1) * CHROME.top + 24) / ZOOM +
  24;

const reducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The issue page's cover on screen: the reader takes over from it and lands back on it. */
const domCover = () =>
  document.querySelector<HTMLElement>('[data-bi-overlay] [data-bi-cover]') ??
  document.querySelector<HTMLElement>('[data-bi-cover]');

const useViewport = () => {
  const [size, setSize] = useState(() => ({
    W: typeof window === 'undefined' ? 1440 : window.innerWidth,
    H: typeof window === 'undefined' ? 900 : window.innerHeight,
  }));
  useEffect(() => {
    const onResize = () =>
      setSize({ W: window.innerWidth, H: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
};

/** The closed magazine laid exactly over a DOM rect, or just short of the reading pose. */
const poseAt = (
  rect: DOMRect | undefined,
  W: number,
  H: number,
  layout: ReaderLayout,
  to: Pose,
): Pose => {
  if (!rect || rect.height < 2) return { ...to, s: 0.94 };
  return {
    ...to,
    x: rect.left + rect.width / 2 - W / 2,
    y: H / 2 - (rect.top + rect.height / 2),
    s: rect.height / layout.h,
  };
};

const SHADOW_INSET = 0.1;

const shadowTexture = () => {
  const size = 128;
  const inset = size * SHADOW_INSET;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = hex.ink;
  ctx.fillRect(0, 0, size, size);
  ctx.shadowColor = hex.paper;
  ctx.shadowBlur = inset * 0.9;
  ctx.shadowOffsetX = size;
  ctx.fillStyle = hex.paper;
  ctx.fillRect(inset - size, inset, size - inset * 2, size - inset * 2);
  return new CanvasTexture(canvas);
};

const Rig = ({
  layout,
  endsRef,
  poseRef,
  timelineRef,
  ctlRef,
  turned,
  closeFrom,
  textures,
  tiltRef,
  zoomRef,
  hi,
  onArrive,
  onFirstFrame,
  invalidateRef,
  showRef,
  warmRef,
  compiled,
  onCompiled,
  shownRef,
  children,
  issue,
}: {
  layout: ReaderLayout;
  endsRef: React.RefObject<Ends>;
  poseRef: React.RefObject<Pose>;
  timelineRef: React.RefObject<Timeline>;
  ctlRef: React.RefObject<Ctl>;
  turned: number;
  closeFrom: number;
  textures: ReturnType<typeof useTextures>;
  tiltRef: React.RefObject<{ x: number; y: number; cx: number; cy: number }>;
  zoomRef: React.RefObject<Zoom>;
  hi: Map<string, string>;
  onArrive: (dir: 1 | -1) => void;
  onFirstFrame: () => void;
  invalidateRef: React.RefObject<() => void>;
  /** Draw the magazine; false while the DOM card stands in for it. */
  showRef: React.RefObject<boolean>;
  /** Draw the hidden magazine once, off screen, to warm it for the hand-over. */
  warmRef: React.RefObject<boolean>;
  /** Every program the magazine draws with is compiled and linked. */
  compiled: React.RefObject<boolean>;
  onCompiled: () => void;
  /** Called once from the first frame that draws the magazine. */
  shownRef: React.RefObject<(() => void) | null>;
  children: React.ReactNode;
  issue: ReaderProps['request']['issue'];
}) => {
  const get = useThree((state) => state.get);
  const height = useThree((state) => state.size.height);
  const invalidate = useThree((state) => state.invalidate);
  const outer = useRef<Group>(null);
  const inner = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);
  const shadowMat = useRef<MeshBasicMaterial>(null);
  const first = useRef(true);
  const shadowMap = useMemo(() => shadowTexture(), []);
  useEffect(() => () => shadowMap.dispose(), [shadowMap]);

  useEffect(() => {
    invalidateRef.current = invalidate;
  }, [invalidate, invalidateRef]);

  const baseZ = height / 2 / Math.tan((15 * Math.PI) / 180);
  useEffect(() => {
    const { camera } = get();
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.fov = 30;
    camera.position.set(0, 0, baseZ);
    camera.near = 10;
    camera.far = baseZ * 4;
    camera.updateProjectionMatrix();
    invalidate();
  }, [get, baseZ, invalidate]);

  useFrame(({ camera, gl, scene }, delta) => {
    const ctl = ctlRef.current;
    const dt = Math.min(delta, 1 / 30);
    const tl = timelineRef.current;

    const zm = zoomRef.current;
    const zTarget = zm.on ? 1 : 0;
    const now = poseRef.current;
    const xTarget = zm.on
      ? zm.x
      : zm.side
        ? now.x + now.s * (ctl.shift + (zm.side * layout.w) / 2)
        : 0;
    const yTarget = zm.on ? zm.y : 0;
    const zMoving =
      Math.abs(zm.k - zTarget) > 1e-3 ||
      Math.abs(zm.cx - xTarget) > 0.1 ||
      Math.abs(zm.cy - yTarget) > 0.1 ||
      Math.abs(zm.vk) > 1e-3;
    if (zMoving && !ctl.reduced) {
      const steps = Math.ceil(dt * 240);
      const step = dt / steps;
      const stiff = ZOOM_ROOT * ZOOM_ROOT;
      const damp = 2 * ZOOM_ROOT;
      for (let i = 0; i < steps; i++) {
        zm.vk += (stiff * (zTarget - zm.k) - damp * zm.vk) * step;
        zm.vx += (stiff * (xTarget - zm.cx) - damp * zm.vx) * step;
        zm.vy += (stiff * (yTarget - zm.cy) - damp * zm.vy) * step;
        zm.k += zm.vk * step;
        zm.cx += zm.vx * step;
        zm.cy += zm.vy * step;
      }
    } else {
      zm.k = zTarget;
      zm.cx = xTarget;
      zm.cy = yTarget;
      zm.vk = zm.vx = zm.vy = 0;
    }
    if (zm.hold !== null && !zm.on) {
      zm.cx = zm.hold;
      zm.vx = 0;
    }
    camera.position.set(zm.cx, zm.cy, baseZ / (1 + (ZOOM - 1) * zm.k));

    const ends = endsRef.current;
    if (tl.dir !== 0) {
      tl.t = Math.min(1, tl.t + (Math.min(delta, 0.1) * slowRate()) / ends.dur);
      if (tl.t >= 1) {
        const dir = tl.dir;
        tl.dir = 0;
        onArrive(dir);
      }
    }
    const pose = mixInto(poseRef.current, ends.a, ends.b, travel(tl.t));
    const { h, w, thick } = layout;

    const tv = tiltRef.current;
    const tiltMoving = Math.abs(tv.x - tv.cx) + Math.abs(tv.y - tv.cy) > 1e-4;
    tv.cx += (tv.x - tv.cx) * Math.min(1, dt * 6);
    tv.cy += (tv.y - tv.cy) * Math.min(1, dt * 6);
    const settled = tl.dir === 0 && tl.t >= 1 ? 1 : 0;

    const show = showRef.current;
    if (outer.current && inner.current) {
      outer.current.visible = show;
      outer.current.position.set(pose.x, pose.y, pose.z);
      outer.current.rotation.set(
        pose.rx + tv.cy * 0.1 * settled,
        pose.ry + tv.cx * 0.16 * settled,
        pose.rz,
      );
      outer.current.scale.set(pose.s, pose.s, pose.s * pose.dz);
      /**
       * While the cover's morph still plays, compile every program the
       * magazine uses with compileAsync, which links them in parallel where
       * the GPU allows (KHR_parallel_shader_compile) instead of stalling a
       * frame on the link. Once they are linked, draw the hidden magazine
       * once into a one-pixel scissor so buffers and textures are bound too,
       * and the hand-over frame only draws.
       */
      if (!show && warmRef.current) {
        warmRef.current = false;
        const outerGroup = outer.current;
        outerGroup.visible = true;
        if (!compiled.current) {
          const ready = () => {
            compiled.current = true;
            warmRef.current = true;
            onCompiled();
          };
          gl.compileAsync(scene, camera).then(ready, ready);
        } else {
          gl.setScissorTest(true);
          gl.setScissor(0, 0, 1, 1);
          gl.render(scene, camera);
          gl.setScissorTest(false);
        }
        outerGroup.visible = false;
      }
    }

    const land = Math.min(1, pose.s);

    if (shadow.current) {
      const f = ctl.f;
      const K = ctl.K;
      const left = ctl.shift - w * Math.min(1, Math.max(0, f));
      const right = ctl.shift + w * Math.min(1, Math.max(0, K - f));
      const lc = (left + right) / 2;
      const lw = right - left;
      const lift = Math.max(0, pose.z) / h;
      const cosY = Math.abs(Math.cos(pose.ry));
      const pw =
        pose.s * (lw * cosY + thick * pose.dz * Math.abs(Math.sin(pose.ry)));
      const ph = pose.s * h * (0.35 + 0.65 * Math.abs(Math.cos(pose.rx)));
      const spread = 1 + lift * 0.7;
      const fit = 1 / (1 - SHADOW_INSET * 2);
      shadow.current.scale.set(
        pw * spread * fit * 1.02,
        ph * spread * fit * 1.02,
        1,
      );
      shadow.current.position.set(
        pose.x + lc * pose.s * Math.cos(pose.ry) + lift * h * 0.06,
        pose.y - lift * h * 0.16 - 8 * pose.s,
        -thick - 4,
      );
      shadow.current.visible = show && land > 0.05;
      if (shadowMat.current)
        shadowMat.current.opacity = (land * land * 0.16) / (1 + lift * 2.5);
    }

    if (first.current) {
      first.current = false;
      onFirstFrame();
    }
    if (show && shownRef.current) {
      const shown = shownRef.current;
      shownRef.current = null;
      shown();
    }
    if (tl.dir !== 0 || tiltMoving || zMoving) invalidate();
  });

  return (
    <>
      <mesh ref={shadow}>
        <planeGeometry />
        <meshBasicMaterial
          ref={shadowMat}
          color={hex.ink}
          alphaMap={shadowMap}
          transparent
          depthWrite={false}
          toneMapped={false}
          opacity={0}
        />
      </mesh>
      <group ref={outer}>
        <group ref={inner}>
          <Magazine
            issue={issue}
            layout={layout}
            ctlRef={ctlRef}
            turned={turned}
            closeFrom={closeFrom}
            textures={textures}
            hi={hi}
          />
        </group>
      </group>
      {children}
    </>
  );
};
/**
 * The paper reader: the three.js magazine with its page-turn. It opens as a
 * second, explicit step from an issue page. The issue page's DOM cover stays
 * on screen until the GL magazine has drawn exactly beneath it, so there is
 * never a blank frame; then the closed magazine travels to the reading pose
 * on the Morph's curve while its cover hinges open. Closing reverses it onto
 * the DOM cover's current rect from wherever it is.
 */
export default function PaperReader({ request, onClose }: ReaderProps) {
  const { run, issue } = request;
  const readable = Boolean(issue.leaves);
  const { W, H } = useViewport();
  const layout = useMemo(() => readerLayout(W, H, issue), [W, H, issue]);

  const ctlRef = useRef<Ctl>(createCtl(layout.sheets));
  const [turned, setTurned] = useState(0);
  const [closeFrom, setCloseFrom] = useState(-1);
  const [phase, setPhase] = useState<Phase>('fly');
  const [opened, setOpened] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [grid, setGrid] = useState(false);
  /** The grid was toggled from the keyboard, so it opens and closes instantly. */
  const [gridInstant, setGridInstant] = useState(false);
  const [sound, setSoundOn] = useState(soundOn);
  const timelineRef = useRef<Timeline>({ t: 0, dir: 0 });
  const backdrop = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const pagesButtonRef = useRef<HTMLButtonElement>(null);
  /** Back to the Pages button once the grid has gone and the chrome is live again. */
  const refocusPages = () =>
    requestAnimationFrame(() =>
      pagesButtonRef.current?.focus({ preventScroll: true }),
    );
  const invalidateRef = useRef<() => void>(() => {});
  const tiltRef = useRef({ x: 0, y: 0, cx: 0, cy: 0 });
  const zoomRef = useRef<Zoom>({
    on: false,
    k: 0,
    x: 0,
    y: 0,
    cx: 0,
    cy: 0,
    vk: 0,
    vx: 0,
    vy: 0,
    side: 0,
    hold: null,
  });
  /** Draw the magazine; false while the DOM cover stands in for it. */
  const showRef = useRef(false);
  const warmRef = useRef(false);
  const compiledRef = useRef(false);
  const shownRef = useRef<(() => void) | null>(null);
  const coverRef = useRef<HTMLElement | null>(null);
  const handRef = useRef((force: boolean) => {
    void force;
  });

  const to = useMemo<Pose>(
    () => ({
      x: layout.cx - W / 2,
      y: H / 2 - layout.cy,
      z: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      s: 1,
      dz: 1,
    }),
    [layout, W, H],
  );
  const [start] = useState(() =>
    poseAt(domCover()?.getBoundingClientRect(), W, H, layout, to),
  );
  const endsRef = useRef<Ends>({ a: start, b: start, dur: READER.travel });
  const poseRef = useRef<Pose>({ ...start });
  useEffect(() => {
    if (phase === 'back' || !showRef.current) return;
    endsRef.current = { ...endsRef.current, b: to };
    invalidateRef.current();
  }, [to, phase]);

  const zoomPairs = useMemo(
    () => (readable && zoomed ? zoomKeys(issue, turned, layout.sheets) : []),
    [readable, zoomed, issue, turned, layout.sheets],
  );
  const hi = useMemo(() => new Map(zoomPairs), [zoomPairs]);
  /**
   * A deep link (a contents row, a search match, a shared ?p=) opens the
   * cover onto its spread, loading that spread's pages first. Read alone
   * lands on the closed cover, which the issue page has already loaded.
   */
  const [deep] = useState(() =>
    readable ? (request.leaf ?? urlLeaf()) : undefined,
  );
  const landClosed = deep === undefined || spreadOf(issue, deep) < 1;
  const [restoreTo, setRestoreTo] = useState(() =>
    deep === undefined ? 0 : Math.min(layout.sheets, spreadOf(issue, deep)),
  );
  /** The side a leaf sits on in its spread, for one page at a time. */
  const sideOf = useCallback(
    (leaf: number): -1 | 1 => (faceOf(issue, leaf) % 2 === 1 ? -1 : 1),
    [issue],
  );
  const single = layout.single;
  const [side, setSideState] = useState<-1 | 1>(1);
  const sideRef = useRef<-1 | 1>(1);
  const setSide = useCallback((next: -1 | 1) => {
    sideRef.current = next;
    setSideState(next);
    invalidateRef.current();
  }, []);
  useEffect(() => {
    zoomRef.current.side = single ? side : 0;
    invalidateRef.current();
  }, [single, side]);
  /** The open has landed on its spread (the requested leaf or the saved page). */
  const restored = useRef(false);
  const focus = restoreTo > 1 ? restoreTo : turned;
  /** Opening onto a later spread: the hinge reveals plain paper, never spread 1. */
  const skipFirst = restoreTo > 1 && turned <= 1;
  const keys = useMemo(() => {
    const K = layout.sheets;
    const [cover, ...pages] = windowKeys(issue, focus, K);
    const opening =
      focus === turned || skipFirst ? [] : windowKeys(issue, turned, K);
    return [
      ...new Set([
        cover,
        ...(skipFirst ? [] : lowKeys(issue, turned, K)),
        ...lowKeys(issue, focus, K),
        ...nearKeys(issue, focus, K),
        ...opening.slice(1),
        ...pages,
        ...zoomPairs.map(([, key]) => key),
      ]),
    ];
  }, [issue, focus, turned, skipFirst, layout.sheets, zoomPairs]);
  useEffect(() => {
    const K = layout.sheets;
    const near = [...nearKeys(issue, focus, K), ...nearKeys(issue, turned, K)];
    setNear(readable ? [...near, ...near.map(lowKey)] : []);
    return () => setNear([]);
  }, [readable, issue, focus, turned, layout.sheets]);
  const textures = useTextures(readable ? keys : keys.slice(0, 1));

  /**
   * The first spread's pages would not stream (lending-restricted, or gone
   * from the image server): close at once and let the issue page open
   * archive.org's own reader instead. Once any page has shown, never.
   */
  const firstSpread = readable
    ? spreadKeys(issue, Math.max(1, focus), layout.sheets)
    : [];
  const failed = useFailed([...firstSpread, ...firstSpread.map(lowKey)]);
  const streamed = useRef(false);
  useEffect(() => {
    if (streamed.current || !firstSpread.length) return;
    if (
      firstSpread.some((key) => textures.has(key) || textures.has(lowKey(key)))
    ) {
      streamed.current = true;
      return;
    }
    const gone = new Set(failed.split('|'));
    if (!firstSpread.every((key) => gone.has(key) && gone.has(lowKey(key))))
      return;
    streamed.current = true;
    request.fallback?.();
    readerStore.close();
  });

  /**
   * A turn never shows blank paper: one whose pages are not on the GPU yet,
   * at least as their 400px stand-ins, waits here and starts as they land.
   */
  const texturesRef = useRef(textures);
  /**
   * Turns asked for and not yet started. A press during a turn, the open,
   * or while the next pages stream in waits here instead of being dropped,
   * and they run one after another as soon as they can, up to QUEUE of them.
   */
  const queue = useRef({
    presses: [] as (1 | -1)[],
    spring: FLIP.key,
    timer: 0,
  });
  const onScreen = (wanted: string[]) =>
    wanted.every(
      (key) =>
        texturesRef.current.has(key) || texturesRef.current.has(lowKey(key)),
    );
  const firstKeys = readable
    ? [backKey(issue, 0), layout.sheets > 1 ? frontKey(issue, 1) : null]
    : [];
  const glReady =
    textures.has(coverKey(issue)) &&
    (landClosed ||
      skipFirst ||
      firstKeys.every(
        (key) => !key || textures.has(key) || textures.has(lowKey(key)),
      ));
  const shown = useMemo(() => {
    if (!skipFirst) return textures;
    const out = new Map(textures);
    for (const key of [backKey(issue, 0), frontKey(issue, 1)])
      if (key) {
        out.delete(key);
        out.delete(lowKey(key));
      }
    return out;
  }, [textures, skipFirst, issue]);

  useEffect(() => {
    setSound(sound);
  }, [sound]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      ctlRef.current.reduced = query.matches;
    };
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const ctl = ctlRef.current;
    setBusy(
      () =>
        timelineRef.current.dir !== 0 ||
        ctl.moving ||
        ctl.opening >= 0 ||
        ctl.closing >= 0 ||
        ctl.drag !== null,
    );
    return () => setBusy(() => false);
  }, []);

  const setZoom = useCallback(
    (on: boolean, x = 0, y = 0, instant = false) => {
      const zm = zoomRef.current;
      const mx = Math.max(0, layout.w - W / (2 * ZOOM)) + 24;
      const my = zoomRoom(layout.h, H, layout.single);
      zm.on = on;
      zm.x = Math.min(mx, Math.max(-mx, x));
      zm.y = Math.min(my, Math.max(-my, y));
      if (instant) {
        zm.k = on ? 1 : 0;
        zm.cx = on ? zm.x : 0;
        zm.cy = on ? zm.y : 0;
        zm.vk = zm.vx = zm.vy = 0;
      }
      setZoomed(on);
      invalidateRef.current();
    },
    [layout.w, layout.h, layout.single, W, H],
  );

  /** The reading table: the page's own paper, faded over the issue page as the magazine travels. */
  const fadeBackdrop = useCallback((show: boolean) => {
    const el = backdrop.current;
    if (!el) return;
    const from = getComputedStyle(el).opacity;
    for (const anim of el.getAnimations()) anim.cancel();
    const fade = el.animate([{ opacity: from }, { opacity: show ? 1 : 0 }], {
      duration: reducedMotion() ? MORPH.cut : READER.fade,
      easing: easing(CURVE.page),
      fill: 'forwards',
    });
    fade.playbackRate = slowRate();
  }, []);

  /** Unmount once the DOM cover is back on top of the last GL frame. */
  const finishClose = useCallback(() => {
    const el = coverRef.current ?? domCover();
    if (el) el.style.visibility = '';
    requestAnimationFrame(() => onClose());
  }, [onClose]);

  /** Retarget from the live pose onto the DOM cover's current rect. */
  const flyBack = useCallback(() => {
    const el = coverRef.current ?? domCover();
    endsRef.current = {
      a: { ...poseRef.current },
      b: poseAt(el?.getBoundingClientRect(), W, H, layout, to),
      dur: reducedMotion() ? 0.001 : (READER.travel * MORPH.close) / MORPH.open,
    };
    timelineRef.current = { t: 0, dir: -1 };
    setPhase('back');
    fadeBackdrop(false);
    invalidateRef.current();
  }, [W, H, layout, to, fadeBackdrop]);

  const close = useCallback(() => {
    if (phase === 'back') return;
    const ctl = ctlRef.current;
    setGrid(false);
    setZoom(false);
    setOpened(false);
    if (!showRef.current) {
      setPhase('back');
      finishClose();
      return;
    }
    if (ctl.opening >= 0) {
      ctl.openDir = -1;
      ctl.onOpened = undefined;
      ctl.onShut = undefined;
      flyBack();
      return;
    }
    setPhase('back');
    if (readable && ctl.N > 0) {
      ctl.drag = null;
      ctl.closeFrom = ctl.N;
      ctl.closing = 0;
      ctl.onHalfClosed = flyBack;
      ctl.onClosed = () => {
        ctl.closing = -1;
        settleAt(ctl, 0);
        setTurned(0);
        setCloseFrom(-1);
      };
      setCloseFrom(ctl.N);
      paperSound(0.8);
      invalidateRef.current();
      return;
    }
    flyBack();
  }, [phase, readable, flyBack, finishClose, setZoom]);

  const onArrive = useCallback(
    (dir: 1 | -1) => {
      performance.mark(dir > 0 ? 'bi-reader:landed' : 'bi-reader:home');
      if (dir > 0) startTransition(() => setPhase('read'));
      else finishClose();
      invalidateRef.current();
    },
    [finishClose],
  );

  /**
   * Hand over once the cover and the first spread are on the GPU and every
   * program is linked: the magazine draws once exactly under the DOM cover,
   * and only in the frame after does the DOM cover go and the travel start.
   */
  useEffect(() => {
    handRef.current = (force) => {
      if (showRef.current || phase === 'back') return;
      if ((!glReady || !compiledRef.current) && !force) return;
      const el = domCover();
      coverRef.current = el;
      const from = poseAt(el?.getBoundingClientRect(), W, H, layout, to);
      endsRef.current = {
        a: from,
        b: to,
        dur: reducedMotion() ? 0.001 : READER.travel,
      };
      timelineRef.current = { t: 0, dir: 0 };
      tiltRef.current = { x: 0, y: 0, cx: 0, cy: 0 };
      showRef.current = true;
      shownRef.current = () =>
        requestAnimationFrame(() => {
          if (!showRef.current) return;
          performance.mark('bi-reader:handover');
          readerStore.markShown();
          if (el) el.style.visibility = 'hidden';
          timelineRef.current = { t: 0, dir: 1 };
          const ctl = ctlRef.current;
          if (readable && landClosed) {
            restored.current = true;
            setOpened(true);
          } else if (readable && ctl.N === 0 && ctl.opening < 0) {
            ctl.opening = 0;
            ctl.openDir = 1;
            const target = restoreTo;
            ctl.onOpened = () => {
              performance.mark('bi-reader:opened');
              if (target > 1) {
                restored.current = true;
                settleAt(ctl, target);
                setRestoreTo(0);
                setTurned(target);
              } else setTurned(1);
              if (deep !== undefined) setSide(sideOf(deep));
              setOpened(true);
            };
            paperSound(0.7);
          }
          fadeBackdrop(true);
          invalidateRef.current();
        });
      invalidateRef.current();
    };
  });

  useEffect(() => {
    const wait = window.setTimeout(() => handRef.current(true), 5000);
    return () => window.clearTimeout(wait);
  }, []);

  useEffect(() => {
    if (!glReady) return;
    if (!showRef.current) {
      warmRef.current = true;
      invalidateRef.current();
    }
    handRef.current(false);
  }, [glReady]);

  useEffect(
    () => () => {
      const el = coverRef.current;
      if (el) el.style.visibility = '';
      clearPage();
      trimTo(
        [coverKey(issue), backKey(issue, 0), frontKey(issue, 1)].filter(
          (key): key is string => key !== null,
        ),
      );
    },
    [issue],
  );

  /** Turn one sheet now: 'done', 'wait' (not yet), or 'no' (nothing that way). */
  const turnSheet = (dir: 1 | -1, spring: number) => {
    const ctl = ctlRef.current;
    if (!readable || ctl.closing >= 0) return 'no';
    if (phase !== 'read' || ctl.opening >= 0) return 'wait';
    const next = ctl.N + dir;
    if (next < 0 || next > ctl.K) return 'no';
    if (!onScreen(revealKeys(issue, ctl.N, dir, ctl.K))) return 'wait';
    const k = dir > 0 ? ctl.N : next;
    ctl.vd[k] = spring;
    ctl.bounce[k] = 0;
    if (ctl.reduced) {
      ctl.theta[k] = dir > 0 ? Math.PI : 0;
      ctl.vel[k] = ctl.bend[k] = ctl.bendVel[k] = ctl.tilt[k] = 0;
      ctl.reveal = 0;
    }
    ctl.N = next;
    setTurned(next);
    paperSound();
    invalidateRef.current();
    return 'done';
  };

  /** One step: the next page. On a phone that is the spread's other side, else a turn. */
  const step = (dir: 1 | -1, spring: number) => {
    const ctl = ctlRef.current;
    if (single && phase === 'read' && ctl.opening < 0) {
      const there = sideRef.current;
      if (dir > 0 && there < 0 && sideLeaf(issue, ctl.N, 1) !== null) {
        setSide(1);
        return 'done';
      }
      if (dir < 0 && there > 0 && sideLeaf(issue, ctl.N, -1) !== null) {
        setSide(-1);
        return 'done';
      }
    }
    const done = turnSheet(dir, spring);
    if (done === 'done' && single) {
      const N = ctlRef.current.N;
      if (dir > 0) setSide(sideLeaf(issue, N, -1) !== null ? -1 : 1);
      else setSide(sideLeaf(issue, N, 1) !== null ? 1 : -1);
    }
    return done;
  };

  const drain = () => {
    const q = queue.current;
    if (q.timer || !q.presses.length) return;
    const done = step(q.presses[0], q.spring);
    if (done === 'no') q.presses = [];
    if (done !== 'done') return;
    q.presses.shift();
    if (!q.presses.length) return;
    q.timer = window.setTimeout(() => {
      q.timer = 0;
      drainRef.current();
    }, 110);
  };
  const drainRef = useRef(drain);
  useLayoutEffect(() => {
    drainRef.current = drain;
  });
  useEffect(() => () => clearTimeout(queue.current.timer), []);

  /** Ask for a turn: it runs now, or after the ones already waiting. */
  const press = useCallback((dir: 1 | -1, spring: number) => {
    const q = queue.current;
    const last = q.presses[q.presses.length - 1];
    if (last && last !== dir) q.presses.pop();
    else if (q.presses.length < QUEUE) q.presses.push(dir);
    q.spring = spring;
    drainRef.current();
  }, []);

  /**
   * Straight to the spread with a leaf: its pages show as plain paper with
   * their numbers until they load, so the jump never waits. The restore on
   * open lands with no flip at all.
   */
  const jump = useCallback(
    (leaf: number, instant = false) => {
      const ctl = ctlRef.current;
      setGridInstant(false);
      setGrid(false);
      if (!readable || ctl.closing >= 0 || ctl.opening >= 0) return;
      const N = Math.min(ctl.K, spreadOf(issue, leaf));
      queue.current.presses = [];
      setRestoreTo(0);
      setSide(N === 0 ? 1 : sideOf(leaf));
      if (N === ctl.N) return;
      const near = N > ctl.N ? N - 1 : N;
      settleAt(ctl, N);
      if (!instant) {
        if (ctl.reduced) ctl.reveal = 0;
        else ctl.theta[near] = N > near ? 0 : Math.PI;
        ctl.vd[near] = FLIP.tap;
        ctl.bounce[near] = 0;
        paperSound(0.8);
      }
      setTurned(N);
      invalidateRef.current();
    },
    [readable, issue, setSide, sideOf],
  );

  useEffect(() => {
    texturesRef.current = textures;
    drainRef.current();
  }, [textures, phase, opened]);

  /** Open at the requested leaf or where this issue was left, then keep it saved. */
  useEffect(() => {
    if (!opened || restored.current) return;
    restored.current = true;
    if (deep === undefined || spreadOf(issue, deep) <= 1) return;
    const id = requestAnimationFrame(() => jump(deep, true));
    return () => cancelAnimationFrame(id);
  }, [opened, jump, issue, deep]);
  useEffect(() => {
    if (!restored.current) return;
    const leaf = single
      ? sideLeaf(issue, turned, side)
      : spreadLeaves(issue, turned)[0];
    saveLeaf(turned > 0 ? (leaf ?? 0) : 0);
  }, [turned, issue, single, side]);

  const pendingTap = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (pendingTap.current) clearTimeout(pendingTap.current);
    },
    [],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setGridInstant(true);
        if (grid) {
          setGrid(false);
          refocusPages();
        } else if (zoomed) setZoom(false, 0, 0, true);
        else close();
        return;
      }
      if (!readable || grid) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, select')
      )
        return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        press(event.key === 'ArrowRight' ? 1 : -1, FLIP.key);
        return;
      }
      if (phase !== 'read') return;
      if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        jump(event.key === 'Home' ? 0 : leafCount(issue) - 1);
        return;
      }
      if (event.key === 'g') {
        setZoom(false, 0, 0, true);
        setGridInstant(true);
        setGrid(true);
      }
      if (event.key === 'z' && opened)
        setZoom(!zoomed, zoomRef.current.cx, 0, true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    close,
    press,
    jump,
    issue,
    grid,
    zoomed,
    setZoom,
    readable,
    phase,
    opened,
  ]);

  const openGrid = (open: boolean) => {
    setGridInstant(false);
    setGrid(open);
  };

  const grab = useRef<{
    id: number;
    x: number;
    y: number;
    time: number;
    touch: boolean;
    /** Side a tap turns towards, which a grabbed leaf's dir need not be. */
    side: 1 | -1;
    dir: 1 | -1;
    sheet: number;
    /** Grabbed point: distance from the spine and row, page px. */
    u: number;
    row: number;
    /** Pointer and grabbed point where the drag crossed its threshold. */
    ax: number;
    ay: number;
    x0: number;
    p0: number;
    /** Furthest travel in the turning direction, px. */
    far: number;
    travel: number;
  } | null>(null);
  /** Last pointer samples of a drag, for the release velocity. */
  const samples = useRef({
    x: new Float64Array(8),
    t: new Float64Array(8),
    n: 0,
  });
  const pan = useRef<{
    id: number;
    x: number;
    y: number;
    zx: number;
    zy: number;
  } | null>(null);
  /**
   * One page at a time: a swipe follows the finger. Towards the spread's
   * other page it pans the camera; past the page's edge it takes the leaf,
   * as a drag on the desktop spread does. Either way the release velocity
   * carries into the spring. A tap on either half steps a page.
   */
  const swipe = useRef<{
    id: number;
    x: number;
    y: number;
    time: number;
    mode: 'wait' | 'pan' | 'turn' | 'none';
    dir: 1 | -1;
    base: number;
  } | null>(null);

  /** The finger's speed over its last tenth of a second, px per millisecond, + to the right; 0 if it rested. */
  const fingerSpeed = () => {
    const sm = samples.current;
    const last = (sm.n + 7) % 8;
    if (sm.n === 0 || performance.now() - sm.t[last] >= 90) return 0;
    let from = last;
    for (let i = 1; i < Math.min(sm.n, 8); i++) {
      const j = (last - i + 8) % 8;
      from = j;
      if (sm.t[last] - sm.t[j] >= 100) break;
    }
    const span = sm.t[last] - sm.t[from];
    return span > 0 ? (sm.x[last] - sm.x[from]) / span : 0;
  };
  const sample = (x: number) => {
    const sm = samples.current;
    sm.x[sm.n % 8] = x;
    sm.t[sm.n % 8] = performance.now();
    sm.n++;
  };

  /**
   * Let go of a dragged leaf. A commit decides on distance or release
   * velocity: back towards rest, or pulled back 10px from the furthest point,
   * falls back; a flick over 0.5 px/ms or a leaf past half way turns. A
   * cancel (pointercancel, lost capture, Escape) always falls back. Either
   * way the spring starts from the leaf's own speed.
   */
  const endDrag = (commit: boolean) => {
    const ctl = ctlRef.current;
    const g = grab.current;
    grab.current = null;
    const drag = ctl.drag;
    if (!g || !drag) return;
    ctl.drag = null;
    const k = drag.sheet;
    const sm = samples.current;
    const still = sm.n === 0 || performance.now() - sm.t[(sm.n + 7) % 8] >= 90;
    const speed = -fingerSpeed() * g.dir;
    /** On a phone the spine is at the screen's edge: half a page of travel is half way. */
    const progress = single
      ? g.travel / layout.w
      : g.dir > 0
        ? ctl.theta[k] / Math.PI
        : 1 - ctl.theta[k] / Math.PI;
    const go =
      commit &&
      speed > -0.1 &&
      g.far - g.travel < 10 &&
      (speed > 0.5 || progress > 0.5);
    const turnedLeaf = go === g.dir > 0;
    const before = ctl.N;
    if (turnedLeaf) ctl.N = Math.max(ctl.N, k + 1);
    else ctl.N = Math.min(ctl.N, k);
    ctl.vd[k] = go ? FLIP.drag : FLIP.back;
    ctl.bounce[k] = go ? PAPER_PHYSICS.bounce : 0;
    if (still) ctl.vel[k] = 0;
    if (ctl.N !== before) {
      setTurned(ctl.N);
      paperSound(0.8);
    }
    invalidateRef.current();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !grab.current || !ctlRef.current.drag)
        return;
      event.stopImmediatePropagation();
      endDrag(false);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () =>
      window.removeEventListener('keydown', onKey, { capture: true });
  });

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const ctl = ctlRef.current;
    if (phase !== 'read' || !readable || ctl.closing >= 0) return;
    if (ctl.opening >= 0) return;
    if (zoomed) {
      event.currentTarget.setPointerCapture(event.pointerId);
      const zm = zoomRef.current;
      pan.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        zx: zm.x,
        zy: zm.y,
      };
      return;
    }
    if (single) {
      event.currentTarget.setPointerCapture(event.pointerId);
      samples.current.n = 0;
      swipe.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        time: performance.now(),
        mode: 'wait',
        dir: 1,
        base: 0,
      };
      return;
    }
    if (grab.current) return;
    if (pendingTap.current) {
      clearTimeout(pendingTap.current);
      pendingTap.current = null;
      return;
    }
    const { w, h } = layout;
    const px = event.clientX - (layout.cx + ctl.shift);
    const row = Math.max(-h / 2, Math.min(h / 2, layout.cy - event.clientY));
    if (Math.abs(layout.cy - event.clientY) > h / 2 + 24) return;
    if (Math.abs(px) > w + 24) return;
    let side: 1 | -1;
    if (px > 0 && ctl.N < ctl.K) side = 1;
    else if (px <= 0 && ctl.N > 0) side = -1;
    else return;
    let sheet = -1;
    let dir: 1 | -1 = side;
    let u = w;
    let best = w * 0.3;
    for (let k = Math.max(0, ctl.N - 3); k < Math.min(ctl.K, ctl.N + 3); k++) {
      if (!isTurning(ctl, k)) continue;
      const edge = bendRow(w, row, ctl.theta[k], ctl.bend[k], ctl.tilt[k], w);
      const gap = Math.abs(px - edge.x);
      if (gap < best) {
        best = gap;
        sheet = k;
        dir = ctl.theta[k] < Math.PI / 2 ? 1 : -1;
      }
    }
    if (sheet < 0) {
      sheet = side > 0 ? ctl.N : ctl.N - 1;
      u = Math.min(w, Math.max(w * 0.35, Math.abs(px)));
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    samples.current.n = 0;
    grab.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: performance.now(),
      touch: event.pointerType === 'touch',
      side,
      dir,
      sheet,
      u,
      row,
      ax: 0,
      ay: 0,
      x0: 0,
      p0: 0,
      far: 0,
      travel: 0,
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const ctl = ctlRef.current;
    if (!readable) {
      if (!showRef.current) return;
      tiltRef.current.x = (event.clientX - layout.cx) / W;
      tiltRef.current.y = (event.clientY - layout.cy) / H;
      invalidateRef.current();
      return;
    }
    const pn = pan.current;
    if (pn && pn.id === event.pointerId) {
      const zm = zoomRef.current;
      const mx = Math.max(0, layout.w - W / (2 * ZOOM)) + 24;
      const my = zoomRoom(layout.h, H, layout.single);
      zm.x = Math.min(mx, Math.max(-mx, pn.zx - (event.clientX - pn.x) / ZOOM));
      zm.y = Math.min(my, Math.max(-my, pn.zy + (event.clientY - pn.y) / ZOOM));
      zm.cx = zm.x;
      zm.cy = zm.y;
      zm.vk = zm.vx = zm.vy = 0;
      invalidateRef.current();
      return;
    }
    const sw = swipe.current;
    if (sw && sw.id === event.pointerId && sw.mode !== 'turn') {
      const dx = event.clientX - sw.x;
      const dy = event.clientY - sw.y;
      const zm = zoomRef.current;
      if (sw.mode === 'wait') {
        if (Math.hypot(dx, dy) < 10) return;
        if (Math.abs(dx) <= Math.abs(dy)) {
          sw.mode = 'none';
          return;
        }
        const dir: 1 | -1 = dx < 0 ? 1 : -1;
        const there = sideRef.current;
        const N = ctl.N;
        sw.dir = dir;
        if (
          (dir > 0 && there < 0 && sideLeaf(issue, N, 1) !== null) ||
          (dir < 0 && there > 0 && N > 0 && sideLeaf(issue, N, -1) !== null)
        ) {
          sw.mode = 'pan';
          sw.base = zm.cx;
        } else if (
          ((dir > 0 && there > 0 && N < ctl.K) ||
            (dir < 0 && there < 0 && N > 0)) &&
          onScreen(revealKeys(issue, N, dir, ctl.K))
        ) {
          sw.mode = 'turn';
          const { w, h } = layout;
          const px = sw.x - W / 2 + zm.cx - ctl.shift;
          grab.current = {
            id: sw.id,
            x: sw.x,
            y: sw.y,
            time: sw.time,
            touch: true,
            side: dir,
            dir,
            sheet: dir > 0 ? N : N - 1,
            u: Math.min(w, Math.max(w * 0.35, Math.abs(px))),
            row: Math.max(-h / 2, Math.min(h / 2, layout.cy - sw.y)),
            ax: 0,
            ay: 0,
            x0: 0,
            p0: 0,
            far: 0,
            travel: 0,
          };
        } else {
          sw.mode = 'none';
          return;
        }
      }
      if (sw.mode === 'pan') {
        const w = layout.w;
        zm.hold = Math.min(sw.base + w, Math.max(sw.base - w, sw.base - dx));
        sample(event.clientX);
        invalidateRef.current();
        return;
      }
      if (sw.mode !== 'turn') return;
    }
    const g = grab.current;
    if (!g || g.id !== event.pointerId) return;
    const { w, h } = layout;
    const k = g.sheet;
    if (!ctl.drag) {
      const threshold = g.touch ? 10 : 2;
      if (Math.hypot(event.clientX - g.x, event.clientY - g.y) < threshold)
        return;
      if (!onScreen(revealKeys(issue, ctl.N, g.dir, ctl.K))) return;
      g.ax = event.clientX;
      g.ay = event.clientY;
      g.x0 = bendRow(g.u, g.row, ctl.theta[k], ctl.bend[k], ctl.tilt[k], w).x;
      g.p0 = g.dir > 0 ? ctl.theta[k] / Math.PI : 1 - ctl.theta[k] / Math.PI;
      ctl.drag = {
        sheet: k,
        dir: g.dir,
        u: g.u,
        y: g.row,
        x: g.x0,
        p: g.p0,
        tilt: ctl.tilt[k],
      };
      window.getSelection()?.removeAllRanges();
    }
    const drag = ctl.drag;
    const dx = event.clientX - g.ax;
    g.travel = -dx * g.dir;
    g.far = Math.max(g.far, g.travel);
    drag.x = g.x0 + dx;
    drag.p = Math.min(1, Math.max(0, g.p0 + g.travel / (2 * g.u)));
    const corner = g.row / (h / 2);
    const rise = (g.ay - event.clientY) / h;
    const C = PAPER_PHYSICS;
    drag.tilt = Math.max(
      -C.tiltMax,
      Math.min(
        C.tiltMax,
        Math.sign(corner) *
          C.tiltCorner *
          Math.min(1, Math.max(0, (Math.abs(corner) - 0.25) / 0.75)) -
          C.tiltDrag * rise,
      ),
    );
    sample(event.clientX);
    invalidateRef.current();
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pan.current?.id === event.pointerId) {
      pan.current = null;
      return;
    }
    const sw = swipe.current;
    if (sw && sw.id === event.pointerId) {
      swipe.current = null;
      const up = event.type === 'pointerup';
      const dx = event.clientX - sw.x;
      const dy = event.clientY - sw.y;
      if (sw.mode === 'pan') {
        const zm = zoomRef.current;
        const speed = fingerSpeed();
        const go =
          up &&
          -speed * sw.dir > -0.1 &&
          (-speed * sw.dir > 0.5 || -dx * sw.dir > layout.w * 0.35);
        zm.cx = zm.hold ?? zm.cx;
        zm.hold = null;
        zm.vx = ctlRef.current.reduced ? 0 : -speed * 1000;
        if (go) setSide(sw.dir > 0 ? 1 : -1);
        invalidateRef.current();
        return;
      }
      if (sw.mode === 'turn') {
        const ctl = ctlRef.current;
        const before = ctl.N;
        endDrag(up);
        if (ctl.N !== before) {
          const N = ctl.N;
          if (sw.dir > 0) setSide(sideLeaf(issue, N, -1) !== null ? -1 : 1);
          else setSide(sideLeaf(issue, N, 1) !== null ? 1 : -1);
        }
        return;
      }
      if (!up) return;
      const quick = performance.now() - sw.time < 300;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy))
        press(dx < 0 ? 1 : -1, FLIP.drag);
      else if (quick && Math.hypot(dx, dy) < 10)
        press(event.clientX > W / 2 ? 1 : -1, FLIP.tap);
      return;
    }
    const g = grab.current;
    if (!g || g.id !== event.pointerId) return;
    if (ctlRef.current.drag) {
      endDrag(event.type === 'pointerup');
      return;
    }
    grab.current = null;
    if (event.type !== 'pointerup') return;
    const tap = performance.now() - g.time < 400;
    if (!tap) return;
    pendingTap.current = window.setTimeout(() => {
      pendingTap.current = null;
      press(g.side, FLIP.tap);
    }, 240);
  };

  const onDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!readable || !opened || grid) return;
    if (zoomed) {
      setZoom(false);
      return;
    }
    setZoom(
      true,
      zoomRef.current.cx + event.clientX - W / 2,
      zoomRef.current.cy + H / 2 - event.clientY,
    );
  };

  const chrome = opened && phase === 'read';
  const K = layout.sheets;
  /** The page in view on a phone; null shows the spread. */
  const shownLeaf = single ? sideLeaf(issue, turned, side) : null;
  const label =
    shownLeaf !== null
      ? pageProgress(issue, shownLeaf)
      : progressLabel(issue, turned);
  const names =
    shownLeaf !== null
      ? [pageName(issue, shownLeaf)]
      : spreadNames(issue, turned);
  /** What is on screen, CSS px: the spread, or the one page on a phone. */
  const view = single
    ? { left: layout.cx - layout.w / 2, width: layout.w }
    : { left: layout.cx - layout.w, width: layout.w * 2 };
  /** The spread on screen still shows plain paper. */
  const waiting =
    turned > 0 &&
    !spreadKeys(issue, turned, K).every(
      (key) => textures.has(key) || textures.has(lowKey(key)),
    );
  useEffect(() => {
    if (chrome) closeButtonRef.current?.focus({ preventScroll: true });
  }, [chrome]);
  const long = leafCount(issue) >= 60;
  const [goTo, setGoTo] = useState('');
  const atStart = turned === 0;
  const atEnd = turned >= K && (!single || sideLeaf(issue, turned, 1) === null);

  const outside = (
    <>
      <button
        type="button"
        className="ds-link ds-label bi-hit"
        aria-pressed={sound}
        onClick={() => {
          saveSound(!sound);
          setSoundOn(!sound);
        }}
      >
        Page sound{' '}
        <span className="inline-grid text-(--ds-muted)">
          <span
            className="[grid-area:1/1]"
            style={{ visibility: sound ? 'visible' : 'hidden' }}
          >
            on
          </span>
          <span
            className="[grid-area:1/1]"
            style={{ visibility: sound ? 'hidden' : 'visible' }}
          >
            off
          </span>
        </span>
      </button>
      <a
        className="ds-link ds-label bi-hit"
        href={iaUrl(issue.id)}
        target="_blank"
        rel="noreferrer"
      >
        Source: archive.org ↗
      </a>
    </>
  );
  const progress = turned / K;
  const arrow = (dir: 1 | -1) => (
    <button
      type="button"
      aria-label={dir > 0 ? 'Next page' : 'Previous page'}
      disabled={dir > 0 ? atEnd : atStart}
      onClick={() => press(dir, FLIP.tap)}
      className="pointer-events-auto flex size-11 items-center justify-center text-(--ds-ink) transition-[opacity,scale] duration-(--ds-duration-press) ease-out hover:opacity-70 active:scale-[0.97] disabled:opacity-25 disabled:active:scale-100 motion-reduce:transition-[opacity] motion-reduce:active:scale-100"
    >
      {dir > 0 ? (
        <IconArrowRight aria-hidden className="size-4" />
      ) : (
        <IconArrowLeft aria-hidden className="size-4" />
      )}
    </button>
  );

  const onCompiled = useCallback(() => {
    invalidateRef.current();
    handRef.current(false);
  }, []);
  /**
   * The GL tree, rebuilt only when what it draws changes: chrome state (the
   * Go to page field, zoom, the grid) never re-renders the canvas.
   */
  const scene = useMemo(
    () => (
      <Rig
        layout={layout}
        endsRef={endsRef}
        poseRef={poseRef}
        timelineRef={timelineRef}
        ctlRef={ctlRef}
        turned={turned}
        closeFrom={closeFrom}
        textures={shown}
        tiltRef={tiltRef}
        zoomRef={zoomRef}
        hi={hi}
        onArrive={onArrive}
        onFirstFrame={noop}
        invalidateRef={invalidateRef}
        showRef={showRef}
        warmRef={warmRef}
        compiled={compiledRef}
        onCompiled={onCompiled}
        shownRef={shownRef}
        issue={issue}
      >
        {null}
      </Rig>
    ),
    [layout, turned, closeFrom, shown, hi, onArrive, onCompiled, issue],
  );

  useLayoutEffect(() => {
    glStore.setNode(scene);
  });
  useLayoutEffect(() => () => glStore.setNode(null), []);

  return (
    <>
      <div
        ref={backdrop}
        data-reader-overlay
        aria-hidden
        className="fixed inset-0 bg-(--ds-paper)"
        style={{ opacity: 0, zIndex: Z.readerBackdrop }}
      />
      <div
        data-reader-overlay
        role="dialog"
        aria-modal="true"
        aria-label={run.name + ', ' + longDate(issue) + ', reader'}
        className="fixed inset-0 isolate"
        style={{ zIndex: Z.readerChrome }}
      >
        <div
          inert={grid}
          className="absolute inset-0"
          style={{
            cursor: chrome ? (zoomed ? 'move' : 'grab') : 'default',
            touchAction: 'none',
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onLostPointerCapture={onPointerUp}
          onDoubleClick={onDoubleClick}
        />

        <div className="sr-only" inert={grid}>
          {names.map((name) => (
            <div key={name} role="img" aria-label={name} />
          ))}
          <output aria-live="polite" aria-atomic="true">
            {label}
          </output>
        </div>

        {chrome && waiting ? (
          <output
            inert={grid}
            className="pointer-events-none absolute flex flex-col items-center justify-center gap-1 text-center"
            style={{
              left: view.left,
              width: view.width,
              top: layout.cy - layout.h / 2,
              height: layout.h,
            }}
          >
            <span className="ds-title">{label}</span>
            <span className="ds-body text-(--ds-muted)">
              Loading the pages…
            </span>
          </output>
        ) : null}

        <div
          inert={!chrome || grid}
          className={
            'ds-label pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-(--ds-gutter) py-4 transition-opacity duration-(--ds-duration-fade) ease-out' +
            (zoomed ? ' bg-(--ds-paper)' : '')
          }
          style={{ opacity: chrome ? 1 : 0 }}
        >
          <span>
            {run.name}{' '}
            <span className="text-(--ds-muted)">{longDate(issue)}</span>
          </span>
          <span
            className="flex min-w-0 flex-wrap items-center justify-end gap-x-6 gap-y-2"
            style={{ pointerEvents: chrome ? 'auto' : 'none' }}
          >
            {zoomed ? outside : null}
            <button
              ref={closeButtonRef}
              type="button"
              className="ds-link ds-label bi-hit"
              onClick={close}
            >
              Close
            </button>
          </span>
        </div>

        {single ? null : (
          <div
            inert={!chrome || zoomed || grid}
            className="pointer-events-none absolute flex items-center justify-between transition-opacity duration-(--ds-duration-fade) ease-out"
            style={{
              opacity: chrome && !zoomed ? 1 : 0,
              left: Math.max(4, view.left - 56),
              right: Math.max(4, view.left - 56),
              top: layout.cy - 22,
            }}
          >
            {arrow(-1)}
            {arrow(1)}
          </div>
        )}

        <div
          inert={!chrome || zoomed || grid}
          className="ds-label pointer-events-none absolute transition-opacity duration-(--ds-duration-fade) ease-out"
          style={{
            opacity: chrome && !zoomed ? 1 : 0,
            left: view.left,
            width: view.width,
            top: layout.cy + layout.h / 2 + CHROME.progressGap,
          }}
        >
          <div className="h-px w-full bg-(--ds-rule)">
            <div
              className="h-px origin-left bg-(--ds-ink) transition-transform duration-(--ds-duration-move) ease-(--ds-ease-move) motion-reduce:transition-none"
              style={{ transform: 'scaleX(' + progress + ')' }}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <span className="flex flex-wrap items-center gap-x-6 gap-y-2">
              {single ? (
                <span
                  className="-ml-3 flex items-center"
                  style={{ pointerEvents: chrome && !zoomed ? 'auto' : 'none' }}
                >
                  {arrow(-1)}
                  {arrow(1)}
                </span>
              ) : null}
              <span aria-hidden className="ds-num">
                {label}
              </span>
              <span
                aria-hidden
                className="text-(--ds-muted) pointer-coarse:hidden max-sm:hidden"
              >
                ← → turn · Home/End · G pages · Z zoom
              </span>
              <span
                aria-hidden
                className="hidden text-(--ds-muted) pointer-coarse:inline"
              >
                Swipe to turn
              </span>
            </span>
            <span
              className="flex flex-wrap items-center gap-x-6 gap-y-2"
              style={{ pointerEvents: chrome && !zoomed ? 'auto' : 'none' }}
            >
              {long ? (
                <form
                  className="flex items-center gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const page = Number(goTo);
                    if (!goTo || !Number.isFinite(page)) return;
                    jump(leafOfPage(issue, page));
                    setGoTo('');
                    (document.activeElement as HTMLElement | null)?.blur();
                  }}
                >
                  <label htmlFor="bi-go-to" className="text-(--ds-muted)">
                    Go to page
                  </label>
                  <input
                    id="bi-go-to"
                    type="number"
                    inputMode="numeric"
                    enterKeyHint="go"
                    min={pageOffset(issue) === undefined ? 0 : 1}
                    value={goTo}
                    onChange={(event) => setGoTo(event.target.value)}
                    className="ds-num h-8 w-16 pointer-coarse:h-11 rounded-(--ds-radius-object) border border-(--ds-rule) bg-transparent px-2 text-base [appearance:textfield] focus-visible:outline-2 focus-visible:outline-(--ds-ink) sm:text-[length:inherit] [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </form>
              ) : null}
              <button
                type="button"
                className="ds-link ds-label bi-hit"
                onClick={() =>
                  setZoom(true, zoomRef.current.cx, zoomRef.current.cy)
                }
              >
                Zoom (z)
              </button>
              <button
                ref={pagesButtonRef}
                type="button"
                className="ds-link ds-label bi-hit"
                onClick={() => openGrid(true)}
              >
                Pages (g)
              </button>
              {outside}
            </span>
          </div>
        </div>

        {zoomed ? (
          <div className="ds-label pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-(--ds-paper) py-3">
            <button
              type="button"
              className="ds-link ds-label bi-hit pointer-events-auto"
              onClick={() => setZoom(false)}
            >
              Zoom out (z)
            </button>
          </div>
        ) : null}

        <AnimatePresence custom={gridInstant}>
          {grid ? (
            <PageGrid
              issue={issue}
              current={
                shownLeaf !== null ? [shownLeaf] : spreadLeaves(issue, turned)
              }
              instant={gridInstant}
              onJump={(leaf) => {
                jump(leaf);
                refocusPages();
              }}
              onClose={() => {
                openGrid(false);
                refocusPages();
              }}
            />
          ) : null}
        </AnimatePresence>
      </div>
    </>
  );
}
