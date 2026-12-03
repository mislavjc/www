'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BackSide,
  BoxGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  FrontSide,
  MeshBasicMaterial,
  PlaneGeometry,
  type BufferAttribute,
  type Group,
  type Mesh,
  type Texture,
} from 'three';

import { coverUrl, pageUrl, type Issue } from '../../lib/data';

import { readerLayout, type ReaderLayout } from './stage';
import { hasTexture, solidTexture, texKey, useAtlasCover } from './textures';

export const PAPER = '#f4f1ea';
const EDGE = '#e6e1d5';
const SEG_X = 28;
const SEG_Y = 6;
/**
 * Sheets mounted around the open spread. Keyed by slot, so a turn hands the
 * leaving sheet's geometry and materials to the arriving one.
 */
const SLOTS = 6;

/** Mutable reader state shared by the scene, the pointer and the frame loop. */
export type Ctl = {
  N: number;
  K: number;
  theta: Float32Array;
  bend: Float32Array;
  /** Angular velocity per sheet (rad/s), carried from a drag into the spring. */
  vel: Float32Array;
  /** Spring visualDuration per sheet: shorter for keys, longer for taps. */
  vd: Float32Array;
  drag: { sheet: number; theta: number; lift: number; dir: 1 | -1 } | null;
  closing: number;
  closeFrom: number;
  /** Cover hinge progress, or -1; openDir -1 swings it shut from where it is. */
  opening: number;
  openDir: 1 | -1;
  f: number;
  shift: number;
  moving: boolean;
  onClosed?: () => void;
  onOpened?: () => void;
  onShut?: () => void;
};

export const createCtl = (K: number): Ctl => ({
  N: 0,
  K,
  theta: new Float32Array(K),
  bend: new Float32Array(K),
  vel: new Float32Array(K),
  vd: new Float32Array(K).fill(FLIP.tap),
  drag: null,
  closing: -1,
  closeFrom: 0,
  opening: -1,
  openDir: 1,
  f: 0,
  shift: 0,
  moving: false,
});

/** Settle every sheet on spread N at once, e.g. after a jump from the grid. */
export const settleAt = (ctl: Ctl, N: number) => {
  ctl.N = N;
  for (let k = 0; k < ctl.K; k++) {
    ctl.theta[k] = k < N ? Math.PI : 0;
    ctl.bend[k] = 0;
    ctl.vel[k] = 0;
  }
};

/** Flip springs (visualDuration, bounce 0): keys shortest, then drag, then taps. */
export const FLIP = { key: 0.3, drag: 0.4, tap: 0.45 };
/** Math.PI as theta (a Float32Array) stores it, so a turned leaf compares equal. */
const TURNED = Math.fround(Math.PI);
const OPEN = 0.6;
const SHUT = 0.45;

const inOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/**
 * One step of Motion's visualDuration spring with bounce 0 (critically
 * damped), sub-stepped so a long frame cannot destabilise it.
 */
const springStep = (
  x: number,
  v: number,
  target: number,
  visualDuration: number,
  dt: number,
) => {
  const root = (2 * Math.PI) / (visualDuration * 1.2);
  const stiffness = root * root;
  const damping = 2 * root;
  const steps = Math.ceil(dt / (1 / 240));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    v += (stiffness * (target - x) - damping * v) * h;
    x += v * h;
  }
  return [x, v] as const;
};

/**
 * Page image width: the landed page at the canvas's pixel ratio (capped at
 * 1.5 like the canvas), rounded up to 100px so IIIF and the texture cache see
 * few sizes, at most 800px and 1024px tall. Zoom loads its own 1400px pages.
 */
export const pageWidth = (issue: Issue) => {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  const want =
    readerLayout(window.innerWidth, window.innerHeight, issue, '', true).w *
    dpr;
  return Math.min(
    800,
    Math.ceil(want / 100) * 100,
    Math.floor(1024 * (issue.pageAspect ?? 0.7)),
  );
};

