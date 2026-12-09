'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BoxGeometry,
  type Camera,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type ShaderMaterial,
  type Texture,
  type WebGLRenderer,
} from 'three';

import { hex } from 'lib/lab/tokens';

import { coverUrl } from '../../lib/cover';
import type { Issue } from '../../lib/data';
import { READER, slowRate } from '../../lib/morph';
import { pageUrl } from '../../lib/read';

import { leafAt } from './pages';
import { isTurning, stepSheet, type Drag, type Sim } from './paper';
import {
  createEdgeMaterial,
  createSheetMaterial,
  setSheetMaps,
} from './paper-material';
import { readerLayout, type ReaderLayout } from './stage';
import {
  hasTexture,
  isComing,
  solidTexture,
  texKey,
  useCachedCover,
} from './textures';

export const PAPER = hex.stock;
const EDGE = hex.stockEdge;
/** Grid of every leaf: the curl is smooth across 48 columns. */
const SEG_X = 48;
const SEG_Y = 8;
/**
 * Sheets mounted around the open spread. Keyed by slot, so a turn hands the
 * leaving sheet's geometry and materials to the arriving one.
 */
const SLOTS = 6;

/** Mutable reader state shared by the scene, the pointer and the frame loop. */
export type Ctl = Sim & {
  K: number;
  closing: number;
  closeFrom: number;
  /** Cover hinge progress, or -1; openDir -1 swings it shut from where it is. */
  opening: number;
  openDir: 1 | -1;
  f: number;
  shift: number;
  moving: boolean;
  /** Reduced-motion crossfade of freshly revealed pages, 0..1. */
  reveal: number;
  onClosed?: () => void;
  /** Half way through the close: the flight home starts, overlapping the hinge. */
  onHalfClosed?: () => void;
  onOpened?: () => void;
  onShut?: () => void;
};

export type { Drag };

export const createCtl = (K: number): Ctl => ({
  N: 0,
  K,
  theta: new Float32Array(K),
  vel: new Float32Array(K),
  bend: new Float32Array(K),
  bendVel: new Float32Array(K),
  tilt: new Float32Array(K),
  vd: new Float32Array(K).fill(FLIP.tap),
  bounce: new Float32Array(K),
  drag: null,
  reduced: false,
  closing: -1,
  closeFrom: 0,
  opening: -1,
  openDir: 1,
  f: 0,
  shift: 0,
  moving: false,
  reveal: 1,
});

/** Settle every sheet on spread N at once, e.g. after a jump from the grid. */
export const settleAt = (ctl: Ctl, N: number) => {
  ctl.N = N;
  for (let k = 0; k < ctl.K; k++) {
    ctl.theta[k] = k < N ? Math.PI : 0;
    ctl.vel[k] = 0;
    ctl.bend[k] = 0;
    ctl.bendVel[k] = 0;
    ctl.tilt[k] = 0;
  }
};

/**
 * Turn springs (visualDuration): keys shortest, a fall-back from a drag
 * fast, taps a touch longer. Released drags add PAPER_PHYSICS.bounce.
 */
export const FLIP = { key: 0.32, drag: 0.42, back: 0.3, tap: 0.38 };
const OPEN = READER.hinge;
/** The hinge shutting from a spread; the flight home overlaps its second half. */
const SHUT = 0.28;
const REVEAL = 0.18;

/** The hinge opening answers at once: out-cubic, never a slow start. */
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);

const inOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/**
 * Page image width: the landed page at the canvas's pixel ratio (capped at
 * 1.5 like the canvas), rounded up to 100px so IIIF and the texture cache see
 * few sizes, at most 800px and 1024px tall. Zoom loads its own 1400px pages.
 */
