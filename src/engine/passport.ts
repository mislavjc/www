import * as THREE from 'three';
import { clock } from './clock';

// Croatian passport, ID-3 (88 x 125 mm). Book space: spine along z at x = 0, pages to +x when closed, y up.
const PW = 0.088,
  PH = 0.125,
  TC = 0.0009,
  TL = 0.00028,
  N = 6;
const LEAVES: [string, string][] = [
  ['cover', 'ic'],
  ['p1', 'p2'],
  ['p3', 'p4'],
  ['p5', 'p6'],
  ['p7', 'p8'],
  ['p9', 'p10'],
  ['p11', 'p12'],
];
export const SPREADS = LEAVES.length; // 0 = closed .. 7 = last spread

// one sheet hinged at the spine, bent along its width while it turns: the angle grows linearly from the spine
// (phi(u) = theta - c*u), which integrates to a closed-form arc, so the vertex shader stays a handful of trig calls
const BEND = /* glsl */ `
uniform float uTheta; uniform float uC; uniform float uY0; uniform float uY1;
vec3 bendP(vec3 p, out vec3 n) {
  float u = p.x; float ph = uTheta - uC * u;
  float x, y;
  if (abs(uC) < 1e-4) { x = u * cos(uTheta); y = u * sin(uTheta); }
  else { x = (sin(uTheta) - sin(ph)) / uC; y = (cos(ph) - cos(uTheta)) / uC; }
  n = vec3(-sin(ph), cos(ph), 0.0);
  float k = uTheta / 3.14159265;
  return vec3(x, y + mix(uY0, uY1, k), p.z);
}`;
function bent<T extends THREE.Material>(m: T, U: Record<string, THREE.IUniform>): T {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader =
      BEND +
      '\n' +
      sh.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal; vec3 bp = bendP(position, objectNormal);')
        .replace('#include <begin_vertex>', 'vec3 transformed = bp;');
  };
  m.customProgramCacheKey = () => 'bend';
  return m;
}
function bentDepth(U: Record<string, THREE.IUniform>) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader =
      BEND +
      '\n' +
      sh.vertexShader.replace('#include <begin_vertex>', 'vec3 nn; vec3 transformed = bendP(position, nn);');
  };
  m.customProgramCacheKey = () => 'bend-depth';
  return m;
}

interface Leaf {
  U: Record<string, THREE.IUniform>;
  theta: number;
  from: number;
  to: number;
  t0: number;
  dur: number;
  stiff: number;
  front: THREE.MeshStandardMaterial;
  back: THREE.MeshStandardMaterial;
  names: [string, string];
}