/** The 400px page a full-size page key shows while it streams in. */
export const LOW = 400;
export const lowKey = (key: string) =>
  key.replace(/\/full\/\d+,\//, '/full/' + LOW + ',/');

/** Low-res keys for the spread at N and the next one, the pages a turn reveals. */
export const lowKeys = (issue: Issue, N: number, K: number) => {
  const full: string[] = [];
  for (const k of [N - 1, N, N + 1]) {
    if (k < 0 || k >= K) continue;
    if (k > 0 && k >= N) full.push(frontKey(issue, k));
    const back = k <= N ? backKey(issue, k) : null;
    if (back) full.push(back);
  }
  return full
    .filter((key) => !hasTexture(key))
    .map(lowKey)
    .filter((key, i) => !full.includes(key));
};

export const frontKey = (issue: Issue, sheet: number) =>
  sheet === 0
    ? texKey(coverUrl(issue.id, 600))
    : texKey(pageUrl(issue.id, sheet * 2, pageWidth(issue)));

export const backKey = (issue: Issue, sheet: number) => {
  const page = sheet * 2 + 1;
  if (!issue.leaves || page >= issue.leaves) return null;
  return texKey(pageUrl(issue.id, page, pageWidth(issue)), true);
};

/** Zoomed page width: 1400px wide, capped so the height stays within 2048px. */
export const zoomWidth = (issue: Issue) =>
  Math.min(1400, Math.floor(2048 * (issue.pageAspect ?? 0.7)));

/**
 * The two pages visible at spread N, as [normal key, zoomed key] pairs. Only
 * these get the 1400px images, so the zoom budget never exceeds two pages.
 */
export const zoomKeys = (issue: Issue, N: number, K: number) => {
  const pairs: [string, string][] = [];
  const leaves = issue.leaves ?? 0;
  const w = zoomWidth(issue);
  const back = N > 0 ? backKey(issue, N - 1) : null;
  if (back) pairs.push([back, texKey(pageUrl(issue.id, 2 * N - 1, w), true)]);
  if (N > 0 && N < K && 2 * N < leaves)
    pairs.push([frontKey(issue, N), texKey(pageUrl(issue.id, 2 * N, w))]);
  return pairs;
};

/** Keys of every texture the window around turned count N needs. */
export const windowKeys = (issue: Issue, N: number, K: number) => {
  const keys = [frontKey(issue, 0)];
  for (let k = Math.max(0, N - 2); k <= Math.min(K - 1, N + 2); k++) {
    if (k > 0) keys.push(frontKey(issue, k));
    const back = backKey(issue, k);
    if (back) keys.push(back);
  }
  return keys;
};

const gradient = (stops: [number, number][]) => {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 4;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 256, 4);
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  for (const [at, alpha] of stops)
    g.addColorStop(at, 'rgba(255,255,255,' + alpha + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 4);
  return new CanvasTexture(canvas);
};

const spineSlice = (cover: Texture) => {
  const slice = cover.clone();
  slice.repeat.set(0.045, 1);
  slice.offset.set(0.33, 0);
  slice.needsUpdate = true;
  return slice;
};

const Shade = ({
  ref,
  map,
}: {
  ref: React.Ref<MeshBasicMaterial>;
  map: Texture;
}) => (
  <meshBasicMaterial
    ref={ref}
    color="#000000"
    alphaMap={map}
    transparent
    depthWrite={false}
    side={DoubleSide}
    opacity={0}
    toneMapped={false}
  />
);

type SheetHandle = {
  k: number;
  group: Group;
  front: Mesh;
  back: Mesh;
  /** The bendable leaf, used only while this sheet turns. */
  geometry: PlaneGeometry;
  base: Float32Array;
  colors: BufferAttribute;
  last: number;
};

/** A leaf at rest is a flat quad hinged at x=0, turned by rotating it. */
const flatLeaf = (w: number, h: number) => {
  const g = new PlaneGeometry(w, h);
  g.translate(w / 2, 0, 0);
  g.setAttribute(
    'color',
    new Float32BufferAttribute(new Float32Array(12).fill(1), 3),
  );
  return g;
};

