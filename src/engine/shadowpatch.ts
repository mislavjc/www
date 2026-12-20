import * as THREE from 'three';
import { standardOf } from './guards';
import { projection, type FujiLight } from './fujiLight';

// A record lifted off the shelf leaves its Cycles shadow behind on the wall and the board. This fills that shadow in
// on the GPU: inside the record's box, the baked lightmap is replaced by a blend of the lightmap just left and just
// right of the box (along the shelf, z), reached through the surface's own uv-per-metre from screen derivatives.
// The wall's light is smooth along the shelf, so the fill reads as the wall that was always there. Per-record amount
// fades it in as the record leaves and out as it lands, so nothing is ever recompiled.
const N = 8;
export class ShadowPatch {
  min = Array.from({ length: N }, () => new THREE.Vector3(1e3, 1e3, 1e3));
  max = Array.from({ length: N }, () => new THREE.Vector3(-1e3, -1e3, -1e3));
  private active = { value: false };
  private uK = { value: Array.from({ length: N }, () => 0) };
  constructor(
    meshes: THREE.Mesh[],
    private feather = new THREE.Vector3(0.012, 0.02, 0.03),
    fuji?: FujiLight,
  ) {
    const U = {
      uPatchMin: { value: this.min },
      uPatchMax: { value: this.max },
      uPatchK: this.uK,
      uPatchActive: this.active,
      uPatchF: { value: feather },
    };
    const mats = new Set(meshes.flatMap(standardOf));
    for (const mat of mats) {
      if (!mat.emissiveMap || mat.userData.shadowPatch || !/taupe_trowel|melamine|bk_table_tessina/.test(mat.name))
        continue;
      const slope = mat.name.startsWith('bk_table_') ? '-0.45' : '0.0';
      mat.userData.shadowPatch = true;
      const prev = mat.onBeforeCompile.bind(mat);
      mat.onBeforeCompile = (sh, r) => {
        prev?.call(mat, sh, r);
        Object.assign(sh.uniforms, U);
        if (fuji) Object.assign(sh.uniforms, fuji.uniforms);
        sh.vertexShader =
          'varying vec3 vPW;\n' +
          sh.vertexShader.replace(
            '#include <worldpos_vertex>',
            '#include <worldpos_vertex>\nvPW = (modelMatrix * vec4(transformed, 1.0)).xyz;',
          );
        sh.fragmentShader =
          (fuji ? projection : '') +
          `varying vec3 vPW; uniform bool uPatchActive; uniform vec3 uPatchMin[${N}]; uniform vec3 uPatchMax[${N}]; uniform float uPatchK[${N}]; uniform vec3 uPatchF;\n` +
          sh.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `
#ifdef USE_EMISSIVEMAP
  #include <room_light>
  ${
    fuji
      ? `if (uGap.z > 0. || !uPatchActive) {
    vec2 dx=dFdx(vEmissiveMapUv), dy=dFdy(vEmissiveMapUv);
    if (abs(vPW.y-0.74)<0.0015) bakedLight=litDesk(bakedLight,vEmissiveMapUv,dx,dy,vPW,uNight,uNightK);
  } else`
      : ''
  }
  if (uPatchActive) {
    vec3 dpx = dFdx(vPW), dpy = dFdy(vPW);
    vec2 dux = dFdx(vEmissiveMapUv), duy = dFdy(vEmissiveMapUv);
    float ga = dot(dpx, dpx), gb = dot(dpx, dpy), gc = dot(dpy, dpy), det = ga * gc - gb * gb;
    for (int i = 0; i < ${N}; i++) {
      float k = uPatchK[i];
      if (k <= 0.0) continue;
      vec3 mn = uPatchMin[i], mx = uPatchMax[i];
      vec3 f = smoothstep(mn - uPatchF, mn, vPW) * (1.0 - smoothstep(mx, mx + uPatchF, vPW));
      float w = f.x * f.y * f.z * k;
      if (w <= 0.0 || abs(det) < 1e-24) continue;
      float zl = mn.z - uPatchF.z - 0.006, zr = mx.z + uPatchF.z + 0.006;
      vec3 along = vec3(${slope}, 0.0, 1.0);
      vec3 dl = along * (zl - vPW.z), dr = along * (zr - vPW.z);
      vec2 sl = vec2(gc * dot(dpx, dl) - gb * dot(dpy, dl), ga * dot(dpy, dl) - gb * dot(dpx, dl)) / det;
      vec2 sr = vec2(gc * dot(dpx, dr) - gb * dot(dpy, dr), ga * dot(dpy, dr) - gb * dot(dpx, dr)) / det;
      vec3 cl = roomLight(vEmissiveMapUv + dux * sl.x + duy * sl.y, dux, duy);
      vec3 cr = roomLight(vEmissiveMapUv + dux * sr.x + duy * sr.y, dux, duy);
      float s = clamp((vPW.z - zl) / (zr - zl), 0.0, 1.0);
      bakedLight = mix(bakedLight, mix(cl, cr, s), w);
    }
  }
  totalEmissiveRadiance *= bakedLight;
#endif`,
          );
      };
      mat.customProgramCacheKey = () => 'shadowpatch' + slope;
      mat.needsUpdate = true;
    }
  }
  setBox(i: number, b: THREE.Box3) {
    this.min[i].copy(b.min);
    this.max[i].copy(b.max);
  }
  set(i: number, k: number) {
    this.uK.value[i] = k;
    this.active.value = this.uK.value.some((amount) => amount > 0);
  }
}
