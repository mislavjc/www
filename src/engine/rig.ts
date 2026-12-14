import { options } from '../world/protocol';
import * as THREE from 'three';
import posesJson from './poses.json';
import { clock } from './clock';

export interface Pose {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  fov: number;
}
type Raw = { p: number[]; q: number[]; fov: number; aspect: number };
const P = posesJson as unknown as Record<'land' | 'port' | 'cycles', Record<string, Raw>> & {
  cycles: Record<'land' | 'port', Record<string, Raw>>;
};
// ?cycles: WWW-6's exact Cycles cameras, for the side-by-sides (the site's own desk view is tilted down a little
// further so the passport is in it, and the look-down is centred on the passport)
export const CYCLES = typeof location !== 'undefined' && new URLSearchParams(options.search).has('cycles');
const deg = THREE.MathUtils.DEG2RAD;

// fit a render camera to the stage. Landscape poses keep their vertical fov: a wider stage shows more of the room
// at the sides, a narrower one crops them, and the framing top to bottom never changes (so one poster, fitted to its
// height, matches every landscape stage). Portrait poses keep their horizontal fov the same way.
export function fitFov(fov: number, poseAspect: number, aspect: number) {
  if (poseAspect >= 1) return fov;
  const h = Math.atan(Math.tan((fov * deg) / 2) * poseAspect);
  return (2 * Math.atan(Math.tan(h) / aspect)) / deg;
}
export function basePose(name: 'desk' | 'shelf' | 'table', aspect: number): Pose {
  const k = aspect < 1 ? 'port' : 'land';
  const r = (CYCLES && P.cycles[k][name]) || P[k][name];
  return {
    p: new THREE.Vector3().fromArray(r.p),
    q: new THREE.Quaternion(r.q[0], r.q[1], r.q[2], r.q[3]),
    fov: fitFov(r.fov, r.aspect, aspect),
  };
}
// look-at pose that fits a box of half-extents (hw, hh) at distance from target along dir
export function framePose(
  target: THREE.Vector3,
  dir: THREE.Vector3,
  hw: number,
  hh: number,
  aspect: number,
  fov = 34,
  up = new THREE.Vector3(0, 1, 0),
): Pose {
  const tv = Math.tan((fov * deg) / 2);
  const d = Math.max(hh / tv, hw / (tv * aspect));
  const p = target.clone().addScaledVector(dir.clone().normalize(), d);
  const m = new THREE.Matrix4().lookAt(p, target, up);
  return { p, q: new THREE.Quaternion().setFromRotationMatrix(m), fov };
}

// One continuous camera move. Position, look-at point and fov each follow a cubic Hermite in time that starts at the
// camera's current value with its current velocity and ends at the goal at rest, so a move is a single curve on a
// single clock: no waypoints, no second tween, no separate easing for where it looks. A move that starts while another
// is running carries the velocity it had (C1), so redirecting mid-flight bends the path instead of stopping it.
// Crossing the monitor adds one bump over it (zero value and slope at both ends), so the arc stays part of the curve.
const LOOK = 1.2;
const _f = new THREE.Vector3(),
  _m = new THREE.Matrix4(),
  _up = new THREE.Vector3(0, 1, 0);
type Ch = {
  p0: THREE.Vector3;
  v0: THREE.Vector3;
  p1: THREE.Vector3;
  arch: THREE.Vector3;
  v: THREE.Vector3;
  cur: THREE.Vector3;
};
const ch = (): Ch => ({
  p0: new THREE.Vector3(),
  v0: new THREE.Vector3(),
  p1: new THREE.Vector3(),
  arch: new THREE.Vector3(),
  v: new THREE.Vector3(),
  cur: new THREE.Vector3(),
});
const lookOf = (p: THREE.Vector3, q: THREE.Quaternion, out: THREE.Vector3) =>
  out.copy(p).add(_f.set(0, 0, -LOOK).applyQuaternion(q));
