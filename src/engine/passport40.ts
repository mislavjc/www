import { options } from '../world/protocol';
import * as THREE from 'three';
import { BACK, LEAVES, LeafGeo, W, H, bendMaterial, restState, stepLeaf, type LeafState } from '../passport40/book';
import { makeMats, pageArt, setPageArt } from '../passport40/materials';
import { REST_YAW } from '../passport40/config';
import { stampBounds, stampOnPage } from '../passport40/stamps';
import { supportsStamp } from '../photos';
import { clock } from './clock';
import { blobShadow } from './shadow';

// WWW-40's passport (round 8: silver cover, ~0.5 s curl turns, KTX2 pages streamed nearest-first, GPU-bent leaves)
// placed in the room. book.ts / materials.ts / config.ts are WWW-40's files unchanged; this adapter replaces their
// Scene.tsx (desk plates, key light, camera) with the room's own light: the passport sits on spot_passport and takes
// the room's probe.
import { SPREADS, SPREAD_COUNT } from '../passport40/spreads';
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const _off = new THREE.Vector3(),
  _Y = new THREE.Vector3(0, 1, 0);
const WAIT_MS = 1200;

// The pages keep WWW-40's grade instead of the room's AgX: AgX lays a filmic shoulder and desaturation over the whole
// frame, which flattens the off-white paper toward the table and greys the stamp inks. The paper and its print go
// through WWW-40's own curve (linear to the knee, a soft shoulder above), scaled by the room's exposure so day and
// night still move them with the room, and white-balanced against the room's warm probe. Calibrated to WWW-40's
// round 9 stills (paper ~#E1DACE), then brought down to a warm cream so the light across the paper has room to show.
const DAY = new THREE.Vector3(1.414, 1.552, 1.53);
// night: the pages stay on the day probe (see pinEnv), so the night grade only undoes the room's +1.4 stops and warms
// the paper toward the lamp. Lit by the night probe itself the inks lost their hue (it has almost no blue: green
// stamps went orange)
export const PAGE_GRADE = {
  day: DAY,
  night: DAY.clone()
    .multiplyScalar(2 ** -1.4)
    .multiply(new THREE.Vector3(0.71, 0.56, 0.35)),
};
export const pageGrade = { value: PAGE_GRADE.day.clone() };
// day/night: the room's exposure rises 1.4 stops at night and the probe turns to the lamp, so the pages get their own
// night balance (calibrated to a lamp-warm paper), mixed by the same nightness as the room
export const setPageNight = (n: number) => pageGrade.value.lerpVectors(PAGE_GRADE.day, PAGE_GRADE.night, n);
const KNEE = 0.38,
  SHOULDER = 0.55;
const noRays = () => {};
function graded<T extends THREE.Material>(m: T): T {
  if (m.userData.graded) return m;
  m.userData.graded = true;
  const prev = m.onBeforeCompile.bind(m),
    prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.uniforms.uPageGrade = pageGrade;
    sh.uniforms.uPageExposure = {
      get value() {
        return r.toneMappingExposure;
      },
    };
    sh.fragmentShader = sh.fragmentShader
      .replace(
        'void main() {',
        `uniform vec3 uPageGrade;
uniform float uPageExposure;
vec3 pageGradeMap( vec3 color ) {
  vec3 c = color * uPageGrade * uPageExposure;
  vec3 s = ${KNEE.toFixed(3)} + ${SHOULDER.toFixed(3)} * ( 1.0 - exp( -( c - ${KNEE.toFixed(3)} ) / ${SHOULDER.toFixed(3)} ) );
  return mix( c, s, step( vec3( ${KNEE.toFixed(3)} ), c ) );
}
void main() {`,
      )
      .replace('#include <tonemapping_fragment>', 'gl_FragColor = vec4(pageGradeMap(gl_FragColor.rgb), 2.0);');
  };
  m.customProgramCacheKey = () => prevKey() + '|pagegrade';
  return m;
}

