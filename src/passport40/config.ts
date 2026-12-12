// World: WWW-6 one-wall room, three.js coords in metres. Desk top y = 0. The desk is round 12's (only the monitor on
// it): tools/plate_r12.py rectifies WWW-6's round-12 desk-down plate onto it, with SPOT at their passport spot.
export const EDGE_Z = 0.43; // the round-12 desk's front edge (plate_r12 --debug top-down)
export const BASE = '/passport3d/';
// WWW-6 desk-down grade (renders/WWW-6/round11/desk-down/camera.json "exposure"): rgb *= WB * GAIN, shoulder from KNEE
export const GAIN = 15.6;
export const KNEE = 0.38,
  SHOULDER = 0.55;
export const SPOT = { x: 0.31, z: 0.175 }; // WWW-6's round-12 passport spot, in front of the monitor's foot
export const REST_YAW = 0.15; // the closed passport lies a little askew
// WWW-6's round-12 probe, 3 cm above the passport spot (renders/WWW-6/round12/final2/desk-down/landscape), turned
// into this scene's frame by gen/probe_r12.py. The room is lit by the window wall on the left (scene -x) and the
// GRAU Fire lamp at 1700 K, which warms everything (cosine-weighted desk irradiance r:g:b = 1 : 0.81 : 0.67).
// PROBE_SCALE: a strict match to the plate (a desk of albedo 0.45, Egger F221 cream, under the probe renders the
// plate's own sRGB 115/98/82 at the passport spot) is 0.0288. The implied albedo ratio 1.13 : 1 : 0.77 is cream, so
// the probe and the plate agree on the colour of the light. At that level white paper renders a dingy grey (sRGB ~130),
// because the plate is graded 1.3 EV down; 0.065 lifts the book about 1.2 EV so the pages read as white paper in a
// warm room (~190) while the desk plate itself is untouched.
export const PROBE_SCALE = 0.065;
// the key is the probe's brightest lobe above the desk: the window, 19 deg up on the left. It carries ~12% of the
// desk's light, so the book's shadow is soft and faint, falling to the right; the rest stays in the environment.
export const KEY = {
  dir: [-0.89, 0.33, 0.31] as const,
  color: '#fffaf2',
  strength: ((0.12 * 1.9) / 0.33) * PROBE_SCALE,
  share: 0.18,
  radius: 14,
};
export const ENV_INTENSITY = 0.88 * PROBE_SCALE;
export const PLATES = {
  hi: { cx: 0.35, cz: 0.09, w: 0.64, h: 0.54 },
  wide: { cx: 0.22, cz: 0.0, w: 1.45, h: 0.9 },
};
// tilt-down start: WWW-6's desk-down camera exactly (camera.json), so the first frame is their still
export const TILT_FROM = { pos: [0.18, 0.46, 0.62] as const, look: [0.22, 0, 0.2] as const, fov: 34.70805 };
export const TILT_FROM_M = TILT_FROM;
export const PAGE_LIFT = [2.0, 2.07, 2.04] as const; // see materials.ts PAPER
