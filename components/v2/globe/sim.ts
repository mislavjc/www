// Plain-object physics for the desk globe, stepped from useFrame.
// spin: angle about the tilted axis with viscous + coulomb friction (a real bearing).
// swing: the arc and globe rock on the stem top as an under-damped 2D spring.

export const TILT = (23.44 * Math.PI) / 180;
const VISCOUS = 0.32;
const COULOMB = 0.55;
const MAX_W = 22;
const K = 52;
const C = 2.4;

export const sim = {
  s: 0,
  w: 0,
  focus: null as null | number,
  dragging: false,
  ax: 0,
  az: 0,
  vx: 0,
  vz: 0,
  leanX: 0,
  leanZ: 0,
  pushX: 0,
  pushZ: 0,
  hoverStrength: 0,
};

export const nearestEquivalent = (target: number, current: number) => {
  const TAU = Math.PI * 2;
  return target + Math.round((current - target) / TAU) * TAU;
};

export const faceLon = (lonDeg: number) =>
  -Math.PI / 2 - (lonDeg * Math.PI) / 180;

// Initial velocity that coasts to rest exactly `dist` radians away under the friction law.
export const velocityForDistance = (dist: number) => {
  const a = VISCOUS;
  const b = COULOMB;
  const travel = (w0: number) =>
    w0 / a - (b / (a * a)) * Math.log(1 + (a * w0) / b);
  let lo = 0;
  let hi = 60;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (travel(mid) < Math.abs(dist)) lo = mid;
    else hi = mid;
  }
  return Math.sign(dist) * lo;
};

export const step = (dt: number) => {
  const prevW = sim.w;
  if (sim.dragging) {
    // spin is driven directly by the pointer
  } else if (sim.focus !== null) {
    const k = 16;
    const c = 2 * Math.sqrt(k) * 1.05;
    const acc = -k * (sim.s - sim.focus) - c * sim.w;
    sim.w += acc * dt;
    sim.s += sim.w * dt;
    if (Math.abs(sim.s - sim.focus) < 2e-4 && Math.abs(sim.w) < 2e-3) {
      sim.s = sim.focus;
      sim.w = 0;
      sim.focus = null;
    }
  } else if (sim.w !== 0) {
    const sign = Math.sign(sim.w);
    sim.w -= (VISCOUS * sim.w + COULOMB * sign) * dt;
    if (Math.sign(sim.w) !== sign) {
      sim.w = 0;
      // the globe stops: the stand takes the last bit of momentum and settles
      sim.vz += -sign * Math.min(Math.abs(prevW), 2) * 0.05;
    }
    sim.s += sim.w * dt;
  }
  sim.w = Math.max(-MAX_W, Math.min(MAX_W, sim.w));

  // reaction torque from spin acceleration (bearing friction drags the arc around)
  const alpha = (sim.w - prevW) / Math.max(dt, 1e-3);
  const tz = sim.dragging ? 0 : Math.max(-6, Math.min(6, alpha)) * 0.0045;

  const tx = K * (sim.leanX * sim.hoverStrength - sim.ax) + sim.pushX;
  const tzz =
    K * (sim.leanZ * sim.hoverStrength - sim.az) + sim.pushZ - tz * K * 0.2;
  sim.vx += (tx - C * sim.vx) * dt;
  sim.vz += (tzz - C * sim.vz) * dt;
  sim.ax += sim.vx * dt;
  sim.az += sim.vz * dt;
  sim.pushX *= Math.exp(-dt * 10);
  sim.pushZ *= Math.exp(-dt * 10);
  const lim = 0.06;
  sim.ax = Math.max(-lim, Math.min(lim, sim.ax));
  sim.az = Math.max(-lim, Math.min(lim, sim.az));

  return (
    sim.dragging ||
    sim.focus !== null ||
    sim.w !== 0 ||
    Math.abs(sim.vx) + Math.abs(sim.vz) > 1e-4 ||
    Math.abs(sim.ax - sim.leanX * sim.hoverStrength) +
      Math.abs(sim.az - sim.leanZ * sim.hoverStrength) >
      1e-4
  );
};
