'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Canvas,
  type ThreeEvent,
  useFrame,
  useThree,
} from '@react-three/fiber';
import { useReducedMotion } from 'motion/react';
import * as THREE from 'three';

import { atlasRows, atlasUV } from '../../lib/atlas';
import { ATLAS, atlasUrl, type Run, runs } from '../../lib/data';
import { type OpenRequest, useOpenIssue } from '../reader/context';

const hash = (text: string) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++)
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
};

type Book = { x: number; t: number; h: number; d: number };

const RUN_HEIGHT = [1.04, 0.86, 0.92, 0.8, 1.08, 0.98];

const shelves = (() => {
  let x = 0;
  return runs.map((run, r) => {
    const start = x;
    const books: Book[] = run.issues.map((issue, i) => {
      if (i > 0 && issue.y !== run.issues[i - 1].y) x += 0.035;
      const t = 0.07 + hash(issue.id) * 0.035;
      const h = RUN_HEIGHT[r] * (1 + (hash(issue.id + 'h') - 0.5) * 0.025);
      const book = { x: x + t / 2, t, h, d: h * 0.72 };
      x += t + 0.005;
      return book;
    });
    const end = x;
    x += 1.1;
    return { run, books, start, end };
  });
})();
const LENGTH = shelves[shelves.length - 1].end;

const at = (x: number) => {
  const shelf =
    shelves.find((s) => x < s.end + 0.55) ?? shelves[shelves.length - 1];
  const i = shelf.books.findIndex((b) => b.x >= x);
  const issue = shelf.run.issues[i < 0 ? shelf.books.length - 1 : i];
  return { run: shelf.run, year: issue.y };
};

const vertex = /* glsl */ `
  attribute vec4 aRect;
  attribute vec3 aColor;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec4 vRect;
  varying vec3 vColor;
  varying float vDepth;
  void main() {
    vUv = uv;
    vNormal = normal;
    vRect = aRect;
    vColor = aColor;
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uLoaded;
  uniform vec3 uFog;
  uniform float uNear;
  uniform float uFar;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec4 vRect;
  varying vec3 vColor;
  varying float vDepth;
  void main() {
    vec3 col;
    if (vNormal.z > 0.5) {
      vec3 tex = texture2D(uMap, vRect.xy + vUv * vRect.zw).rgb;
      col = mix(vColor, tex, uLoaded);
      float e = abs(vUv.x - 0.5) * 2.0;
      col *= 1.0 - 0.22 * e * e;
    } else if (vNormal.y > 0.5) {
      col = vec3(0.95, 0.94, 0.91);
    } else if (vNormal.y < -0.5) {
      col = vColor * 0.4;
    } else {
      col = vColor * (vNormal.x > 0.0 ? 0.8 : 0.58);
    }
    gl_FragColor = vec4(mix(col, uFog, smoothstep(uNear, uFar, vDepth)), 1.0);
  }
`;

/** The atlas drawn down to 1024px wide so the texture stays small. */
const useAtlasTexture = (run: Run) => {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    const image = new Image();
    let made: THREE.Texture | null = null;
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = Math.round(
        (atlasRows(run) * ATLAS.cellH * 1024) / (ATLAS.cols * ATLAS.cellW),
      );
      canvas
        .getContext('2d')!
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      made = new THREE.CanvasTexture(canvas);
      made.anisotropy = gl.capabilities.getMaxAnisotropy();
      setTexture(made);
    };
    image.src = atlasUrl(run.slug);
    return () => made?.dispose();
  }, [run, gl]);
  return texture;
};

const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
blank.needsUpdate = true;

type Hover = { r: number; i: number } | null;

