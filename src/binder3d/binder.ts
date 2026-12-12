import * as THREE from 'three';
import { isMesh } from '../engine/guards';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  H,
  LEAVES,
  LeafGeo,
  NLEAF,
  PIVOT_Y,
  RING_R,
  TB,
  TL,
  W,
  bendMaterial,
  restHeights,
  restState,
  stepLeaf,
  type LeafState,
} from './leaf';
import { A, CLOSED_CX, DIM, HC, LIFT_W, RING_Z, SW, WC } from './config';
import { faceArt, makeMats, tex, type Mats } from './materials';
import PHOTOS from './photos.json';
import LAYOUT from './layout.json';

// The photo binder as one three.js object, host-agnostic: WWW-40's harness (src/main.ts) and WWW-44's room both
// add `group`, call `step(dt, camera)` every frame while it returns true (or after any call), and drive it with
// go / next / prev / close / pick / lift / putBack.
//
// Spreads: 0 closed; 1 the inside cover (title card) | sleeve 1; k = 2..8: back of sleeve k-1 | front of sleeve k.
// The twelve prints follow WWW-38's B · Book sequence spread for spread: the singles (01, 06, 09, 12) sit on the
// right with an empty sleeve facing them, the pairs face each other.
export const SPREADS = [
  { label: 'Closed', n: [] as number[] },
  ...Array.from({ length: NLEAF }, (_, k) => {
    const L = k === 0 ? null : 'b' + k,
      R = 'f' + (k + 1);
    const n = [L, R]
      .map((f) => (f ? (LAYOUT as Record<string, { n: number }>)[f]?.n : undefined))
      .filter((x): x is number => !!x);
    return { label: n.map((x) => String(x).padStart(2, '0')).join('–'), n, L, R };
  }),
] as { label: string; n: number[]; L?: string | null; R?: string }[];
export type Photo = (typeof PHOTOS)[number];
export const PHOTO = (n: number): Photo | undefined => PHOTOS[n - 1];
export const caption = (p: Photo) => (p.place ? `${p.place}, ${p.date}` : p.date);
interface Slot {
  n: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
  rot: number;
}
const SLOTS = LAYOUT as Record<string, Slot>;
const FACE_W = 352,
  FACE_H = 430; // gen/pages.mjs design px
const PRINT = [0.1016, 0.1524]; // 4 x 6 in

const _q2 = new THREE.Quaternion(),
  _q3 = new THREE.Quaternion();
const _v = new THREE.Vector3(),
  _v2 = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _m = new THREE.Matrix4(),
  _fwd = new THREE.Vector3(),
  _up = new THREE.Vector3();
