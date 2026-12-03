'use client';

import {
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

import { atlasCell } from '../../lib/atlas';
import { coverUrl, iaUrl, isReadable } from '../../lib/data';
import { useVariant } from '../../lib/variants';

import {
  choreographies,
  EXIT_SPEED,
  type Ends,
  type Pose,
} from './choreography';
import { EASE_OUT, perspective, s1Frames, type Box } from './flight';
import { glStore } from './gl-store';
import { PageGrid } from './grid';
import { LetterLine } from './letters3d';
import {
  backKey,
  createCtl,
  FLIP,
  frontKey,
  lowKey,
  lowKeys,
  Magazine,
  settleAt,
  windowKeys,
  zoomKeys,
  type Ctl,
} from './magazine';
import { CoverMeta } from './meta';
import { paperSound, setSound } from './sound';
import { CHROME, readerLayout, type ReaderLayout } from './stage';
import { ShelfStrip } from './strip';
import { setBusy, useTextures } from './textures';
import {
  longDate,
  progressLabel,
  spreadLeaves,
  spreadOf,
  type ReaderProps,
} from './types';
import { flies } from './variants';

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

  useFrame(({ camera }, delta) => {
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

/** ?slowmo=4 plays the fly-off four times slower, for judging the curves. */
const slowmo = () => {
  if (typeof window === 'undefined') return 1;
  const value = Number(
    new URLSearchParams(window.location.search).get('slowmo'),
  );
  return value > 0 ? value : 1;
};

export default function Scene3D({
  request,
  source,
  onClose,
  onSwitch,
}: ReaderProps) {
  const { run, issue } = request;
  const readable = isReadable(issue);
  const { W, H } = useViewport();
  const flyKey = useVariant('fly', flies);
  const storyboard = flyKey === 'd';
  const layout = useMemo(
    () => readerLayout(W, H, issue, run.name, storyboard),
    [W, H, issue, run.name, storyboard],
  );
  const [slow] = useState(slowmo);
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
  const [sound, setSoundOn] = useState(true);
  /**
   * Fly d: a DOM card flies on the compositor while the scene mounts, then
   * hands over to WebGL once the magazine has drawn with its textures.
   */
  const dom = storyboard;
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
  const shownRef = useRef<(() => void) | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const faceRef = useRef<HTMLDivElement>(null);
  const spineRef = useRef<HTMLDivElement>(null);
  const hiRef = useRef<HTMLImageElement>(null);
  const flightRef = useRef<{
    card?: Animation;
    spine?: Animation;
    veil?: Animation;
    fade?: Animation;
    handing?: boolean;
  }>({});
  const [domLanded, setDomLanded] = useState(false);
  const [waited, setWaited] = useState(false);
  const [thumb] = useState(() => (dom ? source.image() : undefined));
  const landRef = useRef(() => {});
  const handRef = useRef(() => {});
  const doneRef = useRef(() => {});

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
  const keys = useMemo(() => {
    const [cover, ...pages] = windowKeys(issue, turned, layout.sheets);
    return [
      cover,
      ...lowKeys(issue, turned, layout.sheets),
      ...pages,
      ...zoomPairs.map(([, key]) => key),
    ];
  }, [issue, turned, layout.sheets, zoomPairs]);
  const textures = useTextures(readable ? keys : keys.slice(0, 1));
  const firstKeys = readable
    ? [backKey(issue, 0), layout.sheets > 1 ? frontKey(issue, 1) : null]
    : [];
  const glReady =
    textures.has(frontKey(issue, 0)) &&
    firstKeys.every(
      (key) => !key || textures.has(key) || textures.has(lowKey(key)),
    );
  const land: Box = {
    left: layout.cx - layout.w / 2,
    top: layout.cy - layout.h / 2,
    width: layout.w,
    height: layout.h,
  };
  const framesFor = (from: Box | undefined, chained: boolean) =>
    s1Frames({
      from,
      land,
      spine: request.source === 'spine',
      thick: layout.thick,
      W,
      H,
      chained,
    });

  useEffect(() => {
    setSound(sound);
  }, [sound]);

  useEffect(() => {
    glStore.warmUp();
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
   * DOM return: crossfade the WebGL cover back to the DOM card, then play the
   * flight backwards to wherever the clicked element is now. Mid-flight it
   * simply reverses from where it is.
   */
  const domBack = () => {
    const flight = flightRef.current;
    const { card, spine, veil, fade } = flight;
    chainedRef.current = false;
    setPhase('back');
    if (!card || !spine || !veil) {
      doneRef.current();
      return;
    }
    const fly = () => {
      showRef.current = false;
      shownRef.current = null;
      invalidateRef.current();
      const frames = framesFor(source.rect(), false);
      if (card.playState !== 'running') {
        (card.effect as KeyframeEffect).setKeyframes(frames.card);
        (spine.effect as KeyframeEffect).setKeyframes(frames.spine);
      }
      (veil.effect as KeyframeEffect).setKeyframes(frames.veil);
      for (const animation of [card, spine, veil]) {
        animation.updatePlaybackRate(-EXIT_SPEED);
        animation.play();
      }
    };
    if (fade) {
      fade.updatePlaybackRate(-1.5);
      fade.play();
      fade.finished.then(fly, () => {});
      return;
    }
    fly();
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

  useEffect(() => {
    landRef.current = () => {
      setDomLanded(true);
      if (!readable) {
        onArrive(1);
        return;
      }
      shown.current = 1;
      setLanded(true);
      invalidateRef.current();
    };
    handRef.current = () => {
      if (readable) onArrive(1);
    };
    doneRef.current = () => {
      source.hide(false);
      onClose();
    };
  });

  useLayoutEffect(() => {
    const card = cardRef.current;
    const spine = spineRef.current;
    const veil = whitenRef.current;
    if (!card || !spine || !veil) return;
    const frames = framesFor(source.rect(), Boolean(request.chained));
    const timing = { duration: choreo.duration * 1000, fill: 'both' as const };
    const flight = flightRef.current;
    const flown = card.animate(frames.card, timing);
    flight.card = flown;
    flight.spine = spine.animate(frames.spine, timing);
    flight.veil = veil.animate(frames.veil, timing);
    source.hide(true);
    flown.onfinish = () => {
      if (flown.playbackRate < 0) doneRef.current();
      else landRef.current();
    };
    return () => {
      for (const animation of [flight.card, flight.spine, flight.veil])
        animation?.cancel();
    };
    // The flight starts once, from the rect that was clicked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The clicked thumbnail flies first; the 600px cover fades in once decoded. */
  useLayoutEffect(() => {
    const hi = hiRef.current;
    if (!hi) return;
    if (hi.complete && hi.naturalWidth) {
      hi.style.opacity = '1';
      return;
    }
    const job = { live: true };
    hi.decode().then(
      () => {
        if (job.live)
          hi.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 200,
            easing: EASE_OUT,
            fill: 'forwards',
          });
      },
      () => {},
    );
    return () => {
      job.live = false;
    };
  }, []);

  /** A readable issue whose pages never arrive still opens, on paper. */
  useEffect(() => {
    if (!domLanded || !readable || glReady) return;
    const timer = window.setTimeout(() => setWaited(true), 5000);
    return () => window.clearTimeout(timer);
  }, [domLanded, readable, glReady]);

  /**
   * Hand over: draw the magazine under the landed card, and once that frame
   * is on screen fade the card out. A cover that is not on the GPU yet keeps
   * the DOM card in place, so nothing ever shows a placeholder.
   */
  useEffect(() => {
    const flight = flightRef.current;
    if (!dom || !domLanded || flight.handing || phase === 'back') return;
    if (!glReady && !waited) return;
    flight.handing = true;
    tiltRef.current = { x: 0, y: 0, cx: 0, cy: 0 };
    showRef.current = true;
    shownRef.current = () =>
      requestAnimationFrame(() => {
        const face = faceRef.current;
        if (!face || !showRef.current) return;
        const fade = face.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 150,
          easing: EASE_OUT,
          fill: 'forwards',
        });
        flight.fade = fade;
        fade.onfinish = () => {
          if (fade.playbackRate > 0) handRef.current();
        };
      });
    invalidateRef.current();
  }, [dom, domLanded, glReady, waited, phase]);

  const turn = useCallback(
    (dir: 1 | -1, spring: number) => {
      const ctl = ctlRef.current;
      if (phase !== 'read' || !readable || ctl.closing >= 0) return;
      if (ctl.opening >= 0) return;
      const next = ctl.N + dir;
      if (next < 0 || next > ctl.K) return;
      ctl.vd[dir > 0 ? ctl.N : next] = spring;
      ctl.N = next;
      setTurned(next);
      paperSound();
      invalidateRef.current();
    },
    [phase, readable],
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
      settleAt(ctl, N);
      ctl.theta[near] = N > near ? 0 : Math.PI;
      ctl.vd[near] = FLIP.tap;
      setTurned(N);
      paperSound(0.8);
      invalidateRef.current();
    },
    [readable],
  );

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
        else closeNow();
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
    span: number;
    dir: 1 | -1;
    sheet: number;
    p: number;
    vx: number;
    lastX: number;
    lastT: number;
  } | null>(null);
  const pan = useRef<{
    id: number;
    x: number;
    y: number;
    zx: number;
    zy: number;
  } | null>(null);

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
    if (pendingTap.current) {
      clearTimeout(pendingTap.current);
      pendingTap.current = null;
      return;
    }
    const spineX = layout.cx + ctl.shift;
    const dx = event.clientX - spineX;
    if (Math.abs(event.clientY - layout.cy) > layout.h / 2 + 24) return;
    if (Math.abs(dx) > layout.w + 24) return;
    let dir: 1 | -1;
    if (dx > 0 && ctl.N < ctl.K) dir = 1;
    else if (dx <= 0 && ctl.N > 0) dir = -1;
    else return;
    const sheet = dir > 0 ? ctl.N : ctl.N - 1;
    event.currentTarget.setPointerCapture(event.pointerId);
    grab.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: performance.now(),
      span: 2 * Math.max(Math.abs(dx), layout.w * 0.35),
      dir,
      sheet,
      p: 0,
      vx: 0,
      lastX: event.clientX,
      lastT: performance.now(),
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
    if (!ctl.drag) {
      if (Math.hypot(event.clientX - g.x, event.clientY - g.y) < 6) return;
      ctl.drag = {
        sheet: g.sheet,
        theta: ctl.theta[g.sheet],
        lift: 0,
        dir: g.dir,
      };
    }
    const now = performance.now();
    const travel = g.dir > 0 ? g.x - event.clientX : event.clientX - g.x;
    g.p = Math.min(1, Math.max(0, travel / g.span));
    const vx =
      (g.dir > 0 ? g.lastX - event.clientX : event.clientX - g.lastX) /
      Math.max(1, now - g.lastT);
    g.vx = g.vx * 0.6 + vx * 0.4;
    g.lastX = event.clientX;
    g.lastT = now;
    const angle = Math.acos(1 - 2 * g.p);
    ctl.drag.theta = g.dir > 0 ? angle : Math.PI - angle;
    const vy = Math.max(
      -1,
      Math.min(1, (event.clientY - layout.cy) / (layout.h / 2)),
    );
    ctl.drag.lift = -vy * 0.5 * g.dir;
    invalidateRef.current();
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const ctl = ctlRef.current;
    if (pan.current?.id === event.pointerId) {
      pan.current = null;
      return;
    }
    const g = grab.current;
    if (!g || g.id !== event.pointerId) return;
    grab.current = null;
    const moved = Math.hypot(event.clientX - g.x, event.clientY - g.y);
    const tap = moved < 6 && performance.now() - g.time < 400;
    ctl.drag = null;
    if (tap) {
      pendingTap.current = window.setTimeout(() => {
        pendingTap.current = null;
        turn(g.dir, FLIP.tap);
      }, 240);
      return;
    }
    if (g.p > 0.5 || (g.vx > 0.35 && g.p > 0.03)) {
      ctl.N += g.dir;
      setTurned(ctl.N);
      paperSound(0.8);
    }
    invalidateRef.current();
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
        onClick={() => setSoundOn((s) => !s)}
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
  const index = run.issues.indexOf(issue);
  const cell = index < 0 ? { backgroundColor: issue.c } : atlasCell(run, index);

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
      <div data-reader-overlay className="fixed inset-0 z-[120]">
        <div
          ref={whitenRef}
          className="absolute inset-0"
          style={{
            opacity: request.chained ? 0.985 : 0,
            backgroundColor:
              readable && landed && phase !== 'back' ? TABLE : '#fff',
            transition: 'background-color 300ms cubic-bezier(0.32, 0.72, 0, 1)',
          }}
        />
      </div>
      {dom ? (
        <div
          data-reader-overlay
          className="pointer-events-none fixed inset-0 z-[122]"
          style={{ perspective: perspective(H) }}
        >
          <div
            ref={cardRef}
            className="absolute will-change-transform"
            style={{
              left: land.left,
              top: land.top,
              width: land.width,
              height: land.height,
              transformStyle: 'preserve-3d',
            }}
          >
            <div
              ref={faceRef}
              className="absolute inset-0"
              style={{
                ...cell,
                backfaceVisibility: 'hidden',
                boxShadow: '0 10px 30px -8px rgba(0,0,0,0.22)',
              }}
            >
              {thumb ? (
                // oxlint-disable-next-line nextjs/no-img-element
                <img
                  src={thumb}
                  alt=""
                  draggable={false}
                  className="absolute inset-0 h-full w-full"
                />
              ) : null}
              {/* oxlint-disable-next-line nextjs/no-img-element */}
              <img
                ref={hiRef}
                src={coverUrl(issue.id, 600)}
                alt=""
                draggable={false}
                decoding="async"
                className="absolute inset-0 h-full w-full"
                style={{ opacity: 0 }}
              />
            </div>
            <div
              ref={spineRef}
              className="absolute top-0 h-full overflow-hidden"
              style={{
                left: -layout.thick,
                width: layout.thick,
                transformOrigin: 'right center',
                transform: 'rotateY(-90deg)',
                backfaceVisibility: 'hidden',
                backgroundColor: issue.s,
              }}
            >
              <div
                className="absolute top-0 h-full"
                style={{
                  ...cell,
                  width: layout.thick / 0.045,
                  left: (-0.33 * layout.thick) / 0.045,
                }}
              />
            </div>
          </div>
        </div>
      ) : null}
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
          onDoubleClick={onDoubleClick}
          onPointerLeave={() => {
            tiltRef.current.x = 0;
            tiltRef.current.y = 0;
            invalidateRef.current();
          }}
        />

        <div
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
              <span>{progressLabel(turned, leaves)}</span>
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
