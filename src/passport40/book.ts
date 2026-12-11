// Passport geometry and page physics. Units: metres. Book space: spine along z at x = 0,
// pages extend to +x when resting on the right stack, y is up from the desk.
import * as THREE from 'three';

export const W = 0.088,
  H = 0.125; // ID-3 booklet, 88 x 125 mm
export const TC = 0.00085; // cover board
export const TL = 0.00026; // one leaf (visual: 2 pages + the hidden ones between)
export const R_CORNER = 0.0032; // rounded corners (ICAO 3.18 mm)
export const NLEAF = 7; // paper leaves between the covers

export type LeafKind = 'cover' | 'paper';
export interface LeafSpec {
  kind: LeafKind;
  front: string;
  back: string;
  index: number;
}

// leaf 0 = front cover (outside / inside-front), 1..7 = paper, back cover is static.
export const LEAVES: LeafSpec[] = [
  { kind: 'cover', front: 'cover', back: 'ic', index: 0 },
  { kind: 'paper', front: 'p1', back: 'p2', index: 1 },
  { kind: 'paper', front: 'p3', back: 'p4', index: 2 },
  { kind: 'paper', front: 'p5', back: 'p6', index: 3 },
  { kind: 'paper', front: 'p7', back: 'p8', index: 4 },
  { kind: 'paper', front: 'p9', back: 'p10', index: 5 },
  { kind: 'paper', front: 'p11', back: 'p12', index: 6 },
  { kind: 'paper', front: 'p13', back: 'p14', index: 7 },
];
export const SPREADS = [
  { label: 'Closed', L: null, R: null },
  { label: 'Inside cover · 1', L: 'ic', R: 'p1' },
  { label: 'Pages 2–3', L: 'p2', R: 'p3' },
  { label: 'Visas · 4–5', L: 'p4', R: 'p5' },
  { label: 'Visas · 6–7', L: 'p6', R: 'p7' },
  { label: 'Visas · 8–9', L: 'p8', R: 'p9' },
  { label: 'Visas · 10–11', L: 'p10', R: 'p11' },
  { label: 'Visas · 12–13', L: 'p12', R: 'p13' },
  { label: 'Visas · 14', L: 'p14', R: 'ib' },
];

const THICK = (k: LeafKind) => (k === 'cover' ? TC : TL);
// rest heights of a leaf's mid-surface above the desk, on the right and on the left stack
export const BACK = 8;
export function restHeights(i: number) {
  if (i === BACK) return { R: TC / 2, L: TC / 2 };
  if (i === 0) return { R: TC + NLEAF * TL + TC / 2, L: TC / 2 };
  return { R: TC + (NLEAF - i) * TL + TL / 2, L: TC + (i - 1) * TL + TL / 2 };
}
export const PIVOT_Y = TC + (NLEAF * TL) / 2; // all leaves are sewn through the middle of the block

