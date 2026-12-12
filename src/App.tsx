import { Suspense, useEffect, useState } from 'react';
import { usePhoneScreen } from './screen/Screen';
import { RoomBoundary, BrokenPill, breakRoom } from './system/Broken';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { World } from './world/World';
import { Ui } from './ui/Ui';
import { flip } from './actions';
import { SPREAD_COUNT, pageGrade } from './engine/passport40';
import { nav, usePlace } from './nav';
import { perf } from './perf';
import { clock } from './engine/clock';
import { engine, clicks } from './world/World';
import { room } from './store';
Object.assign(window, { __room: room });

const q = new URLSearchParams(location.search);
const T0 = performance.now();

function Ready() {
  const { invalidate, gl, scene, camera } = useThree();
  useEffect(() => {
    (window as unknown as { __invalidate: () => void }).__invalidate = invalidate;
    // ?clock=fixed: time only advances when a recorder calls __step(), one 60 fps frame per call
    Object.assign(window, {
      __step: (n = 1) =>
        new Promise<void>((res) => {
          const r0 = perf.renders;
          clock.step((1000 / 60) * n);
          if (document.querySelector('.scr iframe'))
            (gl.domElement as HTMLCanvasElement & { requestPaint?: () => void }).requestPaint?.();
          invalidate();
          const w = () => (perf.renders > r0 ? res() : requestAnimationFrame(w));
          requestAnimationFrame(w);
        }),
    });
    let gone = false;
    const world = engine!;
    if (world.dof) gl.setRenderTarget(world.dof.rt);
    const compile = gl.extensions.has('KHR_parallel_shader_compile')
      ? gl.compileAsync(scene, camera)
      : gl.compile(scene, camera);
    gl.setRenderTarget(null);
    void Promise.all([world.ready, compile])
      .then(() => {
        if (gone) return;
        world.drawable = true;
        invalidate();
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (gone || document.documentElement.classList.contains('broken')) return;
            perf.tti = performance.now() - T0;
            performance.mark('first-interactive-frame');
            document.documentElement.classList.add('live');
            Object.assign(window, { __ready: true });
            // the first spread streams in while nobody's looking, so the first open never waits
            const idle =
              (window as unknown as { requestIdleCallback?: (f: () => void, o?: object) => void })
                .requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1200));
            idle(() => world.passport.loadPages(), { timeout: 2500 });
          }),
        );
      })
      .catch(breakRoom);
    return () => {
      gone = true;
    };
  }, [invalidate, gl, scene, camera]);
  return null;
}

export function App() {
  const place = usePlace();
  const phone = usePhoneScreen();
  const waiting = phone && place.at === 'screen' && place.tab !== 'constellator';
  const [started, setStarted] = useState(!waiting);
  useEffect(() => {
    if (!waiting) setStarted(true);
  }, [waiting]);
  return (
    <>
      <RoomBoundary>
        {started && (
          <Canvas
            id="c"
            frameloop="demand"
            dpr={Math.min(devicePixelRatio, q.has('dpr') ? +q.get('dpr')! : 2)}
            shadows="variance"
            camera={{ fov: 40, near: 0.03, far: 30 }}
            gl={{ antialias: q.has('nodof'), powerPreference: 'high-performance', stencil: false }}
            onCreated={({ gl, scene }) => {
              gl.toneMapping = THREE.AgXToneMapping;
              gl.toneMappingExposure = +(q.get('exp') ?? 1);
              gl.shadowMap.autoUpdate = false;
              gl.shadowMap.needsUpdate = true;
              scene.background = new THREE.Color('#2b241f');
              gl.domElement.addEventListener('webglcontextlost', breakRoom);
            }}
            onPointerMissed={(e) => {
              if (
                e.type === 'click' &&
                document.documentElement.classList.contains('live') &&
                performance.now() - clicks.handled > 400 &&
                !engine?.monitor.el.contains(e.target as Node)
              )
                nav.up();
            }}
            aria-label="Mislav's room. The keys shown in the bar below move between places; Escape goes back."
          >
            <Suspense fallback={null}>
              <World />
              <Ready />
            </Suspense>
          </Canvas>
        )}
      </RoomBoundary>
      <BrokenPill />
      <Ui onProjectReady={() => setStarted(true)} />
    </>
  );
}

Object.assign(window, {
  __app: {
    go: (path: string) => {
      history.pushState(null, '', path);
      dispatchEvent(new PopStateEvent('popstate', { state: null }));
    },
    nav,
    flip,
    perf,
    clock,
    get moving() {
      return (
        !!engine &&
        (engine.rig.moving ||
          Math.abs(engine.seat - (nav.get().at === 'screen' ? 1 : 0)) > 0.002 ||
          engine.passport.busy ||
          engine.records.busy ||
          engine.binder.busy)
      );
    },
    get room() {
      return room.get();
    },
    counts: { passport: SPREAD_COUNT, binder: 8 },
    pageGrade,
    get engine() {
      return engine;
    },
  },
});
