import * as THREE from 'three';
import { zagrebMs } from './wallclock';

// Day or night by the sun over Zagreb, as the clock keeps Zagreb time: the sun's elevation from a small solar formula
// (Michalsky / Astronomical Almanac low-precision, good to ~0.1°), no API. Day above sunset (−0.833°), night below
// civil dusk (−6°), a smooth in-between across civil twilight. ?mode=day|night pins it; ?at=HH:MM sets Zagreb time.
const LAT = 45.81,
  LON = 15.98,
  R = Math.PI / 180;
export function sunElevation(t: number) {
  const d = t / 86400000 - 10957.5; // days since J2000.0
  const g = (357.529 + 0.98560028 * d) * R,
    q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R,
    e = (23.439 - 0.00000036 * d) * R;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)),
    dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
  const h = (gmst * 15 + LON) * R - ra;
  return Math.asin(Math.sin(LAT * R) * Math.sin(dec) + Math.cos(LAT * R) * Math.cos(dec) * Math.cos(h)) / R;
}
const q = new URLSearchParams(location.search);
const MODE = q.get('mode');
// ?at=HH:MM: that Zagreb wall time today
const AT = q.get('at')?.split(':').map(Number);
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
export function patchDayNight(root: THREE.Object3D) {
  const mats = new Map<THREE.MeshStandardMaterial, string>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    const a = (o.userData.lightmap_atlas ?? o.parent?.userData.lightmap_atlas) as string | undefined;
    if (!m.isMesh || !a) return;
    for (const mat of [m.material].flat() as THREE.MeshStandardMaterial[])
      if (mat.emissiveMap && !mat.userData.dayNight) mats.set(mat, a);
  });
  const out: Record<
    string,
    { mat: THREE.MeshStandardMaterial; map: { value: THREE.Texture }; k: { value: number } }[]
  > = {};
  for (const [mat, a] of mats) {
    mat.userData.dayNight = true;
    const map = { value: BLACK as THREE.Texture },
      k = { value: 1 };
    const prev = mat.onBeforeCompile,
      prevKey = mat.customProgramCacheKey?.bind(mat);
    mat.onBeforeCompile = (sh, r) => {
      prev?.call(mat, sh, r);
      Object.assign(sh.uniforms, { uNight, uNightMap: map, uNightK: k });
      let f = sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#ifdef USE_EMISSIVEMAP\n  vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );\n  totalEmissiveRadiance *= emissiveColor.rgb;\n#endif',
      );
      f = f.replace(
        'totalEmissiveRadiance *= emissiveColor.rgb;',
        'totalEmissiveRadiance *= uNight <= 0.0 ? emissiveColor.rgb : uNight >= 1.0 ? texture2D(uNightMap, vEmissiveMapUv).rgb * uNightK : exp(mix(log(emissiveColor.rgb + 1e-3), log(texture2D(uNightMap, vEmissiveMapUv).rgb * uNightK + 1e-3), uNight));',
      );
      sh.fragmentShader = 'uniform float uNight; uniform sampler2D uNightMap; uniform float uNightK;\n' + f;
    };
    const key = (prevKey?.() ?? '') + '|daynight';
    mat.customProgramCacheKey = () => key;
    mat.needsUpdate = true;
    (out[a] ??= []).push({ mat, map, k });
  }
  return out;
}
