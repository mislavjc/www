'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  CanvasTexture,
  PerspectiveCamera,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from 'three';

import { iaUrl, isReadable } from '../../lib/data';
import { useVariant } from '../../lib/variants';

import { choreographies, whiten, type Ends, type Pose } from './choreography';
import { LetterLine } from './letters3d';
import { createCtl, Magazine, windowKeys, type Ctl } from './magazine';
import { CoverMeta } from './meta';
import { paperSound, setSound } from './sound';
import { readerLayout, type ReaderLayout } from './stage';
import { useTextures } from './textures';
import { longDate, progressLabel, type ReaderProps } from './types';
import { flies } from './variants';

type Phase = 'fly' | 'read' | 'back';

type Timeline = { t: number; dir: -1 | 0 | 1 };

const useViewport = () => {
  const [size, setSize] = useState(() => ({
    W: typeof window === 'undefined' ? 1440 : window.innerWidth,
    H: typeof window === 'undefined' ? 900 : window.innerHeight,
  }));
  useEffect(() => {
    const onResize = () =>
      setSize({ W: window.innerWidth, H: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
};

const poseFrom = (
  rect: DOMRect | undefined,
  W: number,
  H: number,
  layout: ReaderLayout,
  spine: boolean,
  to: Pose,
): Pose => {
  if (!rect || rect.height < 2) return { ...to, z: -layout.h * 0.6, s: 0.4 };
  const s = rect.height / layout.h;
  return {
    x: rect.left + rect.width / 2 - W / 2,
    y: H / 2 - (rect.top + rect.height / 2),
    z: 0,
    rx: 0,
    ry: spine ? Math.PI / 2 : 0,
    rz: 0,
    s,
    dz: spine ? Math.max(0.2, rect.width / (layout.thick * s)) : 1,
  };
};

const SHADOW_INSET = 0.1;

const shadowTexture = () => {
  const size = 512;
  const inset = size * SHADOW_INSET;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.shadowColor = '#fff';
  ctx.shadowBlur = inset * 0.9;
  ctx.shadowOffsetX = size;
  ctx.fillStyle = '#fff';
  ctx.fillRect(inset - size, inset, size - inset * 2, size - inset * 2);
  return new CanvasTexture(canvas);
};

const Rig = ({
  layout,
  endsRef,
  timelineRef,
  choreo,
  ctlRef,
  turned,
  closeFrom,
  textures,
  whitenRef,
  tiltRef,
  onArrive,
  onFirstFrame,
  invalidateRef,
  children,
  issue,
}: {
  layout: ReaderLayout;
  endsRef: React.RefObject<Ends>;
  timelineRef: React.RefObject<Timeline>;
  choreo: (typeof choreographies)[string];
  ctlRef: React.RefObject<Ctl>;
  turned: number;
  closeFrom: number;
  textures: ReturnType<typeof useTextures>;
  whitenRef: React.RefObject<HTMLDivElement | null>;
  tiltRef: React.RefObject<{ x: number; y: number; cx: number; cy: number }>;
  onArrive: (dir: 1 | -1) => void;
  onFirstFrame: () => void;
  invalidateRef: React.RefObject<() => void>;
  children: React.ReactNode;
  issue: ReaderProps['request']['issue'];
}) => {
  const get = useThree((state) => state.get);
  const height = useThree((state) => state.size.height);
  const invalidate = useThree((state) => state.invalidate);
  const outer = useRef<Group>(null);
  const inner = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);
  const shadowMat = useRef<MeshBasicMaterial>(null);
  const first = useRef(true);
  const shadowMap = useMemo(() => shadowTexture(), []);
  useEffect(() => () => shadowMap.dispose(), [shadowMap]);

  useEffect(() => {
    invalidateRef.current = invalidate;
  }, [invalidate, invalidateRef]);

  useEffect(() => {
    const { camera } = get();
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.fov = 30;
    camera.position.set(0, 0, height / 2 / Math.tan((15 * Math.PI) / 180));
    camera.near = 10;
    camera.far = camera.position.z * 4;
    camera.updateProjectionMatrix();
    invalidate();
  }, [get, height, invalidate]);

  useFrame((_, delta) => {
    const ctl = ctlRef.current;
    const dt = Math.min(delta, 1 / 30);
    const tl = timelineRef.current;
    if (tl.dir !== 0) {
      const speed = tl.dir > 0 ? 1 : 1.25;
      tl.t = Math.min(
        1,
        Math.max(0, tl.t + ((dt * speed) / choreo.duration) * tl.dir),
      );
      if ((tl.dir > 0 && tl.t >= 1) || (tl.dir < 0 && tl.t <= 0)) {
        const dir = tl.dir;
        tl.dir = 0;
        onArrive(dir);
      }
    }
    const pose = choreo.pose(tl.t, endsRef.current);
    const { h, w, thick } = layout;

    const tv = tiltRef.current;
    const tiltMoving = Math.abs(tv.x - tv.cx) + Math.abs(tv.y - tv.cy) > 1e-4;
    tv.cx += (tv.x - tv.cx) * Math.min(1, dt * 6);
    tv.cy += (tv.y - tv.cy) * Math.min(1, dt * 6);
    const settled = tl.dir === 0 && tl.t >= 1 ? 1 : 0;

    const pivot = choreo.pivot === 'bottom' ? h / 2 : 0;
    if (outer.current && inner.current) {
      outer.current.position.set(pose.x, pose.y - pivot * pose.s, pose.z);
      outer.current.rotation.set(
        pose.rx + tv.cy * 0.1 * settled,
        pose.ry + tv.cx * 0.16 * settled,
        pose.rz,
      );
      outer.current.scale.set(pose.s, pose.s, pose.s * pose.dz);
      inner.current.position.y = pivot;
    }

    const white = whiten(tl.t);
    if (whitenRef.current)
      whitenRef.current.style.opacity = String(white * 0.985);

    if (shadow.current) {
      const f = ctl.f;
      const K = ctl.K;
      const left = ctl.shift - w * Math.min(1, Math.max(0, f));
      const right = ctl.shift + w * Math.min(1, Math.max(0, K - f));
      const lc = (left + right) / 2;
      const lw = right - left;
      const lift = Math.max(0, pose.z) / h;
      const cosY = Math.abs(Math.cos(pose.ry));
      const pw =
        pose.s * (lw * cosY + thick * pose.dz * Math.abs(Math.sin(pose.ry)));
      const ph = pose.s * h * (0.35 + 0.65 * Math.abs(Math.cos(pose.rx)));
      const spread = 1 + lift * 0.7;
      const fit = 1 / (1 - SHADOW_INSET * 2);
      shadow.current.scale.set(
        pw * spread * fit * 1.02,
        ph * spread * fit * 1.02,
        1,
      );
      shadow.current.position.set(
        pose.x + lc * pose.s * Math.cos(pose.ry) + lift * h * 0.06,
        pose.y - lift * h * 0.16 - 8 * pose.s,
        -thick - 4,
      );
      if (shadowMat.current)
        shadowMat.current.opacity = (white * 0.16) / (1 + lift * 2.5);
    }

    if (first.current) {
      first.current = false;
      onFirstFrame();
    }
    if (tl.dir !== 0 || tiltMoving) invalidate();
  });

  return (
    <>
      <mesh ref={shadow}>
        <planeGeometry />
        <meshBasicMaterial
          ref={shadowMat}
          color="#000000"
          alphaMap={shadowMap}
          transparent
          depthWrite={false}
          toneMapped={false}
          opacity={0}
        />
      </mesh>
      <group ref={outer}>
        <group ref={inner}>
          <Magazine
            issue={issue}
            layout={layout}
            ctlRef={ctlRef}
            turned={turned}
            closeFrom={closeFrom}
            textures={textures}
          />
        </group>
      </group>
      {children}
    </>
  );
};

/** ?slowmo=4 plays the fly-off four times slower, for judging the curves. */
const slowmo = () => {
  if (typeof window === 'undefined') return 1;
  const value = Number(
    new URLSearchParams(window.location.search).get('slowmo'),
  );
  return value > 0 ? value : 1;
};

export default function Scene3D({ request, source, onClose }: ReaderProps) {
  const { run, issue } = request;
  const readable = isReadable(issue);
  const { W, H } = useViewport();
  const layout = useMemo(
    () => readerLayout(W, H, issue, run.name),
    [W, H, issue, run.name],
  );
  const flyKey = useVariant('fly', flies);
  const [slow] = useState(slowmo);
  const base = choreographies[flyKey] ?? choreographies.a;
  const choreo = useMemo(
    () => ({ ...base, duration: base.duration * slow }),
    [base, slow],
  );
  const leaves = issue.leaves ?? 1;

  const ctlRef = useRef<Ctl>(createCtl(layout.sheets));
  const [turned, setTurned] = useState(0);
  const [closeFrom, setCloseFrom] = useState(-1);
  const [phase, setPhase] = useState<Phase>('fly');
  const [sound, setSoundOn] = useState(true);
  const timelineRef = useRef<Timeline>({ t: 0, dir: 1 });
  const whitenRef = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  const invalidateRef = useRef<() => void>(() => {});
  const tiltRef = useRef({ x: 0, y: 0, cx: 0, cy: 0 });

  const to = useMemo<Pose>(
    () => ({
      x: layout.cx - W / 2,
      y: H / 2 - layout.cy,
      z: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      s: 1,
      dz: 1,
    }),
    [layout, W, H],
  );
  const [initialFrom] = useState(() =>
    poseFrom(source.rect(), W, H, layout, request.source === 'spine', to),
  );
  const endsRef = useRef<Ends>({ from: initialFrom, to, h: layout.h });
  useEffect(() => {
    endsRef.current = { ...endsRef.current, to, h: layout.h };
    invalidateRef.current();
  }, [to, layout.h]);

  const keys = useMemo(
    () => windowKeys(issue, turned, layout.sheets),
    [issue, turned, layout.sheets],
  );
  const textures = useTextures(readable ? keys : keys.slice(0, 1));

  useEffect(() => {
    setSound(sound);
  }, [sound]);

  const flyBack = useCallback(() => {
    endsRef.current = {
      ...endsRef.current,
      from: poseFrom(
        source.rect(),
        W,
        H,
        layout,
        request.source === 'spine',
        to,
      ),
    };
    timelineRef.current.dir = -1;
    setPhase('back');
    invalidateRef.current();
  }, [source, W, H, layout, request.source, to]);

  const close = useCallback(() => {
    if (phase === 'back') return;
    shown.current = 0;
    if (phase === 'fly') {
      flyBack();
      return;
    }
    setPhase('back');
    const ctl = ctlRef.current;
    if (readable && ctl.N > 0) {
      ctl.drag = null;
      ctl.closeFrom = ctl.N;
      ctl.closing = 0;
      ctl.onClosed = () => {
        ctl.N = 0;
        ctl.closing = -1;
        ctl.theta.fill(0);
        ctl.vel.fill(0);
        ctl.bend.fill(0);
        setTurned(0);
        setCloseFrom(-1);
        flyBack();
      };
      setCloseFrom(ctl.N);
      paperSound(0.8);
      invalidateRef.current();
      return;
    }
    flyBack();
  }, [phase, readable, flyBack]);

  const onArrive = useCallback(
    (dir: 1 | -1) => {
      if (dir > 0) {
        setPhase('read');
        shown.current = 1;
        invalidateRef.current();
      } else {
        source.hide(false);
        onClose();
      }
    },
    [source, onClose],
  );

  useEffect(() => {
    const t = setTimeout(() => {
      if (timelineRef.current.t > 0.62) shown.current = 1;
      invalidateRef.current();
    }, choreo.duration * 650);
    return () => clearTimeout(t);
  }, [choreo.duration]);

  useEffect(() => () => source.hide(false), [source]);

  const turn = useCallback(
    (dir: 1 | -1) => {
      const ctl = ctlRef.current;
      if (phase !== 'read' || !readable || ctl.closing >= 0) return;
      const next = ctl.N + dir;
      if (next < 0 || next > ctl.K) return;
      const sheet = dir > 0 ? ctl.N : ctl.N - 1;
      ctl.vel[sheet] += dir * 2.5;
      ctl.N = next;
      setTurned(next);
      paperSound();
      invalidateRef.current();
    },
    [phase, readable],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowRight') turn(1);
      if (event.key === 'ArrowLeft') turn(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, turn]);

  const grab = useRef<{
    id: number;
    x: number;
    y: number;
    time: number;
    span: number;
    dir: 1 | -1;
    sheet: number;
    p: number;
    vx: number;
    lastX: number;
    lastT: number;
  } | null>(null);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const ctl = ctlRef.current;
    if (phase !== 'read' || !readable || ctl.closing >= 0) return;
    const spineX = layout.cx + ctl.shift;
    const dx = event.clientX - spineX;
    if (Math.abs(event.clientY - layout.cy) > layout.h / 2 + 24) return;
    if (Math.abs(dx) > layout.w + 24) return;
    let dir: 1 | -1;
    if (dx > 0 && ctl.N < ctl.K) dir = 1;
    else if (dx <= 0 && ctl.N > 0) dir = -1;
    else return;
    const sheet = dir > 0 ? ctl.N : ctl.N - 1;
    event.currentTarget.setPointerCapture(event.pointerId);
    grab.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: performance.now(),
      span: 2 * Math.max(Math.abs(dx), layout.w * 0.35),
      dir,
      sheet,
      p: 0,
      vx: 0,
      lastX: event.clientX,
      lastT: performance.now(),
    };
    ctl.drag = { sheet, theta: ctl.theta[sheet], lift: 0, dir };
    invalidateRef.current();
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const ctl = ctlRef.current;
    if (!readable) {
      tiltRef.current.x = (event.clientX - layout.cx) / W;
      tiltRef.current.y = (event.clientY - layout.cy) / H;
      invalidateRef.current();
      return;
    }
    const g = grab.current;
    if (!g || g.id !== event.pointerId || !ctl.drag) return;
    const now = performance.now();
    const travel = g.dir > 0 ? g.x - event.clientX : event.clientX - g.x;
    g.p = Math.min(1, Math.max(0, travel / g.span));
    const vx =
      (g.dir > 0 ? g.lastX - event.clientX : event.clientX - g.lastX) /
      Math.max(1, now - g.lastT);
    g.vx = g.vx * 0.6 + vx * 0.4;
    g.lastX = event.clientX;
    g.lastT = now;
    const angle = Math.acos(1 - 2 * g.p);
    ctl.drag.theta = g.dir > 0 ? angle : Math.PI - angle;
    const vy = Math.max(
      -1,
      Math.min(1, (event.clientY - layout.cy) / (layout.h / 2)),
    );
    ctl.drag.lift = -vy * 0.5 * g.dir;
    invalidateRef.current();
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const ctl = ctlRef.current;
    const g = grab.current;
    if (!g || g.id !== event.pointerId) return;
    grab.current = null;
    const moved = Math.hypot(event.clientX - g.x, event.clientY - g.y);
    const tap = moved < 6 && performance.now() - g.time < 400;
    const complete = tap || g.p > 0.5 || (g.vx > 0.35 && g.p > 0.03);
    ctl.drag = null;
    if (complete) {
      ctl.N += g.dir;
      setTurned(ctl.N);
      paperSound(tap ? 1 : 0.8);
    }
    invalidateRef.current();
  };

  const onFirstFrame = useCallback(() => {
    requestAnimationFrame(() => source.hide(true));
  }, [source]);

  const landed = phase === 'read';
  const dateText = longDate(issue);
  const titleBaseline = readable
    ? H / 2 - layout.textY
    : H / 2 - (layout.textY + layout.titleSize * 0.92);
  const progress = turned / layout.sheets;

  return (
    <div data-reader-overlay className="fixed inset-0 z-[120]">
      <div
        ref={whitenRef}
        className="absolute inset-0 bg-white"
        style={{ opacity: 0 }}
      />
      <Canvas
        className="!absolute inset-0"
        dpr={[1, 2]}
        frameloop="demand"
        flat
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        camera={{ fov: 30, near: 10, far: 20000, position: [0, 0, 1600] }}
        onCreated={({ gl }) => {
          gl.localClippingEnabled = true;
        }}
      >
        <Rig
          layout={layout}
          endsRef={endsRef}
          timelineRef={timelineRef}
          choreo={choreo}
          ctlRef={ctlRef}
          turned={turned}
          closeFrom={closeFrom}
          textures={textures}
          whitenRef={whitenRef}
          tiltRef={tiltRef}
          onArrive={onArrive}
          onFirstFrame={onFirstFrame}
          invalidateRef={invalidateRef}
          issue={issue}
        >
          {readable ? (
            <>
              <LetterLine
                text={run.name}
                x={layout.textX - W / 2}
                y={titleBaseline}
                size={layout.titleSize}
                shown={shown}
              />
              <LetterLine
                text={dateText}
                x={layout.textRight - W / 2}
                y={titleBaseline}
                size={layout.titleSize}
                align="right"
                color="#a3a3a3"
                delay={0.12}
                shown={shown}
              />
            </>
          ) : (
            <>
              <LetterLine
                text={run.name}
                x={layout.textX - W / 2}
                y={titleBaseline}
                size={layout.titleSize}
                shown={shown}
              />
              <LetterLine
                text={dateText}
                x={layout.textX - W / 2}
                y={titleBaseline - layout.titleSize * 0.98}
                size={layout.titleSize}
                color="#a3a3a3"
                delay={0.14}
                shown={shown}
              />
            </>
          )}
        </Rig>
      </Canvas>

      <div
        className="absolute inset-0"
        style={{
          cursor: readable && landed ? 'grab' : 'default',
          touchAction: 'none',
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => {
          tiltRef.current.x = 0;
          tiltRef.current.y = 0;
          invalidateRef.current();
        }}
      />

      <div
        className="bi-mono pointer-events-none absolute inset-x-0 top-0 flex items-baseline justify-between px-6 py-5 transition-opacity duration-500 md:px-12"
        style={{ opacity: landed ? 1 : 0 }}
      >
        <span>
          {run.name} <span className="text-neutral-500">· {issue.label}</span>
        </span>
        <span className="pointer-events-auto flex gap-6">
          {readable ? (
            <a
              className="bi-link"
              href={iaUrl(issue.id)}
              target="_blank"
              rel="noreferrer"
            >
              archive.org ↗
            </a>
          ) : null}
          <button type="button" className="bi-link uppercase" onClick={close}>
            Close
          </button>
        </span>
      </div>

      {readable ? (
        <div
          className="bi-mono pointer-events-none absolute transition-opacity duration-500"
          style={{
            opacity: landed ? 1 : 0,
            left: layout.cx - layout.w,
            width: layout.w * 2,
            top: layout.cy + layout.h / 2 + 26,
          }}
        >
          <div className="h-px w-full bg-neutral-200">
            <div
              className="h-px bg-neutral-900 transition-[width] duration-500 ease-out"
              style={{ width: progress * 100 + '%' }}
            />
          </div>
          <div className="mt-3 flex justify-between">
            <span>{progressLabel(turned, leaves)}</span>
            <span className="hidden text-neutral-500 lg:inline">
              Drag a page, or use ← →
            </span>
            <button
              type="button"
              className="bi-link pointer-events-auto uppercase"
              onClick={() => setSoundOn((s) => !s)}
            >
              Sound {sound ? 'on' : 'off'}
            </button>
          </div>
        </div>
      ) : (
        <div
          className="absolute transition-opacity duration-700"
          style={{
            opacity: landed ? 1 : 0,
            left: layout.textX,
            width: layout.textRight - layout.textX,
            top: layout.textY + layout.titleSize * 2.3,
          }}
        >
          <CoverMeta run={run} issue={issue} onClose={close} />
        </div>
      )}
    </div>
  );
}
