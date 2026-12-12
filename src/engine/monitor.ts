import * as THREE from 'three';
import { PAGE_CSS, PAGE_W, PAGE_H } from './page';
import { mountScreen } from '../screen/Screen';
import { nav } from '../nav';

export type ScreenMode = 'hic' | 'snap' | 'css3d';
export const HIC_OK =
  typeof WebGL2RenderingContext !== 'undefined' &&
  'texElementSubImage2D' in WebGL2RenderingContext.prototype &&
  'updateElementGeometry' in HTMLCanvasElement.prototype;

type HicCanvas = HTMLCanvasElement & {
  requestPaint(): void;
  getElementImageDefaultSize?(el: Element): { width: number; height: number };
  updateElementGeometry(el: Element, o: { canvasTransform: DOMMatrix }): void;
};
type HicGL = WebGL2RenderingContext & {
  texElementSubImage2D(t: number, l: number, x: number, y: number, el: Element): void;
};

// homography taking the page rect (0,0)-(w,h) onto quad q (TL, TR, BR, BL) in CSS px, as a CSS matrix3d array
export function homography(w: number, h: number, q: THREE.Vector2[]) {
  const src = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  const A: number[][] = [],
    b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i],
      X = q[i].x,
      Y = q[i].y;
    A.push([x, y, 1, 0, 0, 0, -X * x, -X * y]);
    b.push(X);
    A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]);
    b.push(Y);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++)
      if (r !== c) {
        const f = A[r][c] / A[c][c];
        for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
  }
  const H = b.map((v, i) => v / A[i][i]);
  return [H[0], H[3], 0, H[6], H[1], H[4], 0, H[7], 0, 0, 1, 0, H[2], H[5], 0, 1];
}

export class Monitor {
  el: HTMLDivElement;
  layer: HTMLDivElement;
  tex: THREE.Texture | null = null;
  interactive = false;
  snapMs: number[] = [];
  private quad = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
  private corners: THREE.Vector3[];
  private openScreen?: HTMLButtonElement;

