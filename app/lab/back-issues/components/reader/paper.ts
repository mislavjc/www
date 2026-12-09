/**
 * The paper model behind a page turn: a closed-form curl the vertex shader
 * and the CPU both evaluate, and a reduced-order simulation of one sheet.
 *
 * A row of the page (fixed y) is a hinge plus a cylinder: flat from the spine
 * to the curl start at angle alpha, then bent with constant curvature until
 * its angle reaches the stack it falls towards, then straight again. Each row
 * starts its curl at a different distance (tilt), which turns the fold line
 * diagonal for a corner grab. Rows keep their length, so the paper never
 * stretches along the width.
 *
 * Per sheet the simulation holds the hinge angle theta with its velocity and
 * the bend b (the curl's total wrap, rad) with its own velocity:
 * - theta follows the pointer while dragged, solved so the grabbed point stays
 *   under it, and otherwise runs a spring towards 0 or PI that can overshoot
 *   into the stack and bounce off it with some restitution.
 * - b is an underdamped spring towards the bend the motion asks for: the lift
 *   a hand puts into the edge, minus air drag that makes the edge trail. It
 *   is stiff while dragged and loose in free flight, which is the flutter.
 */

export const TURNED = Math.fround(Math.PI);

export const PAPER_PHYSICS = {
  /** Curl start, as a fraction of the page width from the spine. */
  curlFrom: 0.18,
  /** Wrap (rad) a drag lifts into the page, peaking early in the drag. */
  lift: 1.45,
  /** Wrap a tap or key turn starts with, as if a finger flicked the edge. */
  liftFree: 0.8,
  /** Edge trail per rad/s of hinge speed (s): air pushing against the leaf. */
  air: 0.075,
  /** Bend spring while held: stiff, so the paper answers the hand. */
  dragHz: 9,
  dragZeta: 0.9,
  /** Bend spring in free flight: loose and underdamped, so it flutters. */
  freeHz: 2.6,
  freeZeta: 0.28,
  /** No overshoot on any turn (DESIGN.md: bounce 0); the stack only gives a little back. */
  bounce: 0,
  /** Speed kept when the leaf overshoots into the stack and bounces off it. */
  restitution: 0.15,
  /** Bend velocity per rad/s of impact: the air cushion lifting the edge. */
  landFlutter: 0.5,
  /** Diagonal of the fold from a corner grab, and from dragging up or down. */
  tiltCorner: 0.7,
  tiltDrag: 0.9,
  tiltMax: 1.1,
} as const;

const P = PAPER_PHYSICS;
const PI = Math.PI;

/** Scratch output of bendRow, so neither the frame loop nor input allocates. */
export const ROW = { x: 0, z: 0, phi: 0 };

/**
 * Position (x out from the spine, z up) and angle of the point u along row y
 * of a sheet of width w. Mirrors bendRow in the vertex shader.
 */
export const bendRow = (
  u: number,
  y: number,
  alpha: number,
  b: number,
  tilt: number,
  w: number,
) => {
  const d0 = w * P.curlFrom;
  const d = Math.min(w, Math.max(0, d0 - tilt * y));
  const k = b / (w - d0);
  const ca = Math.cos(alpha);
  const sa = Math.sin(alpha);
  if (u <= d || Math.abs(k) < 1e-6) {
    ROW.x = ca * u;
    ROW.z = sa * u;
    ROW.phi = alpha;
    return ROW;
  }
  const cap = k > 0 ? (PI - alpha) / k : alpha / -k;
  const len = Math.min(u - d, cap);
  const e = alpha + k * len;
  const ce = Math.cos(e);
  const se = Math.sin(e);
  const rest = u - d - len;
  ROW.x = ca * d + (se - sa) / k + ce * rest;
  ROW.z = sa * d + (ca - ce) / k + se * rest;
  ROW.phi = e;
  return ROW;
};

/**
 * Hinge angle that puts the grabbed point (u along row y) at spread x, for the
 * sheet's current bend. x falls as theta grows, so bisection converges.
 */
export const solveDrag = (
  x: number,
  u: number,
  y: number,
  b: number,
  tilt: number,
  w: number,
) => {
  let lo = 0;
  let hi = PI;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (bendRow(u, y, mid, b, tilt, w).x > x) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
};

/** Mutable reader state shared by the scene, the pointer and the frame loop. */
export type Drag = {
  sheet: number;
  /** 1 turns the leaf right to left, -1 back again. */
  dir: 1 | -1;
  /** Grabbed point: distance from the spine along the page, and row (up). */
  u: number;
  y: number;
  /** Spread x the grabbed point should sit at, from the spine. */
  x: number;
  /** Drag travel as a fraction of a full turn, 0..1: drives the lift. */
  p: number;
  /** Diagonal the hand asks for (corner grab plus vertical travel). */
  tilt: number;
};

