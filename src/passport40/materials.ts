import * as THREE from 'three';
import { pageLoader } from './ktx2';
import { BASE } from './config';
import { H, PIVOT_Y, W } from './book';
import { STAMP_PAGE_HEIGHT, STAMP_PAGE_WIDTH, stampMarks } from './stamps';
import { supportsStamp } from '../photos';

// images decode off the main thread (createImageBitmap), so the cover and desk landing never stall a frame
const loader = new THREE.ImageBitmapLoader().setOptions({
  imageOrientation: 'flipY',
  premultiplyAlpha: 'none',
  colorSpaceConversion: 'none',
});
// page art is KTX2 (Basis ETC1S): transcoded in a worker straight to the GPU's compressed format, so a page that
// arrives mid-flip costs no image decode and a ~1/8 upload. The transcoder only loads when the passport first opens.
const cache = new Map<string, Promise<THREE.Texture>>();
// every image ships as AVIF with a WebP fallback; one 1x1 decode decides which
const avif = fetch(
  'data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAAA+gABAAAAAAAAAB0AAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABhdjAxAAAAAA5waXRtAAAAAAABAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAlbWRhdBIACgc4AAaQENBpMhAZQmMEwAA0AACQQMkcYIpq',
)
  .then((r) => r.blob())
  .then((blob) => createImageBitmap(blob))
  .then((image) => {
    const ok = image.width === 1;
    image.close();
    return ok;
  })
  .catch(() => false);
export function tex(url: string, srgb = true, repeat = false) {
  let p = cache.get(url);
  if (!p) {
    p = avif
      .then((ok) =>
        ok
          ? loader.loadAsync(BASE + url.replace(/\.webp$/, '.avif')).catch(() => loader.loadAsync(BASE + url))
          : loader.loadAsync(BASE + url),
      )
      .then((bmp) => {
        const t = new THREE.Texture(bmp);
        t.flipY = false;
        t.needsUpdate = true;
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = 8;
        if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return t;
      });
    cache.set(url, p);
  }
  return p;
}

// silver is the real one (Mislav, 9 Dec): black leatherette with silver foil, as on the original Paper cover (BK3-2).
// gold keeps the earlier navy-and-gold study; black is an alias of silver.
export type Finish = 'gold' | 'silver' | 'black';
export interface Mats {
  coverOut: THREE.MeshPhysicalMaterial;
  coverIn: THREE.MeshStandardMaterial;
  backOut: THREE.MeshPhysicalMaterial;
  coverEdge: THREE.MeshStandardMaterial;
  pageEdge: THREE.MeshStandardMaterial;
  page: (id: string, side: 'r' | 'l') => THREE.MeshStandardMaterial;
  highlights: Map<string, THREE.Vector4>;
}

const NAVY = new THREE.Color('#101A2C'),
  BLACK = new THREE.Color('#121114');
const px = (r: number, g: number, b: number, srgb: boolean) => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
};
// every page material always has a map and a normal map (placeholders until the art lands), so swapping the art in
// or out never changes the shader: no recompiles mid-flip
const BLANK = px(255, 255, 255, true),
  FLAT = px(128, 128, 255, false);