// gutter profile: the leaf leaves the stitch at an angle and settles at its stack height within `sg`
function solveGutter(rise: number, sg: number) {
  const f = (a: number) => {
    let y = 0;
    const n = 40;
    for (let k = 0; k < n; k++) {
      const s = (k + 0.5) / n;
      y += Math.sin(a * (1 - s) * (1 - s)) * (sg / n);
    }
    return y;
  };
  let lo = -1.55,
    hi = 1.55;
  for (let it = 0; it < 40; it++) {
    const m = (lo + hi) / 2;
    if (f(m) < rise) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

// A leaf is one sheet hinged at the stitch. Its shape is computed on the GPU from a few numbers per frame:
//  - the gutter: the sheet leaves the stitch at an angle and settles onto its stack within `sg`
//  - the hinge angle theta of the flat part beyond the gutter
//  - a bend profile across fold lines tilted towards the grabbed corner: a 1-D curvature curve (built on the CPU
//    each frame, 48 samples) that is stiff at the gutter and supple at the edge, an S-curve while a finger lifts the
//    corner, a trailing bow in flight and a small travelling flutter. Bending only across parallel fold lines keeps
//    the sheet developable, so nothing stretches, the spine side included.
export interface LeafState {
  theta: number;
  omega: number; // hinge angle and its velocity
  wrap: number;
  wv: number; // signed roll angle (+ bends towards increasing theta) and its velocity
  axis: number;
  end: number; // fold-line tilt (rad) and where the hand holds the leaf (m from the spine)
  held: number;
  fl: number;
  ph: number; // 1 while held, easing to 0 after release; flutter amplitude and phase
  hit: number; // landing speed of the last slap onto a stack (read and cleared by the scene)
  target: number;
  drag: number | null; // drag: the leaf is held; theta/wrap are set by the pointer
  settled: boolean;
  // the turn in flight: a timed hinge path from (th0, v0) to th1 over T seconds, t elapsed (T 0 = none planned)
  t: number;
  T: number;
  th0: number;
  th1: number;
  v0: number;
  v1: number;
}
export const restState = (theta = 0): LeafState => ({
  theta,
  omega: 0,
  wrap: 0,
  wv: 0,
  axis: 0,
  end: W,
  held: 0,
  fl: 0,
  ph: 0,
  hit: 0,
  target: theta,
  drag: null,
  settled: true,
  t: 0,
  T: 0,
  th0: theta,
  th1: theta,
  v0: 0,
  v1: 0,
});
export const NP = 48;

export interface LeafUniforms {
  [k: string]: { value: unknown };
}

const GLSL = /* glsl */ `
uniform float uTheta; uniform float uAxis; uniform float uHalf; uniform float uDmax; uniform float uSlap;
uniform vec4 uGut; uniform vec2 uCsg; uniform vec4 uProf[${48}];
attribute vec3 aEdge;
void leafBend(out vec3 P, out vec3 Nw) {
  float u = position.x, z = position.y, side = position.z, sg = uGut.z;
  vec3 n, Eu, Ef; vec2 e, f;
  if (u < sg) {
    float g0 = (1.0 - uTheta / 3.14159265) * uGut.x - (uTheta / 3.14159265) * uGut.y;
    vec2 c = vec2(0.0, uGut.w); float ds = u / 8.0;
    for (int k = 0; k < 8; k++) { float t = 1.0 - (float(k) + 0.5) * ds / sg; float ph = uTheta + g0 * t * t; c += vec2(cos(ph), sin(ph)) * ds; }
    float t = 1.0 - u / sg; float ph = uTheta + g0 * t * t;
    P = vec3(c, z); Eu = vec3(cos(ph), sin(ph), 0.0); n = vec3(-Eu.y, Eu.x, 0.0); Ef = vec3(0.0, 0.0, 1.0);
    e = vec2(1.0, 0.0); f = vec2(0.0, 1.0);
  } else {
    vec3 T = vec3(cos(uTheta), sin(uTheta), 0.0), N = vec3(-T.y, T.x, 0.0), Z = vec3(0.0, 0.0, 1.0);
    mat3 M = mat3(T, Z, N);
    float a = u - sg;
    e = vec2(cos(uAxis), sin(uAxis)); f = vec2(-e.y, e.x);
    float d = dot(vec2(a, z), e);
    float b = 0.0, ec = d, nc = 0.0;
    if (d > 0.0) {
      float t = min(d / uDmax, 1.0) * ${48 - 1}.0; int i0 = min(int(t), ${48 - 2}); float fr = t - float(i0);
      vec4 pr = mix(uProf[i0], uProf[i0 + 1], fr);
      float ext = max(d - uDmax, 0.0);
      b = pr.z; ec = pr.x + ext * cos(b); nc = pr.y + ext * sin(b);
    }
    // a landing leaf presses the stack: the free edge settles a hair, the stitch holds
    nc -= uSlap * a * sign(cos(uTheta) + 1e-3);
    vec2 q = vec2(a, z) + e * (ec - d);
    P = vec3(uCsg, 0.0) + M * vec3(q, nc);
    Eu = M * vec3(e * cos(b), sin(b));
    n = M * vec3(-e * sin(b), cos(b));
    Ef = M * vec3(f, 0.0);
  }
  if (aEdge.z > 0.5) Nw = normalize(dot(aEdge.xy, e) * Eu + dot(aEdge.xy, f) * Ef);
  else Nw = n * side;
  P += n * side * uHalf;
}
`;

// plug the bend into any built-in material (and its shadow-depth twin)
export function bendMaterial<T extends THREE.Material>(mat: T, U: LeafUniforms): T {
  if (mat.userData.bent) return mat;
  mat.userData.bent = true;
  const depthMat = (mat as unknown as { isMeshDepthMaterial?: boolean }).isMeshDepthMaterial === true;
  const prev = mat.onBeforeCompile.bind(mat),
    prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = GLSL + sh.vertexShader;
    if (depthMat) {
      sh.vertexShader = sh.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 bendN; vec3 transformed; leafBend(transformed, bendN);',
      );
    } else {
      sh.vertexShader = sh.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 bendP; vec3 objectNormal; leafBend(bendP, objectNormal);')
        .replace('#include <begin_vertex>', 'vec3 transformed = bendP;');
    }
  };
  mat.customProgramCacheKey = () => prevKey() + '|bend';
  return mat;
}

