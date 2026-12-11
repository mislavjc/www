// Photo binder: dimensions (metres), timings and where it sits. Binder space: ring centres on the z axis, sleeves on
// the right stack run to +x, the head of the pages is -z, the table top is y = 0.
import { TB } from './leaf';
export const BASE = '/binder3d/';
export const A = 0.014; // ring axis -> spine edge of the back board
export const SW = 0.024; // spine width (the closed binder's height)
export const WC = 0.198,
  HC = 0.229; // boards: a 176 x 215 sleeve plus a 7 mm square
export const BOARD = TB;
export const RING_Z = [-0.07, 0, 0.07]; // three O-rings, matching the punched holes (gen/pages.mjs)
export const CLOSED_CX = -A + WC / 2; // closed footprint centre (x) in binder space
// the print pulled out of its sleeve: a critically damped spring like WWW-44's record pull (about 0.6 s, no bounce)
export const LIFT_W = (2 * Math.PI) / 0.62;
export const DIM = 0.4; // the desk dims by 40% behind a lifted print, as behind a pulled record

// --- the standalone harness (src/main.ts): WWW-40's round-12 desk plate, probe and grade -----------------------
// WWW-6 desk-down grade (renders/WWW-6/round11/desk-down/camera.json "exposure"): rgb *= WB * GAIN, shoulder from KNEE
export const GAIN = 15.6,
  KNEE = 0.38,
  SHOULDER = 0.55;
export const EDGE_Z = 0.43;
// spot_photos in this plate's frame. The room (handoffs/realtime-room room.glb) has spot_passport at (-0.74, -1.8) and
// spot_photos at (-0.66, -2.1) (x, z); the room camera looks down +x with +z to its right, this plate's camera looks
// down -z with +x to its right, and WWW-40's passport SPOT (0.31, 0.175) is spot_passport. So spot_photos is 0.30 m
// left of it and 0.08 m further back: (0.01, 0.095), on the bare desk left of the monitor foot, in the window light.
export const SPOT = { x: 0.01, z: 0.095 };
export const REST_YAW = -0.07;
// WWW-6's round-12 probe and key (see WWW-40 passport3d/config.ts for the derivation)
export const PROBE_SCALE = 0.065;
export const KEY = {
  dir: [-0.89, 0.33, 0.31] as const,
  color: '#fffaf2',
  strength: ((0.12 * 1.9) / 0.33) * PROBE_SCALE,
};
export const ENV_INTENSITY = 0.88 * PROBE_SCALE;
export const PLATES = { hi: { cx: 0.35, cz: 0.09, w: 0.64, h: 0.54 }, wide: { cx: 0.22, cz: 0.0, w: 1.45, h: 0.9 } };
// in WWW-44's room: put Binder.group on spot_photos, turned like the passport (+x pages, -z head, read from the chair)
export const ROOM = { position: [-0.66, 0.7405, -2.1] as const, rotationY: -Math.PI / 2 + 0.1 };