// paper sits ~0.7 EV above the book's exposure (PAGE_LIFT, linear per channel) so it reads as warm off-white under
// the room's afternoon light, as bright as the round-7 pages; the cover keeps the book's exposure
import { PAGE_LIFT } from './config';
const PAPER = new THREE.Color('#E9E6DE').multiply(
  new THREE.Color().setRGB(PAGE_LIFT[0], PAGE_LIFT[1], PAGE_LIFT[2], THREE.LinearSRGBColorSpace),
);
const PAGE_LEAF: Record<string, number> = { ic: 0, ib: 8 };
for (let i = 1; i <= 14; i++) PAGE_LEAF['p' + i] = Math.ceil(i / 2);
function coverArt(finish: Finish, mobile: boolean) {
  const m = mobile ? '@m' : '';
  return Promise.all([
    tex(`cover_${finish === 'gold' ? 'gold' : 'silver'}${m}.webp`),
    tex(`cover_n${m}.webp`, false),
    tex(`cover_orm${m}.webp`, false),
  ]);
}
export function prepareCover(mobile: boolean) {
  void coverArt('silver', mobile).catch(() => {});
  void tex('paper_n.webp', false, true).catch(() => {});
}
// spans: where each leaf stands (its middle and free edge in book space), for the shadow it drops on the next page
export function makeMats(finish: Finish, mobile: boolean, spans: THREE.Vector4[], onLoad: () => void): Mats {
  const highlights = new Map<string, THREE.Vector4>();
  const silver = finish !== 'gold';
  const base = silver ? BLACK : NAVY;
  const sheen = new THREE.Color(silver ? '#5d5c62' : '#5a6a88');
  const coverOut = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 1,
    metalness: 1,
    sheen: silver ? 0.08 : 0.14,
    sheenRoughness: 0.45,
    sheenColor: sheen,
  });
  // foil: a stretched, brushed highlight so it reads as metal at every angle; silver foil is a mirror, so it is
  // the room it reflects that makes it read as silver, not a grey albedo
  coverOut.anisotropy = 0.4;
  coverOut.anisotropyRotation = 0.3;
  coverOut.envMapIntensity = silver ? 3.2 : 2.2;
  void coverArt(finish, mobile).then(([a, n, orm]) => {
    coverOut.map = a;
    coverOut.normalMap = n;
    coverOut.roughnessMap = orm;
    coverOut.metalnessMap = orm;
    coverOut.aoMap = orm;
    coverOut.aoMapIntensity = 1;
    coverOut.needsUpdate = true;
    onLoad();
  }, onLoad);
  const backOut = new THREE.MeshPhysicalMaterial({
    color: base,
    roughness: 0.6,
    metalness: 0,
    sheen: silver ? 0.08 : 0.14,
    sheenRoughness: 0.45,
    sheenColor: sheen,
  }); // the back is face down on the desk: no art
  const coverEdge = new THREE.MeshStandardMaterial({ color: silver ? '#19181b' : '#232b3d', roughness: 0.74 }); // the board edge is where the coating wears first
  const pageEdge = new THREE.MeshStandardMaterial({ color: PAPER.clone().multiplyScalar(0.98), roughness: 0.95 });
  // paper grain for every page, loaded with the cover (46 KB): the material never changes once built
  const grain = tex('paper_n.webp', false, true).then(
    (n) => {
      const nn = n.clone();
      nn.repeat.set(3.4, 4.85);
      nn.needsUpdate = true;
      return nn;
    },
    () => FLAT,
  );
  const pages = new Map<string, THREE.MeshStandardMaterial>();
  const page = (id: string, side: 'r' | 'l') => {
    const key = id + side;
    let mat = pages.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: PAPER,
        roughness: 0.9,
        metalness: 0,
        side: THREE.FrontSide,
        map: BLANK,
        normalMap: FLAT,
      });
      const flip = side === 'l';
      const over = spans[PAGE_LEAF[id] + (flip ? 1 : -1)];
      const highlight = new THREE.Vector4(0, 0, 0, 0);
      const marks = stampMarks(id, supportsStamp);
      const centers = new Float32Array(12);
      centers.set(marks.flat());
      highlights.set(id, highlight);
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uStamp = { value: highlight };
        sh.uniforms.uCenters = { value: centers };
        sh.uniforms.uCount = { value: marks.length };
        sh.uniforms.uOver = { value: over };
        sh.vertexShader =
          'varying vec3 vBook; varying vec3 vBookNormal;\n' +
          sh.vertexShader.replace(
            '#include <project_vertex>',
            'vBook = transformed; vBookNormal = objectNormal;\n#include <project_vertex>',
          );
        sh.fragmentShader =
          'uniform vec4 uStamp; uniform vec2 uCenters[6]; uniform int uCount; uniform vec4 uOver; varying vec3 vBook; varying vec3 vBookNormal;\n' +
          sh.fragmentShader.replace(
            '#include <alphamap_fragment>',
            `#include <alphamap_fragment>
          #ifdef USE_MAP
            vec2 page = vec2(vMapUv.x, 1.0 - vMapUv.y) * vec2(${STAMP_PAGE_WIDTH}.0, ${STAMP_PAGE_HEIGHT}.0);
            for (int i = 0; i < uCount; i++) {
              vec2 p = page - uCenters[i];
              float r = length(p);
              if (r < 16.0) {
                vec2 q = abs(p);
                bool body = q.x < 9.5 && q.y < 6.5 || q.x < 4.5 && p.y < -6.0 && p.y > -9.0;
                bool ink = body && (r > 5.0 || r < 3.0);
                diffuseColor.rgb = mix(ink ? vec3(0.01,0.04,0.12) : vec3(1.0), diffuseColor.rgb, smoothstep(14.0,16.0,r));
              }
            }
            if (uStamp.x > 0.0) {
              vec2 d = page - uStamp.xy;
              vec2 local = mat2(uStamp.z, -uStamp.w, uStamp.w, uStamp.z) * d;
              vec2 edge = abs(local) - vec2(59.0, 71.0);
              float lift = 1.0 - smoothstep(-3.0, 1.0, max(edge.x, edge.y));
              diffuseColor.rgb *= 1.0 + 0.35 * lift;
            }
            // the window is up and to the left. The paper's angle to it is the bent leaf's own, in book space, so the
            // shading carries through a turn and lands on the resting value. A leaf raised to the window already takes
            // more, and bluer, light from the probe: it is held back to stay cream
            vec3 n = normalize(vBookNormal);
            float gu = ${flip ? '1.0 - vMapUv.x' : 'vMapUv.x'};
            float light = 0.85 - 0.14 * vBook.x / ${W} - 0.12 * vBook.z / ${H};
            light += 0.35 * min(dot(n, vec3(-0.62, 0.68, -0.39)) - 0.68, 0.0);
            vec3 raised = 1.0 - max(-n.x, 0.0) * vec3(0.14, 0.21, 0.32);
            light *= 1.0 - 0.45 * exp(-gu * 41.0) - 0.19 * exp(-gu * 7.0);
            light += ${flip ? '-0.07' : '0.09'} * (1.0 - exp(-gu * 30.0)) * exp(-25.0 * (gu - 0.17) * (gu - 0.17)) * max(n.y, 0.0);
            // the next leaf over this face blocks part of the room (2D, cosine weighted): a soft shadow that sweeps
            // across as it falls and sharpens as it lands. At rest it lies on the other stack and blocks nothing
            mat2 face = mat2(n.y, n.x, -n.x, n.y);
            vec2 A = face * (vec2(0.0, ${PIVOT_Y.toFixed(5)}) - vBook.xy), B = face * (uOver.xy - vBook.xy), C = face * (uOver.zw - vBook.xy);
            float ta = atan(A.x, max(A.y, 2e-4)), tb = atan(B.x, max(B.y, 2e-4)), tc = atan(C.x, max(C.y, 2e-4));
            float occ = 0.5 * (sin(max(ta, max(tb, tc))) - sin(min(ta, min(tb, tc))));
            diffuseColor.rgb *= raised * light * (1.0 - 0.72 * occ);
          #endif`,
          );
      };
      mat.customProgramCacheKey = () => 'page' + side;
      mat.normalScale.set(0.55, 0.55);
      const mm = mat;
      void grain.then((n) => {
        mm.normalMap = n;
      });
      pages.set(key, mat);
    }
    return mat;
  };
  return { coverOut, coverIn: page('ic', 'l'), backOut, coverEdge, pageEdge, page, highlights };
}

// page artwork: compressed, fetched nearest-first and kept for return visits
const art = new Map<string, Promise<THREE.Texture>>();
export function pageArt(id: string, mobile: boolean, gl: THREE.WebGLRenderer) {
  const file = `pages/${id}${mobile ? '@m' : ''}.ktx2`;
  let p = art.get(file);
  if (!p) {
    const ktx = pageLoader(gl);
    void ktx.init().catch(() => {});
    p = ktx.loadAsync(BASE + file).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      gl.initTexture(t); // upload now, while the book is idle, not on the frame that first shows it
      return t;
    });
    art.set(file, p);
  }
  return p;
}
export function setPageArt(mat: THREE.MeshStandardMaterial, t: THREE.Texture) {
  if (mat.map !== t) mat.map = t;
}
