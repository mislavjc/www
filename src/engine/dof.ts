import * as THREE from 'three';
import { clock } from './clock';

// Depth of field for the desk view only, and only on frames rendered at rest: the scene goes to an HDR target with
// depth, then one full-screen gather (golden-angle disc, background and foreground by their own CoC) tone-maps it
// out. Moves use the same HDR programs but skip MSAA and the gather until the 300 ms fade after arrival.
export class RestDof {
  rt: THREE.WebGLRenderTarget;
  private motion = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
  private size = new THREE.Vector2();
  private mat: THREE.ShaderMaterial;
  private qs = new THREE.Scene();
  private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  amount = 0;
  private target = 0;
  private t0 = 0;
  // desk: boost 1, dim 0. A pulled record: a stronger blur and a dim behind it
  boost = 1;
  dim = 0;
  private base = 6;
  constructor(
    public focus = 1.01,
    public maxPx = 6,
    constrained = false,
  ) {
    this.rt = new THREE.WebGLRenderTarget(2, 2, {
      type: THREE.HalfFloatType,
      samples: constrained ? 0 : 4,
      depthTexture: new THREE.DepthTexture(2, 2),
    });
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: this.rt.texture },
        tDepth: { value: this.rt.depthTexture },
        uNear: { value: 0.03 },
        uFar: { value: 30 },
        uFocus: { value: focus },
        uMax: { value: maxPx },
        uTexel: { value: new THREE.Vector2() },
        uAmt: { value: 0 },
        uDim: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */ `
        #include <common>
        #include <packing>
        #include <dithering_pars_fragment>
        uniform sampler2D tColor; uniform sampler2D tDepth; uniform float uNear, uFar, uFocus, uMax, uAmt, uDim; uniform vec2 uTexel; varying vec2 vUv;
        float coc(vec2 uv) {
          float d = -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar);
          return clamp(abs(d - uFocus) / d * 1.6, 0.0, 1.0) * uMax * uAmt;
        }
        void main() {
          float c0 = uAmt > 0.0 ? coc(vUv) : 0.0;
          vec4 s0 = texture2D(tColor, vUv); vec3 acc = s0.rgb; float w = 1.0;
          // a pulled record's cover marks itself in alpha (1 + its pull): its colour is already the cover's own, so it
          // skips the tone curve (engine/coverkey.ts)
          if (s0.a == 0.0) { gl_FragColor = vec4(0.0); return; }
          if (s0.a > 3.0) c0 = 0.0;
          float key = clamp(s0.a - 1.0, 0.0, 1.0);
          if (c0 > 0.5) {
            for (int i = 1; i < 28; i++) {
              float r = sqrt(float(i) / 27.0) * c0; float a = float(i) * 2.39996;
              vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uTexel;
              float cs = coc(uv);
              float k = smoothstep(r - 1.0, r + 0.5, cs); // a sample only spreads as far as its own blur
              acc += texture2D(tColor, uv).rgb * k; w += k;
            }
          }
          // the record view also dims what's behind, by how far out of focus it is
          gl_FragColor = vec4(acc / w * (1.0 - uDim * uAmt * clamp(c0 / max(uMax, 1.0) * 1.6, 0.0, 1.0)), 1.0);
          vec3 lin = gl_FragColor.rgb;
          #include <tonemapping_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, lin, key);
          #include <colorspace_fragment>
          #include <dithering_fragment>
        }`,
      depthTest: false,
      depthWrite: false,
      dithering: true,
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    q.frustumCulled = false;
    this.qs.add(q);
  }
  setSize(w: number, h: number) {
    this.rt.setSize(w, h);
    this.mat.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.base = this.maxPx * Math.min(w / 1440, (h * 1.8) / 1440);
  }
  // on: at rest in the desk view
  set(on: boolean, instant: boolean) {
    if (on && this.target === 0) {
      this.target = 1;
      this.t0 = clock.now() - (instant || this.t0 === 0 ? 300 : 0);
      this.amount = Math.min(1, (clock.now() - this.t0) / 300);
    }
    if (!on) {
      this.target = 0;
      this.amount = 0;
    }
  }
  get fading() {
    return this.target === 1 && this.amount < 1;
  }
  render(gl: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, moving: boolean) {
    const target = moving ? this.motion : this.rt;
    if (target === this.motion) {
      gl.getDrawingBufferSize(this.size);
      target.setSize(this.size.x, this.size.y);
    }
    this.amount = this.target ? Math.min(1, (clock.now() - this.t0) / 300) : 0;
    const u = this.mat.uniforms;
    u.tColor.value = target.texture;
    u.uAmt.value = this.amount;
    u.uFocus.value = this.focus;
    u.uMax.value = this.base * this.boost;
    u.uDim.value = this.dim;
    u.uNear.value = cam.near;
    u.uFar.value = cam.far;
    gl.setRenderTarget(target);
    gl.render(scene, cam);
    gl.setRenderTarget(null);
    gl.render(this.qs, this.qc);
  }
}
