import { options } from '../world/protocol';
import * as THREE from 'three';
import { standardOf } from './guards';
import { zagrebMs } from './zagreb';
import { finishTable, setDeskSun } from './tactile';

// Day or night by the sun over Zagreb, as the clock keeps Zagreb time: the sun's elevation from a small solar formula
// (Michalsky / Astronomical Almanac low-precision, good to ~0.1°), no API. Day above sunset (−0.833°), night below
// civil dusk (−6°), a smooth in-between across civil twilight. ?mode=day|night pins it; ?at=HH:MM sets Zagreb time.
const LAT = 45.81,
  LON = 15.98,
  R = Math.PI / 180;
function solarPosition(t: number) {
  const d = t / 86400000 - 10957.5; // days since J2000.0
  const g = (357.529 + 0.98560028 * d) * R,
    q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R,
    e = (23.439 - 0.00000036 * d) * R;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)),
    dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
  const h = (gmst * 15 + LON) * R - ra;
  const elevation = Math.asin(Math.sin(LAT * R) * Math.sin(dec) + Math.cos(LAT * R) * Math.cos(dec) * Math.cos(h)) / R;
  return { h, elevation };
}
export function sunElevation(t: number) {
  return solarPosition(t).elevation;
}
const q = new URLSearchParams(options.search);
const MODE = q.get('mode');
// ?at=HH:MM: that Zagreb wall time today
const AT = q.get('at')?.split(':').map(Number);
let lastSun = -Infinity;
export function updateDeskSun() {
  const t = now();
  if (Math.abs(t - lastSun) < 1000) return;
  lastSun = t;
  const { h, elevation } = solarPosition(t);
  setDeskSun(h, MODE === 'day' && !AT ? -1 : elevation);
}
export function now() {
  const t = Date.now();
  if (!AT) return t;
  const z = new Date(zagrebMs(t)),
    off = zagrebMs(t) - t;
  return Date.UTC(z.getUTCFullYear(), z.getUTCMonth(), z.getUTCDate(), AT[0], AT[1] ?? 0) - off;
}
// 0 day … 1 night
export function nightness(t = now()) {
  if (MODE === 'night') return 1;
  if (MODE === 'day') return 0;
  const x = THREE.MathUtils.clamp((-0.833 - sunElevation(t)) / (6 - 0.833), 0, 1);
  return x * x * (3 - 2 * x);
}

// The baked materials mix their day and night lightmaps on the GPU with one uniform. Runs after anything else that
// patches the emissive chunk (the record shadow fill), and composes with it. The mix is in log radiance: the sun is ~15x
// the lamp, so a linear mix would stay day until the very end of dusk.
export const uNight = { value: 0 };
const BLACK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
BLACK.needsUpdate = true;
const radiance = `
uniform float uNight;
uniform sampler2D uNightMap;
uniform float uNightK;
vec3 roomLight(vec2 uv, vec2 dx, vec2 dy) {
  if (uNight <= 0.0) return textureGrad(emissiveMap, uv, dx, dy).rgb;
  vec3 night = textureGrad(uNightMap, uv, dx, dy).rgb * uNightK;
  float bounce = min(night.r * emissive.r, 0.11);
  night += vec3(-0.045, 0.069, 0.092) * bounce / max(emissive.r, 0.001);
  #ifdef ROOM_RECORD
    float value = dot(night * emissive, vec3(0.213, 0.715, 0.072));
    night *= 1.0 + 0.85 / (1.0 + 14.0 * value);
  #endif
  if (uNight >= 1.0) return night;
  vec3 day = textureGrad(emissiveMap, uv, dx, dy).rgb;
  vec3 light = max(exp2(mix(log2(day + 1e-5), log2(night + 1e-5), uNight)) - 1e-5, 0.0);
  float sunset = 4.0 * uNight * (1.0 - uNight);
  vec3 tint = mix(vec3(0.86, 0.98, 1.24), vec3(1.28, 1.03, 0.8), smoothstep(0.24, 1.5, day.g * emissive.g));
  return light * mix(vec3(1.0), tint, sunset);
}
`;
export function patchDayNight(root: THREE.Object3D) {
  const mats = new Map<THREE.MeshStandardMaterial, string>();
  root.traverse((o) => {
    const a = (o.userData.lightmap_atlas ?? o.parent?.userData.lightmap_atlas) as string | undefined;
    if (!a) return;
    for (const mat of standardOf(o)) if (mat.emissiveMap && !mat.userData.dayNight) mats.set(mat, a);
  });
  const out: Record<
    string,
    { mat: THREE.MeshStandardMaterial; map: { value: THREE.Texture }; k: { value: number } }[]
  > = {};
  for (const [mat, a] of mats) {
    mat.userData.dayNight = true;
    const map = { value: BLACK as THREE.Texture },
      k = { value: 1 };
    const prev = mat.onBeforeCompile.bind(mat),
      prevKey = mat.customProgramCacheKey?.bind(mat);
    const matte =
      mat.roughness >= 0.55 && !mat.transparent && mat.color.getHex() === 0 && a !== 'table' && a !== 'x100';
    mat.onBeforeCompile = (sh, r) => {
      prev?.call(mat, sh, r);
      Object.assign(sh.uniforms, { uNight, uNightMap: map, uNightK: k });
      const sample = `vec3 bakedLight = roomLight(vEmissiveMapUv, dFdx(vEmissiveMapUv), dFdy(vEmissiveMapUv));`;
      let f = sh.fragmentShader
        .replace('void main() {', radiance + '\nvoid main() {')
        .replace('#include <emissivemap_fragment>', `${sample}\n totalEmissiveRadiance *= bakedLight;`)
        .replace('#include <room_light>', sample);
      if (matte)
        f = f.replace(
          /#include <lights_physical_fragment>[\s\S]*?#include <opaque_fragment>/,
          'vec3 outgoingLight = totalEmissiveRadiance;\n#include <opaque_fragment>',
        );
      sh.fragmentShader = a === 'records' ? '#define ROOM_RECORD\n' + f : f;
      if (a === 'table') finishTable(sh);
    };
    const key = (prevKey?.() ?? '') + (matte ? '|matte' : '|daynight') + (a === 'records' ? '|record' : '');
    mat.customProgramCacheKey = () => key + (a === 'table' ? '|sun' : '');
    mat.needsUpdate = true;
    (out[a] ??= []).push({ mat, map, k });
  }
  return out;
}
