import * as THREE from 'three';
import { isMesh, isPhysical, standardOf } from './guards';
import { clock } from './clock';
import { blobShadow } from './shadow';
import type { ShadowPatch } from './shadowpatch';

export interface Rec {
  // spring state: k = 0 on the shelf, 1 in front of the camera; v its velocity; target where it's headed
  k: number;
  v: number;
  target: number;
  out: { p: THREE.Vector3; q: THREE.Quaternion };
  contact: THREE.Mesh;
  i: number;
  group: THREE.Group;
  label: string;
  disc: THREE.Object3D | null;
  home: { p: THREE.Vector3; q: THREE.Quaternion };
  discHome: THREE.Vector3 | null;
}
const NAMES = [
  ['Bladee', 'D&G'],
  ['fakemink', 'Terrified .'],
  ['Jane Remover', 'Revengeseekerz'],
  ['Snow Strippers', 'Night Killaz Vol. 1'],
  ['MGNA Crrrta', 'I.C.F.U.H.'],
  ['Ecco2k', 'E'],
  ['Thaiboy Digital', 'Tiger'],
  ['Crystal Castles', '(II)'],
].map(([artist, album]) => ({ artist, album }));
const GLB_NAMES = (i: number) => ({
  sleeve: 'sleeve_' + i,
  disc: i === 1 ? 'disc' : 'disc_' + i,
  label: i === 1 ? 'label' : 'label_' + i,
  inner: 'inner_' + i,
  extra: i === 6 ? 'poly_sleeve' : '',
});
const UPRIGHT = new THREE.Quaternion(0, -Math.SQRT1_2, 0, Math.SQRT1_2); // sleeve face toward -X, no lean

