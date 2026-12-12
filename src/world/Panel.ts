import * as THREE from 'three';
import type { Picture, Mode } from './protocol';
type HicGL = WebGL2RenderingContext & {
  texElementSubImage2D(
    t: number,
    l: number,
    x: number,
    y: number,
    el: Picture['image'],
    size: { width: number; height: number },
  ): void;
};
export class Panel {
  interactive = false;
  tex: THREE.Texture | null = null;
  private quad = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
  private corners: THREE.Vector3[];
  constructor(
    private renderer: THREE.WebGLRenderer,
    private screen: THREE.Mesh,
    size: [number, number],
    public mode: Mode,
    private invalidate: () => void,
  ) {
    const [w, h] = size;
    this.corners = [
      new THREE.Vector3(-w / 2, h / 2, 0),
      new THREE.Vector3(w / 2, h / 2, 0),
      new THREE.Vector3(w / 2, -h / 2, 0),
      new THREE.Vector3(-w / 2, -h / 2, 0),
    ];
  }
  setInteractive(on: boolean) {
    this.interactive = on;
  }
  upload({ image, width: w, height: h }: Picture) {
    if (this.mode === 'snap' && image instanceof ImageBitmap) {
      const mat = this.screen.material as THREE.MeshBasicMaterial;
      if (this.tex?.image instanceof ImageBitmap) this.tex.image.close();
      const t = this.tex ?? new THREE.Texture();
      t.image = image;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      this.tex = t;
      mat.map = t;
      mat.color.set('#aca79f');
      mat.needsUpdate = true;
      this.invalidate();
      return;
    }
    const gl = this.renderer.getContext() as HicGL;
    let t = this.tex as THREE.DataTexture;
    if (!t || t.image.width !== w || t.image.height !== h) {
      t?.dispose();
      t = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h);
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      t.anisotropy = 8;
      t.repeat.y = -1;
      t.offset.y = 1;
      t.needsUpdate = true;
      this.renderer.initTexture(t);
      this.tex = t;
      const mat = this.screen.material as THREE.MeshBasicMaterial;
      mat.map = t;
      mat.color.set('#aca79f');
      mat.needsUpdate = true;
    }
    const wt = (this.renderer.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture;
    this.renderer.state.bindTexture(gl.TEXTURE_2D, wt);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    try {
      gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, image, { width: w, height: h });
    } finally {
      if ('close' in image) void image.close();
    }
    this.invalidate();
  }
  sync(cam: THREE.PerspectiveCamera, cw: number, ch: number) {
    this.screen.updateMatrixWorld();
    let behind = false;
    const v = new THREE.Vector3(),
      vc = new THREE.Vector3();
    this.corners.forEach((c, i) => {
      v.copy(c).applyMatrix4(this.screen.matrixWorld);
      vc.copy(v).applyMatrix4(cam.matrixWorldInverse);
      if (vc.z > -cam.near) behind = true;
      v.project(cam);
      this.quad[i].set(((v.x + 1) / 2) * cw, ((1 - v.y) / 2) * ch);
    });
    const q = this.quad;
    const area = (q[1].x - q[0].x) * (q[3].y - q[0].y) - (q[1].y - q[0].y) * (q[3].x - q[0].x);
    const visible = !behind && area > 0;
    return visible ? q : null;
  }
}
