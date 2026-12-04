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
import { useFrame, useThree } from '@react-three/fiber';
import { AnimatePresence } from 'motion/react';
import {
  CanvasTexture,
  PerspectiveCamera,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from 'three';

import { iaUrl, isReadable } from '../../lib/data';

import {
  choreographies,
  EXIT_SPEED,
  type Ends,
  type Pose,
} from './choreography';
import { glStore } from './gl-store';
import { PageGrid } from './grid';
import { attachScene, fadeBack, fadeFace, handOver, tint } from './handoff';
import { LetterLine } from './letters3d';
import {
  backKey,
  createCtl,
  FLIP,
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
import { CoverMeta } from './meta';
import { bendRow, isTurning, PAPER_PHYSICS } from './paper';
import { saveLeaf, savedLeaf, saveSound, soundOn } from './persist';
import { paperSound, setSound } from './sound';
import { CHROME, readerLayout, type ReaderLayout } from './stage';
import { ShelfStrip } from './strip';
import { setBusy, setNear, useTextures } from './textures';
import {
  longDate,
  progressLabel,
  spreadLeaves,
  spreadOf,
  type ReaderProps,
} from './types';

type Phase = 'fly' | 'read' | 'back';

type Timeline = { t: number; dir: -1 | 0 | 1 };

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
};

const ZOOM = 2.2;
/** Zoom spring: visualDuration 0.35s, bounce 0 (critically damped). */
const ZOOM_ROOT = (2 * Math.PI) / (0.35 * 1.2);
const TABLE = '#f3f3f3';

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

const poseFrom = (
  rect: DOMRect | undefined,
  W: number,
  H: number,
  layout: ReaderLayout,
  spine: boolean,
  to: Pose,
): Pose => {
  if (!rect || rect.height < 2) return { ...to, z: -layout.h * 0.6, s: 0.4 };
  const s = rect.height / layout.h;
  return {
    x: rect.left + rect.width / 2 - W / 2,
    y: H / 2 - (rect.top + rect.height / 2),
    z: 0,
    rx: 0,
    ry: spine ? Math.PI / 2 : 0,
    rz: 0,
    s,
    dz: spine ? Math.max(0.2, rect.width / (layout.thick * s)) : 1,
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
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.shadowColor = '#fff';
  ctx.shadowBlur = inset * 0.9;
  ctx.shadowOffsetX = size;
  ctx.fillStyle = '#fff';
  ctx.fillRect(inset - size, inset, size - inset * 2, size - inset * 2);
  return new CanvasTexture(canvas);
};

const Rig = ({
  layout,
  endsRef,
  timelineRef,
  choreo,
  ctlRef,
  turned,
  closeFrom,
  textures,
  whitenRef,
  tiltRef,
  zoomRef,
  chainedRef,
  hi,
  onArrive,
  onFirstFrame,
  invalidateRef,
  showRef,
  warmRef,
  compiled,
  onCompiled,
  shownRef,
  domVeil,
  children,
  issue,
}: {
  layout: ReaderLayout;
  endsRef: React.RefObject<Ends>;
  timelineRef: React.RefObject<Timeline>;
  choreo: (typeof choreographies)[string];
  ctlRef: React.RefObject<Ctl>;
  turned: number;
  closeFrom: number;
  textures: ReturnType<typeof useTextures>;
  whitenRef: React.RefObject<HTMLDivElement | null>;
  tiltRef: React.RefObject<{ x: number; y: number; cx: number; cy: number }>;
  zoomRef: React.RefObject<Zoom>;
  chainedRef: React.RefObject<boolean>;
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
  /** The DOM flight drives the veil, so the frame loop leaves it alone. */
  domVeil: boolean;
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
    const xTarget = zm.on ? zm.x : 0;
    const yTarget = zm.on ? zm.y : 0;
    const zMoving =
      Math.abs(zm.k - zTarget) > 1e-3 ||
      Math.abs(zm.cx - xTarget) > 0.1 ||
      Math.abs(zm.cy - yTarget) > 0.1 ||
      Math.abs(zm.vk) > 1e-3;
    if (zMoving) {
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
    camera.position.set(zm.cx, zm.cy, baseZ / (1 + (ZOOM - 1) * zm.k));

    if (tl.dir !== 0) {
      const speed = tl.dir > 0 ? 1 : EXIT_SPEED;
      tl.t = Math.min(
        1,
        Math.max(0, tl.t + ((dt * speed) / choreo.duration) * tl.dir),
      );
      if ((tl.dir > 0 && tl.t >= 1) || (tl.dir < 0 && tl.t <= 0)) {
        const dir = tl.dir;
        tl.dir = 0;
        onArrive(dir);
      }
    }
    const pose = choreo.pose(tl.t, endsRef.current);
    const { h, w, thick } = layout;

    const tv = tiltRef.current;
    const tiltMoving = Math.abs(tv.x - tv.cx) + Math.abs(tv.y - tv.cy) > 1e-4;
    tv.cx += (tv.x - tv.cx) * Math.min(1, dt * 6);
    tv.cy += (tv.y - tv.cy) * Math.min(1, dt * 6);
    const settled = tl.dir === 0 && tl.t >= 1 ? 1 : 0;

    const pivot = choreo.pivot === 'bottom' ? h / 2 : 0;
    const show = showRef.current;
    if (outer.current && inner.current) {
      outer.current.visible = show;
      outer.current.position.set(pose.x, pose.y - pivot * pose.s, pose.z);
      outer.current.rotation.set(
        pose.rx + tv.cy * 0.1 * settled,
        pose.ry + tv.cx * 0.16 * settled,
        pose.rz,
      );
      outer.current.scale.set(pose.s, pose.s, pose.s * pose.dz);
      inner.current.position.y = pivot;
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

    const white = chainedRef.current ? 0.985 : choreo.veil(tl.t);
    if (whitenRef.current && !domVeil)
      whitenRef.current.style.opacity = String(white);
    const land = tl.t;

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
          color="#000000"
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

export default function Scene3D({
  request,
  source,
  onClose,
  onSwitch,
  flight,
}: ReaderProps) {
  const { run, issue } = request;
  const readable = isReadable(issue);
  const { W, H } = useViewport();
  const flyKey = 'd';
  const storyboard = true;
  const layout = useMemo(
    () => readerLayout(W, H, issue, run.name, storyboard),
    [W, H, issue, run.name, storyboard],
  );
  const slow = 1;
  const base = choreographies[flyKey] ?? choreographies.a;
  const choreo = useMemo(
    () => ({ ...base, duration: base.duration * slow }),
    [base, slow],
  );
  const leaves = issue.leaves ?? 1;

  const ctlRef = useRef<Ctl>(createCtl(layout.sheets));
  const [turned, setTurned] = useState(0);
  const [closeFrom, setCloseFrom] = useState(-1);
  const [phase, setPhase] = useState<Phase>('fly');
  const [landed, setLanded] = useState(false);
  const [opened, setOpened] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [grid, setGrid] = useState(false);
  /** The grid was toggled from the keyboard, so it opens and closes instantly. */
  const [gridInstant, setGridInstant] = useState(false);
  const [sound, setSoundOn] = useState(soundOn);
  /**
   * Fly d: a DOM card flies on the compositor while the scene mounts, then
   * hands over to WebGL once the magazine has drawn with its textures.
   */
  const dom = Boolean(flight);
  const timelineRef = useRef<Timeline>(
    dom ? { t: 1, dir: 0 } : { t: 0, dir: 1 },
  );
  const whitenRef = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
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
  });
  const chainedRef = useRef(Boolean(request.chained));
  const showRef = useRef(!dom);
  const warmRef = useRef(false);
  const compiledRef = useRef(false);
  const shownRef = useRef<(() => void) | null>(null);
  const landRef = useRef(() => {});
  const handRef = useRef((force: boolean) => {
    void force;
  });
  const [timers] = useState(() => ({ wait: 0 }));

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
  const [initialFrom] = useState(() =>
    poseFrom(source.rect(), W, H, layout, request.source === 'spine', to),
  );
  const endsRef = useRef<Ends>({ from: initialFrom, to, h: layout.h });
  useEffect(() => {
    endsRef.current = { ...endsRef.current, to, h: layout.h };
    invalidateRef.current();
  }, [to, layout.h]);

  const zoomPairs = useMemo(
    () => (readable && zoomed ? zoomKeys(issue, turned, layout.sheets) : []),
    [readable, zoomed, issue, turned, layout.sheets],
  );
  const hi = useMemo(() => new Map(zoomPairs), [zoomPairs]);
  /**
   * Opening at ?p= or a saved page loads that spread's pages first, next to
   * the first spread's that the opening hinge shows, instead of after them.
   */
  const [restoreTo, setRestoreTo] = useState(() =>
    readable ? Math.min(layout.sheets, spreadOf(savedLeaf(issue.id))) : 0,
  );
  const focus = restoreTo > 1 ? restoreTo : turned;
  const keys = useMemo(() => {
    const K = layout.sheets;
    const [cover, ...pages] = windowKeys(issue, focus, K);
    const opening = focus === turned ? [] : windowKeys(issue, turned, K);
    return [
      ...new Set([
        cover,
        ...lowKeys(issue, turned, K),
        ...lowKeys(issue, focus, K),
        ...nearKeys(issue, focus, K),
        ...opening.slice(1),
        ...pages,
        ...zoomPairs.map(([, key]) => key),
      ]),
    ];
  }, [issue, focus, turned, layout.sheets, zoomPairs]);
  useEffect(() => {
    const K = layout.sheets;
    const near = [...nearKeys(issue, focus, K), ...nearKeys(issue, turned, K)];
    setNear(readable ? [...near, ...near.map(lowKey)] : []);
    return () => setNear([]);
  }, [readable, issue, focus, turned, layout.sheets]);
  const textures = useTextures(readable ? keys : keys.slice(0, 1));

  /**
   * A turn never shows blank paper: one whose pages are not on the GPU yet,
   * at least as their 400px stand-ins, waits here and starts as they land.
   */
  const texturesRef = useRef(textures);
  const held = useRef<
    { dir: 1 | -1; spring: number } | { leaf: number } | null
  >(null);
  const onScreen = (wanted: string[]) =>
    wanted.every(
      (key) =>
        texturesRef.current.has(key) || texturesRef.current.has(lowKey(key)),
    );
  const firstKeys = readable
    ? [backKey(issue, 0), layout.sheets > 1 ? frontKey(issue, 1) : null]
    : [];
  const glReady =
    textures.has(frontKey(issue, 0)) &&
    firstKeys.every(
      (key) => !key || textures.has(key) || textures.has(lowKey(key)),
    );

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
      const my = Math.max(0, layout.h / 2 - H / (2 * ZOOM)) + 24;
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
    [layout.w, layout.h, W, H],
  );

  const glFlyBack = useCallback(() => {
    endsRef.current = {
      ...endsRef.current,
      from: poseFrom(
        source.rect(),
        W,
        H,
        layout,
        request.source === 'spine',
        to,
      ),
    };
    timelineRef.current.dir = -1;
    chainedRef.current = false;
    setPhase('back');
    invalidateRef.current();
  }, [source, W, H, layout, request.source, to]);

  /**
   * DOM return: the issue page's cover fades back over the closed magazine,
   * then the page closes and the cover's view transition carries it home.
   */
  const domBack = () => {
    if (!flight) return;
    chainedRef.current = false;
    setPhase('back');
    fadeBack(flight, () => {
      showRef.current = false;
      shownRef.current = null;
      invalidateRef.current();
    });
  };
  const flyBack = dom ? domBack : glFlyBack;

  const close = useCallback(() => {
    if (phase === 'back') return;
    const ctl = ctlRef.current;
    shown.current = 0;
    setGrid(false);
    setZoom(false);
    setOpened(false);
    if (ctl.opening >= 0) {
      setPhase('back');
      ctl.openDir = -1;
      ctl.onOpened = undefined;
      ctl.onShut = flyBack;
      invalidateRef.current();
      return;
    }
    if (phase === 'fly') {
      flyBack();
      return;
    }
    setPhase('back');
    if (readable && ctl.N > 0) {
      ctl.drag = null;
      ctl.closeFrom = ctl.N;
      ctl.closing = 0;
      ctl.onClosed = () => {
        ctl.closing = -1;
        settleAt(ctl, 0);
        setTurned(0);
        setCloseFrom(-1);
        flyBack();
      };
      setCloseFrom(ctl.N);
      paperSound(0.8);
      invalidateRef.current();
      return;
    }
    flyBack();
  }, [phase, readable, flyBack, setZoom]);

  /**
   * Keyboard close from rest: no flight, the issue is simply back on the
   * shelf. Mid-flight or mid-hinge, Escape reverses the motion instead.
   */
  const closeNow = useCallback(() => {
    source.hide(false);
    onClose();
  }, [source, onClose]);

  const onArrive = useCallback(
    (dir: 1 | -1) => {
      if (dir > 0) {
        shown.current = 1;
        setLanded(true);
        setPhase('read');
        const ctl = ctlRef.current;
        if (!readable) setOpened(true);
        else if (ctl.N === 0 && ctl.opening < 0) {
          ctl.opening = 0;
          ctl.openDir = 1;
          ctl.onOpened = () => {
            setTurned(1);
            setOpened(true);
          };
          paperSound(0.7);
        }
        invalidateRef.current();
      } else {
        source.hide(false);
        onClose();
      }
    },
    [source, onClose, readable],
  );

  useEffect(() => () => source.hide(false), [source]);

  /**
   * Landing does no React work in the same task: the scene mounted under the
   * card while it flew, so here only refs flip and the state that remains
   * goes through a transition, which renders in slices instead of one task.
   */
  useEffect(() => {
    landRef.current = () => {
      shown.current = 1;
      if (!readable) startTransition(() => onArrive(1));
      else startTransition(() => setLanded(true));
      handRef.current(false);
      if (readable)
        timers.wait = window.setTimeout(() => handRef.current(true), 5000);
    };
    handRef.current = (force) => {
      if (!flight?.landed || flight.handing || phase === 'back') return;
      if ((!glReady || !compiledRef.current) && !force) return;
      handOver(flight);
      tiltRef.current = { x: 0, y: 0, cx: 0, cy: 0 };
      showRef.current = true;
      shownRef.current = () =>
        requestAnimationFrame(() => {
          if (!showRef.current) return;
          fadeFace(flight, () => {
            if (readable) startTransition(() => onArrive(1));
          });
        });
      invalidateRef.current();
    };
  });

  /** Pick up the flight that left before this chunk loaded. */
  useEffect(() => {
    if (!flight) return;
    return attachScene(flight, () => landRef.current());
  }, [flight]);

  /** Hand over as soon as the cover and first spread are on the GPU. */
  useEffect(() => {
    if (!glReady) return;
    if (!showRef.current) {
      warmRef.current = true;
      invalidateRef.current();
    }
    handRef.current(false);
  }, [glReady]);

  useEffect(() => () => window.clearTimeout(timers.wait), [timers]);

  useEffect(() => {
    if (flight)
      tint(flight, readable && landed && phase !== 'back' ? TABLE : '#fff');
  }, [flight, readable, landed, phase]);

  const turn = useCallback(
    (dir: 1 | -1, spring: number) => {
      const ctl = ctlRef.current;
      if (phase !== 'read' || !readable || ctl.closing >= 0) return;
      if (ctl.opening >= 0) return;
      const next = ctl.N + dir;
      if (next < 0 || next > ctl.K) return;
      if (!onScreen(revealKeys(issue, ctl.N, dir, ctl.K))) {
        held.current = { dir, spring };
        return;
      }
      held.current = null;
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
    },
    [phase, readable, issue],
  );

  const jump = useCallback(
    (leaf: number) => {
      const ctl = ctlRef.current;
      setGridInstant(false);
      setGrid(false);
      if (!readable || ctl.closing >= 0 || ctl.opening >= 0) return;
      const N = Math.min(ctl.K, spreadOf(leaf));
      if (N === ctl.N) return;
      const near = N > ctl.N ? N - 1 : N;
      const faces = [frontKey(issue, near), backKey(issue, near)];
      const wanted = [...spreadKeys(issue, N, ctl.K), ...faces];
      if (!onScreen(wanted.filter((key): key is string => key !== null))) {
        held.current = { leaf };
        return;
      }
      held.current = null;
      setRestoreTo(0);
      settleAt(ctl, N);
      if (ctl.reduced) ctl.reveal = 0;
      else ctl.theta[near] = N > near ? 0 : Math.PI;
      ctl.vd[near] = FLIP.tap;
      ctl.bounce[near] = 0;
      setTurned(N);
      paperSound(0.8);
      invalidateRef.current();
    },
    [readable, issue],
  );

  useEffect(() => {
    texturesRef.current = textures;
    const retry = held.current;
    if (!retry) return;
    if ('leaf' in retry) jump(retry.leaf);
    else turn(retry.dir, retry.spring);
  }, [textures, turn, jump]);

  /** Reopen at the page in the URL or where this issue was left, then keep both current. */
  const restored = useRef(false);
  useEffect(() => {
    if (!opened || restored.current) return;
    restored.current = true;
    const leaf = savedLeaf(issue.id);
    if (spreadOf(leaf) <= 1) return;
    const id = requestAnimationFrame(() => jump(leaf));
    return () => cancelAnimationFrame(id);
  }, [opened, jump, issue.id]);
  useEffect(() => {
    if (restored.current && turned > 0) saveLeaf(issue.id, 2 * turned - 1);
  }, [turned, issue.id]);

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
        setGridInstant(true);
        if (grid) setGrid(false);
        else if (zoomed) setZoom(false, 0, 0, true);
        else if (phase !== 'read' || ctlRef.current.opening >= 0) close();
        else close();
        return;
      }
      if (!readable || phase !== 'read') return;
      if (event.key === 'g') {
        setZoom(false, 0, 0, true);
        setGridInstant(true);
        setGrid((g) => !g);
      }
      if (grid) return;
      if (event.key === 'z' && opened) setZoom(!zoomed, 0, 0, true);
      if (event.key === 'ArrowRight') turn(1, FLIP.key);
      if (event.key === 'ArrowLeft') turn(-1, FLIP.key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, closeNow, turn, grid, zoomed, setZoom, readable, phase, opened]);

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
    const now = performance.now();
    const last = (sm.n + 7) % 8;
    const still = sm.n === 0 || now - sm.t[last] >= 90;
    let from = last;
    for (let i = 1; i < Math.min(sm.n, 8); i++) {
      const j = (last - i + 8) % 8;
      from = j;
      if (sm.t[last] - sm.t[j] >= 100) break;
    }
    const span = sm.t[last] - sm.t[from];
    const speed =
      still || span <= 0 ? 0 : ((sm.x[from] - sm.x[last]) * g.dir) / span;
    const progress =
      g.dir > 0 ? ctl.theta[k] / Math.PI : 1 - ctl.theta[k] / Math.PI;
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
      const my = Math.max(0, layout.h / 2 - H / (2 * ZOOM)) + 24;
      zm.x = Math.min(mx, Math.max(-mx, pn.zx - (event.clientX - pn.x) / ZOOM));
      zm.y = Math.min(my, Math.max(-my, pn.zy + (event.clientY - pn.y) / ZOOM));
      zm.cx = zm.x;
      zm.cy = zm.y;
      zm.vk = zm.vx = zm.vy = 0;
      invalidateRef.current();
      return;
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
    const sm = samples.current;
    sm.x[sm.n % 8] = event.clientX;
    sm.t[sm.n % 8] = performance.now();
    sm.n++;
    invalidateRef.current();
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pan.current?.id === event.pointerId) {
      pan.current = null;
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
      turn(g.side, FLIP.tap);
    }, 240);
  };

  const onDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!readable || !opened || grid) return;
    if (zoomed) {
      setZoom(false);
      return;
    }
    setZoom(true, event.clientX - W / 2, H / 2 - event.clientY);
  };

  const onFirstFrame = useCallback(() => {
    requestAnimationFrame(() => source.hide(true));
  }, [source]);

  const pick = useCallback(
    (next: ReaderProps['request']['issue'], rect: DOMRect) =>
      onSwitch({
        run,
        issue: next,
        from: rect,
        source: 'spine',
        chained: true,
      }),
    [onSwitch, run],
  );

  const chrome = opened && phase === 'read';
  const outside = (
    <>
      <button
        type="button"
        className="bi-link bi-label"
        aria-pressed={sound}
        onClick={() => {
          saveSound(!sound);
          setSoundOn(!sound);
        }}
      >
        Sound {sound ? 'on' : 'off'}
      </button>
      <a
        className="bi-link"
        href={iaUrl(issue.id)}
        target="_blank"
        rel="noreferrer"
      >
        archive.org ↗
      </a>
    </>
  );
  const closeButton = (
    <button type="button" className="bi-link bi-label" onClick={close}>
      Close
    </button>
  );
  const dateText = longDate(issue);
  const titleBaseline = readable
    ? H / 2 - layout.textY
    : H / 2 - (layout.textY + layout.titleSize * 0.92);
  const progress = turned / layout.sheets;
  const letter = { fade: true };

  const scene = (
    <Rig
      layout={layout}
      endsRef={endsRef}
      timelineRef={timelineRef}
      choreo={choreo}
      ctlRef={ctlRef}
      turned={turned}
      closeFrom={closeFrom}
      textures={textures}
      whitenRef={whitenRef}
      tiltRef={tiltRef}
      zoomRef={zoomRef}
      chainedRef={chainedRef}
      hi={hi}
      onArrive={onArrive}
      onFirstFrame={onFirstFrame}
      invalidateRef={invalidateRef}
      showRef={showRef}
      warmRef={warmRef}
      compiled={compiledRef}
      onCompiled={() => {
        invalidateRef.current();
        handRef.current(false);
      }}
      shownRef={shownRef}
      domVeil={dom}
      issue={issue}
    >
      {readable ? (
        <>
          <LetterLine
            text={run.name}
            x={layout.textX - W / 2}
            y={titleBaseline}
            size={layout.titleSize}
            shown={shown}
            {...letter}
          />
          <LetterLine
            text={dateText}
            x={layout.textRight - W / 2}
            y={titleBaseline}
            size={layout.titleSize}
            align="right"
            color="#737373"
            delay={0.06}
            shown={shown}
            {...letter}
          />
        </>
      ) : (
        <>
          <LetterLine
            text={run.name}
            x={layout.textX - W / 2}
            y={titleBaseline}
            size={layout.titleSize}
            shown={shown}
            {...letter}
          />
          <LetterLine
            text={dateText}
            x={layout.textX - W / 2}
            y={titleBaseline - layout.titleSize * 0.98}
            size={layout.titleSize}
            color="#737373"
            delay={0.06}
            shown={shown}
            {...letter}
          />
        </>
      )}
    </Rig>
  );

  useLayoutEffect(() => {
    glStore.setNode(scene);
  });
  useLayoutEffect(() => () => glStore.setNode(null), []);

  return (
    <>
      {dom ? null : (
        <div data-reader-overlay className="fixed inset-0 z-[120]">
          <div
            ref={whitenRef}
            className="absolute inset-0"
            style={{
              opacity: request.chained ? 0.985 : 0,
              backgroundColor:
                readable && landed && phase !== 'back' ? TABLE : '#fff',
              transition:
                'background-color 300ms cubic-bezier(0.32, 0.72, 0, 1)',
            }}
          />
        </div>
      )}
      <div data-reader-overlay className="fixed inset-0 z-[122]">
        <div
          className="absolute inset-0"
          style={{
            cursor: readable && chrome ? (zoomed ? 'move' : 'grab') : 'default',
            touchAction: 'none',
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onLostPointerCapture={onPointerUp}
          onDoubleClick={onDoubleClick}
          onPointerLeave={() => {
            tiltRef.current.x = 0;
            tiltRef.current.y = 0;
            invalidateRef.current();
          }}
        />

        <div
          inert={!chrome}
          className="bi-label pointer-events-none absolute inset-x-0 top-0 flex items-baseline justify-end px-6 py-4 transition-[opacity,background-color] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] md:px-12"
          style={{
            opacity: chrome ? 1 : 0,
            backgroundColor: zoomed ? 'rgba(255,255,255,0.88)' : 'transparent',
          }}
        >
          <span
            className="flex gap-6"
            style={{ pointerEvents: chrome ? 'auto' : 'none' }}
          >
            {readable && !zoomed ? null : (
              <>
                {readable ? outside : null}
                {closeButton}
              </>
            )}
          </span>
        </div>

        {readable ? (
          <div
            inert={!chrome || zoomed}
            className="bi-label pointer-events-none absolute transition-opacity duration-200 ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{
              opacity: chrome && !zoomed ? 1 : 0,
              left: layout.cx - layout.w,
              width: layout.w * 2,
              top: layout.cy + layout.h / 2 + CHROME.progressGap,
            }}
          >
            <div className="h-px w-full bg-(--bi-rule)">
              <div
                className="h-px origin-left bg-(--bi-ink) transition-transform duration-300 ease-[cubic-bezier(0.645,0.045,0.355,1)]"
                style={{ transform: 'scaleX(' + progress + ')' }}
              />
            </div>
            <div className="mt-2 flex justify-between gap-6">
              <span className="tabular-nums">
                {progressLabel(turned, leaves)}
              </span>
              <span
                className="flex gap-6"
                style={{ pointerEvents: chrome && !zoomed ? 'auto' : 'none' }}
              >
                <button
                  type="button"
                  className="bi-link bi-label"
                  onClick={() => setZoom(true)}
                >
                  Zoom (z)
                </button>
                <button
                  type="button"
                  className="bi-link bi-label"
                  onClick={() => openGrid(true)}
                >
                  Pages (g)
                </button>
                {outside}
                {closeButton}
              </span>
            </div>
          </div>
        ) : (
          <div
            inert={!chrome}
            className="absolute transition-opacity duration-200 ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{
              opacity: chrome ? 1 : 0,
              pointerEvents: chrome ? 'auto' : 'none',
              left: layout.textX,
              width: layout.textRight - layout.textX,
              top: layout.textY + layout.titleSize * 2.3,
            }}
          >
            <CoverMeta run={run} issue={issue} />
          </div>
        )}

        {zoomed ? (
          <div className="bi-label pointer-events-none absolute inset-x-0 bottom-0 flex justify-center pb-4">
            <button
              type="button"
              className="bi-link bi-label pointer-events-auto bg-(--bi-paper) px-2 py-1"
              onClick={() => setZoom(false)}
            >
              Zoom out (z)
            </button>
          </div>
        ) : null}

        {storyboard ? (
          <ShelfStrip
            run={run}
            issue={issue}
            shown={landed && phase !== 'back' && !zoomed && !grid}
            instant={Boolean(request.chained)}
            onPick={pick}
          />
        ) : null}

        <AnimatePresence custom={gridInstant}>
          {grid ? (
            <PageGrid
              issue={issue}
              current={spreadLeaves(turned, leaves)}
              instant={gridInstant}
              onJump={jump}
              onClose={() => openGrid(false)}
            />
          ) : null}
        </AnimatePresence>
      </div>
    </>
  );
}
