import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { BASE } from './config';

// images decode off the main thread (createImageBitmap), so nothing that lands stalls a frame
const loader = new THREE.ImageBitmapLoader().setOptions({
  imageOrientation: 'flipY',
  premultiplyAlpha: 'none',
  colorSpaceConversion: 'none',
});
const cache = new Map<string, Promise<THREE.Texture>>();
export function tex(url: string, srgb = true, repeat = false) {
  let p = cache.get(url);
  if (!p) {
    p = loader.loadAsync(url.startsWith('/') ? url : BASE + url).then((bmp) => {
      const t = new THREE.Texture(bmp as ImageBitmap);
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
const px = (r: number, g: number, b: number, srgb: boolean) => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
};
// placeholders: every material is built with every map slot it will ever have, so art landing never recompiles
const CARD = px(29, 28, 26, true),
  FLAT = px(128, 128, 255, false);

export interface Mats {
  cloth: THREE.MeshStandardMaterial;
  clothIn: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  sleeveEdge: THREE.MeshStandardMaterial;
  labelOut: THREE.MeshStandardMaterial;
  labelIn: THREE.MeshStandardMaterial;
  face: (id: string) => THREE.MeshStandardMaterial;
  blank: THREE.MeshStandardMaterial;
}

// SLEEVE_LIFT: the sleeves' albedo is lifted like WWW-40's PAGE_LIFT, so the prints' white borders read as white paper
// under the plate-matched probe (which is graded 1.3 EV down)
export const SLEEVE_LIFT = 1.9;
export function makeMats(mobile: boolean, onCover: () => void): Mats {
  const m = mobile ? '@m' : '';
  // black book cloth: a plain weave, the threads in the normal map, matte with a faint sheen along the weave
  const cloth = new THREE.MeshStandardMaterial({
    color: '#7a7a7a',
    map: CARD,
    normalMap: FLAT,
    roughness: 0.82,
    metalness: 0,
  });
  cloth.normalScale.set(0.55, 0.55);
  const clothIn = cloth.clone();
  let n = 0;
  const one = () => {
    if (++n === 2) onCover();
  };
  Promise.all([tex('cloth.webp', true, true), tex('cloth_n.webp', false, true)]).then(([a, nn]) => {
    for (const mat of [cloth, clothIn]) {
      const ra = a.clone(),
        rn = nn.clone();
      ra.repeat.set(6.4, 6.4);
      rn.repeat.set(6.4, 6.4);
      ra.needsUpdate = rn.needsUpdate = true;
      mat.map = ra;
      mat.normalMap = rn;
    }
    one();
  });
  const metal = new THREE.MeshStandardMaterial({ color: '#d9d6d0', metalness: 1, roughness: 0.28 });
  const sleeveEdge = new THREE.MeshStandardMaterial({ color: '#2a2927', roughness: 0.3 });
  const labelOut = new THREE.MeshStandardMaterial({ map: px(237, 232, 220, true), roughness: 0.9 });
  const labelIn = labelOut.clone();
  tex('label_out.webp').then((t) => {
    labelOut.map = t;
    one();
  });
  tex('label_in.webp').then((t) => {
    labelIn.map = t;
  });
  // a sleeve face: the card and print under clear PVC. Low roughness and a soft film ripple give the plastic its
  // sheen off the probe's window lobe; the art (KTX2) is swapped into `map` when it lands.
  const film = tex('film_n.webp', false, true);
  const faces = new Map<string, THREE.MeshStandardMaterial>();
  const face = (id: string) => {
    let mat = faces.get(id);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        map: CARD,
        normalMap: FLAT,
        roughness: 0.26,
        metalness: 0,
        color: new THREE.Color(SLEEVE_LIFT, SLEEVE_LIFT, SLEEVE_LIFT * 0.985),
      });
      mat.normalScale.set(0.06, 0.06);
      mat.customProgramCacheKey = () => 'sleeve';
      const mm = mat;
      film.then((t) => {
        const r = t.clone();
        r.repeat.set(1.4, 1.7);
        r.needsUpdate = true;
        mm.normalMap = r;
      });
      faces.set(id, mat);
    }
    return mat;
  };
  return { cloth, clothIn, metal, sleeveEdge, labelOut, labelIn, face, blank: face('blank') };
}

// sleeve art: KTX2 (Basis ETC1S), fetched on intent nearest-first and kept, uploaded while the binder is idle
let ktx2: KTX2Loader | null = null;
const art = new Map<string, Promise<THREE.Texture>>();
export function faceArt(id: string, mobile: boolean, gl: THREE.WebGLRenderer) {
  let p = art.get(id);
  if (!p) {
    if (!ktx2) {
      ktx2 = new KTX2Loader().setTranscoderPath('/passport3d/basis/').setWorkerLimit(2);
      ktx2.detectSupport(gl);
    }
    p = ktx2.loadAsync(BASE + `pages/${id}${mobile ? '@m' : ''}.ktx2`).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      return t; // the binder uploads it (Binder.drainUploads): one per frame, never mid-turn unless it's on screen
    });
    art.set(id, p);
  }
  return p;
}