/** Bend a leaf hinged at x=0: the angle grows along the page, so it curls. */
const deform = (
  sheet: SheetHandle,
  w: number,
  h: number,
  theta: number,
  bend: number,
  lift: number,
) => {
  const pos = sheet.geometry.attributes.position as BufferAttribute;
  const k = Math.sin(theta);
  const du = w / SEG_X;
  for (let j = 0; j <= SEG_Y; j++) {
    const v = sheet.base[j * (SEG_X + 1) * 3 + 1];
    const vy = v / h;
    let x = 0;
    let z = 0;
    for (let i = 0; i <= SEG_X; i++) {
      const u = i / SEG_X;
      const phi = Math.min(
        Math.PI,
        Math.max(0, theta + k * (bend * (u * u - 0.33) + lift * vy * u)),
      );
      const idx = j * (SEG_X + 1) + i;
      pos.setXYZ(idx, x, v, z);
      const shade = 0.55 + 0.45 * Math.abs(Math.cos(phi)) - 0.04 * k * u;
      sheet.colors.setXYZ(idx, shade, shade, shade);
      const nextPhi = Math.min(
        Math.PI,
        Math.max(
          0,
          theta + k * (bend * ((u + 0.5 / SEG_X) ** 2 - 0.33) + lift * vy * u),
        ),
      );
      x += Math.cos(nextPhi) * du;
      z += Math.sin(nextPhi) * du;
    }
  }
  pos.needsUpdate = true;
  sheet.colors.needsUpdate = true;
  sheet.geometry.computeBoundingSphere();
};