export class Records {
  loadCovers?: () => Promise<void>;
  reduced = false;
  recs: Rec[] = [];
  out: Rec | null = null;
  // set by World for the baked room: fills in a lifted record's Cycles shadow on the wall and board
  patch: ShadowPatch | null = null;
  cover: ((i: number, e: number) => void) | null = null;
  private last = 0;
  // source: records.glb (placeholder room) or WWW-6's room.glb (baked); names() maps a rank to its node names
  constructor(
    src: THREE.Object3D,
    parent: THREE.Object3D | null,
    names: (i: number) => { sleeve: string; disc: string; label: string; inner: string; extra: string } = GLB_NAMES,
    quat?: (i: number) => [number, number, number, number] | undefined,
  ) {
    const byName = new Map<string, THREE.Object3D>();
    src.traverse((o) => {
      if (o.name) byName.set(o.name.replace(/\.\d+$/, ''), o);
    });
    src.updateMatrixWorld(true);
    if (parent) parent.add(src);
    const host = parent ? src.parent! : src;
    src.traverse((o) => {
      if (!isMesh(o)) return;
      o.castShadow = true;
      o.receiveShadow = true;
      for (const mat of standardOf(o)) {
        // transmission costs a second scene pass every frame; a plain transparent sheet reads the same at this size
        if (isPhysical(mat) && mat.transmission > 0) {
          mat.transmission = 0;
          mat.transparent = true;
          mat.opacity = 0.32;
          mat.roughness = 0.12;
          mat.depthWrite = false;
        }
        if (mat.map) mat.map.anisotropy = 8;
        if (mat.emissiveMap) mat.emissiveMap.anisotropy = 16;
      }
    });
    for (let i = 1; i <= 8; i++) {
      const n = names(i);
      const sleeve = byName.get(n.sleeve);
      if (!sleeve) continue;
      const g = new THREE.Group();
      g.name = 'record_' + i;
      sleeve.getWorldPosition(g.position);
      const q = quat?.(i);
      if (q) g.quaternion.set(q[0], q[1], q[2], q[3]);
      else sleeve.getWorldQuaternion(g.quaternion);
      host.add(g);
      g.updateMatrixWorld(true);
      const disc = n.disc ? (byName.get(n.disc) ?? null) : null,
        label = n.label ? byName.get(n.label) : undefined;
      for (const p of [sleeve, n.inner ? byName.get(n.inner) : undefined, n.extra ? byName.get(n.extra) : undefined])
        if (p) g.attach(p);
      const discGroup = disc ? new THREE.Group() : null;
      if (disc && discGroup) {
        g.add(discGroup);
        discGroup.attach(disc);
        if (label) discGroup.attach(label);
      } else if (label) g.attach(label);
      const ex = { ...NAMES[i - 1], ...(sleeve.userData as { artist?: string; album?: string }) };
      const bb = new THREE.Box3().setFromObject(g);
      const contact = blobShadow(0.07, 0.36, 0);
      contact.position.set((bb.min.x + bb.max.x) / 2, bb.min.y + 0.0006, (bb.min.z + bb.max.z) / 2);
      contact.visible = false;
      host.add(contact);
      this.recs.push({
        k: 0,
        v: 0,
        target: 0,
        out: { p: g.position.clone(), q: g.quaternion.clone() },
        contact,
        i,
        group: g,
        disc: discGroup,
        discHome: discGroup ? discGroup.position.clone() : null,
        label: `${ex.artist ?? 'Record ' + i} — ${ex.album ?? ''}`,
        home: { p: g.position.clone(), q: g.quaternion.clone() },
      });
    }
    this.pressings();
  }
  // sleeves the export has no pressing for (Snow Strippers, MGNA Crrrta) get one like the others: a black vinyl disc
  // and a plain label in the cover's own colour, cloned from another record's disc so all eight share one code path
  private pressings() {
    const tpl =
      this.recs.find((r) => r.disc && r.i !== 1 && r.disc.children.length >= 2) ??
      this.recs.find((r) => r.disc && r.i !== 1);
    if (!tpl?.disc || !tpl.discHome) return;
    for (const r of this.recs) {
      if (r.disc) continue;
      const dg = new THREE.Group();
      dg.position.copy(tpl.discHome);
      dg.quaternion.copy(tpl.disc.quaternion);
      r.group.add(dg);
      const tint = coverTint(r.group);
      for (const c of tpl.disc.children) {
        if (!isMesh(c)) continue;
        const m = c.clone();
        const isLabel = /label/.test(c.name);
        m.material = isLabel
          ? new THREE.MeshStandardMaterial({ color: tint, roughness: 0.75, metalness: 0 })
          : new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.3, metalness: 0, envMapIntensity: 1.4 });
        m.name = (isLabel ? 'record_label_' : 'record_disc_') + r.i;
        dg.add(m);
      }
      r.disc = dg;
      r.discHome = dg.position.clone();
    }
  }
  // bring record r in front of the camera, upright, and slide its disc half out
  pull(r: Rec, cam: { position: THREE.Vector3; quaternion: THREE.Quaternion; fov: number }, aspect: number) {
    if (this.out && this.out !== r) this.put(this.out);
    const tv = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const want = aspect < 1 ? 0.84 : 0.5,
      size = 0.315 * (r.disc ? 1.45 : 1);
    const d = Math.max(size / (want * 2 * tv * Math.min(aspect, 1.8)), 0.315 / (0.7 * 2 * tv));
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    r.out.p.copy(cam.position).addScaledVector(fwd, d);
    // portrait: lift it into the upper part of the stage, clear of the controls under it
    if (aspect < 1) r.out.p.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), d * tv * 0.12);
    if (r.disc) r.out.p.addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), -size * 0.17);
    r.out.q.copy(UPRIGHT);
    this.aim(r, 1);
    if (this.reduced || r.k === 1) {
      r.k = 1;
      r.v = 0;
      this.pose(r);
    }
    this.out = r;
  }
  put(r: Rec, instant = false) {
    this.aim(r, 0);
    if (instant || this.reduced) {
      r.k = 0;
      r.v = 0;
      this.pose(r);
    }
    if (this.out === r) this.out = null;
  }
  private aim(r: Rec, t: number) {
    if (r.target !== t) {
      if (!this.busy) this.last = clock.now();
      r.target = t;
    }
  }
  get busy() {
    return this.recs.some((r) => r.k !== r.target || r.v !== 0);
  }
  // one critically damped spring per record (bounce 0, settles in ~0.6 s): a record sent back mid-pull turns around
  // with the speed it had, and two records can pass each other (one going home while the next comes out)
  update(): boolean {
    const now = clock.now();
    if (!this.busy) {
      this.last = now;
      return false;
    }
    const dt = Math.min(0.15, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const w = 10;
    for (const r of this.recs) {
      if (r.k === r.target && r.v === 0) continue;
      let left = dt;
      while (left > 0) {
        const h = Math.min(left, 1 / 240);
        left -= h;
        r.v += (-w * w * (r.k - r.target) - 2 * w * r.v) * h;
        r.k += r.v * h;
      }
      if (Math.abs(r.k - r.target) < 5e-4 && Math.abs(r.v) < 5e-3) {
        r.k = r.target;
        r.v = 0;
      }
      this.pose(r);
    }
    return true;
  }
  private pose(r: Rec) {
    const e = THREE.MathUtils.clamp(r.k, 0, 1.02);
    const g = r.group;
    g.position.lerpVectors(r.home.p, r.out.p, e);
    // lift off the shelf first so the sleeve never cuts through the board
    g.position.y += Math.sin(Math.PI * Math.min(1, e)) * 0.05;
    g.quaternion.slerpQuaternions(r.home.q, r.out.q, Math.min(1, e));
    if (r.disc && r.discHome) {
      const k = smooth((e - 0.45) / 0.55);
      r.disc.position.copy(r.discHome);
      r.disc.position.x += k * 0.16;
    }
    // the baked shadow fills in as the record leaves; a soft contact shadow holds the board while it's just off it
    this.patch?.set(r.i - 1, smooth(e / 0.3));
    this.cover?.(r.i, e);
    (r.contact.material as THREE.MeshBasicMaterial).opacity =
      0.42 * Math.sin(Math.PI * Math.min(1, Math.max(0, e) / 0.28));
    r.contact.visible = e > 0.001 && e < 0.28;
  }
}
// the average colour of a sleeve's cover art (its baked or albedo map), for a generic label
function coverTint(g: THREE.Object3D) {
  const c = new THREE.Color('#c9c2b6');
  let m: THREE.Mesh | undefined;
  g.traverse((o) => {
    if (!m && isMesh(o) && /sleeve/.test(o.name)) m = o;
  });
  const mat = m && standardOf(m)[0];
  if (!m || !mat) return c;
  const t = mat.map ?? mat.emissiveMap;
  const img = t?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!t || !img) return c;
  // only the sleeve's own island of the (shared) atlas
  const uv = m.geometry.getAttribute(t.channel ? 'uv' + t.channel : 'uv');
  if (!uv) return c;
  let u0 = 1,
    v0 = 1,
    u1 = 0,
    v1 = 0;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  try {
    const cv = typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
    cv.width = cv.height = 8;
    const x = cv.getContext('2d')!;
    const W = img.width,
      H = img.height,
      y0 = t.flipY ? 1 - v1 : v0;
    x.drawImage(img, u0 * W, y0 * H, Math.max(1, (u1 - u0) * W), Math.max(1, (v1 - v0) * H), 0, 0, 8, 8);
    const d = x.getImageData(0, 0, 8, 8).data;
    let r = 0,
      gg = 0,
      b = 0;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i];
      gg += d[i + 1];
      b += d[i + 2];
    }
    c.setRGB(r / 64 / 255, gg / 64 / 255, b / 64 / 255, THREE.SRGBColorSpace);
  } catch {
    /* not decodable here: keep the neutral label */
  }
  return c;
}
const smooth = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