export const pageWidth = (issue: Issue) => {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  const want =
    readerLayout(window.innerWidth, window.innerHeight, issue).w * dpr;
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

/** The two pages of spread N: the left is sheet N-1's back, the right sheet N's front. */
export const spreadKeys = (issue: Issue, N: number, K: number) =>
  [
    N > 0 ? backKey(issue, N - 1) : null,
    N < K ? frontKey(issue, N) : null,
  ].filter((key): key is string => key !== null);

/**
 * The pages a turn from spread N shows that the spread does not: the turning
 * leaf's other face and the page it uncovers.
 */
export const revealKeys = (issue: Issue, N: number, dir: 1 | -1, K: number) =>
  (dir > 0
    ? [
        N < K ? backKey(issue, N) : null,
        N + 1 < K ? frontKey(issue, N + 1) : null,
      ]
    : [
        N > 0 ? frontKey(issue, N - 1) : null,
        N > 1 ? backKey(issue, N - 2) : null,
      ]
  ).filter((key): key is string => key !== null);

/** Every page on screen at spread N or during a turn from it, either way. */
export const nearKeys = (issue: Issue, N: number, K: number) => [
  ...spreadKeys(issue, N, K),
  ...revealKeys(issue, N, 1, K),
  ...revealKeys(issue, N, -1, K),
];

/**
 * 400px stand-ins for the pages near spread N that are neither uploaded nor
 * already on their way: a jump or a deep link, not the pages a turn reaches
 * after the window asked for them.
 */
export const lowKeys = (issue: Issue, N: number, K: number) => {
  const full = nearKeys(issue, N, K);
  return full
    .filter((key) => !hasTexture(key) && !isComing(key))
    .map(lowKey)
    .filter((key) => !full.includes(key));
};

export const coverKey = (issue: Issue) => texKey(coverUrl(issue.id, 600));

/** Sheet k's front: its leaf's page, the cover on sheet 0, or null for the blank face. */
export const frontKey = (issue: Issue, sheet: number) => {
  if (sheet === 0) return coverKey(issue);
  const leaf = leafAt(issue, sheet * 2);
  return leaf === null
    ? null
    : texKey(pageUrl(issue.id, leaf, pageWidth(issue)));
};

export const backKey = (issue: Issue, sheet: number) => {
  const leaf = issue.leaves ? leafAt(issue, sheet * 2 + 1) : null;
  return leaf === null
    ? null
    : texKey(pageUrl(issue.id, leaf, pageWidth(issue)), true);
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
  const w = zoomWidth(issue);
  const back = N > 0 ? backKey(issue, N - 1) : null;
  const left = leafAt(issue, 2 * N - 1);
  if (back && left !== null)
    pairs.push([back, texKey(pageUrl(issue.id, left, w), true)]);
  const front = N > 0 && N < K ? frontKey(issue, N) : null;
  const right = leafAt(issue, 2 * N);
  if (front && right !== null)
    pairs.push([front, texKey(pageUrl(issue.id, right, w))]);
  return pairs;
};

/** Keys of every texture the window around turned count N needs. */
export const windowKeys = (issue: Issue, N: number, K: number) => {
  const keys = [coverKey(issue)];
  for (let k = Math.max(0, N - 2); k <= Math.min(K - 1, N + 2); k++) {
    const front = k > 0 ? frontKey(issue, k) : null;
    if (front) keys.push(front);
    const back = backKey(issue, k);
    if (back) keys.push(back);
  }
  return keys;
};

const spineSlice = (cover: Texture) => {
  const slice = cover.clone();
  slice.repeat.set(0.045, 1);
  slice.offset.set(0.33, 0);
  slice.needsUpdate = true;
  return slice;
};

type SheetHandle = {
  k: number;
  mesh: Mesh;
  material: ShaderMaterial;
};

const drawBent = (
  gl: WebGLRenderer,
  group: Group,
  camera: Camera,
  list: SheetHandle[],
) => {
  for (const sheet of list) {
    sheet.mesh.visible = true;
    sheet.material.uniforms.uShape.value.set(Math.PI / 2, 0.4, 0, 0);
    sheet.material.uniforms.uRecv.value = 1;
  }
  gl.setScissorTest(true);
  gl.setScissor(0, 0, 1, 1);
  gl.render(group, camera);
  gl.setScissorTest(false);
};

const Sheet = ({
  k,
  w,
  h,
  front,
  back,
  geometry,
  paper,
  register,
}: {
  k: number;
  w: number;
  h: number;
  front: Texture;
  back: Texture;
  geometry: PlaneGeometry;
  paper: Color;
  register: (k: number, handle: SheetHandle | null) => void;
}) => {
  const mesh = useRef<Mesh>(null);
  const material = useMemo(
    () => createSheetMaterial(w, h, paper),
    [w, h, paper],
  );
  useEffect(() => () => material.dispose(), [material]);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    setSheetMaps(material, front, back);
    invalidate();
  }, [material, front, back, invalidate]);
  useEffect(() => {
    if (!mesh.current) return;
    register(k, { k, mesh: mesh.current, material });
    return () => register(k, null);
  }, [k, material, register]);
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      frustumCulled={false}
    />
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
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const { w, h, thick: T, sheets: K } = layout;
  const closing = closeFrom >= 0;
  const shiftRef = useRef<Group>(null);
  const rightBlock = useRef<Mesh>(null);
  const leftBlock = useRef<Mesh>(null);
  const sheets = useRef(new Map<number, SheetHandle>());
  const order = useRef<SheetHandle[]>([]);
  const warmed = useRef<'linking' | 'linked' | 'drawn'>('linking');

  const assets = useMemo(() => {
    const paper = solidTexture(PAPER);
    const coverColour = solidTexture(issue.c);
    const backColour = solidTexture(issue.s);
    const box = new BoxGeometry(1, 1, 1);
    const paperColour = new Color(PAPER);
    const edgeColour = new Color(EDGE);
    const edge = new MeshBasicMaterial({
      color: edgeColour,
      toneMapped: false,
    });
    const topR = createEdgeMaterial(1, paperColour, edgeColour);
    const topL = createEdgeMaterial(-1, paperColour, edgeColour);
    const back = new MeshBasicMaterial({
      color: new Color(issue.s),
      toneMapped: false,
    });
    return {
      paper,
      coverColour,
      backColour,
      box,
      paperColour,
      edge,
      topR,
      topL,
      back,
      dispose: () => {
        for (const d of [
          paper,
          coverColour,
          backColour,
          box,
          edge,
          topR,
          topL,
          back,
        ])
          d.dispose();
      },
    };
  }, [issue.c, issue.s]);
  useEffect(() => () => assets.dispose(), [assets]);

  const geometry = useMemo(() => {
    const g = new PlaneGeometry(w, h, SEG_X, SEG_Y);
    g.translate(w / 2, 0, 0);
    return g;
  }, [w, h]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  /**
   * Link the leaf and fore-edge programs when the reader mounts, in parallel
   * where the driver can, so no turn ever waits on a compile.
   */
  useEffect(() => {
    const warm = new Group();
    const material = createSheetMaterial(w, h, assets.paperColour);
    setSheetMaps(material, assets.paper, assets.paper);
    warm.add(new Mesh(geometry, material));
    warm.add(new Mesh(assets.box, assets.topR));
    const mounted = { live: true };
    gl.compileAsync(warm, camera, scene)
      .catch(() => {})
      .finally(() => {
        if (mounted.live) {
          if (warmed.current === 'linking') warmed.current = 'linked';
          invalidate();
        }
        material.dispose();
      });
    return () => {
      mounted.live = false;
    };
  }, [gl, camera, scene, geometry, assets, w, h, invalidate]);

  /** Pages that arrive later get the same one-pixel draw before a turn shows them. */
  useEffect(() => {
    if (warmed.current !== 'drawn') return;
    warmed.current = 'linked';
    invalidate();
  }, [textures, invalidate]);

  const placeholder = useCachedCover(issue);
  const cover = textures.get(coverKey(issue)) ?? placeholder ?? undefined;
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
        assets.topR,
        assets.back,
      ],
      left: [
        material,
        assets.edge,
        assets.edge,
        assets.edge,
        assets.topL,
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
      order.current = [...sheets.current.values()];
      invalidate();
    },
    [invalidate],
  );

  useFrame((_, delta) => {
    const ctl = ctlRef.current;
    const dt = Math.min(delta, 1 / 30);
    const list = order.current;

    /**
     * Once the programs are linked, and again between turns as pages arrive,
     * draw every mounted sheet once into a one-pixel scissor, bent and
     * shadowed, so a turn finds its textures resident and its draw state
     * built (Safari builds both on a mesh's first draw). The update below
     * restores every sheet this frame.
     */
    if (warmed.current === 'linked' && !ctl.moving && shiftRef.current) {
      warmed.current = 'drawn';
      drawBent(gl, shiftRef.current, camera, list);
    }

    let moving = false;
    let f = ctl.N;

    let shiftOverride: number | null = null;
    if (ctl.opening >= 0) {
      const x = ctl.reduced
        ? ctl.openDir > 0
          ? 1
          : 0
        : Math.min(
            1,
            Math.max(
              0,
              ctl.opening +
                (ctl.openDir > 0
                  ? (Math.min(delta, 0.1) * slowRate()) / OPEN
                  : -(Math.min(delta, 0.1) * slowRate()) / (OPEN * 0.7)),
            ),
          );
      if (ctl.reduced) ctl.reveal = 0;
      ctl.opening = x;
      ctl.theta[0] = Math.PI * outCubic(x);
      ctl.bend[0] = 0.5 * Math.sin(Math.PI * x) * ctl.openDir;
      f = ctl.theta[0] / Math.PI;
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
      ctl.closing = ctl.reduced ? 1 : Math.min(1, ctl.closing + dt / SHUT);
      if (ctl.reduced) ctl.reveal = 0;
      const p = ctl.closing;
      if (p >= 0.5 && ctl.onHalfClosed) {
        const half = ctl.onHalfClosed;
        ctl.onHalfClosed = undefined;
        half();
      }
      const e = inOut(p);
      ctl.theta[0] = Math.PI * (1 - e);
      ctl.bend[0] = -0.45 * Math.sin(Math.PI * p);
      f = ctl.closeFrom * (1 - e);
      moving = p < 1;
      if (p >= 1 && ctl.onClosed) {
        const done = ctl.onClosed;
        ctl.onClosed = undefined;
        done();
      }
    } else {
      for (let i = 0; i < list.length; i++) {
        const k = list[i].k;
        if (stepSheet(ctl, k, dt, w)) moving = true;
        f += ctl.theta[k] / Math.PI - (k < ctl.N ? 1 : 0);
      }
    }

    if (ctl.reveal < 1) {
      ctl.reveal = Math.min(1, ctl.reveal + dt / REVEAL);
      moving = true;
    }

    ctl.f = f;
    ctl.shift =
      shiftOverride ??
      (f < 1 ? (-w / 2) * (1 - f) : f > K - 1 ? (w / 2) * (f - (K - 1)) : 0);
    if (shiftRef.current) shiftRef.current.position.x = ctl.shift;

    const open = Math.min(1, Math.max(0, Math.min(f, K - f)));
    const rightT = (T * (K - f)) / K;
    const leftT = (T * f) / K;
    const R = -T + rightT;
    const L = -T + leftT;
    const eR = rightT * 0.6 * open;
    const eL = leftT * 0.6 * open;
    if (rightBlock.current) {
      rightBlock.current.visible = rightT > 0.05;
      rightBlock.current.scale.set(w + eR, h, Math.max(rightT, 0.01));
      rightBlock.current.position.set((w + eR) / 2, 0, -T + rightT / 2);
      const top = (rightBlock.current.material as ShaderMaterial[])[4];
      top.uniforms.uEdge.value.set(w, eR, 1);
      top.uniforms.uLeaves.value = Math.max(1, K - f);
    }
    if (leftBlock.current) {
      leftBlock.current.visible = leftT > 0.05;
      leftBlock.current.scale.set(w + eL, h, Math.max(leftT, 0.01));
      leftBlock.current.position.set(-(w + eL) / 2, 0, -T + leftT / 2);
      const top = (leftBlock.current.material as ShaderMaterial[])[4];
      top.uniforms.uEdge.value.set(w, eL, -1);
      top.uniforms.uLeaves.value = Math.max(1, f);
    }

    const N = ctl.N;
    const hinged = ctl.opening >= 0 || ctl.closing >= 0;
    let caster = -1;
    let lift = 0;
    for (let i = 0; i < list.length; i++) {
      const k = list[i].k;
      if (!hinged && !isTurning(ctl, k)) continue;
      const amount = Math.sin(ctl.theta[k]) + Math.abs(ctl.bend[k]) * 0.4;
      if (amount > lift) {
        lift = amount;
        caster = k;
      }
    }

    for (let i = 0; i < list.length; i++) {
      const sheet = list[i];
      const k = sheet.k;
      const theta = ctl.theta[k];
      const zr = R + 0.35 * Math.max(1, N + 3 - k);
      const zl = L + 0.35 * Math.max(1, k - N + 5);
      sheet.mesh.position.z = zr + (zl - zr) * (theta / Math.PI);
      const turning = hinged ? k === 0 : isTurning(ctl, k);
      sheet.mesh.visible =
        turning ||
        hinged ||
        k === N - 1 ||
        k === N ||
        (k > 0 && isTurning(ctl, k - 1)) ||
        (k < K - 1 && isTurning(ctl, k + 1));
      const u = sheet.material.uniforms;
      u.uShape.value.set(theta, ctl.bend[k], 0, ctl.tilt[k]);
      u.uOpen.value = open;
      u.uReveal.value = turning ? 1 : ctl.reveal;
      const receives = caster >= 0 && caster !== k && !turning;
      u.uRecv.value = receives ? 1 : 0;
      if (receives)
        u.uCast.value.set(
          ctl.theta[caster],
          ctl.bend[caster],
          0,
          ctl.tilt[caster],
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
          geometry={geometry}
          paper={assets.paperColour}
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
          geometry={geometry}
          paper={assets.paperColour}
          front={tex(coverKey(issue), placeholder ?? assets.coverColour)}
          back={tex(backKey(issue, closeFrom - 1), assets.paper)}
        />
      ) : null}
    </group>
  );
};
