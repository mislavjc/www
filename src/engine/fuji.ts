import * as THREE from 'three';
import { clock } from './clock';
import { ShadowPatch } from './shadowpatch';
import type { Size } from '../world/protocol';

const center = new THREE.Vector3(0, 0.039, 0);
const reverse = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const width = 0.078,
  height = 0.049,
  rear = 0.0181;
const ease = (t: number) => t * t * (3 - 2 * t);

function markings() {
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(1260, 770) : document.createElement('canvas');
  canvas.width = 1260;
  canvas.height = 770;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#181817';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('FUJIFILM', 482, 115);
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('X100VI', 482, 148);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('−', 650, 136);
  ctx.fillText('+', 736, 136);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('AEL/AFL', 884, 136);
  const dial = ctx.createLinearGradient(0, 101, 0, 158);
  dial.addColorStop(0, '#161615');
  dial.addColorStop(0.35, '#454442');
  dial.addColorStop(1, '#101110');
  ctx.fillStyle = dial;
  ctx.beginPath();
  ctx.roundRect(969, 102, 175, 58, 17);
  ctx.fill();
  ctx.fillStyle = '#080908';
  for (let i = 980; i < 1138; i += 8) ctx.fillRect(i, 110, 4, 42);
  ctx.fillStyle = '#eeeae1';
  ctx.font = 'bold 25px sans-serif';
  ctx.fillText('Q', 1010, 325);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('MENU', 1010, 422);
  ctx.fillText('OK', 1010, 439);
  ctx.fillText('DISP', 1010, 582);
  ctx.fillText('BACK', 1010, 599);
  ctx.beginPath();
  ctx.moveTo(1000, 495);
  ctx.lineTo(1025, 510);
  ctx.lineTo(1000, 525);
  ctx.fill();
  ctx.fillStyle = '#7cdd7e';
  ctx.beginPath();
  ctx.arc(914, 273, 6, 0, Math.PI * 2);
  ctx.fill();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const labels = new THREE.Mesh(
    new THREE.PlaneGeometry(0.126, 0.077),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  labels.rotation.y = Math.PI;
  labels.position.set(0, 0.0385, -0.01765);
  const lens = new THREE.Mesh(
    new THREE.PlaneGeometry(0.015, 0.009),
    new THREE.MeshStandardMaterial({ color: '#23333f', metalness: 0.6, roughness: 0.08 }),
  );
  lens.position.set(-0.0392, 0.0274, 0.00365);
  labels.add(lens);
  return labels;
}

export class Fuji {
  private home: THREE.Vector3;
  private rotation: THREE.Quaternion;
  private progress = 0;
  private time = 0;
  private target = 0;
  private start = new THREE.Vector3();
  private end = new THREE.Vector3();
  private turn = new THREE.Quaternion();
  private screen = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ color: 0x101214 }),
  );
  private map = new THREE.Texture();
  private labels?: ReturnType<typeof markings>;
  private shadow: ShadowPatch;
  focus = 1;
  constructor(
    private body: THREE.Object3D,
    table: THREE.Mesh,
    private reduced: boolean,
  ) {
    this.home = body.position.clone();
    this.rotation = body.quaternion.clone();
    this.shadow = new ShadowPatch([table], new THREE.Vector3(0.035, 0.002, 0.025));
    this.shadow.setBox(
      0,
      new THREE.Box3(new THREE.Vector3(-0.61, 0.739, -2.176), new THREE.Vector3(-0.435, 0.741, -1.955)),
    );
    this.screen.position.set(0.018, 0.029, -rear);
    this.screen.rotation.y = Math.PI;
    this.screen.visible = false;
    this.screen.raycast = () => {};
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    body.add(this.screen);
  }
  hold(open: boolean, cam: THREE.PerspectiveCamera, size: Size) {
    if (open && !this.labels) {
      this.labels = markings();
      this.body.add(this.labels);
    }
    this.target = Number(open);
    this.time = clock.now();
    if (this.reduced) {
      this.update(cam, size);
      this.body.updateWorldMatrix(true, true);
    }
  }
  display(image: ImageBitmap) {
    if (!this.target) {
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
    if (this.labels) this.labels.visible = t > 0;
    this.screen.visible = t > 0;
    if (t === 0 && this.target) return true;
    if (t === 0) {
      body.position.copy(this.home);
      body.quaternion.copy(this.rotation);
      this.screen.material.map = null;
      this.screen.material.color.setHex(0x101214);
      this.screen.material.needsUpdate = true;
      if (this.map.image instanceof ImageBitmap) this.map.image.close();
      this.map.image = null;
      this.map.dispose();
      return false;
    }
    const m = cam.projectionMatrix.elements;
    const available = Math.max(size.height * 0.66, size.height - 74);
    this.focus = Math.max(0.068 * m[0], (0.046 * m[5] * size.height) / available);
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