export class LeafGeo {
  geo: THREE.BufferGeometry;
  U: LeafUniforms;
  depth: THREE.MeshDepthMaterial;
  w: number;
  h: number;
  th: number;
  sg: number;
  aR: number;
  aL: number;
  stiff: number;
  constructor(
    public spec: LeafSpec,
    hi = true,
  ) {
    const cover = spec.kind === 'cover';
    this.th = THICK(spec.kind);
    this.sg = cover ? 0.004 : 0.012;
    // the booklet is 88 x 125; the page block sits a hair inside the boards
    this.w = cover ? W + 0.0006 : W;
    this.h = cover ? H + 0.0006 : H;
    this.stiff = cover ? 0.12 : 1;
    const hgt = restHeights(spec.index);
    this.aR = solveGutter(hgt.R - PIVOT_Y, this.sg);
    this.aL = solveGutter(hgt.L - PIVOT_Y, this.sg);
    const ns0 = cover ? (hi ? 40 : 28) : hi ? 72 : 48,
      nz0 = cover ? (hi ? 12 : 8) : hi ? 28 : 18;
    // the faces are cut to the rounded outline in geometry (extra rows/columns through the corner arcs, vertices
    // clamped onto them), so no material needs an alpha test: a discard would switch off early-z for every page
    const rc = R_CORNER,
      arc = [15, 30, 45, 60, 75].map((d) => (d * Math.PI) / 180);
    const uniq = (a: number[]) => [...new Set(a.map((x) => +x.toFixed(6)))].sort((x, y) => x - y);
    const sl = uniq([
      ...Array.from({ length: ns0 + 1 }, (_, k) => {
        const u = k / ns0;
        return this.w * (0.25 * u * u + 0.75 * u);
      }),
      ...arc.map((a) => this.w - rc + rc * Math.cos(a)),
    ]);
    const zl = uniq([
      ...Array.from({ length: nz0 + 1 }, (_, j) => -this.h / 2 + (j / nz0) * this.h),
      ...arc.flatMap((a) => [this.h / 2 - rc + rc * Math.sin(a), -(this.h / 2 - rc + rc * Math.sin(a))]),
    ]);
    const ns = sl.length - 1,
      nz = zl.length - 1;
    const clampRound = (sv: number, zv: number): [number, number] => {
      const dx = sv - (this.w - rc),
        dz = Math.abs(zv) - (this.h / 2 - rc);
      if (dx <= 0 || dz <= 0) return [sv, zv];
      const d = Math.hypot(dx, dz);
      if (d <= rc) return [sv, zv];
      return [this.w - rc + (dx / d) * rc, Math.sign(zv) * (this.h / 2 - rc + (dz / d) * rc)];
    };
    // outline in (s, z): open at the spine, rounded on the three outer corners
    const o: [number, number][] = [];
    const r = R_CORNER,
      seg = 8;
    o.push([0, -this.h / 2]);
    for (let k = 0; k <= seg; k++) {
      const a = -Math.PI / 2 + (k / seg) * (Math.PI / 2);
      o.push([this.w - r + r * Math.cos(a), -this.h / 2 + r + r * Math.sin(a)]);
    }
    for (let k = 0; k <= seg; k++) {
      const a = (k / seg) * (Math.PI / 2);
      o.push([this.w - r + r * Math.cos(a), this.h / 2 - r + r * Math.sin(a)]);
    }
    o.push([0, this.h / 2]);
    const dense: [number, number][] = [];
    for (let k = 0; k < o.length - 1; k++) {
      const [a0, b0] = o[k],
        [a1, b1] = o[k + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(a1 - a0, b1 - b0) / 0.0016));
      for (let j = 0; j < n; j++) dense.push([a0 + ((a1 - a0) * j) / n, b0 + ((b1 - b0) * j) / n]);
    }
    dense.push(o[o.length - 1]);
    // buffers: top grid, bottom grid, edge strip. position = (s, z, side) in leaf space; the shader bends it.
    const nv = (ns + 1) * (nz + 1),
      ne = dense.length * 2,
      total = nv * 2 + ne;
    const pos = new Float32Array(total * 3),
      edge = new Float32Array(total * 3),
      uv = new Float32Array(total * 2);
    const idx: number[] = [];
    for (let side = 0; side < 2; side++) {
      for (let j = 0; j <= nz; j++)
        for (let k = 0; k <= ns; k++) {
          const [sv, zv] = clampRound(sl[k], zl[j]);
          const v = side * nv + j * (ns + 1) + k,
            u0 = sv / this.w,
            v0 = (zv + this.h / 2) / this.h;
          pos[v * 3] = sv;
          pos[v * 3 + 1] = zv;
          pos[v * 3 + 2] = side === 0 ? 1 : -1;
          uv[v * 2] = side === 0 ? u0 : 1 - u0; // back face is mirrored (spine on its right)
          uv[v * 2 + 1] = 1 - v0;
        }
      for (let j = 0; j < nz; j++)
        for (let k = 0; k < ns; k++) {
          const a = side * nv + j * (ns + 1) + k,
            b = a + 1,
            c = a + ns + 1,
            d = c + 1;
          if (side === 0) idx.push(a, c, b, b, c, d);
          else idx.push(a, b, c, b, d, c);
        }
    }
    const e0 = nv * 2;
    for (let k = 0; k < dense.length; k++) {
      const [s, z] = dense[k];
      const prev = dense[Math.max(0, k - 1)],
        next = dense[Math.min(dense.length - 1, k + 1)];
      const ds = next[0] - prev[0],
        dz = next[1] - prev[1],
        dl = Math.hypot(ds, dz) || 1;
      for (let q = 0; q < 2; q++) {
        const v = e0 + k * 2 + q;
        pos[v * 3] = s;
        pos[v * 3 + 1] = z;
        pos[v * 3 + 2] = q === 0 ? 1 : -1;
        edge[v * 3] = dz / dl;
        edge[v * 3 + 1] = -ds / dl;
        edge[v * 3 + 2] = 1;
        uv[v * 2] = k / dense.length;
        uv[v * 2 + 1] = q === 0 ? 1 : 0;
      }
    }
    for (let k = 0; k < dense.length - 1; k++) {
      const a = e0 + k * 2,
        b = a + 1,
        c = a + 2,
        d = a + 3;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aEdge', new THREE.BufferAttribute(edge, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    const tri = ns * nz * 6;
    g.addGroup(0, tri, 0);
    g.addGroup(tri, tri, 1);
    g.addGroup(tri * 2, idx.length - tri * 2, 2);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, PIVOT_Y, 0), Math.hypot(this.w, this.h / 2) + 0.01);
    g.boundingBox = new THREE.Box3(
      new THREE.Vector3(-this.w, 0, -this.h / 2),
      new THREE.Vector3(this.w, this.w + PIVOT_Y, this.h / 2),
    );
    this.geo = g;
    this.U = {
      uTheta: { value: 0 },
      uAxis: { value: 0 },
      uHalf: { value: this.th / 2 },
      uDmax: { value: this.w },
      uSlap: { value: 0 },
      uProf: { value: new Float32Array(NP * 4) },
      uGut: { value: new THREE.Vector4(this.aR, this.aL, this.sg, PIVOT_Y) },
      uCsg: { value: new THREE.Vector2() },
    };
    this.depth = bendMaterial(new THREE.MeshDepthMaterial(), this.U);
    this.apply(restState());
  }
  // the bend profile the shader needs. Curvature follows compliance c(x) (stiff gutter -> supple edge) times the
  // bending moment of the load: a hand at `end` (held: S-curve, the fingers keep the last stretch flat) or the
  // sheet's own inertia and air (free: a trailing bow); plus flutter. Its integral is `wrap`.
  // scratch for shape(): every caller reads the result before the next call, so nothing is allocated per frame
  private kBuf = new Float32Array(NP);
  private profBuf = new Float32Array(NP * 4);
  shape(theta: number, wrap: number, end: number, axis: number, held = 1, fl = 0, ph = 0) {
    const L = Math.max(0.01, (this.w - this.sg) * Math.cos(axis) + (this.h / 2) * Math.abs(Math.sin(axis)));
    const xe = Math.min(1, Math.max(0.3, (end - this.sg) / L));
    wrap = Math.max(-theta, Math.min(Math.PI - theta, wrap * this.stiff));
    const k = this.kBuf;
    let sum = 0;
    for (let i = 0; i < NP; i++) {
      const x = i / (NP - 1),
        c = 0.3 + 0.7 * x;
      const hand = x < xe ? c * (1 - x / xe) * (1 - 1.5 * Math.max(0, (x / xe - 0.55) / 0.45) ** 2) : 0;
      const free = c * (1 - x) ** 1.6;
      k[i] = held * hand + (1 - held) * free;
      sum += k[i];
    }
    sum = sum / NP || 1;
    const prof = this.profBuf,
      dx = L / (NP - 1);
    let psi = 0,
      ec = 0,
      nc = 0;
    for (let i = 0; i < NP; i++) {
      if (i > 0) {
        const x = i / (NP - 1);
        const kap =
          (wrap / L) * (k[i] / sum) + (fl / L) * this.stiff * (0.2 + x) ** 2 * Math.sin(2 * Math.PI * 1.6 * x - ph) * 3;
        const p0 = psi;
        psi = Math.max(-theta, Math.min(Math.PI - theta, psi + kap * dx));
        const pm = (p0 + psi) / 2;
        ec += Math.cos(pm) * dx;
        nc += Math.sin(pm) * dx;
      }
      prof[i * 4] = ec;
      prof[i * 4 + 1] = nc;
      prof[i * 4 + 2] = psi;
    }
    return { theta, axis, prof, dmax: L };
  }
  private csg(theta: number) {
    const g0 = (1 - theta / Math.PI) * this.aR - (theta / Math.PI) * this.aL,
      sg = this.sg,
      ds = sg / 8;
    let x = 0,
      y = PIVOT_Y;
    for (let k = 0; k < 8; k++) {
      const t = 1 - ((k + 0.5) * ds) / sg,
        ph = theta + g0 * t * t;
      x += Math.cos(ph) * ds;
      y += Math.sin(ph) * ds;
    }
    return [x, y];
  }
  apply(st: LeafState, slap = 0) {
    const p = this.shape(st.theta, st.wrap, st.end, st.axis, st.held, st.fl, st.ph),
      U = this.U;
    U.uTheta.value = p.theta;
    U.uAxis.value = p.axis;
    U.uDmax.value = p.dmax;
    (U.uProf.value as Float32Array).set(p.prof);
    U.uSlap.value = slap;
    const [x, y] = this.csg(p.theta);
    (U.uCsg.value as THREE.Vector2).set(x, y);
    return p;
  }
  // mid-surface point (book space) of leaf coords (u, z) for a shape: mirrors the shader
  point(p: ReturnType<LeafGeo['shape']>, u: number, z: number, out = new THREE.Vector3()) {
    const [cx, cy] = this.csg(p.theta),
      a = Math.max(0, u - this.sg);
    const ex = Math.cos(p.axis),
      ez = Math.sin(p.axis),
      d = a * ex + z * ez;
    let ec = d,
      nc = 0;
    if (d > 0) {
      const t = Math.min(d / p.dmax, 1) * (NP - 1),
        i0 = Math.min(Math.floor(t), NP - 2),
        f = t - i0,
        P = p.prof;
      const L = (o: number) => P[i0 * 4 + o] * (1 - f) + P[(i0 + 1) * 4 + o] * f;
      const b = L(2),
        ext = Math.max(0, d - p.dmax);
      ec = L(0) + ext * Math.cos(b);
      nc = L(1) + ext * Math.sin(b);
    }
    const qa = a + ex * (ec - d),
      qz = z + ez * (ec - d),
      c = Math.cos(p.theta),
      s = Math.sin(p.theta);
    return out.set(cx + qa * c - nc * s, cy + qa * s + nc * c, qz);
  }
}