const LIFT_PH = (() => {
  const t = new THREE.DataTexture(new Uint8Array([242, 240, 234, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
})();
const _plane = new THREE.Plane(),
  _hit = new THREE.Vector3(),
  _inv = new THREE.Matrix4(),
  _ray = new THREE.Ray(),
  _box = new THREE.Box3(new THREE.Vector3(0, 0, -0.5), new THREE.Vector3(1, 1, 0.5));

const board = (w: number, h: number) => new RoundedBoxGeometry(w, TB, h, 2, TB * 0.48);
const noRays = () => {};
export class Binder {
  private readonly reduced =
    matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('reduced');
  group = new THREE.Group();
  private book = new THREE.Group();
  idx = 0;
  lifted: number | null = null;
  printReserve = 0.14;
  printBottom = 0;
  ready: Promise<void>;
  onArt?: () => void;
  private mats: Mats;
  private leaves: LeafGeo[];
  private states: LeafState[];
  private want: number[];
  private turning = false;
  private shapes: ReturnType<LeafGeo['apply']>[] = [];
  private leafMats: THREE.Material[][] = [];
  private applied: number[] = [];
  // finished textures wait here and go to the GPU one per frame while nothing moves (or at once if on screen)
  private uploads: { t: THREE.Texture; face?: string }[] = [];
  /** invisible box over the binder's current footprint (closed, or the open spread): raycast and outline this */
  hit: THREE.Mesh;
  private spine = new THREE.Group();
  private front = new THREE.Group();
  private faceMats = new Map<string, THREE.MeshStandardMaterial>();
  private fetched = new Set<string>();
  private ao: THREE.Mesh;
  private aoU = { uLeft: { value: 0 } };
  // the lifted print
  private lift: THREE.Mesh;
  private liftMat: THREE.MeshBasicMaterial;
  private dim: THREE.Mesh;
  private hole: THREE.Mesh;
  private ls = { x: 0, v: 0, to: 0, n: 0, face: '' };
  private liftReady = false;
  private from = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  constructor(
    private gl: THREE.WebGLRenderer,
    private mobile: boolean,
  ) {
    this.group.name = 'binder';
    this.group.add(this.book);
    this.book.position.x = -CLOSED_CX; // group origin = the closed binder's centre
    let done!: () => void;
    this.ready = new Promise<void>((r) => {
      done = r;
    });
    const mats = (this.mats = makeMats(mobile, () => done()));
    // boards: back (flat on the table), spine and front, hinged at the spine's two edges
    const back = new THREE.Mesh(board(WC, HC), mats.cloth);
    back.position.set(-A + WC / 2, TB / 2, 0);
    const spine = new THREE.Mesh(board(SW + TB * 0.6, HC), mats.cloth);
    spine.position.set(SW / 2, TB / 2, 0);
    this.spine.add(spine);
    const front = new THREE.Mesh(board(WC, HC), mats.cloth);
    front.position.set(WC / 2, TB / 2, 0);
    this.front.add(front);
    const lo = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.025), mats.labelOut);
    lo.rotation.x = -Math.PI / 2;
    lo.position.set(WC * 0.56, TB + 0.00012, -0.004);
    this.front.add(lo);
    const li = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.065), mats.labelIn);
    li.rotation.set(Math.PI / 2, 0, Math.PI);
    li.position.set(WC * 0.5, -0.00012, -0.03);
    this.front.add(li);
    // the ring mechanism: a nickel plate on the back board and three O-rings through the punched holes
    // (one mesh, one draw call)
    const parts = [
      new RoundedBoxGeometry(0.022, 0.0018, 0.2, 2, 0.0008).translate(0, TB + 0.0009, 0).toNonIndexed(),
      ...RING_Z.map((z) =>
        new THREE.TorusGeometry(RING_R, 0.00105, 8, mobile ? 32 : 44).translate(0, PIVOT_Y, z).toNonIndexed(),
      ),
    ];
    const metal = new THREE.Mesh(mergeGeometries(parts), mats.metal);
    this.book.add(back, this.spine, this.front, metal);
    // nothing in the binder casts or takes a realtime shadow: the contact shadow below is baked into a shader, so a
    // host's shadow pass never re-renders the bent sleeves (r1 updated a 2048 VSM map on every moving frame)
    // sleeves
    this.leaves = LEAVES.map((s) => new LeafGeo(s, !mobile));
    this.states = [restState(), ...LEAVES.map(() => restState())];
    this.want = this.states.map(() => 0);
    this.leaves.forEach((l, i) => {
      const fm = mats.face(l.spec.front),
        bm = l.spec.back === 'b' + NLEAF ? mats.blank : mats.face(l.spec.back);
      this.faceMats.set(l.spec.front, fm);
      this.faceMats.set(l.spec.back, bm);
      const ms = [fm, bm, mats.sleeveEdge.clone()].map((x) => bendMaterial(x, l.U));
      const m = new THREE.Mesh(l.geo, ms);
      m.frustumCulled = false;
      this.leafMats.push(ms);
      this.book.add(m);
      this.shapes[i] = l.apply(this.states[i + 1]);
      this.applied[i] = this.states[i + 1].theta;
    });
    // contact shadow under the boards (the probe has no occlusion of its own)
    const aoMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: this.aoU,
      vertexShader:
        'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uLeft; varying vec2 vP;
        void main() {
          vec2 c = vec2((uLeft + ${(-A + WC).toFixed(4)}) * 0.5, 0.0), h = vec2((${(-A + WC).toFixed(4)} - uLeft) * 0.5, ${(HC / 2).toFixed(4)});
          vec2 q = abs(vP - c) - h + 0.003; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.003;
          float k = max(d, 0.0);
          float a = (0.6 * exp(-k / 0.0015) + 0.3 * exp(-k / 0.008)) * step(-0.0006, d);
          gl_FragColor = vec4(0.05, 0.04, 0.03, a);
        }`,
    });
    this.ao = new THREE.Mesh(
      new THREE.PlaneGeometry(2 * WC + SW + 0.08, HC + 0.06).rotateX(-Math.PI / 2).translate(-A - SW / 2, 0, 0),
      aoMat,
    );
    this.ao.position.set(0, 0.0003, 0);
    this.ao.renderOrder = -1;
    this.book.add(this.ao);
    // the lift: an unlit print (full colour, never graded by the desk light), the desk dimmed behind it, and the empty
    // place in the sleeve it came out of
    this.liftMat = new THREE.MeshBasicMaterial({
      color: '#fff',
      map: LIFT_PH,
      toneMapped: false,
      depthTest: false,
      transparent: true,
      blending: THREE.NoBlending,
    });
    this.liftMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.a = 2.0;',
      );
    };
    this.lift = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.liftMat);
    this.lift.visible = false;
    this.lift.renderOrder = 20;
    this.lift.frustumCulled = false;
    this.dim = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: '#000',
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.dim.visible = false;
    this.dim.renderOrder = 19;
    this.dim.frustumCulled = false;
    this.hole = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(0.0118 * 1.9, 0.0109 * 1.9, 0.01 * 1.9),
        roughness: 0.26,
      }),
    );
    this.hole.visible = false;
    this.book.add(this.hole);
    this.group.add(this.lift, this.dim);
    this.hit = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0), new THREE.MeshBasicMaterial());
    this.hit.visible = false;
    this.hit.name = 'binder-hit';
    this.book.add(this.hit);
    // three's Raycaster doesn't skip invisible meshes: only `hit` takes rays (the sleeves are bent on the GPU, and the
    // lift's planes are 1 m quads parked at the origin), so a host can raycast the whole group safely
    this.group.traverse((o) => {
      if (o !== this.hit && isMesh(o)) o.raycast = noRays;
    });
    this.pose();
    this.cull();
  }

  // the lift's meshes are hidden at rest: show them for the host's compile pass so the first lift never compiles
  forCompile(on: boolean) {
    if (this.lifted == null && this.ls.x === 0) this.lift.visible = this.dim.visible = this.hole.visible = on;
  }

  // ---- spreads --------------------------------------------------------------------------------------------------
  get count() {
    return SPREADS.length - 1;
  }
  get busy() {
    return this.turning || this.ls.to !== this.ls.x || Math.abs(this.ls.v) > 1e-3;
  }
  go(k: number) {
    k = Math.max(0, Math.min(this.count, k));
    if (this.lifted != null) this.putBack();
    if (this.idx === k) return;
    this.idx = k;
    this.turning = true;
    this.finishReturn();
    this.want = this.states.map((_, i) => (i === 0 ? (k > 0 ? Math.PI : 0) : i < k ? Math.PI : 0));
    if (k > 0) this.stream(k);
  }
  next() {
    this.go(this.idx + 1);
  }
  prev() {
    this.go(this.idx - 1);
  }
  close() {
    this.go(0);
  }
  // intent: the spread being opened first, then its neighbours (page art is kept once loaded)
  stream(k: number) {
    const ids: string[] = [];
    for (const d of this.idx === 0 ? [0] : [0, 1, -1]) {
      const s = SPREADS[k + d];
      if (s && k + d > 0) for (const f of [s.L, s.R]) if (f) ids.push(f);
    }
    for (const id of ids) {
      if (this.fetched.has(id) || !this.faceMats.has(id)) continue;
      this.fetched.add(id);
      void faceArt(id, this.mobile, this.gl).then(
        (t) => {
          this.uploads.push({ t, face: id });
          this.onArt?.();
        },
        () => this.fetched.delete(id),
      );
    }
  }
  private prints = new Map<number, THREE.Texture<ImageBitmap>>();
  private decoding = new Set<number>();
  private trimPrints() {
    for (const [n, t] of this.prints) {
      if (SPREADS[this.idx].n.includes(n) || this.liftMat.map === t) continue;
      this.prints.delete(n);
      this.uploads = this.uploads.filter((u) => u.t !== t);
      t.dispose();
      t.image.close();
    }
  }
  private printTex(n: number) {
    if (this.prints.has(n) || this.decoding.has(n)) return;
    this.decoding.add(n);
    void tex(`prints/${String(n).padStart(2, '0')}${this.mobile ? '@m' : ''}.webp`).then(
      (t) => {
        this.decoding.delete(n);
        if (!SPREADS[this.idx].n.includes(n)) {
          t.image.close();
          return;
        }
        this.prints.set(n, t);
        if (this.lifted === n) {
          this.liftMat.map = t;
          this.liftReady = true;
        }
        this.uploads.push({ t });
        this.onArt?.();
      },
      () => this.decoding.delete(n),
    );
  }
  private drainUploads(moving: boolean) {
    const s = SPREADS[this.idx];
    for (let k = 0; k < this.uploads.length; k++) {
      const u = this.uploads[k];
      if (moving && !(u.face && (u.face === s.L || u.face === s.R))) continue;
      this.uploads.splice(k, 1);
      this.gl.initTexture(u.t);
      if (u.face) this.faceMats.get(u.face)!.map = u.t;
      break;
    }
    return this.uploads.length > 0;
  }

  // ---- per frame ------------------------------------------------------------------------------------------------
  step(dt: number, camera: THREE.PerspectiveCamera) {
    dt = Math.min(dt, 0.15);
    const wasTurning = this.turning;
    if (wasTurning) {
      this.turning = this.stepPages(dt);
      if (!this.turning) for (const n of SPREADS[this.idx].n) this.printTex(n);
    }
    const lifting = this.stepLift(dt, camera);
    const pending = this.drainUploads(this.turning || lifting);
    return wasTurning || lifting || pending;
  }
  private stepPages(dt: number) {
    const st = this.states,
      cov = st[0];
    // ordering: sleeves only move while the cover is out of their way, and a multi-page jump fans out one sleeve
    // after the other; the cover only closes once every sleeve is home
    for (let i = 0; i < st.length; i++) {
      const w = this.want[i];
      if (this.reduced) {
        if (st[i].theta !== w) st[i] = restState(w);
        continue;
      }
      if (i === 0) {
        if (w === 0 && st.slice(1).some((s) => s.theta > 0.3)) continue;
      } else if (w === Math.PI) {
        if (cov.theta < 1.9 || (i > 1 && st[i - 1].theta < 0.45)) continue;
      } else if (i < NLEAF && st[i + 1].theta > Math.PI - 0.45) continue;
      if (st[i].target !== w) {
        st[i].target = w;
        st[i].settled = false;
      }
    }
    let moving = false;
    const steps = Math.max(1, Math.ceil(dt * 60));
    st.forEach((s, i) => {
      for (let j = 0; j < steps && (!s.settled || s.target !== s.theta); j++) stepLeaf(s, dt / steps, i === 0);
      if (!s.settled) moving = true;
    });
    for (let i = 0; i < NLEAF; i++) {
      const s = st[i + 1];
      if (s.settled && this.applied[i] === s.theta) continue;
      this.shapes[i] = this.leaves[i].apply(s);
      this.applied[i] = s.settled ? s.theta : NaN;
    }
    this.pose();
    this.cull();
    return moving || this.want.some((w, i) => st[i].target !== w);
  }
  // only faces that can be seen are drawn: a resting sleeve shows one face, and only on top of its stack; buried
  // sleeves keep their edge strip (the stack's thickness). r1 drew all 16 full faces on top of each other.
  private cull() {
    const st = this.states;
    let topR = Infinity,
      topL = -Infinity;
    for (let i = 1; i <= NLEAF; i++) {
      const s = st[i];
      if (!s.settled) continue;
      if (s.theta === 0) topR = Math.min(topR, i);
      else if (s.theta === Math.PI) topL = Math.max(topL, i);
    }
    for (let i = 1; i <= NLEAF; i++) {
      const s = st[i],
        m = this.leafMats[i - 1],
        moving = !s.settled;
      m[0].visible = moving || (s.theta === 0 && i === topR);
      m[1].visible = moving || (s.theta === Math.PI && i === topL);
    }
  }
  private pose() {
    const phi = this.states[0].theta,
      psi = Math.PI / 2 + phi / 2;
    this.spine.position.set(-A, TB, 0);
    this.spine.rotation.z = psi;
    this.front.position.set(-A + SW * Math.cos(psi), TB + SW * Math.sin(psi), 0);
    this.front.rotation.z = phi;
    // the contact shadow follows the front board's far edge once it's down on the table
    const open = Math.max(0, -Math.cos(phi));
    this.aoU.uLeft.value = -A - TB + (-(SW + WC) + TB) * open;
    const left = -A - TB + (-(SW + WC) + TB) * open,
      hgt = SW + 2 * TB + (0.014 - SW - 2 * TB) * open;
    this.hit.position.set(left, 0, 0);
    this.hit.scale.set(-A + WC - left, hgt, HC);
  }

  // ---- picking and the lift -------------------------------------------------------------------------------------
  // which print (1..12) is under a ray, on the open, settled spread; null otherwise
  pick(ray: THREE.Ray): number | null {
    if (this.idx === 0 || !this.spreadSettled()) return null;
    const s = SPREADS[this.idx];
    for (const f of [s.L, s.R]) {
      if (!f || !SLOTS[f]) continue;
      const hit = this.faceHit(f, ray);
      if (!hit) continue;
      const sl = SLOTS[f],
        dx = hit.x - sl.cx,
        dy = hit.y - sl.cy,
        a = (-sl.rot * Math.PI) / 180;
      const lx = dx * Math.cos(a) - dy * Math.sin(a),
        ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= sl.w / 2 + 3 && Math.abs(ly) <= sl.h / 2 + 3) return sl.n;
    }
    return null;
  }
  private spreadSettled() {
    const st = this.states,
      k = this.idx;
    return st[0].settled && (k < 2 || st[k - 1].settled) && (k > NLEAF || st[k].settled);
  }
  /** what a ray hits: a print on the open spread, the left or right sleeve, the binder, or nothing */
  hitTest(
    ray: THREE.Ray,
  ): { kind: 'print'; n: number } | { kind: 'page'; side: 'L' | 'R' } | { kind: 'binder' } | null {
    // open: the whole spread is a page, split at the spine (no gap there), out to the boards and a little past them so
    // a click near an edge or on a sleeve still curling never falls through to "go up"; a print on it lifts
    if (this.idx > 0) {
      const n = this.pick(ray);
      if (n != null) return { kind: 'print', n };
      _inv.copy(this.book.matrixWorld).invert();
      _ray.copy(ray).applyMatrix4(_inv);
      _plane.set(_v.set(0, 1, 0), -0.006);
      const M = 0.02;
      if (_ray.intersectPlane(_plane, _hit) && Math.abs(_hit.z) < HC / 2 + M && Math.abs(_hit.x) < WC + M)
        return { kind: 'page', side: _hit.x >= 0 ? 'R' : 'L' };
    }
    this.hit.updateWorldMatrix(true, false);
    _inv.copy(this.hit.matrixWorld).invert();
    const r = _ray.copy(ray).applyMatrix4(_inv);
    if (!r.intersectBox(_box, _hit)) return null;
    return { kind: 'binder' };
  }
  // face px (gen/pages.mjs) <-> binder space, on a settled leaf
  private faceFrame(f: string) {
    const i = +f.slice(1) - 1,
      back = f[0] === 'b',
      leaf = this.leaves[i],
      p = this.shapes[i];
    const y = (back ? restHeights(i + 1).L : restHeights(i + 1).R) + TL / 2 + 0.00025;
    const s0 = W * 0.5,
      s1 = W * 0.9;
    const a = leaf.point(p, s0, 0, _v),
      xa = a.x,
      b = leaf.point(p, s1, 0, _v2),
      xb = b.x;
    // px -> s -> x (linear on the flat part of the sleeve)
    const toX = (px: number) => {
      const s = back ? (1 - px / FACE_W) * W : (px / FACE_W) * W;
      return xa + ((s - s0) / (s1 - s0)) * (xb - xa);
    };
    const toPx = (x: number) => {
      const s = s0 + ((x - xa) / (xb - xa)) * (s1 - s0);
      return back ? (1 - s / W) * FACE_W : (s / W) * FACE_W;
    };
    return { y, toX, toPx };
  }
  private faceHit(f: string, ray: THREE.Ray) {
    const fr = this.faceFrame(f);
    _inv.copy(this.book.matrixWorld).invert();
    const r = _ray.copy(ray).applyMatrix4(_inv);
    _plane.set(_v.set(0, 1, 0), -fr.y);
    if (!r.intersectPlane(_plane, _hit)) return null;
    const px = fr.toPx(_hit.x),
      py = (_hit.z / H + 0.5) * FACE_H;
    if (px < 0 || px > FACE_W || py < 0 || py > FACE_H) return null;
    return { x: px, y: py };
  }
  // the slot's pose on the page, in binder space
  private slotPose(f: string, outP: THREE.Vector3, outQ: THREE.Quaternion) {
    const sl = SLOTS[f],
      fr = this.faceFrame(f);
    outP.set(fr.toX(sl.cx), fr.y, (sl.cy / FACE_H - 0.5) * H);
    outQ
      .setFromAxisAngle(_up.set(0, 1, 0), (-sl.rot * Math.PI) / 180)
      .multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), -Math.PI / 2));
    return sl;
  }
  liftN(n: number) {
    const p = PHOTO(n);
    if (!p || this.busy || !SPREADS[this.idx]?.n.includes(n)) return false;
    const f = p.face,
      sl = SLOTS[f];
    this.ls.n = n;
    this.ls.face = f;
    this.ls.to = 1;
    this.lifted = n;
    const land = sl.w > sl.h;
    this.lift.scale.set(land ? PRINT[1] : PRINT[0], land ? PRINT[0] : PRINT[1], 1);
    this.slotPose(f, this.from.p, this.from.q);
    // the empty place in the sleeve
    this.hole.position.copy(this.from.p).setY(this.from.p.y - 0.00005);
    this.hole.rotation.set(0, (-sl.rot * Math.PI) / 180, 0);
    this.hole.scale.set(this.lift.scale.x - 0.0004, 1, this.lift.scale.y - 0.0004);
    this.liftMat.map = this.prints.get(n) ?? LIFT_PH;
    this.liftReady = this.prints.has(n);
    this.printTex(n);
    return true;
  }
  putBack() {
    if (this.lifted != null) {
      this.ls.to = 0;
      this.lifted = null;
      if (this.ls.x === 0) this.liftMat.map = LIFT_PH;
    }
  }
  private finishReturn() {
    this.ls.x = this.ls.v = this.ls.to = 0;
    this.lift.visible = this.dim.visible = this.hole.visible = false;
    this.liftMat.map = LIFT_PH;
    this.liftReady = false;
    this.trimPrints();
  }
  private stepLift(dt: number, cam: THREE.PerspectiveCamera) {
    const L = this.ls;
    if (L.x === 0 && L.to === 0 && L.v === 0) {
      this.lift.visible = this.dim.visible = this.hole.visible = false;
      return false;
    }
    // critically damped spring on the lift fraction: interruptible both ways, carries its speed
    const moving = L.x !== L.to || L.v !== 0;
    if (this.reduced) L.x = L.to;
    const w = LIFT_W;
    const offset = L.x - L.to,
      velocity = L.v + w * offset,
      decay = Math.exp(-w * dt);
    L.x = L.to + (offset + velocity * dt) * decay;
    L.v = (L.v - w * velocity * dt) * decay;
    if (Math.abs(L.to - L.x) < 1e-4 && Math.abs(L.v) < 1e-3) {
      L.x = L.to;
      L.v = 0;
    }
    const t = Math.max(0, Math.min(1, L.x));
    this.lift.visible = this.liftReady && t > 0.001;
    this.hole.visible = this.dim.visible = this.lift.visible;
    // target: square to the camera, filling ~70% of the view height or ~84% of its width, raised a little so the
    // host's controls and caption below stay clear
    this.group.updateWorldMatrix(true, false);
    _inv.copy(this.group.matrixWorld).invert();
    const vh = 2 * Math.tan((cam.fov * Math.PI) / 360),
      aspect = cam.aspect;
    const sw = this.lift.scale.x,
      sh = this.lift.scale.y;
    const available = 1 - this.printReserve;
    const d = Math.max(sh / (Math.min(0.7, available - 0.08) * vh), sw / (0.84 * vh * aspect));
    this.printBottom = available / 2 + (sh + 0.012 * sw) / (2 * vh * d);
    cam.getWorldDirection(_fwd);
    const toP = _v
      .copy(cam.position)
      .addScaledVector(_fwd, d)
      .addScaledVector(_up.set(0, 1, 0).applyQuaternion(cam.quaternion), (vh * d * this.printReserve) / 2)
      .applyMatrix4(_inv);
    const camQ = _q.copy(cam.quaternion).premultiply(_q2.setFromRotationMatrix(_m.extractRotation(_inv)));
    // from: the slot (binder space -> group space)
    const fromP = _v2.copy(this.from.p).applyMatrix4(this.book.matrix);
    const fromQ = _q3.copy(this.book.quaternion).multiply(this.from.q);
    // an arc: it leaves the sleeve upwards first, then travels
    const e = t * t * (3 - 2 * t);
    this.lift.position.lerpVectors(fromP, toP, e);
    this.lift.position.y += Math.sin(Math.PI * t) * 0.02 * (1 - e);
    this.lift.quaternion.slerpQuaternions(fromQ, camQ, Math.min(1, e * 1.15));
    // a touch of tilt at rest, like a print held in the hand
    this.lift.rotateZ(0.012 * e);
    (this.dim.material as THREE.MeshBasicMaterial).opacity = 1 - (1 - DIM * e) ** 2.2;
    this.dim.position
      .copy(cam.position)
      .addScaledVector(_fwd, d * 1.6)
      .applyMatrix4(_inv);
    this.dim.quaternion.copy(camQ);
    this.dim.scale.setScalar(d * 1.6 * vh * Math.max(1, aspect) * 2.4);
    if (L.x === 0 && L.to === 0) this.finishReturn();
    return moving;
  }
}