export type Sim = {
  N: number;
  theta: Float32Array;
  vel: Float32Array;
  bend: Float32Array;
  bendVel: Float32Array;
  tilt: Float32Array;
  vd: Float32Array;
  /** Bounce per sheet: a released drag lands with some, taps with none. */
  bounce: Float32Array;
  drag: Drag | null;
  reduced: boolean;
};

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** Lift a hand puts in the edge: rises over the first eighth, then relaxes. */
const liftCurve = (p: number) => smooth(p / 0.14) * Math.pow(1 - p, 1.3);

/**
 * Advance sheet k by dt. Returns whether it is still moving; a settled sheet
 * is snapped exactly to rest so the frame loop can stop.
 */
export const stepSheet = (sim: Sim, k: number, dt: number, w: number) => {
  const target = k < sim.N ? TURNED : 0;
  const drag = sim.drag && sim.drag.sheet === k ? sim.drag : null;
  let theta = sim.theta[k];
  let vel = sim.vel[k];
  let bend = sim.bend[k];
  let bendVel = sim.bendVel[k];
  let tilt = sim.tilt[k];
  if (
    !drag &&
    theta === target &&
    vel === 0 &&
    bend === 0 &&
    bendVel === 0 &&
    tilt === 0
  )
    return false;

  const steps = Math.ceil(dt * 240);
  const h = dt / steps;
  let goal: number;
  let hz: number;
  let zeta: number;

  if (drag) {
    tilt += (drag.tilt - tilt) * Math.min(1, dt * 14);
    goal = sim.reduced
      ? 0
      : drag.dir * P.lift * liftCurve(drag.p) - P.air * 0.3 * vel;
    hz = P.dragHz;
    zeta = P.dragZeta;
  } else {
    const root = (2 * PI) / (sim.vd[k] * 1.2);
    const stiffness = root * root;
    const damping = 2 * (1 - (sim.reduced ? 0 : sim.bounce[k])) * root;
    for (let i = 0; i < steps; i++) {
      vel += (stiffness * (target - theta) - damping * vel) * h;
      theta += vel * h;
      if (theta > PI || theta < 0) {
        theta = theta > PI ? 2 * PI - theta : -theta;
        bendVel -= vel * P.landFlutter;
        vel *= -P.restitution;
      }
    }
    tilt *= Math.max(0, 1 - dt * 5);
    const dir = target > theta ? 1 : target < theta ? -1 : 0;
    const p = dir > 0 ? theta / PI : 1 - theta / PI;
    goal = sim.reduced ? 0 : dir * P.liftFree * liftCurve(p) - P.air * vel;
    hz = P.freeHz;
    zeta = P.freeZeta;
  }

  const omega = 2 * PI * hz;
  for (let i = 0; i < steps; i++) {
    bendVel += (omega * omega * (goal - bend) - 2 * zeta * omega * bendVel) * h;
    bend += bendVel * h;
  }

  if (drag) {
    const rest = drag.dir > 0 ? 0 : PI;
    const ahead = (b: number) =>
      (drag.x - bendRow(drag.u, drag.y, rest, b, tilt, w).x) * drag.dir;
    if (ahead(bend) > 0) {
      let lo = 0;
      let hi = bend;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        if (ahead(mid) > 0) hi = mid;
        else lo = mid;
      }
      bend = lo;
      bendVel = 0;
    }
    const next = solveDrag(drag.x, drag.u, drag.y, bend, tilt, w);
    vel += ((next - theta) / Math.max(dt, 1e-3) - vel) * 0.5;
    theta = next;
  }

  if (
    !drag &&
    Math.abs(theta - target) < 1e-3 &&
    Math.abs(vel) < 0.05 &&
    Math.abs(bend) < 2e-3 &&
    Math.abs(bendVel) < 0.03
  ) {
    theta = target;
    vel = bend = bendVel = 0;
    if (Math.abs(tilt) < 0.02) tilt = 0;
  }
  sim.theta[k] = theta;
  sim.vel[k] = vel;
  sim.bend[k] = bend;
  sim.bendVel[k] = bendVel;
  sim.tilt[k] = tilt;
  return true;
};

/** Whether sheet k is off its rest pose and needs the curl. */
export const isTurning = (sim: Sim, k: number) =>
  sim.drag?.sheet === k ||
  sim.bend[k] !== 0 ||
  sim.tilt[k] !== 0 ||
  (sim.theta[k] !== 0 && sim.theta[k] !== TURNED);
