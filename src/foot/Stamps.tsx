import { useEffect, useRef } from 'react';
import { FIELD, draw, layout } from './stamps';

// The drift under the footer line. First paint is the poster (the same layout, rendered once by tools/footposter.mjs),
// and it stays as the fallback; the canvas takes over once the atlas is decoded and the footer is near the screen.
const PHONE = () => matchMedia('(max-width: 759px)').matches;
export function Stamps() {
  const box = useRef<HTMLDivElement>(null),
    cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = box.current!,
      canvas = cv.current!,
      ctx = canvas.getContext('2d')!;
    let kind: keyof typeof FIELD = PHONE() ? 'phone' : 'desk',
      L = layout(kind),
      H = FIELD[kind].H;
    let off = { dx: new Float32Array(L.length), dy: new Float32Array(L.length), da: new Float32Array(L.length) };
    let vel = { dx: new Float32Array(L.length), dy: new Float32Array(L.length), da: new Float32Array(L.length) };
    let img: HTMLImageElement | null = null,
      scale = 1,
      dpr = 1,
      width = 0,
      raf = 0,
      visible = false,
      last = 0;
    let mouse: { x: number; y: number } | null = null;
    const still = matchMedia('(prefers-reduced-motion: reduce)'),
      fine = matchMedia('(hover: hover) and (pointer: fine)');
    const size = () => {
      const k: keyof typeof FIELD = PHONE() ? 'phone' : 'desk';
      if (k !== kind) {
        kind = k;
        L = layout(k);
        H = FIELD[k].H;
        off = { dx: new Float32Array(L.length), dy: new Float32Array(L.length), da: new Float32Array(L.length) };
        vel = { dx: new Float32Array(L.length), dy: new Float32Array(L.length), da: new Float32Array(L.length) };
      }
      dpr = Math.min(2, devicePixelRatio || 1);
      width = el.clientWidth;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.height = H + 'px';
      el.style.height = H + 'px';
      paint();
    };
    const paint = () => {
      if (img) {
        draw(ctx, img, scale, dpr, L, width, H, off);
        el.dataset.live = '';
      }
    };
    // springs toward a lean away from the cursor: ≤ 6 px, ≤ 2°, falling off over 150 px
    const step = (t: number) => {
      raf = 0;
      const dt = Math.min(1 / 30, (t - (last || t)) / 1000) || 1 / 60;
      last = t;
      let moving = false;
      const K = 170,
        C = 2 * Math.sqrt(K) * 0.78;
      L.forEach((p, i) => {
        let tx = 0,
          ty = 0,
          ta = 0;
        if (mouse) {
          const cx = width - p.x,
            cy = p.y,
            ddx = cx - mouse.x,
            ddy = cy - mouse.y,
            d = Math.hypot(ddx, ddy);
          if (d < 150) {
            const f = (1 - d / 150) ** 2,
              n = d || 1;
            tx = (ddx / n) * 6 * f;
            ty = (ddy / n) * 6 * f;
            ta = (ddx >= 0 ? 1 : -1) * 0.035 * f;
          }
        }
        for (const [o, v, tg] of [
          [off.dx, vel.dx, tx],
          [off.dy, vel.dy, ty],
          [off.da, vel.da, ta],
        ] as const) {
          v[i] += (K * (tg - o[i]) - C * v[i]) * dt;
          o[i] += v[i] * dt;
          if (Math.abs(tg - o[i]) > 0.01 || Math.abs(v[i]) > 0.01) moving = true;
          else {
            o[i] = tg;
            v[i] = 0;
          }
        }
      });
      paint();
      if (moving && visible) raf = requestAnimationFrame(step);
      else last = 0;
    };
    const kick = () => {
      if (!raf && visible && img) raf = requestAnimationFrame(step);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || still.matches || !fine.matches) return;
      const r = el.getBoundingClientRect();
      const inside = e.clientY > r.top - 40 && e.clientY < r.bottom + 40;
      const m = inside ? { x: e.clientX - r.left, y: e.clientY - r.top } : null;
      if (!m && !mouse) return;
      mouse = m;
      kick();
    };
    const io = new IntersectionObserver(
      ([en]) => {
        visible = en.isIntersecting;
        if (visible && !img && fine.matches && !still.matches) {
          const i = new Image();
          scale = dpr > 1.25 ? 2 : 1;
          i.src = `/foot/stamps@${scale}x.webp`;
          i.decoding = 'async';
          i.decode()
            .then(() => {
              img = i;
              size();
            })
            .catch(() => {});
        }
        if (!visible) {
          mouse = null;
          if (raf) {
            cancelAnimationFrame(raf);
            raf = 0;
          }
        }
      },
      { rootMargin: '0px' },
    );
    io.observe(el);
    const ro = new ResizeObserver(() => size());
    ro.observe(el);
    addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => {
      if (mouse) {
        mouse = null;
        kick();
      }
    });
    size();
    return () => {
      io.disconnect();
      ro.disconnect();
      removeEventListener('pointermove', onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div className="ft-drift" ref={box} aria-hidden="true">
      <picture>
        <source media="(max-width: 759px)" srcSet="/foot/poster-phone.webp" />
        <img
          className="ft-poster"
          src="/foot/poster-desk.webp"
          alt=""
          decoding="async"
          loading="lazy"
          fetchPriority="low"
        />
      </picture>
      <canvas ref={cv} />
    </div>
  );
}
