'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Canvas,
  type ThreeEvent,
  useFrame,
  useThree,
} from '@react-three/fiber';
import * as THREE from 'three';

import {
  faceLon,
  nearestEquivalent,
  sim,
  step,
  TILT,
  velocityForDistance,
} from './sim';
import { HOME_LON, VISITS } from './visits';

import styles from './globe.module.css';

const R = 1;
const ARC_R = 1.036;
const FLOOR = -1.34;
const BASE_H = 0.045;
const BASE_R = 0.66;
const FOV = 27;
const LOOK_Y = -0.16;
const CELL = 8;
const IDS_URL = '/v2/globe/ids-2k.png';
const RAMP = ' .\u00b7:;+*xoO#%@';

type Ids = {
  w: number;
  h: number;
  px: Uint8ClampedArray;
  texture: THREE.Texture;
};
type HoverInfo = { id: number; x: number; y: number } | null;

const hoverUniform = { value: 0 };

const hasWebGL = () => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
};

// One PNG drives hover: R = visited index, G = land, B = graticule.
const loadIds = () =>
  new Promise<Ids>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) return reject(new Error('No 2D context'));
      g.drawImage(img, 0, 0);
      const texture = new THREE.Texture(img);
      texture.colorSpace = THREE.NoColorSpace;
      texture.minFilter = THREE.NearestFilter;
      texture.magFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
      texture.needsUpdate = true;
      resolve({
        w: img.width,
        h: img.height,
        px: g.getImageData(0, 0, img.width, img.height).data,
        texture,
      });
    };
    img.onerror = reject;
    img.src = IDS_URL;
  });

const idAt = (ids: Ids, uv: THREE.Vector2) => {
  const x = Math.min(ids.w - 1, Math.floor(uv.x * ids.w));
  const y = Math.min(ids.h - 1, Math.floor((1 - uv.y) * ids.h));
  return ids.px[(y * ids.w + x) * 4] ?? 0;
};

// Scene pass writes R = diffuse, G = material code, B = hovered; the ASCII pass maps them to glyphs.
const globeMaterial = (idMap: THREE.Texture) =>
  new THREE.ShaderMaterial({
    uniforms: { idMap: { value: idMap }, hoverId: hoverUniform },
    vertexShader:
      'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D idMap; uniform float hoverId; varying vec2 vUv; varying vec3 vN;
      void main(){
        vec3 t = texture2D(idMap, vUv).rgb;
        float id = floor(t.r * 255.0 + 0.5);
        vec3 L = normalize(vec3(-0.45, 0.55, 0.75));
        float diff = max(dot(normalize(vN), L), 0.0) * 0.8 + 0.2;
        float code = id > 0.5 ? 0.8 : (t.g > 0.5 ? 0.6 : (t.b > 0.4 ? 0.4 : 0.2));
        float hov = step(0.5, hoverId) * (1.0 - step(0.5, abs(id - hoverId)));
        gl_FragColor = vec4(diff, code, hov, 1.0);
      }`,
  });

const steelMaterial = () =>
  new THREE.ShaderMaterial({
    vertexShader:
      'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vP = mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 vN; varying vec3 vP;
      void main(){
        vec3 n = normalize(vN); vec3 v = normalize(-vP);
        vec3 L = normalize(vec3(-0.45, 0.7, 0.6));
        float d = max(dot(n, L), 0.0);
        float s = pow(max(dot(reflect(-L, n), v), 0.0), 18.0);
        gl_FragColor = vec4(clamp(0.12 + d * 0.3 + s * 0.6, 0.0, 1.0), 1.0, 0.0, 1.0);
      }`,
  });

const roundedRectProfile = (
  cx: number,
  hw: number,
  hh: number,
  rad: number,
  seg = 5,
) => {
  const pts: THREE.Vector2[] = [];
  const corners: [number, number, number][] = [
    [cx + hw - rad, -hh + rad, -Math.PI / 2],
    [cx + hw - rad, hh - rad, 0],
    [cx - hw + rad, hh - rad, Math.PI / 2],
    [cx - hw + rad, -hh + rad, Math.PI],
  ];
  for (const [x, y, a0] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push(new THREE.Vector2(x + Math.cos(a) * rad, y + Math.sin(a) * rad));
    }
  }
  pts.push(pts[0].clone());
  return pts;
};

const lathe = (pts: number[][], segments: number) =>
  new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  );