export class Passport40 {
  private readonly reduced = options.reduced || new URLSearchParams(options.search).has('reduced');
  group = new THREE.Group();
  book = new THREE.Group();
  spread = 0;
  get wanted() {
    return this.pending ?? this.spread;
  }
  // nothing that moves is in the bake: a soft contact shadow keeps the passport on the table
  private shadow = blobShadow(0.108, 0.148, 0.77);
  private leaves: LeafGeo[];
  private back: LeafGeo;
  private states: LeafState[];
  private open = 0;
  private coverHold = false;
  private last = 0;
  private pagesWanted = false;
  private pageMats = new Map<string, THREE.MeshStandardMaterial[]>();
  private faces: THREE.MeshStandardMaterial[][] = [];
  private fetched = new Set<string>();
  private queue: string[] = [];
  private loading = 0;
  // resolves once the cover art is on the GPU: the room isn't revealed before, so the book is never seen blank
  ready: Promise<void>;
  hit: THREE.Mesh;
  private loaded = new Set<string>();
  private printed = new Set<string>();
  private highlights: Map<string, THREE.Vector4>;
  private highlighted: string | null = null;
  private pending: number | null = null;
  private pendingT = 0;
  constructor(
    private gl: THREE.WebGLRenderer,
    private mobile: boolean,
    onLoad: () => void,
    envBoost = 2.2,
  ) {
    this.group.name = 'passport';
    this.group.add(this.shadow, this.book);
    let done!: () => void;
    this.ready = new Promise<void>((r) => {
      done = r;
    });
    this.leaves = LEAVES.map((s) => new LeafGeo(s, !mobile));
    this.back = new LeafGeo({ kind: 'cover', front: 'ib', back: 'back', index: BACK }, !mobile);
    const spans = [...this.leaves, this.back].map((l) => l.span);
    const mats = makeMats('silver', mobile, spans, () => {
      done();
      onLoad();
    });
    this.highlights = mats.highlights;
    this.states = LEAVES.map(() => restState());
    const leafMats = this.leaves.map((l) =>
      (l.spec.kind === 'cover'
        ? [mats.coverOut, graded(mats.page('ic', 'l')), mats.coverEdge.clone()]
        : [graded(mats.page(l.spec.front, 'r')), graded(mats.page(l.spec.back, 'l')), graded(mats.pageEdge.clone())]
      ).map((m) => bendMaterial(m, l.U)),
    );
    const backMats = [graded(mats.page('ib', 'r')), mats.backOut, mats.coverEdge.clone()].map((m) =>
      bendMaterial(m, this.back.U),
    );
    this.faces = [...leafMats, backMats];
    // the room is graded by exposure (2^-1.3), not WWW-40's plate gain: lift the book's probe response to match
    for (const m of [...leafMats.flat(), ...backMats] as THREE.MeshStandardMaterial[]) m.envMapIntensity *= envBoost;
    const add = (id: string, mat: THREE.MeshStandardMaterial) => {
      if (!this.pageMats.has(id)) this.pageMats.set(id, []);
      this.pageMats.get(id)!.push(mat);
    };
    this.leaves.forEach((l, i) => {
      add(l.spec.back, leafMats[i][1]);
      if (l.spec.kind === 'paper') add(l.spec.front, leafMats[i][0]);
    });
    add('ib', backMats[0]);
    this.leaves.forEach((l, i) => {
      const m = new THREE.Mesh(l.geo, leafMats[i]);
      m.raycast = noRays;
      m.customDepthMaterial = l.depth;
      m.frustumCulled = false;
      this.book.add(m);
    });
    const bm = new THREE.Mesh(this.back.geo, backMats);
    bm.raycast = noRays;
    bm.customDepthMaterial = this.back.depth;
    bm.frustumCulled = false;
    this.book.add(bm);
    this.cull();
    // the leaves are bent on the GPU, so their geometry can't be picked: an invisible proxy that tracks the book's
    // footprint (one page closed, the spread open) can. Invisible meshes still raycast and never render or outline.
    this.hit = new THREE.Mesh(new THREE.BoxGeometry(1, 0.006, H), new THREE.MeshBasicMaterial());
    this.hit.name = 'passport-hit';
    this.hit.visible = false;
    this.hit.position.y = 0.003;
    this.book.add(this.hit);
    this.layout(0);
  }
  private cull() {
    const right = this.states.findIndex((s) => s.settled && s.theta === 0);
    const left = this.states.findLastIndex((s) => s.settled && s.theta === Math.PI);
    this.states.forEach((s, i) => {
      this.faces[i][0].visible = !s.settled || i === right;
      this.faces[i][1].visible = !s.settled || i === left;
    });
    this.faces[BACK][0].visible = right === -1;
    this.faces[BACK][1].visible = false;
  }
  // nearest spread first, two pages at a time
  private stream(idx: number) {
    this.queue.length = 0;
    for (const k of this.spread === 0 && this.pending === null ? [idx] : [idx, idx + 1, idx - 1]) {
      const sp = SPREADS[k];
      if (!sp) continue;
      for (const id of [sp.L, sp.R]) if (id && !this.fetched.has(id)) this.queue.push(id);
    }
    this.pump();
  }
  private pump() {
    while (this.loading < 2 && this.queue.length) {
      const id = this.queue.shift()!;
      this.loading++;
      this.fetched.add(id);
      const finish = (t?: THREE.Texture) => {
        this.loading--;
        if (t) {
          this.pageMats.get(id)!.forEach((m) => setPageArt(m, t));
          this.printed.add(id);
        }
        this.loaded.add(id);
        this.release();
        if (this.spread > 0) this.onArt?.();
        this.pump();
      };
      void pageArt(id, this.mobile, this.gl).then(finish, () => finish());
    }
  }
  onArt: (() => void) | null = null;
  stampAt(localRay: THREE.Ray): string | null {
    if (this.busy || !this.spread || localRay.direction.y >= 0) return null;
    const sp = SPREADS[this.spread];
    for (const side of ['L', 'R'] as const) {
      const id = sp[side];
      if (!id || !this.printed.has(id)) continue;
      const left = side === 'L';
      const leaf = this.leaves[this.spread - Number(left)];
      if (!leaf) continue;
      const gutter = leaf.U.uCsg.value as THREE.Vector2;
      const { origin, direction } = localRay;
      const t = (gutter.y + leaf.th / 2 - origin.y) / direction.y;
      if (t < 0) continue;
      const x = origin.x + t * direction.x - gutter.x;
      const z = origin.z + t * direction.z;
      const u = left ? 1 + (x - leaf.sg) / W : (x + leaf.sg) / W;
      const iso = stampOnPage(id, u, z / H + 0.5);
      if (iso) return supportsStamp(iso) ? iso : null;
    }
    return null;
  }
  highlightStamp(iso: string | null) {
    if (this.highlighted === iso) return;
    this.highlighted = iso;
    const sp = SPREADS[this.spread];
    for (const id of [sp.L, sp.R]) {
      if (!id) continue;
      const bounds = iso && stampBounds(id, iso);
      const uniform = this.highlights.get(id)!;
      if (!bounds) uniform.set(0, 0, 0, 0);
      else {
        const [, x, y, degrees] = bounds;
        const angle = (degrees * Math.PI) / 180;
        uniform.set(x, y, Math.cos(angle), Math.sin(angle));
      }
    }
    this.onArt?.();
  }
  loadPages() {
    if (!this.pagesWanted) {
      this.pagesWanted = true;
      this.stream(1);
    }
  }
  // a spread only turns open once its two pages are on the GPU (they stream nearest-first and are usually there
  // already); until then the book waits closed or on the page before (the controls show it's loading). 1.2 s at most.
  private ready_(k: number) {
    const sp = SPREADS[k];
    return !sp || [sp.L, sp.R].every((id) => !id || this.loaded.has(id) || !this.pageMats.has(id));
  }
  // past the cap it turns anyway (forced: going through go() again would re-arm the wait, forever on a slow network)
  private release() {
    if (this.pending !== null && (this.ready_(this.pending) || clock.now() - this.pendingT > WAIT_MS)) {
      const k = this.pending;
      this.pending = null;
      this.go(k, true);
    }
  }
  get waiting() {
    return this.pending !== null;
  }
  go(k: number, force = false) {
    k = Math.max(0, Math.min(SPREAD_COUNT, k));
    if (k !== this.spread) this.highlightStamp(null);
    if (k > 0 && !force && !this.ready_(k)) {
      this.pagesWanted = true;
      this.stream(k);
      if (this.pending === null) this.pendingT = clock.now();
      this.pending = k;
      return;
    }
    this.pending = null;
    if (k === 0) this.queue.length = 0;
    if (k === this.spread) return;
    this.spread = k;
    this.states.forEach((st, i) => {
      const t = i < k ? Math.PI : 0;
      if (st.target === t) return;
      if (st.settled && !this.reduced) {
        const dir = t > st.theta ? 1 : -1;
        st.wv += dir * 9;
        st.omega += dir * 2.5;
        st.axis = 0.3;
        st.end = W * 0.92;
        st.held = 1;
      }
      st.target = t;
      st.settled = false;
    });
    // reopening while the cover waits to close (back to 0, then on again before the leaves are home) cancels the wait,
    // or the cover would close over the spread just asked for
    if (k > 0) this.coverHold = false;
    if (!this.reduced && k === 0 && this.states.slice(1).some((x) => x.theta > 0.05)) {
      this.states[0].target = Math.PI;
      this.coverHold = true;
    }
    if (k > 0) this.stream(k);
    this.last = clock.now();
  }
  get busy() {
    return (
      this.pending !== null ||
      this.states.some((s) => !s.settled) ||
      this.coverHold ||
      Math.abs(this.states[0].theta / Math.PI - this.open) > 1e-4
    );
  }
  private layout(o: number) {
    const yaw = REST_YAW * (1 - o);
    const lift = Math.sin(Math.PI * Math.min(1, this.open)) * 0.007;
    this.book.rotation.y = yaw;
    _off.set((-W / 2) * (1 - o), 0, 0).applyAxisAngle(_Y, yaw);
    this.book.position.set(_off.x, lift, _off.z);
    // the shadow reaches as far as the cover hangs over the table, a touch away from the window
    const reach = THREE.MathUtils.clamp(-this.leaves[0].span.z / W, 0, 1);
    _off.set((W / 2) * (1 - reach), 0, 0).applyAxisAngle(_Y, yaw);
    this.shadow.position.x = this.book.position.x + _off.x + 0.0008;
    this.shadow.position.z = this.book.position.z + _off.z + 0.0016;
    this.shadow.rotation.z = yaw;
    this.shadow.scale.x = 1 + reach;
    // book space: closed it spans x 0..W, open -W..W
    this.hit.scale.x = W * (1 + o);
    this.hit.position.x = (W * (1 - o)) / 2;
  }
  update(instant = this.reduced): boolean {
    const now = clock.now();
    if (this.pending !== null) this.release();
    if (!this.busy) {
      this.last = now;
      return false;
    }
    const dt = Math.min(0.3, Math.max(0, ((now - this.last) / 1000) * 1.35));
    const steps = Math.max(1, Math.ceil(dt * 60));
    this.last = now;
    if (this.coverHold) {
      const st = this.states;
      let lead = 0;
      for (let q = 1; q < st.length; q++) lead = Math.max(lead, st[q].theta);
      if (lead < st[0].theta - 0.5 || lead < 0.05) {
        this.coverHold = false;
        st[0].target = 0;
        st[0].settled = false;
      }
    }
    // a turn asked for and taken back before its first frame leaves the press's kick (omega) on a leaf that never left
    // its stack: stepLeaf only clears omega when a turn lands, and the edge flutter follows omega, so that leaf would
    // never settle and the book would keep rendering. A leaf at rest on its target has no speed.
    this.states.forEach((st, i) => {
      if (!st.settled) {
        if (instant) {
          this.states[i] = restState(st.target);
          this.leaves[i].apply(this.states[i]);
          return;
        }
        if (st.T === 0 && Math.abs(st.target - st.theta) <= 1e-4) st.omega = 0;
        for (let j = 0; j < steps && !st.settled; j++) stepLeaf(st, dt / steps, i === 0);
        this.leaves[i].apply(st);
      }
    });
    this.cull();
    const target = this.states[0].theta / Math.PI;
    this.open = instant ? target : THREE.MathUtils.damp(this.open, target, 14, dt);
    if (Math.abs(target - this.open) < 1e-4) this.open = target;
    this.layout(ease(Math.min(1, this.open * 1.6)));
    return true;
  }
  // the pages are lit by the day probe at any hour (their night look is a grade, above)
  pinEnv(env: THREE.Texture) {
    for (const m of this.faces.flat()) {
      if (!m.userData.graded) continue;
      m.envMap = env;
      m.needsUpdate = true;
    }
  }
  get openness() {
    return ease(Math.min(1, this.open * 1.6));
  }
  static readonly W = W;
  static readonly H = H;
}
