// FS3's stamp drift: the 54 visited countries' green map stamps lying in a drift that rises to the right and runs off
// the bottom of the page. One atlas (shadows baked), a seeded layout anchored to the right edge (so the poster image
// and the canvas agree at any width), drawn only where it's in the canvas. On a fine pointer, stamps near the cursor
// lean away (≤ 6 px, ≤ 2°) and spring back; touch and reduced motion get the still drawing. Renders only while in view
// and moving.
export type Layout = { x: number; y: number; r: number; k: number; s: number }[];
export const META = { cols: 8, w: 120, h: 144, pad: 14 };
export const COUNT = 54;
const rng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
// virtual field: VW wide, H tall; x is measured from the right edge (x = 0 is the right edge, x = VW the far left)
export const FIELD = {
  desk: { VW: 1920, H: 300, s: 1, seed: 47, top: 34, fall: 150, run: 1400 },
  phone: { VW: 640, H: 210, s: 0.54, seed: 11, top: 20, fall: 84, run: 390 },
};
export function layout(kind: keyof typeof FIELD): Layout {
  const f = FIELD[kind],
    r = rng(f.seed),
    out: Layout = [],
    sw = META.w * f.s,
    sh = META.h * f.s;
  const order = [...Array(COUNT).keys()].sort(() => r() - 0.5);
  let n = 0;
  // columns from the right edge leftwards; the drift's crest is highest at the right and falls toward the left over
  // one screen width, then levels off. Stamps hang from the crest in loose rows until they're past the page's bottom.
  for (let x = sw * 0.2; x < f.VW + sw; x += sw * (0.8 + r() * 0.14)) {
    const crest = f.top + f.fall * Math.min(1, x / f.run) + (r() - 0.5) * sh * 0.22;
    for (let row = 0, y = crest + sh / 2; y < f.H + sh * 0.35; row++, y += sh * (0.74 + r() * 0.12)) {
      out.push({
        x: x + (r() - 0.5) * sw * 0.3,
        y: y + (r() - 0.5) * sh * 0.12,
        r: (r() - 0.5) * 0.5,
        k: order[n++ % COUNT],
        s: f.s * (0.95 + r() * 0.1),
      });
    }
  }
  // lower stamps lie on top: the drift is a pile, and its front edge is the bottom of the page
  return out.sort((a, b) => a.y - b.y);
}
export function draw(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  scale: number,
  dpr: number,
  L: Layout,
  width: number,
  H: number,
  off?: { dx: Float32Array; dy: Float32Array; da: Float32Array },
) {
  const { cols, w, h, pad } = META,
    cw = (w + 2 * pad) * scale,
    ch = (h + 2 * pad) * scale;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  L.forEach((p, i) => {
    const cx = width - p.x + (off?.dx[i] ?? 0),
      cy = p.y + (off?.dy[i] ?? 0),
      dw = (w + 2 * pad) * p.s,
      dh = (h + 2 * pad) * p.s,
      ext = dw * 0.8;
    if (cx < -ext || cx > width + ext || cy - ext > H) return;
    const a = p.r + (off?.da[i] ?? 0),
      c = Math.cos(a) * dpr,
      sn = Math.sin(a) * dpr;
    ctx.setTransform(c, sn, -sn, c, cx * dpr, cy * dpr);
    ctx.drawImage(img, (p.k % cols) * cw, Math.floor(p.k / cols) * ch, cw, ch, -dw / 2, -dh / 2, dw, dh);
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
// the poster: the same drift at 2x on its own canvas (tools/footposter.mjs saves it as public/foot/poster-<kind>.webp)
(window as unknown as { __footPoster?: (k: keyof typeof FIELD) => Promise<string> }).__footPoster = async (k) => {
  const f = FIELD[k],
    img = new Image();
  img.src = '/foot/stamps@2x.webp';
  await img.decode();
  const c = document.createElement('canvas');
  c.width = f.VW * 2;
  c.height = f.H * 2;
  draw(c.getContext('2d')!, img, 2, 2, layout(k), f.VW, f.H);
  return c.toDataURL('image/webp', 0.8);
};