const ShelfMesh = ({
  r,
  hovered,
  onHover,
  onPick,
}: {
  r: number;
  hovered: () => Hover;
  onHover: (hover: Hover) => void;
  onPick: (r: number, i: number, rect: DOMRect) => void;
}) => {
  const { run, books } = shelves[r];
  const mesh = useRef<THREE.InstancedMesh>(null);
  const texture = useAtlasTexture(run);
  const pull = useMemo(() => new Float32Array(books.length), [books]);
  const { camera, gl } = useThree();

  const geometry = useMemo(() => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const rows = atlasRows(run);
    const rects = new Float32Array(books.length * 4);
    const colors = new Float32Array(books.length * 3);
    run.issues.forEach((issue, i) => {
      const uv = atlasUV(i, rows);
      rects.set([uv.u + uv.w * 0.05, uv.v, uv.w * 0.27, uv.h], i * 4);
      const c = new THREE.Color(issue.s);
      colors.set([c.r, c.g, c.b], i * 3);
    });
    geo.setAttribute('aRect', new THREE.InstancedBufferAttribute(rects, 4));
    geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
    return geo;
  }, [run, books]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          uMap: { value: blank },
          uLoaded: { value: 0 },
          uFog: { value: new THREE.Color('#ffffff') },
          uNear: { value: 4 },
          uFar: { value: 12 },
        },
      }),
    [],
  );

  useEffect(() => {
    if (texture) material.uniforms.uMap.value = texture;
  }, [texture, material]);

  const place = (i: number) => {
    const b = books[i];
    const p = pull[i];
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(b.x, b.h / 2 + p * 0.05, p * 0.22),
      new THREE.Quaternion(),
      new THREE.Vector3(b.t, b.h, b.d),
    );
    mesh.current!.setMatrixAt(i, m);
  };

  useEffect(() => {
    for (let i = 0; i < books.length; i++) place(i);
    mesh.current!.instanceMatrix.needsUpdate = true;
    mesh.current!.computeBoundingSphere();
    // place reads refs only
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [books]);

  useFrame((_, delta) => {
    const u = material.uniforms.uLoaded;
    if (texture && u.value < 1) u.value = Math.min(1, u.value + delta * 1.5);
    let dirty = false;
    const now = hovered();
    const target = now?.r === r ? now.i : -1;
    for (let i = 0; i < books.length; i++) {
      const goal = i === target ? 1 : 0;
      if (pull[i] === goal) continue;
      pull[i] += (goal - pull[i]) * Math.min(1, delta * 10);
      if (Math.abs(goal - pull[i]) < 0.002) pull[i] = goal;
      place(i);
      dirty = true;
    }
    if (dirty) mesh.current!.instanceMatrix.needsUpdate = true;
  });

  const rectOf = (i: number) => {
    const b = books[i];
    const box = gl.domElement.getBoundingClientRect();
    const xs: number[] = [];
    const ys: number[] = [];
    for (const dx of [-0.5, 0.5])
      for (const y of [0, b.h]) {
        const v = new THREE.Vector3(b.x + dx * b.t, y, b.d / 2).project(camera);
        xs.push(box.left + ((v.x + 1) / 2) * box.width);
        ys.push(box.top + ((1 - v.y) / 2) * box.height);
      }
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    return new DOMRect(
      left,
      top,
      Math.max(...xs) - left,
      Math.max(...ys) - top,
    );
  };

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, books.length]}
      onPointerMove={(event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        if (event.instanceId === undefined) return;
        onHover({ r, i: event.instanceId });
        gl.domElement.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        onHover(null);
        gl.domElement.style.cursor = '';
      }}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        if (event.instanceId !== undefined)
          onPick(r, event.instanceId, rectOf(event.instanceId));
      }}
    />
  );
};