// A turn is timed, not sprung: ~0.5 s for a page, the hinge on a cubic path that leaves at the hand's speed (never
// from a standstill), rises a little slower than it falls (gravity) and lands moving, so it slaps instead of easing
// to a stop. A new target mid-turn re-plans from the current angle and speed, so every turn is interruptible.
export const TURN_S = 0.5,
  COVER_S = 0.62;
function plan(st: LeafState, cover: boolean) {
  const d = st.target - st.theta,
    dist = Math.abs(d),
    dir = Math.sign(d) || 1;
  st.th0 = st.theta;
  st.th1 = st.target;
  st.t = 0;
  st.T = Math.max(0.2, (cover ? COVER_S : TURN_S) * Math.sqrt(dist / Math.PI));
  const mean = dist / st.T;
  const v = st.omega * dir; // the hand's speed along the turn (released drags, interruptions)
  st.v0 = dir * Math.min(2.2 * mean, Math.max(0.55 * mean, v > 0 ? v : 0.55 * mean + v * 0.3));
  st.v1 = dir * 1.3 * mean;
}
export function stepLeaf(st: LeafState, dt: number, cover: boolean) {
  if (st.drag != null) {
    st.settled = false;
    st.held = 1;
    st.T = 0;
    return true;
  }
  st.held = Math.max(0, st.held - dt / 0.22);
  // a turn pressed and reversed before its first frame: no turn is planned, but the hand's speed is still set; drop
  // it, or the leaf never settles and its edge flutters forever (found by WWW-44's page-input stress test)
  if (st.T === 0 && Math.abs(st.target - st.theta) <= 1e-4) st.omega = 0;
  if (st.T === 0 ? Math.abs(st.target - st.theta) > 1e-4 : st.th1 !== st.target) plan(st, cover);
  if (st.T > 0) {
    st.t = Math.min(st.T, st.t + dt);
    const u = st.t / st.T,
      u2 = u * u,
      u3 = u2 * u,
      T = st.T;
    st.theta =
      (2 * u3 - 3 * u2 + 1) * st.th0 +
      (u3 - 2 * u2 + u) * T * st.v0 +
      (-2 * u3 + 3 * u2) * st.th1 +
      (u3 - u2) * T * st.v1;
    st.omega =
      ((6 * u2 - 6 * u) * st.th0 +
        (3 * u2 - 4 * u + 1) * T * st.v0 +
        (-6 * u2 + 6 * u) * st.th1 +
        (3 * u2 - 2 * u) * T * st.v1) /
      T;
    st.theta = Math.max(0, Math.min(Math.PI, st.theta));
    if (st.t >= st.T) {
      // landing: the hinge stops on the stack, the free edge still travels (slap) and rings down quickly
      const v = st.omega;
      st.theta = st.th1;
      st.T = 0;
      st.omega = 0;
      if (Math.abs(v) > 0.8 && (st.th1 === 0 || st.th1 === Math.PI)) {
        st.hit = Math.abs(v);
        st.wv += v * 0.55;
        st.fl += Math.sign(v) * Math.min(0.06, Math.abs(v) * 0.012);
      }
    }
  }
  // the free edge trails the motion (air) and sags near vertical (gravity)
  const wT =
    st.T > 0 ? Math.max(-0.8, Math.min(0.8, -0.075 * st.omega)) - 0.22 * Math.cos(st.theta) * Math.sin(st.theta) : 0;
  const k2 = 320,
    c2 = 2 * Math.sqrt(k2) * 0.7;
  st.wv += (k2 * (wT - st.wrap) - c2 * st.wv) * dt;
  st.wrap += st.wv * dt;
  st.fl += (Math.min(0.05, Math.abs(st.omega) * 0.006) * Math.sign(st.omega || 1) - st.fl) * Math.min(1, dt * 12);
  st.ph += dt * 2 * Math.PI * 6;
  const r = Math.min(1, dt * 9);
  st.axis += (0 - st.axis) * r;
  st.end += (W - st.end) * r;
  const moving =
    st.T > 0 ||
    Math.abs(st.theta - st.target) > 1e-4 ||
    Math.abs(st.wrap) > 2e-3 ||
    Math.abs(st.wv) > 3e-2 ||
    Math.abs(st.fl) > 3e-3 ||
    st.held > 0.02;
  if (!moving) {
    st.theta = st.target;
    st.omega = 0;
    st.wrap = 0;
    st.wv = 0;
    st.axis = 0;
    st.end = W;
    st.fl = 0;
    st.held = 0;
  }
  st.settled = !moving;
  return moving;
}
// how a held leaf bends: the bend leads from the grabbed edge, most at vertical, none flat on either stack
export const DRAG_WRAP = 0.62;
