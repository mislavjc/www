import * as THREE from 'three';
import { isMesh, standardOf } from './guards';
import type { Records } from './records';
import { ROOM } from './baked';

// A pulled record holds its cover's true colours, day or night: the sleeve is lit by the room on the shelf, and as it
// comes out its front face crossfades to the source art (records.glb / WWW-6's canonical covers), drawn after tone
// mapping so the pixels are the cover's own. Only the room around it goes dark at night.
const VERT = 'attribute vec2 coverUv; attribute float coverFront; varying vec2 vCoverUv; varying float vCoverFront;\n';
export function coverKey(records: Records, invalidate: () => void) {
  // decoded as is and never flipped on upload: the uv below already reads the art top-down
  const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'none' });
  const keys: { pull: { value: number }; map: { value: THREE.Texture | null }; i: number; e: number }[] = [];
  const g2 = new THREE.Matrix4(),
    m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    n = new THREE.Vector3(),
    nm = new THREE.Matrix3();
  for (const r of records.recs) {
    const pull = { value: 0 },
      map = { value: null as THREE.Texture | null };
    r.group.updateMatrixWorld(true);
    g2.copy(r.group.matrixWorld).invert();
    r.group.traverse((o) => {
      if (!isMesh(o) || !/sleeve/.test(o.name)) return;
      const mesh = o,
        mats = standardOf(o);
      const ci = mats.findIndex((x) => /cover/.test(x.name));
      if (ci < 0) return;
      // the cover's own square in the record's frame: front +Z, up +Y (UPRIGHT turns +Z toward the viewer)
      m.multiplyMatrices(g2, mesh.matrixWorld);
      nm.getNormalMatrix(m);
      const pos = mesh.geometry.getAttribute('position'),
        nor = mesh.geometry.getAttribute('normal');
      const box = new THREE.Box3();
      for (let k = 0; k < pos.count; k++) box.expandByPoint(p.fromBufferAttribute(pos, k).applyMatrix4(m));
      const uv = new Float32Array(pos.count * 2),
        front = new Float32Array(pos.count);
      for (let k = 0; k < pos.count; k++) {
        p.fromBufferAttribute(pos, k).applyMatrix4(m);
        n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
        uv[k * 2] = (p.x - box.min.x) / (box.max.x - box.min.x);
        const t = (box.max.y - p.y) / (box.max.y - box.min.y);
        uv[k * 2 + 1] = t;
        front[k] = n.z > 0.7 ? 1 : 0;
      }
      mesh.geometry.setAttribute('coverUv', new THREE.BufferAttribute(uv, 2));
      mesh.geometry.setAttribute('coverFront', new THREE.BufferAttribute(front, 1));
      // its own material, so each record has its own pull
      const orig = mats[ci],
        prev = orig.onBeforeCompile.bind(orig),
        prevKey = orig.customProgramCacheKey?.bind(orig);
      const mat = orig.clone();
      mats[ci] = mat;
      mesh.material = Array.isArray(mesh.material) ? mats : mat;
      mat.onBeforeCompile = (sh, rr) => {
        prev?.call(mat, sh, rr);
        Object.assign(sh.uniforms, { uPull: pull, uCover: map });
        sh.vertexShader =
          VERT +
          sh.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n  vCoverUv = coverUv; vCoverFront = coverFront;',
          );
        sh.fragmentShader =
          'uniform float uPull; uniform sampler2D uCover; varying vec2 vCoverUv; varying float vCoverFront;\n' +
          sh.fragmentShader.replace(
            '#include <tonemapping_fragment>',
            '#include <tonemapping_fragment>\n  if (uPull > 0.0 && vCoverFront > 0.5) { gl_FragColor.rgb = mix(gl_FragColor.rgb, texture2D(uCover, vCoverUv).rgb * mix(1.0, 0.93, vCoverUv.y), uPull); gl_FragColor.a = 1.0 + uPull; }',
          );
      };
      const key = (prevKey?.() ?? '') + '|cover';
      mat.customProgramCacheKey = () => key;
      mat.needsUpdate = true;
    });
    keys.push({ pull, map, i: r.i, e: 0 });
  }
  const apply = (k: (typeof keys)[number]) => {
    k.pull.value = k.map.value ? THREE.MathUtils.smoothstep(k.e, 0.35, 0.95) : 0;
  };
  let loading: Promise<void> | null = null;
  const load = () =>
    (loading ??= Promise.all(
      keys.map(async (k) => {
        const bmp = await loader.loadAsync(`${ROOM}covers/${k.i}.webp`).catch(() => null);
        if (!bmp) return;
        const t = new THREE.Texture(bmp);
        t.flipY = false;
        t.needsUpdate = true;
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        k.map.value = t;
        apply(k);
        if (k.e > 0) invalidate();
      }),
    ).then(() => {}));
  (globalThis as unknown as { __covers?: () => boolean }).__covers = () => keys.every((k) => k.map.value);
  return {
    load,
    // called per frame with each record's pull (0 home … 1 out)
    set(i: number, e: number) {
      const k = keys.find((x) => x.i === i);
      if (!k) return;
      k.e = e;
      apply(k);
      if (e > 0 && !k.map.value) void load();
    },
  };
}