const Sheet = ({
  k,
  w,
  h,
  front,
  back,
  flat,
  register,
}: {
  k: number;
  w: number;
  h: number;
  front: Texture;
  back: Texture;
  flat: PlaneGeometry;
  register: (k: number, handle: SheetHandle | null) => void;
}) => {
  const group = useRef<Group>(null);
  const frontMesh = useRef<Mesh>(null);
  const backMesh = useRef<Mesh>(null);
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(w, h, SEG_X, SEG_Y);
    g.translate(w / 2, 0, 0);
    const count = g.attributes.position.count;
    g.setAttribute(
      'color',
      new Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3),
    );
    return g;
  }, [w, h]);
  useEffect(() => {
    if (!group.current || !frontMesh.current || !backMesh.current) return;
    register(k, {
      k,
      group: group.current,
      front: frontMesh.current,
      back: backMesh.current,
      geometry,
      base: Float32Array.from(geometry.attributes.position.array),
      colors: geometry.attributes.color as BufferAttribute,
      last: -1,
    });
    return () => register(k, null);
  }, [k, geometry, register]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group ref={group}>
      <mesh ref={frontMesh} geometry={flat}>
        <meshBasicMaterial
          map={front}
          vertexColors
          side={FrontSide}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={backMesh} geometry={flat}>
        <meshBasicMaterial
          map={back}
          vertexColors
          side={BackSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};

export const Magazine = ({
  issue,
  layout,
  ctlRef,
  turned,
  closeFrom,
  textures,
  hi,
}: {
  issue: Issue;
  layout: ReaderLayout;
  ctlRef: React.RefObject<Ctl>;
  turned: number;
  /** Turned count when closing started, or -1 while reading. */
  closeFrom: number;
  textures: Map<string, Texture>;
  /** Zoomed replacements for the visible pages, keyed by their normal key. */
  hi?: Map<string, string>;
}) => {
  const invalidate = useThree((s) => s.invalidate);
  const { w, h, thick: T, sheets: K } = layout;
  const closing = closeFrom >= 0;
  const gutterMatR = useRef<MeshBasicMaterial>(null);
  const gutterMatL = useRef<MeshBasicMaterial>(null);
  const castMat = useRef<MeshBasicMaterial>(null);
  const shiftRef = useRef<Group>(null);
  const rightBlock = useRef<Mesh>(null);
  const leftBlock = useRef<Mesh>(null);
  const gutterR = useRef<Mesh>(null);
  const gutterL = useRef<Mesh>(null);
  const flipShadow = useRef<Mesh>(null);
  const sheets = useRef(new Map<number, SheetHandle>());

  const assets = useMemo(() => {
    const paper = solidTexture(PAPER);
    const coverColour = solidTexture(issue.c);
    const backColour = solidTexture(issue.s);
    const box = new BoxGeometry(1, 1, 1);
    const edge = new MeshBasicMaterial({
      color: new Color(EDGE),
      toneMapped: false,
    });
    const top = new MeshBasicMaterial({
      color: new Color(PAPER),
      toneMapped: false,
    });
    const back = new MeshBasicMaterial({
      color: new Color(issue.s),
      toneMapped: false,
    });
    const gutter = gradient([
      [0, 0.34],
      [0.18, 0.16],
      [0.5, 0.04],
      [1, 0],
    ]);
    const cast = gradient([
      [0, 0.5],
      [0.25, 0.22],
      [1, 0],
    ]);
    return {
      paper,
      coverColour,
      backColour,
      box,
      edge,
      top,
      back,
      gutter,
      cast,
      dispose: () => {
        for (const d of [
          paper,
          coverColour,
          backColour,
          box,
          edge,
          top,
          back,
          gutter,
          cast,
        ])
          d.dispose();
      },
    };
  }, [issue.c, issue.s]);
  useEffect(() => () => assets.dispose(), [assets]);

  const flat = useMemo(() => flatLeaf(w, h), [w, h]);
  useEffect(() => () => flat.dispose(), [flat]);

  const placeholder = useAtlasCover(issue);
  const cover = textures.get(frontKey(issue, 0)) ?? placeholder ?? undefined;
  const spine = useMemo(() => {
    const slice = cover ? spineSlice(cover) : null;
    const material = new MeshBasicMaterial(
      slice
        ? { map: slice, toneMapped: false }
        : { color: new Color(issue.s), toneMapped: false },
    );
    return {
      right: [
        assets.edge,
        material,
        assets.edge,
        assets.edge,
        assets.top,
        assets.back,
      ],
      left: [
        material,
        assets.edge,
        assets.edge,
        assets.edge,
        assets.top,
        assets.back,
      ],
      dispose: () => {
        slice?.dispose();
        material.dispose();
      },
    };
  }, [cover, assets, issue.s]);
  useEffect(() => () => spine.dispose(), [spine]);

  const register = useMemo(
    () => (k: number, handle: SheetHandle | null) => {
      if (handle) sheets.current.set(k, handle);
      else sheets.current.delete(k);
      invalidate();
    },
    [invalidate],
  );

  useFrame((_, delta) => {
    const ctl = ctlRef.current;
    const dt = Math.min(delta, 1 / 30);
    let moving = false;
    let f = ctl.N;
    let castTheta = 0;

    let shiftOverride: number | null = null;
    if (ctl.opening >= 0) {
      const x = Math.min(
        1,
        Math.max(
          0,
          ctl.opening + (ctl.openDir > 0 ? dt / OPEN : -dt / (OPEN * 0.7)),
        ),
      );
      ctl.opening = x;
      ctl.theta[0] = Math.PI * inOut(x);
      ctl.bend[0] = 0.5 * Math.sin(Math.PI * x) * ctl.openDir;
      f = ctl.theta[0] / Math.PI;
      castTheta = ctl.theta[0];
      const slide = 1 - Math.pow(1 - Math.min(1, x / 0.625), 3);
      shiftOverride = (-w / 2) * (1 - slide);
      moving = true;
      if (x >= 1 && ctl.openDir > 0) {
        ctl.opening = -1;
        settleAt(ctl, 1);
        f = 1;
        const done = ctl.onOpened;
        ctl.onOpened = undefined;
        done?.();
      } else if (x <= 0 && ctl.openDir < 0) {
        ctl.opening = -1;
        settleAt(ctl, 0);
        f = 0;
        const done = ctl.onShut;
        ctl.onShut = undefined;
        done?.();
      }
    } else if (ctl.closing >= 0) {
      ctl.closing = Math.min(1, ctl.closing + dt / SHUT);
      const p = ctl.closing;
      const e = inOut(p);
      ctl.theta[0] = Math.PI * (1 - e);
      ctl.bend[0] = -0.45;
      f = ctl.closeFrom * (1 - e);
      castTheta = ctl.theta[0];
      moving = p < 1;
      if (p >= 1 && ctl.onClosed) {
        const done = ctl.onClosed;
        ctl.onClosed = undefined;
        done();
      }
    } else {
      for (const k of sheets.current.keys()) {
        const target = k < ctl.N ? TURNED : 0;
        const drag = ctl.drag && ctl.drag.sheet === k ? ctl.drag : null;
        if (drag) {
          const v = (drag.theta - ctl.theta[k]) / Math.max(dt, 1e-3);
          ctl.vel[k] += (v - ctl.vel[k]) * 0.5;
          ctl.theta[k] = drag.theta;
          ctl.vd[k] = FLIP.drag;
          ctl.bend[k] += (drag.dir * 0.5 - ctl.bend[k]) * Math.min(1, dt * 10);
          moving = true;
        } else if (ctl.theta[k] !== target || ctl.vel[k] !== 0) {
          const [theta, vel] = springStep(
            ctl.theta[k],
            ctl.vel[k],
            target,
            ctl.vd[k],
            dt,
          );
          const edge = theta <= 0 || theta >= Math.PI;
          ctl.theta[k] = Math.min(Math.PI, Math.max(0, theta));
          ctl.vel[k] = edge ? 0 : vel;
          const curl =
            Math.sign(target - ctl.theta[k]) * 0.55 * Math.sin(ctl.theta[k]);
          ctl.bend[k] += (curl - ctl.bend[k]) * Math.min(1, dt * 14);
          if (
            Math.abs(target - ctl.theta[k]) < 1e-3 &&
            Math.abs(ctl.vel[k]) < 0.05
          ) {
            ctl.theta[k] = target;
            ctl.vel[k] = 0;
            ctl.bend[k] = 0;
          }
          moving = true;
        } else {
          ctl.bend[k] = 0;
        }
        f += ctl.theta[k] / Math.PI - (k < ctl.N ? 1 : 0);
        if (Math.sin(ctl.theta[k]) > Math.sin(castTheta))
          castTheta = ctl.theta[k];
      }
    }

    ctl.f = f;
    ctl.shift =
      shiftOverride ??
      (f < 1 ? (-w / 2) * (1 - f) : f > K - 1 ? (w / 2) * (f - (K - 1)) : 0);
    if (shiftRef.current) shiftRef.current.position.x = ctl.shift;

    const rightT = (T * (K - f)) / K;
    const leftT = (T * f) / K;
    const R = -T + rightT;
    const L = -T + leftT;
    if (rightBlock.current) {
      rightBlock.current.visible = rightT > 0.05;
      rightBlock.current.scale.set(w, h, Math.max(rightT, 0.01));
      rightBlock.current.position.set(w / 2, 0, -T + rightT / 2);
    }
    if (leftBlock.current) {
      leftBlock.current.visible = leftT > 0.05;
      leftBlock.current.scale.set(w, h, Math.max(leftT, 0.01));
      leftBlock.current.position.set(-w / 2, 0, -T + leftT / 2);
    }

    const N = ctl.N;
    const hinged = ctl.opening >= 0 || ctl.closing >= 0;
    /** Only a sheet that is moving needs the bendable leaf; the rest are flat quads. */
    const turning = (k: number) =>
      k >= 0 &&
      k < K &&
      (ctl.bend[k] !== 0 ||
        ctl.drag?.sheet === k ||
        (ctl.theta[k] !== 0 && ctl.theta[k] !== TURNED));
    for (const sheet of sheets.current.values()) {
      const k = sheet.k;
      const theta = ctl.theta[k];
      const zr = R + 0.35 * Math.max(1, N + 3 - k);
      const zl = L + 0.35 * Math.max(1, k - N + 5);
      sheet.group.position.z = zr + (zl - zr) * (theta / Math.PI);
      const lift = ctl.drag && ctl.drag.sheet === k ? ctl.drag.lift : 0;
      const resting = !turning(k);
      sheet.group.visible =
        !resting ||
        hinged ||
        k === N - 1 ||
        k === N ||
        turning(k - 1) ||
        turning(k + 1);
      const leaf = resting ? flat : sheet.geometry;
      if (sheet.front.geometry !== leaf) {
        sheet.front.geometry = leaf;
        sheet.back.geometry = leaf;
      }
      sheet.group.rotation.y = resting ? theta : 0;
      if (resting) {
        sheet.last = Number.NaN;
        continue;
      }
      const signature = theta * 1000 + ctl.bend[k] * 10 + lift;
      if (signature !== sheet.last) {
        sheet.last = signature;
        deform(sheet, w, h, theta, ctl.bend[k], lift);
      }
    }

    const open = Math.min(1, Math.max(0, Math.min(f, K - f)));
    if (gutterMatR.current) gutterMatR.current.opacity = open * 0.9;
    if (gutterMatL.current) gutterMatL.current.opacity = open * 0.9;
    if (gutterR.current) {
      gutterR.current.visible = open > 0;
      gutterR.current.position.z = R + 2.4;
    }
    if (gutterL.current) {
      gutterL.current.visible = open > 0;
      gutterL.current.position.z = L + 2.4;
    }

    const s = Math.sin(castTheta);
    if (castMat.current) castMat.current.opacity = s > 0.02 ? s * 0.5 : 0;
    if (flipShadow.current) flipShadow.current.visible = s > 0.02;
    if (flipShadow.current && s > 0.02) {
      const xe = w * Math.cos(castTheta);
      const width = Math.max(1, Math.min(w * 0.5 * s, w - Math.abs(xe)));
      const right = castTheta < Math.PI / 2;
      flipShadow.current.scale.set(right ? width : -width, h, 1);
      flipShadow.current.position.set(
        right ? xe + width / 2 : xe - width / 2,
        0,
        (right ? R : L) + 2.8,
      );
    }

    ctl.moving = moving;
    if (moving) invalidate();
  });

  const firstSheet = closing ? closeFrom : Math.max(0, turned - SLOTS / 2);
  const lastSheet = closing
    ? closeFrom
    : Math.min(K - 1, turned + SLOTS / 2 - 1);
  const list: number[] = [];
  for (let k = firstSheet; k <= lastSheet; k++) list.push(k);

  const tex = (key: string | null, fallback: Texture) => {
    if (!key) return fallback;
    const zoomed = hi?.get(key);
    return (
      (zoomed ? textures.get(zoomed) : undefined) ??
      textures.get(key) ??
      textures.get(lowKey(key)) ??
      fallback
    );
  };

  return (
    <group ref={shiftRef}>
      <mesh ref={rightBlock} geometry={assets.box} material={spine.right} />
      <mesh ref={leftBlock} geometry={assets.box} material={spine.left} />
      {list.map((k) => (
        <Sheet
          key={k % SLOTS}
          k={k}
          w={w}
          h={h}
          register={register}
          flat={flat}
          front={tex(
            frontKey(issue, k),
            k === 0 ? (placeholder ?? assets.coverColour) : assets.paper,
          )}
          back={tex(
            backKey(issue, k),
            k === K - 1 && !issue.leaves ? assets.backColour : assets.paper,
          )}
        />
      ))}
      {closing ? (
        <Sheet
          key="closing"
          k={0}
          w={w}
          h={h}
          register={register}
          flat={flat}
          front={tex(frontKey(issue, 0), placeholder ?? assets.coverColour)}
          back={tex(backKey(issue, closeFrom - 1), assets.paper)}
        />
      ) : null}
      <mesh ref={gutterR} position={[w * 0.09, 0, 0]} scale={[w * 0.18, h, 1]}>
        <planeGeometry />
        <Shade ref={gutterMatR} map={assets.gutter} />
      </mesh>
      <mesh
        ref={gutterL}
        position={[-w * 0.09, 0, 0]}
        scale={[-w * 0.18, h, 1]}
      >
        <planeGeometry />
        <Shade ref={gutterMatL} map={assets.gutter} />
      </mesh>
      <mesh ref={flipShadow}>
        <planeGeometry />
        <Shade ref={castMat} map={assets.cast} />
      </mesh>
    </group>
  );
};