const Rig = ({
  hovering,
  jumpTarget,
  landed,
  show,
  reduced,
}: {
  hovering: () => boolean;
  jumpTarget: () => number | null;
  landed: () => void;
  show: (year: number, name: string) => void;
  reduced: boolean;
}) => {
  const camera = useThree((state) => state.camera);
  const state = useRef({ x: -1.2, speed: 0, shown: '' });
  useFrame((_, delta) => {
    const s = state.current;
    const dt = Math.min(delta, 0.05);
    const goal = jumpTarget();
    if (goal !== null) {
      s.x = reduced ? goal : s.x + (goal - s.x) * Math.min(1, dt * 3);
      s.speed = 0;
      if (Math.abs(goal - s.x) < 0.01) landed();
    } else {
      const cruise = reduced || hovering() ? 0 : 0.3;
      s.speed += (cruise - s.speed) * Math.min(1, dt * 2.5);
      s.x += s.speed * dt;
      if (s.x > LENGTH - 1) s.x = -2.5;
    }
    camera.position.set(s.x, 1.45, 2.3);
    camera.lookAt(s.x + 3.6, 0.15, 0);
    const focus = at(s.x + 2.2);
    const key = focus.run.slug + focus.year;
    if (key !== s.shown) {
      s.shown = key;
      show(focus.year, focus.run.name);
    }
  });
  return null;
};

export const ShelfHero = () => {
  const open = useOpenIssue();
  const reduced = Boolean(useReducedMotion());
  const hover = useRef<Hover>(null);
  const jump = useRef<number | null>(null);
  const year = useRef<HTMLSpanElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const pick = (r: number, i: number, rect: DOMRect) => {
    const run = shelves[r].run;
    const request: OpenRequest = {
      run,
      issue: run.issues[i],
      from: rect,
      source: 'spine',
    };
    open(request);
  };

  return (
    <section ref={wrap} className="relative h-[92vh] min-h-[560px] w-full">
      <Canvas
        flat
        linear
        dpr={[1, 2]}
        frameloop={visible ? 'always' : 'never'}
        camera={{ fov: 34, near: 0.05, far: 40, position: [-1.2, 1.45, 2.3] }}
        gl={{ antialias: true }}
        className="!absolute inset-x-0 top-0 !h-auto bottom-14"
      >
        <color attach="background" args={['#ffffff']} />
        <fog attach="fog" args={['#ffffff', 4, 12]} />
        <mesh position={[LENGTH / 2, -0.02, 0.05]}>
          <boxGeometry args={[LENGTH + 8, 0.04, 1]} />
          <meshBasicMaterial color="#ececec" />
        </mesh>
        {shelves.map((shelf, r) => (
          <ShelfMesh
            key={shelf.run.slug}
            r={r}
            hovered={() => hover.current}
            onHover={(next) => {
              hover.current = next;
            }}
            onPick={pick}
          />
        ))}
        <Rig
          hovering={() => hover.current !== null}
          jumpTarget={() => jump.current}
          landed={() => {
            jump.current = null;
          }}
          show={(y, n) => {
            if (year.current) year.current.textContent = String(y);
            if (name.current) name.current.textContent = n;
          }}
          reduced={reduced}
        />
      </Canvas>
      <div className="pointer-events-none absolute right-0 bottom-16 flex flex-col items-end px-6 text-right md:bottom-20 md:px-12">
        <span
          ref={year}
          className="block font-[family-name:var(--bi-mono)] text-[clamp(40px,6vw,92px)] leading-none tracking-[-0.06em] tabular-nums"
        >
          {runs[0].from}
        </span>
        <span ref={name} className="bi-mono mt-2 mb-8 block">
          {runs[0].name}
        </span>
        <h1 className="bi-display text-[clamp(52px,9vw,150px)]">
          One long
          <br />
          shelf.
        </h1>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-baseline justify-between gap-4 px-6 pb-6 md:px-12">
        <nav className="hidden flex-wrap gap-x-4 gap-y-1 md:flex">
          {shelves.map((shelf) => (
            <button
              key={shelf.run.slug}
              type="button"
              className="bi-mono bi-link"
              onClick={() => {
                jump.current = shelf.start - 2;
              }}
            >
              {shelf.run.name}
            </button>
          ))}
        </nav>
        <span className="bi-mono hidden text-neutral-400 md:inline">
          1,456 issues · hover to pull one out · click to open
        </span>
      </div>
    </section>
  );
};