const StandBase = ({ steel }: { steel: THREE.Material }) => {
  const base = useMemo(
    () =>
      lathe(
        [
          [0, 0],
          [BASE_R - 0.03, 0],
          [BASE_R - 0.008, 0.004],
          [BASE_R, 0.016],
          [BASE_R - 0.002, 0.03],
          [BASE_R - 0.014, BASE_H - 0.004],
          [BASE_R - 0.04, BASE_H],
          [0.2, BASE_H + 0.006],
          [0.06, BASE_H + 0.009],
          [0, BASE_H + 0.009],
        ],
        128,
      ),
    [],
  );
  const stemTop = -ARC_R;
  const stemBottom = FLOOR + BASE_H + 0.009;
  return (
    <group>
      <mesh geometry={base} material={steel} position={[0, FLOOR, 0]} />
      <mesh material={steel} position={[0, stemBottom + 0.012, 0]}>
        <cylinderGeometry args={[0.046, 0.054, 0.024, 48]} />
      </mesh>
      <mesh material={steel} position={[0, (stemTop + stemBottom) / 2, 0]}>
        <cylinderGeometry args={[0.019, 0.019, stemTop - stemBottom, 32]} />
      </mesh>
    </group>
  );
};

const Arc = ({ steel }: { steel: THREE.Material }) => {
  const { bar, cap } = useMemo(() => {
    const ext = 0.07;
    const bar = new THREE.LatheGeometry(
      roundedRectProfile(ARC_R, 0.011, 0.027, 0.007),
      220,
      -ext,
      Math.PI + 2 * ext,
    );
    bar.rotateX(Math.PI / 2);
    const cap = lathe(
      [
        [0, 0],
        [0.034, 0],
        [0.034, 0.008],
        [0.03, 0.02],
        [0.018, 0.03],
        [0.006, 0.034],
        [0, 0.0345],
      ],
      48,
    );
    return { bar, cap };
  }, []);
  return (
    <group>
      <mesh geometry={bar} material={steel} />
      {[0, Math.PI].map((rz) => (
        <group key={rz} rotation={[0, 0, rz]}>
          <mesh
            material={steel}
            position={[0, ARC_R + 0.011, 0]}
            geometry={cap}
          />
          <mesh material={steel} position={[0, (R + ARC_R) / 2, 0]}>
            <cylinderGeometry args={[0.007, 0.007, ARC_R - R + 0.02, 16]} />
          </mesh>
          <mesh material={steel} position={[0, R + 0.002, 0]}>
            <cylinderGeometry args={[0.022, 0.026, 0.006, 32]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const Model = ({
  ids,
  onHover,
  onReady,
}: {
  ids: Ids;
  onHover: (h: HoverInfo) => void;
  onReady: () => void;
}) => {
  const spin = useRef<THREE.Group>(null);
  const swing = useRef<THREE.Group>(null);
  const ready = useRef(false);
  const globe = useMemo(() => globeMaterial(ids.texture), [ids]);
  const steel = useMemo(() => steelMaterial(), []);

  useFrame((state, delta) => {
    const moving = step(Math.min(delta, 1 / 30));
    spin.current?.rotation.set(0, sim.s, 0);
    swing.current?.rotation.set(sim.ax, 0, sim.az);
    if (moving) state.invalidate();
    if (!ready.current) {
      ready.current = true;
      requestAnimationFrame(onReady);
    }
  });

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (sim.dragging || !e.uv) return;
    const id = idAt(ids, e.uv);
    hoverUniform.value = id;
    onHover(
      id ? { id, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY } : null,
    );
  };
  const onOut = () => {
    hoverUniform.value = 0;
    onHover(null);
  };

  return (
    <>
      <group position={[0, -ARC_R, 0]}>
        <group ref={swing}>
          <group position={[0, ARC_R, 0]} rotation={[0, 0, -TILT]}>
            <Arc steel={steel} />
            <group ref={spin}>
              <mesh
                material={globe}
                onPointerMove={onMove}
                onPointerDown={onMove}
                onPointerOut={onOut}
              >
                <sphereGeometry args={[R, 160, 112]} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
      <StandBase steel={steel} />
    </>
  );
};

const Framing = () => {
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const cam = get().camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    const t = Math.tan(((FOV / 2) * Math.PI) / 180);
    // fit 2.62 tall (base to arc cap) and 2.5 wide (globe and arc)
    const d = Math.max(1.4 / t, 1.32 / (t * aspect)) * 1.04;
    const el = 0.11;
    cam.fov = FOV;
    cam.position.set(0, LOOK_Y + Math.sin(el) * d, Math.cos(el) * d);
    cam.lookAt(0, LOOK_Y, 0);
    cam.updateProjectionMatrix();
    invalidate();
  }, [get, size, invalidate]);
  return null;
};

const glyphAtlas = (px: number) => {
  const c = document.createElement('canvas');
  c.width = px * RAMP.length;
  c.height = px;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `600 ${Math.round(px * 1.12)}px ui-monospace, "SF Mono", Menlo, "DejaVu Sans Mono", monospace`;
    for (let i = 0; i < RAMP.length; i++) {
      g.fillText(RAMP.charAt(i), i * px + px / 2, px / 2 + px * 0.06);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
};

// Mono light: coverage = importance band + shade, so the shadow side gets denser like an engraving.
const asciiFrag = `uniform sampler2D tScene; uniform sampler2D tGlyph; uniform vec2 uCells; uniform float uCellPx; uniform float uN;
  float glyph(float idx, vec2 local){
    vec2 px = (floor(local * uCellPx) + 0.5) / uCellPx;
    return texture2D(tGlyph, vec2((idx + px.x) / uN, px.y)).r;
  }
  void main(){
    vec2 cellId = floor(gl_FragCoord.xy / uCellPx);
    vec2 local = fract(gl_FragCoord.xy / uCellPx);
    vec4 s = texture2D(tScene, (cellId + 0.5) / uCells);
    float code = s.g, diff = s.r, hov = s.b, on = s.a;
    float isOcean = step(0.1, code) * (1.0 - step(0.5, code));
    float grat = step(0.3, code) * (1.0 - step(0.5, code));
    float isLand = step(0.5, code) * (1.0 - step(0.7, code));
    float isVis = step(0.7, code) * (1.0 - step(0.9, code));
    float isSteel = step(0.9, code);
    vec3 IKB = vec3(0.0, 0.184, 0.655);
    float shade = 1.0 - clamp(diff, 0.0, 1.0);
    float d = isOcean * (0.09 + grat * 0.18 + shade * 0.1) + isLand * (0.52 + shade * 0.2) + isVis * (0.8 + shade * 0.2);
    d += isSteel * clamp(0.82 - diff * 0.95, 0.06, 0.8);
    d = clamp(d * on, 0.0, 0.999);
    float g = glyph(floor(d * uN), local);
    vec3 bg = vec3(0.980, 0.980, 0.976);
    vec3 ink = isVis * IKB + isLand * vec3(0.12, 0.12, 0.115) + isOcean * vec3(0.6, 0.59, 0.57) + isSteel * vec3(0.38, 0.38, 0.40);
    vec3 col = mix(bg, ink, g);
    if (hov > 0.5) col = mix(IKB, bg, g);
    gl_FragColor = vec4(col, 1.0);
  }`;

const createPass = () => {
  const rt = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: rt.texture },
      tGlyph: { value: null as THREE.Texture | null },
      uCells: { value: new THREE.Vector2() },
      uCellPx: { value: 1 },
      uN: { value: RAMP.length },
    },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: asciiFrag,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return { rt, mat, quad, cam };
};

// Takes over rendering: scene to a render target with one texel per character cell, then glyphs to screen.
const AsciiPass = () => {
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const invalidate = useThree((s) => s.invalidate);
  const passRef = useRef<ReturnType<typeof createPass> | null>(null);

  useEffect(() => {
    const pass = createPass();
    passRef.current = pass;
    return () => {
      passRef.current = null;
      pass.rt.dispose();
      pass.mat.uniforms.tGlyph.value?.dispose();
      pass.mat.dispose();
      pass.quad.geometry.dispose();
    };
  }, []);

  useEffect(() => {
    const pass = passRef.current;
    if (!pass) return;
    const px = Math.round(CELL * dpr);
    const cols = Math.ceil((size.width * dpr) / px);
    const rows = Math.ceil((size.height * dpr) / px);
    pass.rt.setSize(cols, rows);
    pass.mat.uniforms.uCells.value.set(cols, rows);
    pass.mat.uniforms.uCellPx.value = px;
    pass.mat.uniforms.tGlyph.value?.dispose();
    pass.mat.uniforms.tGlyph.value = glyphAtlas(px);
    invalidate();
  }, [size, dpr, invalidate]);

  useFrame(({ gl, scene, camera }) => {
    const pass = passRef.current;
    if (!pass) return;
    gl.setRenderTarget(pass.rt);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.render(pass.quad, pass.cam);
  }, 1);
  return null;
};

const GlobeScene = ({
  intro,
  onReady,
}: {
  intro: boolean;
  onReady: () => void;
}) => {
  const wrap = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const invalidateRef = useRef<() => void>(() => {});
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const hoveredRef = useRef(0);
  const [webgl] = useState(hasWebGL);
  const [ids, setIds] = useState<Ids | null>(null);
  const [hovered, setHovered] = useState(0);

  useEffect(() => {
    if (!webgl) return;
    let live = true;
    loadIds()
      .then((d) => {
        if (live) setIds(d);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [webgl]);

  useEffect(() => () => ids?.texture.dispose(), [ids]);

  // The intro coast starts once the globe is actually on screen, not when it mounts ahead of it.
  useEffect(() => {
    const target = faceLon(HOME_LON + 8);
    const dist = Math.PI * 2.4;
    sim.focus = null;
    sim.dragging = false;
    sim.w = 0;
    sim.s = intro ? target - dist : target;
    const el = wrap.current;
    if (!intro || !el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        if (!sim.dragging && sim.focus === null) {
          sim.w = velocityForDistance(dist);
          invalidateRef.current();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [intro]);

  const onHover = useCallback((h: HoverInfo) => {
    const id = h?.id ?? 0;
    hoveredRef.current = id;
    setHovered(id);
    invalidateRef.current();
    const t = tip.current;
    const w = wrap.current;
    if (!h || !t || !w) return;
    const r = w.getBoundingClientRect();
    let x = h.x - r.left + 14;
    if (x + t.offsetWidth > r.width - 8) x = h.x - r.left - 14 - t.offsetWidth;
    t.style.transform = `translate(${Math.max(0, x)}px, ${h.y - r.top + 16}px)`;
  }, []);

  // Pointer handling on the wrapper so a drag can start anywhere around the globe.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const d = {
      lastX: 0,
      lastY: 0,
      lastT: 0,
      downX: 0,
      downY: 0,
      downT: 0,
      wEst: 0,
      pid: -1,
    };
    const pxPerRad = () => {
      const h = el.clientHeight;
      const cam = cameraRef.current;
      if (!cam) return h * 0.3;
      const d = cam.position.length();
      return (R / (2 * d * Math.tan(((cam.fov / 2) * Math.PI) / 180))) * h;
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      d.pid = e.pointerId;
      sim.dragging = true;
      sim.focus = null;
      sim.w = 0;
      d.lastX = d.downX = e.clientX;
      d.lastY = d.downY = e.clientY;
      d.lastT = d.downT = performance.now();
      d.wEst = 0;
      el.setPointerCapture(d.pid);
      invalidateRef.current();
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      sim.leanZ = -((e.clientX - r.left) / r.width - 0.5) * 0.05;
      sim.leanX = ((e.clientY - r.top) / r.height - 0.5) * 0.03;
      sim.hoverStrength = 1;
      if (!sim.dragging || e.pointerId !== d.pid) {
        invalidateRef.current();
        return;
      }
      const now = performance.now();
      const dt = Math.max((now - d.lastT) / 1000, 1 / 240);
      const dx = e.clientX - d.lastX;
      const dy = e.clientY - d.lastY;
      const ds = dx / pxPerRad();
      sim.s += ds;
      d.wEst = d.wEst * 0.6 + (ds / dt) * 0.4;
      sim.pushZ = Math.max(-2.5, Math.min(2.5, -(dx / dt) * 0.0011));
      sim.pushX = Math.max(-1.5, Math.min(1.5, (dy / dt) * 0.0009));
      d.lastX = e.clientX;
      d.lastY = e.clientY;
      d.lastT = now;
      if (Math.hypot(e.clientX - d.downX, e.clientY - d.downY) > 6) {
        hoverUniform.value = 0;
        onHover(null);
      }
      invalidateRef.current();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== d.pid) return;
      sim.dragging = false;
      d.pid = -1;
      const held = performance.now() - d.lastT > 90;
      sim.w = held ? 0 : d.wEst;
      const click =
        e.type === 'pointerup' &&
        Math.hypot(e.clientX - d.downX, e.clientY - d.downY) < 6 &&
        performance.now() - d.downT < 400;
      const v = VISITS[hoveredRef.current - 1];
      if (click && v) {
        sim.w = 0;
        sim.focus = nearestEquivalent(faceLon(v.lon), sim.s);
        sim.vz += 0.06 * Math.sign(sim.focus - sim.s);
      }
      invalidateRef.current();
    };
    const leave = () => {
      sim.hoverStrength = 0;
      invalidateRef.current();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('pointerleave', leave);
    };
  }, [onHover]);

  if (!webgl) return null;
  const v = VISITS[hovered - 1];

  return (
    <div ref={wrap} className={styles.canvas}>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        gl={{
          antialias: false,
          alpha: true,
          toneMapping: THREE.NoToneMapping,
        }}
        camera={{ fov: FOV, near: 0.1, far: 50 }}
        onCreated={({ camera, invalidate }) => {
          cameraRef.current = camera as THREE.PerspectiveCamera;
          invalidateRef.current = invalidate;
        }}
      >
        <Framing />
        {ids ? <Model ids={ids} onHover={onHover} onReady={onReady} /> : null}
        <AsciiPass />
      </Canvas>
      <div
        ref={tip}
        className={styles.tip}
        data-on={v ? '' : undefined}
        aria-live="polite"
      >
        {v ? (
          <>
            <b>{v.name}</b>
            <span>
              {v.city}
              {v.date ? ` · ${v.date}` : ''}
            </span>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default GlobeScene;