export class Rig {
  to!: Pose;
  t0 = 0;
  dur = 1;
  moving = false;
  private pos = ch();
  private look = ch();
  private fov0 = 0;
  private fovV0 = 0;
  private fov1 = 0;
  private fovV = 0;
  onArrive: (() => void) | null = null;
  constructor(public cam: THREE.PerspectiveCamera) {}
  set(p: Pose) {
    this.cam.position.copy(p.p);
    this.cam.quaternion.copy(p.q);
    this.cam.fov = p.fov;
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
    this.moving = false;
    this.to = p;
    this.pos.v.set(0, 0, 0);
    this.look.v.set(0, 0, 0);
    this.fovV = 0;
    this.pos.cur.copy(p.p);
    lookOf(p.p, p.q, this.look.cur);
  }
  go(to: Pose, opts: { dur?: number; reduced?: boolean; onArrive?: () => void } = {}) {
    const cam = this.cam;
    this.to = to;
    this.onArrive = opts.onArrive ?? null;
    if (opts.reduced) {
      this.set(to);
      this.onArrive?.();
      return;
    }
    const wasMoving = this.moving;
    if (!wasMoving) {
      this.pos.cur.copy(cam.position);
      lookOf(cam.position, cam.quaternion, this.look.cur);
      this.pos.v.set(0, 0, 0);
      this.look.v.set(0, 0, 0);
      this.fovV = 0;
    }
    const lookTo = lookOf(to.p, to.q, new THREE.Vector3());
    // land exactly on the orientation the curve converges to (zero roll), so the last frame never snaps
    this.to = to = { ...to, q: new THREE.Quaternion().setFromRotationMatrix(_m.lookAt(to.p, lookTo, _up)) };
    const dist = this.pos.cur.distanceTo(to.p),
      ldist = this.look.cur.distanceTo(lookTo);
    // arch over the monitor (x ≈ -0.41, top ≈ 1.24 m) when the straight line would cut through it
    const a = this.pos.cur.clone(),
      b = to.p;
    const crosses =
      (a.x + 0.41) * (b.x + 0.41) < 0 && Math.min(a.y, b.y) < 1.45 && Math.abs((a.z + b.z) / 2 + 1.8) < 0.5;
    const lift = crosses ? Math.max(0, 1.74 - (a.y + b.y) / 2) : 0;
    const len = Math.max(dist, ldist * 0.6) + lift;
    this.dur = opts.dur ?? THREE.MathUtils.clamp(0.6 + len * 0.42, 0.6, 1.5) * 1000;
    const T = this.dur / 1000;
    const prep = (c: Ch, goal: THREE.Vector3, d: number) => {
      c.p0.copy(c.cur);
      c.p1.copy(goal);
      c.v0.copy(c.v);
      // never let carried speed throw the camera past its goal: at most 2.4x the distance over the move
      const max = (2.4 * Math.max(d, 0.05)) / T;
      if (c.v0.length() > max) c.v0.setLength(max);
      c.arch.set(0, 0, 0);
    };
    prep(this.pos, to.p, dist);
    prep(this.look, lookTo, ldist);
    // the bump is perpendicular to the move (progress along it never reverses) and shared by the look point (the
    // camera rises over the monitor without nodding)
    if (lift > 0) {
      const dv = new THREE.Vector3().subVectors(b, a).normalize();
      this.pos.arch.set(0, lift, 0).addScaledVector(dv, -lift * dv.y);
      this.look.arch.copy(this.pos.arch);
    }
    this.fov0 = cam.fov;
    this.fov1 = to.fov;
    this.fovV0 = this.fovV;
    this.t0 = clock.now();
    this.moving = true;
  }
  update(): boolean {
    if (!this.moving) return false;
    const T = this.dur / 1000;
    const t = Math.min(1, (clock.now() - this.t0) / this.dur);
    const t2 = t * t,
      t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1,
      h10 = t3 - 2 * t2 + t,
      h01 = -2 * t3 + 3 * t2;
    const d00 = 6 * t2 - 6 * t,
      d10 = 3 * t2 - 4 * t + 1,
      d01 = -6 * t2 + 6 * t;
    const bump = 16 * t2 * (1 - t) * (1 - t),
      dbump = 32 * t * (1 - t) * (1 - 2 * t);
    for (const c of [this.pos, this.look]) {
      c.cur
        .copy(c.p0)
        .multiplyScalar(h00)
        .addScaledVector(c.v0, h10 * T)
        .addScaledVector(c.p1, h01)
        .addScaledVector(c.arch, bump);
      c.v
        .copy(c.p0)
        .multiplyScalar(d00 / T)
        .addScaledVector(c.v0, d10)
        .addScaledVector(c.p1, d01 / T)
        .addScaledVector(c.arch, dbump / T);
    }
    const cam = this.cam;
    cam.position.copy(this.pos.cur);
    _m.lookAt(this.pos.cur, this.look.cur, _up);
    cam.quaternion.setFromRotationMatrix(_m);
    cam.fov = this.fov0 * h00 + this.fovV0 * h10 * T + this.fov1 * h01;
    this.fovV = (this.fov0 * d00) / T + this.fovV0 * d10 + (this.fov1 * d01) / T;
    if (t >= 1) {
      cam.position.copy(this.to.p);
      cam.quaternion.copy(this.to.q);
      cam.fov = this.to.fov;
    }
    cam.updateProjectionMatrix();
    if (t >= 1) {
      this.moving = false;
      this.pos.v.set(0, 0, 0);
      this.look.v.set(0, 0, 0);
      this.fovV = 0;
      const f = this.onArrive;
      this.onArrive = null;
      f?.();
    }
    return true;
  }
}
