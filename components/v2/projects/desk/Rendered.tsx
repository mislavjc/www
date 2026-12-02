import { type RefObject, useEffect, useRef, useState } from 'react';
import {
  animate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  type MotionValue,
} from 'motion/react';

import { projects, type ProjectId } from './data';
import { JewelCase } from './media';
import { SafariDesk, W, H, VIEW, pageH } from './SafariTabs';

const BASE = '/v2/projects/render/';
const FRAME = {
  w: 1920,
  h: 1200,
  quad: [
    [100.5408, 117.0936],
    [1819.4592, 117.0936],
    [1819.4592, 1082.9076],
    [100.5408, 1082.9076],
  ] as [number, number][],
};

function useMV(mv: MotionValue<number>) {
  const [v, setV] = useState(mv.get());
  useMotionValueEvent(mv, 'change', setV);
  return v;
}

function useViewport(ref: RefObject<HTMLDivElement | null>) {
  const [vp, setVp] = useState({ w: 1280, h: 900 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() =>
      setVp({ w: el.clientWidth, h: innerHeight }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return vp;
}

function matrix3d(quad: [number, number][]) {
  const src = [
    [0, 0],
    [W, 0],
    [W, H],
    [0, H],
  ];
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = quad[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++)
      if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  const h = b.map((v, i) => v / A[i][i]);
  return (
    'matrix3d(' +
    [
      h[0],
      h[3],
      0,
      h[6],
      h[1],
      h[4],
      0,
      h[7],
      0,
      0,
      1,
      0,
      h[2],
      h[5],
      0,
      1,
    ].join(',') +
    ')'
  );
}

export function ProjectsDesk({ reduced: reducedProp }: { reduced?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const vp = useViewport(rootRef);
  const mobile = vp.w < 700;
  const prefersReduced = useReducedMotion();
  const reduced = reducedProp ?? Boolean(prefersReduced);
  const [tabs, setTabs] = useState<ProjectId[]>([]);
  const [active, setActive] = useState<ProjectId | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [announce, setAnnounce] = useState('');
  const enter = useMotionValue(1);
  const scroll = useMotionValue(0);
  const enterV = useMV(enter);
  const scrollV = useMV(scroll);
  const saved = useRef<Partial<Record<ProjectId, number>>>({});
  const userScrolled = useRef(false);
  const screenRef = useRef<HTMLDivElement>(null);

  const strip = mobile ? 150 : 132;
  const stageW = vp.w;
  const stageH = mobile
    ? Math.round((vp.w * FRAME.h) / FRAME.w)
    : Math.max(
        420,
        Math.min(Math.round((vp.w * FRAME.h) / FRAME.w), vp.h - strip - 72),
      );
  const [[x0, y0], , [x1, y1]] = FRAME.quad;
  const cover = Math.max(stageW / FRAME.w, stageH / FRAME.h);
  const fit = Math.min(
    stageW / ((x1 - x0) * 1.05),
    stageH / ((y1 - y0) * 1.07),
  );
  const k = Math.min(cover, fit);
  const ox = (stageW - FRAME.w * k) / 2;
  const oy = (stageH - FRAME.h * k) / 2;
  const quad = FRAME.quad.map(
    ([x, y]) => [ox + x * k, oy + y * k] as [number, number],
  );

  const focus = (id: ProjectId) => {
    if (active) saved.current[active] = scroll.get();
    scroll.stop();
    scroll.set(saved.current[id] ?? 0);
    userScrolled.current = false;
    setActive(id);
  };

  const openTab = (i: number) => {
    const p = projects[i];
    if (tabs.includes(p.id)) {
      focus(p.id);
      setAnnounce(p.name + ' tab focused');
      return;
    }
    setTabs((t) => [...t, p.id]);
    focus(p.id);
    if (reduced) enter.set(1);
    else {
      enter.set(0);
      animate(enter, 1, { type: 'spring', stiffness: 260, damping: 30 });
    }
    setAnnounce(p.name + ' opened in a new tab. ' + p.description);
  };

  const closeTab = (id: ProjectId | null) => {
    if (!id) return;
    const i = tabs.indexOf(id);
    if (i < 0) return;
    const next = tabs.filter((t) => t !== id);
    delete saved.current[id];
    setTabs(next);
    if (active === id) {
      const n = next[Math.min(i, next.length - 1)] ?? null;
      scroll.stop();
      scroll.set(n ? (saved.current[n] ?? 0) : 0);
      setActive(n);
    }
    setAnnounce(projects.find((p) => p.id === id)!.name + ' ejected');
  };

  useEffect(() => {
    if (!active || reduced) return;
    const max = Math.max(0, pageH(active) - VIEW);
    if (max < 40) return;
    const run = { stop: false };
    const t = setTimeout(async () => {
      while (!run.stop && !userScrolled.current) {
        await new Promise<void>((r) =>
          animate(scroll, max, {
            duration: max / 90,
            ease: 'easeInOut',
            onComplete: () => r(),
          }),
        );
        if (run.stop || userScrolled.current) break;
        await new Promise((r) => setTimeout(r, 1600));
        await new Promise<void>((r) =>
          animate(scroll, 0, {
            duration: max / 160,
            ease: 'easeInOut',
            onComplete: () => r(),
          }),
        );
        await new Promise((r) => setTimeout(r, 1600));
      }
    }, 2200);
    return () => {
      run.stop = true;
      clearTimeout(t);
      scroll.stop();
    };
  }, [active, reduced]);

  useEffect(() => {
    const el = screenRef.current;
    if (!el) return;
    const on = (e: WheelEvent) => {
      if (!active) return;
      e.preventDefault();
      userScrolled.current = true;
      scroll.stop();
      const max = Math.max(0, pageH(active) - VIEW);
      scroll.set(Math.max(0, Math.min(max, scroll.get() + e.deltaY)));
    };
    el.addEventListener('wheel', on, { passive: false });
    return () => el.removeEventListener('wheel', on);
  }, [active]);

  const caseW = mobile ? 62 : 84;
  const label =
    hover !== null ? projects[hover] : projects.find((p) => p.id === active);

  return (
    <div
      ref={rootRef}
      onKeyDown={(e) => {
        if (e.key === 'Escape') closeTab(active);
      }}
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        background: '#1A1714',
        fontFamily: 'var(--font-v2), system-ui, sans-serif',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: stageW,
          height: stageH,
          overflow: 'hidden',
          flex: 'none',
          background: '#2A241E',
        }}
      >
        <img
          src={BASE + 'still.webp'}
          alt=""
          aria-hidden
          style={{
            position: 'absolute',
            inset: -40,
            width: 'calc(100% + 80px)',
            height: 'calc(100% + 80px)',
            objectFit: 'cover',
            filter: 'blur(24px) brightness(.8)',
          }}
        />
        <video
          src={reduced ? undefined : BASE + 'loop.mp4'}
          poster={BASE + 'still.webp'}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden
          style={{
            position: 'absolute',
            left: ox,
            top: oy,
            width: FRAME.w * k,
            height: FRAME.h * k,
            objectFit: 'fill',
            maskImage:
              k < cover
                ? 'linear-gradient(to right, transparent, #000 5%, #000 95%, transparent), linear-gradient(to bottom, transparent, #000 5%, #000 95%, transparent)'
                : undefined,
            WebkitMaskImage:
              k < cover
                ? 'linear-gradient(to right, transparent, #000 5%, #000 95%, transparent), linear-gradient(to bottom, transparent, #000 5%, #000 95%, transparent)'
                : undefined,
            maskComposite: 'intersect',
            WebkitMaskComposite: 'source-in',
          }}
        />
        <div
          ref={screenRef}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: W,
            height: H,
            transformOrigin: '0 0',
            transform: matrix3d(quad),
            isolation: 'isolate',
          }}
        >
          <SafariDesk
            tabs={tabs}
            active={active}
            scroll={scrollV}
            enter={enterV}
            onSelect={focus}
            onClose={closeTab}
            onEject={() => closeTab(active)}
          />
          <img
            src={BASE + 'light.webp'}
            alt=""
            aria-hidden
            style={{
              position: 'absolute',
              inset: 0,
              width: W,
              height: H,
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          />
          <div
            aria-hidden
            style={{
              position: 'absolute',
              inset: 0,
              background: '#F6F2EC',
              mixBlendMode: 'multiply',
              pointerEvents: 'none',
            }}
          />
        </div>
        <div
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background:
              'radial-gradient(ellipse at 50% 48%, transparent 58%, rgba(10,6,2,.28) 100%)',
          }}
        />
      </div>
      <div
        style={{
          height: strip,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: 10,
          paddingBottom: 14,
        }}
      >
        <div
          role="list"
          aria-label="Project discs"
          style={{
            display: 'flex',
            gap: mobile ? 10 : 14,
            alignItems: 'flex-end',
            overflowX: 'auto',
            maxWidth: '100%',
            padding: '18px 16px 0',
          }}
        >
          {projects.map((p, i) => {
            const open = tabs.includes(p.id);
            const up = p.id === active ? -14 : hover === i ? -8 : open ? -4 : 0;
            return (
              <div role="listitem" key={p.id} style={{ position: 'relative' }}>
                <button
                  type="button"
                  aria-label={
                    (open ? 'Show ' : 'Open ') + p.name + '. ' + p.description
                  }
                  aria-pressed={p.id === active}
                  onClick={() => openTab(i)}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  style={{
                    display: 'block',
                    padding: 0,
                    border: 0,
                    background: 'none',
                    cursor: 'pointer',
                    transform: 'translateY(' + up + 'px)',
                    transition: reduced
                      ? 'none'
                      : 'transform 260ms cubic-bezier(.2,.8,.2,1)',
                  }}
                >
                  <JewelCase project={p} width={caseW} />
                </button>
                <span
                  style={{
                    position: 'absolute',
                    left: '50%',
                    bottom: -9,
                    width: 4,
                    height: 4,
                    marginLeft: -2,
                    borderRadius: 2,
                    background: open ? '#E7E2DA' : 'transparent',
                  }}
                />
              </div>
            );
          })}
        </div>
        <div
          style={{
            height: 20,
            fontSize: 15,
            whiteSpace: 'nowrap',
            color: '#E7E2DA',
          }}
        >
          {label ? (
            <>
              <span style={{ fontWeight: 600, fontStretch: '125%' }}>
                {label.name}
              </span>{' '}
              <span style={{ color: '#A39C91', fontStretch: '62%' }}>
                {label.year === 'TBC' ? '' : label.year}
              </span>
            </>
          ) : (
            <span style={{ color: '#A39C91', fontStretch: '62%' }}>
              {mobile
                ? 'Tap a disc to open its site.'
                : 'Click a disc to open its site in a tab. Esc or Eject closes the tab.'}
            </span>
          )}
        </div>
      </div>
      {mobile && label && (
        <div
          style={{
            padding: '0 16px 32px',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            color: '#E7E2DA',
          }}
        >
          <span style={{ color: '#A39C91' }}>{label.description}</span>
          <a
            href={label.url}
            target="_blank"
            rel="noreferrer"
            style={{ color: '#fff' }}
          >
            {label.host} ↗
          </a>
        </div>
      )}
      <div
        aria-live="polite"
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          clip: 'rect(0 0 0 0)',
        }}
      >
        {announce}
      </div>
    </div>
  );
}
