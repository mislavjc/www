/**
 * Fly-off choreographies. Each maps fly progress t (0..1) to a pose of the
 * closed magazine, from the clicked shelf rect to its place in the reader.
 * Closing plays the same curve backwards, so the issue returns into the shelf.
 * Units are CSS pixels in world space (y up, z towards the camera).
 */

export type Pose = {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  /** Uniform scale relative to the landed size. */
  s: number;
  /** Extra scale on the thickness axis, so a spine can match a thin rect. */
  dz: number;
};

export type Ends = {
  from: Pose;
  to: Pose;
  /** Landed height, so lifts and arcs scale with the magazine. */
  h: number;
};

export type Choreography = {
  duration: number;
  /** Rotation pivot: centre of the magazine or its bottom edge. */
  pivot: 'centre' | 'bottom';
  pose: (t: number, ends: Ends) => Pose;
  /** Progress at which the issue lies still in place and the title plays. */
  landAt: number;
  /** Opacity of the white veil over the page, from fly progress. */
  veil: (t: number) => number;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const inOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const out = (t: number) => 1 - Math.pow(1 - t, 3);
const outQuint = (t: number) => 1 - Math.pow(1 - t, 5);
const inCubic = (t: number) => t * t * t;
/** Damped spring from 0 to 1 with a soft overshoot. */
const spring = (t: number, bounce = 0.35) => {
  if (t >= 1) return 1;
  const zeta = 1 - bounce;
  const omega = 9;
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  const tt = t * 1.25;
  const e = Math.exp(-zeta * omega * tt);
  const v =
    1 - e * (Math.cos(wd * tt) + ((zeta * omega) / wd) * Math.sin(wd * tt));
  return lerp(v, 1, seg(t, 0.75, 1));
};

const mix = (from: Pose, to: Pose, p: number): Pose => ({
  x: lerp(from.x, to.x, p),
  y: lerp(from.y, to.y, p),
  z: lerp(from.z, to.z, p),
  rx: lerp(from.rx, to.rx, p),
  ry: lerp(from.ry, to.ry, p),
  rz: lerp(from.rz, to.rz, p),
  s: lerp(from.s, to.s, p),
  dz: lerp(from.dz, to.dz, p),
});

/** (a) Slide out towards the camera, turn from spine to cover, glide and grow. */
const slide: Omit<Choreography, 'landAt' | 'veil'> = {
  duration: 1.3,
  pivot: 'centre',
  pose: (t, { from, to, h }) => {
    const glide = inOut(seg(t, 0.22, 1));
    const lift = out(seg(t, 0, 0.32)) * (1 - inOut(seg(t, 0.55, 1)));
    const turn = inOut(seg(t, 0.14, 0.62));
    const swing =
      from.ry === 0 ? -0.32 * Math.sin(Math.PI * seg(t, 0.08, 0.7)) : 0;
    const p = mix(from, to, glide);
    return {
      ...p,
      z: p.z + lift * h * 0.32,
      ry: lerp(from.ry, to.ry, turn) + swing,
      rx: 0.06 * Math.sin(Math.PI * seg(t, 0.2, 0.9)),
      s: lerp(from.s, to.s, inOut(seg(t, 0.18, 1))),
      dz: lerp(from.dz, to.dz, out(seg(t, 0.05, 0.5))),
    };
  },
};

/** (b) Tip forward off the shelf, pulled by the top edge, arc up and settle. */
const tip: Omit<Choreography, 'landAt' | 'veil'> = {
  duration: 1.45,
  pivot: 'bottom',
  pose: (t, { from, to, h }) => {
    const tipIn = out(seg(t, 0, 0.28));
    const tipOut = spring(seg(t, 0.26, 1), 0.45);
    const travel = inOut(seg(t, 0.12, 0.82));
    const arc = Math.sin(Math.PI * travel) * h * 0.28;
    const grow = spring(seg(t, 0.14, 1), 0.3);
    const p = mix(from, to, travel);
    return {
      ...p,
      y: p.y + arc,
      z: p.z + Math.sin(Math.PI * seg(t, 0, 0.8)) * h * 0.22,
      rx: 0.62 * tipIn * (1 - tipOut),
      ry: lerp(from.ry, to.ry, inOut(seg(t, 0.08, 0.6))),
      rz: -0.05 * Math.sin(Math.PI * seg(t, 0.1, 0.7)),
      s: lerp(from.s, to.s, grow),
      dz: lerp(from.dz, to.dz, out(seg(t, 0.05, 0.45))),
    };
  },
};

/** (c) A spine that spins as it rises, then lands flat like a record. */
const record: Omit<Choreography, 'landAt' | 'veil'> = {
  duration: 1.7,
  pivot: 'centre',
  pose: (t, { from, to, h }) => {
    const spin = inOut(seg(t, 0, 0.74));
    const rise = out(seg(t, 0, 0.42));
    const fall = seg(t, 0.42, 0.86);
    const zMax = h * 0.42;
    const bounce = Math.sin(Math.PI * seg(t, 0.86, 1)) * zMax * 0.035;
    const z = fall > 0 ? zMax * (1 - inCubic(fall)) + bounce : zMax * rise;
    const travel = inOut(seg(t, 0.08, 0.78));
    const p = mix(from, to, travel);
    const settle = seg(t, 0.84, 1);
    return {
      ...p,
      z,
      ry: lerp(from.ry, to.ry, spin) - Math.PI * 2 * spin,
      rx:
        0.5 * Math.sin(Math.PI * seg(t, 0.04, 0.86)) +
        0.035 * Math.sin(settle * Math.PI * 3) * (1 - settle),
      s: lerp(from.s, to.s, outQuint(seg(t, 0.06, 0.8))),
      dz: lerp(from.dz, to.dz, out(seg(t, 0, 0.3))),
    };
  },
};

const DEG = Math.PI / 180;
/** Storyboard S1 runs 1400ms; the pose is final at 820ms and the title plays after. */
const S1 = { hover: 120 / 1400, pull: 420 / 1400, land: 820 / 1400 };

/**
 * (d) Storyboard S1: lift 24px, pull ~170px up and out while the spine turns
 * from 90° to 72°, then an ease-out flight to the landing spot as rotation.y
 * goes 72° → 28° → 0°. Covers that were already facing out get a small tilt.
 */
const pull: Choreography = {
  duration: 1.4,
  pivot: 'centre',
  landAt: S1.land,
  veil: (t) =>
    0.6 * out(seg(t, S1.hover, S1.pull)) +
    0.385 * inOut(seg(t, S1.land - 0.06, S1.land + 0.1)),
  pose: (t, { from, to, h }) => {
    const spine = from.ry !== 0;
    const k = h / 610;
    const hover = out(seg(t, 0, S1.hover));
    const pulled = inOut(seg(t, S1.hover, S1.pull));
    const fly = seg(t, S1.pull, S1.land);
    const path = out(fly);
    const lift = 24 * k * hover + 170 * k * pulled;
    const sPull = from.s + (to.s - from.s) * 0.28;
    const a = from.ry;
    const b = spine ? 72 * DEG : -14 * DEG;
    const c = spine ? 28 * DEG : -6 * DEG;
    const turn = 1 - (1 - fly) * (1 - fly);
    const ry =
      fly === 0
        ? lerp(a, b, pulled)
        : turn < 0.5
          ? lerp(b, c, turn / 0.5)
          : lerp(c, to.ry, (turn - 0.5) / 0.5);
    const px = from.x;
    const py = from.y + lift;
    return {
      x: lerp(px, to.x, path),
      y: lerp(py, to.y, path),
      z: h * 0.18 * pulled * (1 - path),
      rx: 0.05 * Math.sin(Math.PI * fly),
      ry,
      rz: 0,
      s: fly === 0 ? lerp(from.s, sPull, pulled) : lerp(sPull, to.s, path),
      dz: lerp(from.dz, to.dz, out(seg(t, S1.hover, S1.pull))),
    };
  },
};

/** Whitening of the page behind the overlay, as a function of fly progress. */
const whiten = (t: number) => 0.985 * out(seg(t, 0, 0.55));

export const choreographies: Record<string, Choreography> = {
  a: { ...slide, landAt: 1, veil: whiten },
  b: { ...tip, landAt: 1, veil: whiten },
  c: { ...record, landAt: 1, veil: whiten },
  d: pull,
};
