import * as THREE from 'three';
import { clock } from './clock';
import { standardOf } from './guards';
import { ShadowPatch } from './shadowpatch';
import { roomLoader } from '../world/model';
import x100vi from './x100vi.glb?url';
import type { Size } from '../world/protocol';

const center = new THREE.Vector3(0, 0.0374, 0);
const reverse = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const width = 0.0634,
  height = (width * 2) / 3,
  rear = 0.0181;
const ease = (t: number) => t * t * (3 - 2 * t);

export class Fuji {
  private home: THREE.Vector3;
  private rotation: THREE.Quaternion;
  private progress = 0;
  private time = 0;
  private target = 0;
  private requested = false;
  private start = new THREE.Vector3();
  private end = new THREE.Vector3();
  private turn = new THREE.Quaternion();
  private screen = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ color: 0x101214 }),
  );
  private map = new THREE.Texture();
  private detail?: THREE.Group;
  private loading = false;
  private distant: THREE.Object3D[];
  private shadow: ShadowPatch;
  focus = 1;
  constructor(
    private body: THREE.Object3D,
    table: THREE.Mesh,
    private reduced: boolean,
    private invalidate: () => void,
    private failed: () => void,
  ) {
    this.home = body.position.clone();
    this.rotation = body.quaternion.clone();
    this.shadow = new ShadowPatch([table], new THREE.Vector3(0.035, 0.002, 0.025));
    this.shadow.setBox(
      0,
      new THREE.Box3(new THREE.Vector3(-0.61, 0.739, -2.176), new THREE.Vector3(-0.435, 0.741, -1.955)),
    );
    this.distant = [...body.children];
    this.screen.position.set(0.02029, 0.02845, -rear);
    this.screen.rotation.y = Math.PI;
    this.screen.visible = false;
    this.screen.raycast = () => {};
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    body.add(this.screen);
  }
  warm() {
    if (this.loading || this.detail) return;
    this.loading = true;
    void roomLoader()
      .loadAsync(x100vi)
      .then(({ scene }) => {
        scene.scale.setScalar(0.001);
        scene.traverse((o) => {
          o.raycast = () => {};
          for (const mat of standardOf(o)) {
            mat.emissive.copy(mat.color).multiplyScalar(0.23);
            mat.emissiveMap = mat.map;
            if (mat.map) mat.map.anisotropy = 4;
          }
        });
        scene.visible = false;
        this.body.add(scene);
        this.detail = scene;
        this.startLift();
      })
      .catch(() => {
        this.loading = false;
        if (this.requested) this.failed();
      });
  }
  private startLift() {
    if (!this.requested || !this.detail || !this.map.image || this.target) return;
    this.target = 1;
    this.time = clock.now();
    this.invalidate();
  }
  hold(open: boolean, cam: THREE.PerspectiveCamera, size: Size) {
    this.requested = open;
    if (open) {
      this.warm();
      return;
    }
    this.target = 0;
    if (!this.progress) this.clear();
    this.time = clock.now();
    if (this.reduced) {
      this.update(cam, size);
      this.body.updateWorldMatrix(true, true);
    }
  }
  display(image: ImageBitmap) {
    if (!this.requested) {
      image.close();
      return;
    }
    if (this.map.image instanceof ImageBitmap) this.map.image.close();
    this.map.image = image;
    this.map.needsUpdate = true;
    const mat = this.screen.material;
    mat.color.setScalar(1.35);
    mat.map = this.map;
    mat.needsUpdate = true;
    this.startLift();
  }
  private clear() {
    this.screen.material.map = null;
    this.screen.material.color.setHex(0x101214);
    this.screen.material.needsUpdate = true;
    if (this.map.image instanceof ImageBitmap) this.map.image.close();
    this.map.image = null;
    this.map.dispose();
  }
  get lifted() {
    return this.progress > 0 || !!this.target;
  }
  get settled() {
    return this.progress === 1 && !!this.target;
  }
  update(cam: THREE.PerspectiveCamera, size: Size) {
    if (!this.lifted) return false;
    const now = clock.now();
    const dt = Math.max(0, now - this.time);
    this.time = now;
    this.progress = this.reduced
      ? this.target
      : this.target
        ? Math.min(1, this.progress + dt / 780)
        : Math.max(0, this.progress - dt / 620);
    const t = this.progress;
    this.shadow.set(0, THREE.MathUtils.smoothstep(t, 0, 0.21));
    const body = this.body;
    if (this.detail) {
      this.detail.visible = t > 0;
      for (const part of this.distant) part.visible = !this.detail.visible;
    }
    this.screen.visible = t > 0;
    if (t === 0 && this.target) return true;
    if (t === 0) {
      body.position.copy(this.home);
      body.quaternion.copy(this.rotation);
      this.clear();
      return false;
    }
    const m = cam.projectionMatrix.elements;
    const available = Math.max(size.height * 0.66, size.height - 74);
    this.focus = Math.max(0.066 * m[0], (0.044 * m[5] * size.height) / available);
    const depth = this.focus + rear;
    const start = this.start
      .copy(center)
      .applyQuaternion(this.rotation)
      .add(this.home)
      .applyMatrix4(cam.matrixWorldInverse);
    const end = this.end.set(m[8] / m[0], (m[9] + 1 - available / size.height) / m[5], -1);
    const k = ease(t);
    const distance = -start.z * Math.pow(depth / -start.z, k);
    start.divideScalar(-start.z).lerp(end, k);
    start.y += 0.095 * Math.sin(Math.PI * k);
    this.turn.copy(cam.quaternion).multiply(reverse);
    body.quaternion.slerpQuaternions(this.rotation, this.turn, THREE.MathUtils.smoothstep(t, 0.08, 0.88));
    body.position
      .copy(start)
      .multiplyScalar(distance)
      .applyMatrix4(cam.matrixWorld)
      .sub(end.copy(center).applyQuaternion(body.quaternion));
    return t !== this.target;
  }
  bounds(cam: THREE.PerspectiveCamera, size: Size) {
    this.screen.updateWorldMatrix(true, false);
    const p = this.start
      .set(-width / 2, height / 2, 0)
      .applyMatrix4(this.screen.matrixWorld)
      .project(cam);
    const scale = (size.height * cam.projectionMatrix.elements[5]) / (2 * this.focus);
    return {
      left: ((p.x + 1) * size.width) / 2,
      top: ((1 - p.y) * size.height) / 2,
      width: width * scale,
      height: height * scale,
    };
  }
}