  private snapPending = false;
  private lastSnap = 0;
  private h2c: ((el: HTMLElement, o: object) => Promise<HTMLCanvasElement>) | null = null;
  constructor(
    private renderer: THREE.WebGLRenderer,
    private screen: THREE.Mesh,
    size: [number, number],
    public mode: ScreenMode,
    private invalidate: () => void,
  ) {
    const st = document.createElement('style');
    st.textContent =
      PAGE_CSS +
      `
      #screen-layer{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1}
      .scr{width:${PAGE_W}px;height:${PAGE_H}px;overflow:hidden;background:#F2F2F4}
      #screen-layer .scr{position:absolute;left:0;top:0;transform-origin:0 0;backface-visibility:hidden}
      .scr.dim{pointer-events:none}
      #screen-layer .scr.dim{opacity:.76}
      html[data-night] #screen-layer .scr.dim{opacity:.69}
      .scr.dim::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:10;
        background:linear-gradient(112deg,rgba(232,241,255,.14),transparent 36%),linear-gradient(0deg,rgba(42,24,12,.065),transparent 45%);
        box-shadow:inset 0 0 12px rgba(0,0,0,.28)}
      @media(prefers-reduced-motion:no-preference){#screen-layer .scr{transition:opacity 260ms ease-out}}
      #screen-layer .scr:not(.dim){pointer-events:auto}`;
    document.head.appendChild(st);
    const [w, h] = size;
    this.corners = [
      new THREE.Vector3(-w / 2, h / 2, 0),
      new THREE.Vector3(w / 2, h / 2, 0),
      new THREE.Vector3(w / 2, -h / 2, 0),
      new THREE.Vector3(-w / 2, -h / 2, 0),
    ];
    this.el = document.createElement('div');
    this.layer = document.createElement('div');
    this.layer.id = 'screen-layer';
    const mat = screen.material as THREE.MeshBasicMaterial;
    if (mode === 'hic') {
      const c = renderer.domElement as HicCanvas;
      c.setAttribute('layoutsubtree', '');
      c.setAttribute('content', 'drawable');
      this.el.setAttribute('drawable', '');
      c.appendChild(this.el);
      const t = new THREE.DataTexture(new Uint8Array(PAGE_W * PAGE_H * 4), PAGE_W, PAGE_H);
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      t.anisotropy = 8;
      t.repeat.y = -1;
      t.offset.y = 1;
      t.needsUpdate = true;
      renderer.initTexture(t);
      this.tex = t;
      c.addEventListener('paint', () => this.upload());
      // Chrome repaints the element image on DOM changes, but a CSS transition's later frames need asking for:
      // keep requesting paints while any transition or animation in the page runs
      let running = 0;
      const pump = () => {
        if (running > 0) {
          c.requestPaint();
          requestAnimationFrame(pump);
        }
      };
      this.el.addEventListener('transitionrun', () => {
        if (running++ === 0) pump();
      });
      this.el.addEventListener('animationstart', () => {
        if (running++ === 0) pump();
      });
      const end = () => {
        running = Math.max(0, running - 1);
        c.requestPaint();
      };
      for (const ev of ['transitionend', 'transitioncancel', 'animationend', 'animationcancel'])
        this.el.addEventListener(ev, end);
    } else {
      // the overlay stays invisible until it sits on the screen quad and the room has painted (index.html: #screen-layer)
      this.el.style.visibility = 'hidden';
      (document.getElementById('stage-body') ?? document.body).appendChild(this.layer);
      this.layer.appendChild(this.el);
      if (matchMedia('(pointer: coarse)').matches) {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', 'Open projects');
        button.style.cssText =
          'position:absolute;inset:0;pointer-events:auto;touch-action:manipulation;background:none;border:0';
        button.addEventListener('click', () => nav.go({ at: 'screen', tab: 'photography' }));
        this.layer.appendChild(button);
        this.openScreen = button;
      }
      if (mode === 'snap') this.el.style.opacity = '0';
    }
    this.el.className = 'scr';
    mountScreen(this.el, () => this.changed());
    if (this.tex) {
      mat.map = this.tex;
      mat.color.set('#aca79f');
      mat.needsUpdate = true;
    }
    this.setInteractive(false);
  }
  private changed() {
    if (this.mode === 'hic') (this.renderer.domElement as HicCanvas).requestPaint?.();
    else if (this.mode === 'snap') void this.snap();
    else this.invalidate();
  }
  private upload() {
    const c = this.renderer.domElement as HicCanvas,
      gl = this.renderer.getContext() as HicGL;
    // the element image is in device pixels (2560x1440 on a 2x phone), so size the texture from it
    const sz = c.getElementImageDefaultSize?.(this.el);
    const w = Math.ceil(sz?.width ?? PAGE_W * devicePixelRatio),
      h = Math.ceil(sz?.height ?? PAGE_H * devicePixelRatio);
    if (!w || !h) return;
    let t = this.tex as THREE.DataTexture;
    if (t.image.width !== w || t.image.height !== h) {
      t.dispose();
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
      mat.needsUpdate = true;
    }
    const wt = (this.renderer.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture;
    this.renderer.state.bindTexture(gl.TEXTURE_2D, wt);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    try {
      gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.el);
    } catch (e) {
      console.warn('hic upload', e);
    }
    this.invalidate();
  }
  // html2canvas fallback: re-rasterise the page at most ~3x a second while it animates
  private async snap() {
    if (this.snapPending) return;
    const wait = Math.max(0, 320 - (performance.now() - this.lastSnap));
    this.snapPending = true;
    await new Promise((r) => setTimeout(r, wait));
    if (!this.h2c) this.h2c = (await import('html2canvas-pro')).default as never;
    const t0 = performance.now();
    const canvas = await this.h2c(this.el, {
      backgroundColor: '#FAFAF9',
      scale: 1,
      width: PAGE_W,
      height: PAGE_H,
      logging: false,
      onclone: (d: Document) => {
        const e = d.querySelector('.scr') as HTMLElement;
        e.style.opacity = '1';
        e.style.transform = 'none';
      },
    });
    this.snapMs.push(performance.now() - t0);
    this.lastSnap = performance.now();
    this.snapPending = false;
    const mat = this.screen.material as THREE.MeshBasicMaterial;
    if (!this.tex) {
      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      this.tex = t;
      mat.map = t;
      mat.color.set('#aca79f');
      mat.needsUpdate = true;
    } else {
      this.tex.image = canvas;
      this.tex.needsUpdate = true;
    }
    this.invalidate();
  }
  setInteractive(on: boolean) {
    this.interactive = on;
    this.el.classList.toggle('dim', !on);
    // away from the screen its DOM is out of the tab order (the room's keys and the bar come next, not a site's links)
    this.el.inert = !on;
    if (on)
      for (const f of this.el.querySelectorAll<HTMLElement>('.scr-page .scr-live'))
        if (f.closest<HTMLElement>('.scr-page')?.style.visibility !== 'hidden') f.focus({ preventScroll: true });
    if (this.mode !== 'hic') this.layer.style.pointerEvents = 'none';
  }
  // keep the DOM where the screen is drawn: CSS3D shows it there, HIC / snap use it for hit-testing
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
    if (this.openScreen) this.openScreen.hidden = !visible || (nav.get().at !== 'desk' && nav.get().at !== 'table');
    if (this.mode !== 'hic') this.layer.hidden = !visible;
    if (!visible) return;
    const m = homography(PAGE_W, PAGE_H, q);
    if (this.mode === 'hic') {
      (this.renderer.domElement as HicCanvas).updateElementGeometry(this.el, { canvasTransform: new DOMMatrix(m) });
    } else {
      this.layer.style.clipPath = `polygon(${q.map(({ x, y }) => `${x.toFixed(2)}px ${y.toFixed(2)}px`).join(',')})`;
      this.el.style.visibility = 'visible';
      this.el.style.transform = `matrix3d(${m.map((x) => +x.toFixed(7)).join(',')})`;
      this.layer.classList.add('placed');
    }
  }
}
