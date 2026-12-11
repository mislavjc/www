import * as THREE from 'three';
import { isMesh } from './guards';

// Screen-space hover outline: draw the hovered meshes as a flat mask into a half-res target, then composite a
// dilated ring over the frame. Two cheap passes only while something is hovered; nothing otherwise.
export class Outline {
  rt: THREE.WebGLRenderTarget;
  private quad: THREE.Mesh;
  private qs = new THREE.Scene();
  private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  selected: THREE.Object3D[] = [];
  amount = 0; // 0..1 fade
  constructor(private renderer: THREE.WebGLRenderer) {
    this.rt = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: true });
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tMask: { value: this.rt.texture },
        uTexel: { value: new THREE.Vector2() },
        uColor: { value: new THREE.Color('#f6f1e7') },
        uAmt: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `
        uniform sampler2D tMask; uniform vec2 uTexel; uniform vec3 uColor; uniform float uAmt; varying vec2 vUv;
        void main(){
          float c = texture2D(tMask, vUv).r;
          float m = 0.0;
          for (int i = 0; i < 12; i++) {
            float a = float(i) * 0.5235988;
            vec2 o = vec2(cos(a), sin(a)) * uTexel * 1.6;
            m = max(m, texture2D(tMask, vUv + o).r);
          }
          float ring = clamp(m - c, 0.0, 1.0);
          gl_FragColor = vec4(uColor, ring * 0.95 * uAmt);
        }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.quad.frustumCulled = false;
    this.qs.add(this.quad);
  }
  setSize(w: number, h: number) {
    const k = w * h > 2.5e6 ? 0.5 : 1;
    this.rt.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)));
    (this.quad.material as THREE.ShaderMaterial).uniforms.uTexel.value.set(1 / (w * k), 1 / (h * k));
  }
  render(scene: THREE.Scene, cam: THREE.Camera) {
    if (!this.selected.length || this.amount <= 0.001) return;
    const r = this.renderer;
    const hidden: THREE.Object3D[] = [];
    const keep = new Set<THREE.Object3D>();
    for (const s of this.selected)
      s.traverse((o) => {
        if (!o.userData.noOutline) keep.add(o);
      });
    // an invisible pick proxy can stand in for a shape the mask pass can't draw (the passport's GPU-bent leaves)
    const shown = this.selected.filter((o) => !o.visible);
    for (const o of shown) o.visible = true;
    // render only the selected meshes: hide every other mesh for this pass
    scene.traverse((o) => {
      if (isMesh(o) && o.visible && !keep.has(o)) {
        o.visible = false;
        hidden.push(o);
      }
    });
    const bg = scene.background;
    const ov = scene.overrideMaterial;
    scene.background = null;
    scene.overrideMaterial = this.white;
    const sm = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.rt);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(scene, cam);
    r.setRenderTarget(null);
    r.shadowMap.autoUpdate = sm;
    scene.background = bg;
    scene.overrideMaterial = ov;
    for (const o of hidden) o.visible = true;
    for (const o of shown) o.visible = false;
    (this.quad.material as THREE.ShaderMaterial).uniforms.uAmt.value = this.amount;
    const ac = r.autoClear;
    r.autoClear = false;
    r.render(this.qs, this.qc);
    r.autoClear = ac;
  }
}