export class Passport {
  group = new THREE.Group();
  book = new THREE.Group();
  leaves: Leaf[] = [];
  spread = 0;
  private shift = { from: -PW / 2, to: -PW / 2, t0: 0 };
  private loader = new THREE.TextureLoader();
  private pagesLoaded = false;
  private blockR: THREE.Mesh;
  private blockL: THREE.Mesh;
  constructor(private maxAniso: number) {
    this.group.name = 'passport';
    this.group.add(this.book);
    this.book.position.x = -PW / 2;
    const geo = new THREE.PlaneGeometry(PW, PH, 24, 1);
    geo.rotateX(-Math.PI / 2);
    geo.translate(PW / 2, 0, 0); // lies in xz, normal +y, u along +x from the spine
    const paper = new THREE.Color('#f4efe4');
    LEAVES.forEach((names, i) => {
      const cover = i === 0;
      const U = {
        uTheta: { value: 0 },
        uC: { value: 0 },
        uY0: { value: TC + (N - i) * TL + (cover ? TC : 0) },
        uY1: { value: TC + i * TL },
      };
      const front = bent(
        new THREE.MeshStandardMaterial({
          color: cover ? '#ffffff' : paper,
          roughness: cover ? 0.55 : 0.85,
          side: THREE.FrontSide,
          envMapIntensity: 2.2,
        }),
        U,
      );
      const back = bent(
        new THREE.MeshStandardMaterial({
          color: cover ? '#d8d2c6' : paper,
          roughness: 0.85,
          side: THREE.BackSide,
          envMapIntensity: 2.2,
        }),
        U,
      );
      const mf = new THREE.Mesh(geo, front),
        mb = new THREE.Mesh(geo, back);
      for (const m of [mf, mb]) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.customDepthMaterial = bentDepth(U);
        m.frustumCulled = false;
        this.book.add(m);
      }
      this.leaves.push({ U, theta: 0, from: 0, to: 0, t0: 0, dur: 1, stiff: cover ? 0.25 : 1, front, back, names });
    });
    // back cover (static) and the two page blocks' fore-edges
    const backCover = new THREE.Mesh(
      new THREE.BoxGeometry(PW, TC, PH),
      new THREE.MeshStandardMaterial({ color: '#16202e', roughness: 0.6 }),
    );
    backCover.position.set(PW / 2, TC / 2, 0);
    backCover.castShadow = backCover.receiveShadow = true;
    this.book.add(backCover);
    const edge = new THREE.MeshStandardMaterial({ color: '#efe8da', roughness: 0.9 });
    this.blockR = new THREE.Mesh(new THREE.BoxGeometry(PW - 0.001, 1, PH - 0.001), edge);
    this.blockL = new THREE.Mesh(new THREE.BoxGeometry(PW - 0.001, 1, PH - 0.001), edge);
    for (const b of [this.blockR, this.blockL]) {
      b.castShadow = true;
      b.receiveShadow = true;
      this.book.add(b);
    }
    this.loadTex('cover_gold', (t) => {
      this.leaves[0].front.map = t;
      this.leaves[0].front.needsUpdate = true;
    });
    this.layoutBlocks();
  }
  private loadTex(name: string, cb: (t: THREE.Texture) => void, mirror = false) {
    this.loader.load('/assets/pp/' + name + '.webp', (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = this.maxAniso;
      // three uploads these as ImageBitmaps (flipY is ignored), so turn v around here: page tops point away from the desk camera
      t.repeat.y = -1;
      t.offset.y = 1;
      t.wrapT = THREE.RepeatWrapping;
      // plane uvs: u along +x (away from spine), v=1 at -z (top of the page as seen from the desk-down camera)
      if (mirror) {
        t.wrapS = THREE.RepeatWrapping;
        t.repeat.x = -1;
        t.offset.x = 1;
      }
      cb(t);
    });
  }
  loadPages() {
    if (this.pagesLoaded) return;
    this.pagesLoaded = true;
    this.leaves.forEach((l, i) => {
      if (i > 0)
        this.loadTex(l.names[0], (t) => {
          l.front.map = t;
          l.front.color.set('#fff');
          l.front.needsUpdate = true;
        });
      if (l.names[1])
        this.loadTex(
          l.names[1],
          (t) => {
            l.back.map = t;
            l.back.color.set('#fff');
            l.back.needsUpdate = true;
          },
          true,
        );
    });
  }
  // spread s: leaves [0, s) lie on the left
  go(s: number) {
    s = THREE.MathUtils.clamp(s, 0, SPREADS);
    if (s === this.spread) return;
    const now = clock.now();
    const dirFwd = s > this.spread;
    const changed = this.leaves.map((_, i) => i).filter((i) => i < s !== i < this.spread);
    if (!dirFwd) changed.reverse();
    changed.forEach((i, k) => {
      const l = this.leaves[i];
      l.from = l.theta;
      l.to = i < s ? Math.PI : 0;
      l.t0 = now + k * 70;
      l.dur = ((i === 0 ? 520 : 440) * Math.abs(l.to - l.from)) / Math.PI + 80;
    });
    // open: slide the book half a page so the spread is centred where the closed book lay
    const wasOpen = this.spread > 0,
      isOpen = s > 0;
    if (wasOpen !== isOpen) {
      this.shift = { from: this.book.position.x, to: isOpen ? 0 : -PW / 2, t0: now };
    }
    this.spread = s;
  }
  get busy() {
    return this.leaves.some((l) => l.theta !== l.to) || this.book.position.x !== this.shift.to;
  }
  private layoutBlocks() {
    const left = this.leaves.filter((l, i) => i > 0 && l.theta > Math.PI / 2).length;
    const right = N - left;
    const hR = Math.max(right * TL, 1e-5),
      hL = Math.max(left * TL, 1e-5);
    this.blockR.scale.y = hR;
    this.blockR.position.set(PW / 2, TC + hR / 2 - 0.0001, 0);
    this.blockL.scale.y = hL;
    this.blockL.position.set(-PW / 2, TC + hL / 2 - 0.0001, 0);
    this.blockL.visible = left > 0;
  }
  update(): boolean {
    const now = clock.now();
    let moving = false;
    for (const l of this.leaves) {
      if (l.theta === l.to) continue;
      const t = THREE.MathUtils.clamp((now - l.t0) / l.dur, 0, 1);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      l.theta = t >= 1 ? l.to : l.from + (l.to - l.from) * e;
      const dir = Math.sign(l.to - l.from) || 1;
      // the free edge trails the hinge mid-turn, and paper bends ~4x more than the board cover
      l.U.uC.value = dir * 9 * l.stiff * Math.sin(l.theta) * (t >= 1 ? 0 : 1);
      l.U.uTheta.value = l.theta;
      moving = true;
    }
    if (this.book.position.x !== this.shift.to) {
      const t = THREE.MathUtils.clamp((now - this.shift.t0) / 520, 0, 1);
      const e = 1 - Math.pow(1 - t, 3);
      this.book.position.x = t >= 1 ? this.shift.to : this.shift.from + (this.shift.to - this.shift.from) * e;
      moving = true;
    }
    if (moving) this.layoutBlocks();
    return moving;
  }
  static readonly W = PW;
  static readonly H = PH;
}
