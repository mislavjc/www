import type { Dispatch, Point } from '../world/protocol';
import { PAGE_CSS, PAGE_W, PAGE_H } from './page';
import { mountScreen } from '../screen/Screen';
import { nav } from '../nav';

export type ScreenMode = 'hic' | 'snap' | 'css3d';
export const HIC_OK =
  typeof WebGL2RenderingContext !== 'undefined' &&
  'texElementSubImage2D' in WebGL2RenderingContext.prototype &&
  'updateElementGeometry' in HTMLCanvasElement.prototype;

type HicCanvas = HTMLCanvasElement & {
  captureElementImage(el: Element): Transferable & { close(): void };
  requestPaint(): void;
  getElementImageDefaultSize?(el: Element): { width: number; height: number };
  updateElementGeometry(el: Element, o: { canvasTransform: DOMMatrix }): void;
};

// homography taking the page rect (0,0)-(w,h) onto quad q (TL, TR, BR, BL) in CSS px, as a CSS matrix3d array
export function homography(w: number, h: number, q: Point[]) {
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
  interactive = false;
  snapMs: number[] = [];
  private openScreen?: HTMLButtonElement;
  private unmount: () => void;
  private lifetime = new AbortController();
  private style = document.createElement('style');
  dispose() {
    this.lifetime.abort();
    this.style.remove();
    this.layer.remove();
    this.unmount();
  }

  private snapPending = false;
  private lastSnap = 0;
  private h2c: ((el: HTMLElement, o: object) => Promise<HTMLCanvasElement>) | null = null;
  private pending = false;
  private dirty = false;
  painted() {
    this.pending = false;
    if (this.dirty) (this.canvas as HicCanvas).requestPaint();
  }
  constructor(
    private canvas: HTMLCanvasElement,
    public mode: ScreenMode,
    private dispatch: Dispatch,
    private worker: boolean,
  ) {
    this.style.textContent =
      PAGE_CSS +
      `
      #screen-layer{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1}
      #screen-layer.underlay{z-index:0}
      #root:has(~ #screen-layer.underlay){z-index:1}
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
    document.head.appendChild(this.style);
    this.el = document.createElement('div');
    this.layer = document.createElement('div');
    this.layer.id = 'screen-layer';
    if (mode === 'hic') {
      const c = canvas as HicCanvas;
      c.setAttribute('layoutsubtree', '');
      c.setAttribute('content', 'drawable');
      this.el.setAttribute('drawable', '');
      c.appendChild(this.el);
      const { signal } = this.lifetime;
      c.addEventListener('paint', () => this.upload(), { signal });
      // Chrome repaints the element image on DOM changes, but a CSS transition's later frames need asking for:
      // keep requesting paints while any transition or animation in the page runs
      let running = 0,
        frame = 0;
      const pump = () => {
        c.requestPaint();
        frame = requestAnimationFrame(pump);
      };
      const start = () => {
        if (running++ === 0) pump();
      };
      const end = () => {
        running = Math.max(0, running - 1);
        if (!running) cancelAnimationFrame(frame);
        c.requestPaint();
      };
      signal.addEventListener('abort', () => cancelAnimationFrame(frame));
      for (const ev of ['transitionrun', 'animationstart']) this.el.addEventListener(ev, start, { signal });
      for (const ev of ['transitionend', 'transitioncancel', 'animationend', 'animationcancel'])
        this.el.addEventListener(ev, end, { signal });
    } else {
      // the overlay stays invisible until it sits on the screen quad and the room has painted (index.html: #screen-layer)
      this.el.style.visibility = 'hidden';
      if (mode === 'css3d') this.layer.style.background = '#2a2826';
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
    this.unmount = mountScreen(
      this.el,
      () => this.changed(),
      (site) => this.dispatch({ type: 'screenLight', site }),
    );
    this.setInteractive(false);
  }
  private changed() {
    if (this.lifetime.signal.aborted) return;
    if (this.mode === 'hic') (this.canvas as HicCanvas).requestPaint?.();
    else if (this.mode === 'snap') void this.snap();
  }
  private upload() {
    const c = this.canvas as HicCanvas;
    // the element image is in device pixels (2560x1440 on a 2x phone), so size the texture from it
    const sz = c.getElementImageDefaultSize?.(this.el);
    const w = Math.ceil(sz?.width ?? PAGE_W * devicePixelRatio),
      h = Math.ceil(sz?.height ?? PAGE_H * devicePixelRatio);
    if (!w || !h) return;

    if (this.pending) {
      this.dirty = true;
      return;
    }
    this.pending = true;
    this.dirty = false;
    const image = this.worker ? c.captureElementImage(this.el) : this.el;
    this.dispatch({ type: 'picture', image, width: w, height: h }, image instanceof HTMLElement ? [] : [image]);
  }
  private async snap() {
    if (this.snapPending) return;
    const wait = Math.max(0, 320 - (performance.now() - this.lastSnap));
    this.snapPending = true;
    await new Promise((r) => setTimeout(r, wait));
    if (this.lifetime.signal.aborted) return;
    if (!this.h2c) this.h2c = (await import('html2canvas-pro')).default as never;
    if (this.lifetime.signal.aborted) return;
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
    if (this.lifetime.signal.aborted) return;
    this.snapMs.push(performance.now() - t0);
    if (this.snapMs.length > 512) this.snapMs.shift();
    this.lastSnap = performance.now();
    this.snapPending = false;

    const image = await createImageBitmap(canvas, { imageOrientation: 'flipY' });
    if (this.lifetime.signal.aborted) return image.close();
    this.dispatch({ type: 'picture', image, width: canvas.width, height: canvas.height }, [image]);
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
  sync(q: Point[] | null, underlay: boolean) {
    const visible = !!q;
    if (this.openScreen) this.openScreen.hidden = !visible || (nav.get().at !== 'desk' && nav.get().at !== 'table');
    if (this.mode !== 'hic') this.layer.hidden = !visible;
    this.layer.classList.toggle('underlay', underlay);
    if (!visible) return;
    const m = homography(PAGE_W, PAGE_H, q);
    if (this.mode === 'hic') {
      (this.canvas as HicCanvas).updateElementGeometry(this.el, { canvasTransform: new DOMMatrix(m) });
    } else {
      this.layer.style.clipPath = `polygon(${q.map(({ x, y }) => `${x.toFixed(2)}px ${y.toFixed(2)}px`).join(',')})`;
      this.el.style.visibility = 'visible';
      this.el.style.transform = `matrix3d(${m.map((x) => +x.toFixed(7)).join(',')})`;
      this.layer.classList.add('placed');
    }
  }
}
