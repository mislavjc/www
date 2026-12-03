'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Text } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  BackSide,
  DoubleSide,
  Float32BufferAttribute,
  FrontSide,
  MeshBasicMaterial,
  Plane,
  PlaneGeometry,
  Vector3,
} from 'three';

import { isReadable, type Issue } from '../../lib/data';
import { GEIST } from '../../tokens';

import { glStore } from './gl-store';
import { backKey, frontKey, lowKey } from './magazine';
import { sheetsOf } from './stage';
import {
  hasTexture,
  requestTexture,
  setRenderer,
  solidTexture,
} from './textures';

/**
 * Cover plus the first spread the hinge reveals, the 400px pages first so
 * the spread shows as soon as possible, then the full-size ones.
 */
export const preload = (issue: Issue) => {
  requestTexture(frontKey(issue, 0));
  if (!isReadable(issue)) return;
  const back = backKey(issue, 0);
  const pages = [back, sheetsOf(issue) > 1 ? frontKey(issue, 1) : null];
  for (const key of pages)
    if (key && !hasTexture(key)) requestTexture(lowKey(key));
  for (const key of pages) if (key) requestTexture(key);
};

/**
 * Draws one frame of every material the reader uses (leaves, blocks, shades,
 * clipped letters) while the canvas is still hidden, so their programs are
 * compiled and linked before the first open instead of during it. The
 * materials then stay alive, hidden, because three.js frees a program once
 * no material uses it, and every close would throw the compiles away.
 */
const Prewarm = () => {
  const invalidate = useThree((state) => state.invalidate);
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const [synced, setSynced] = useState(false);
  const [compiled, setCompiled] = useState(false);
  const [done, setDone] = useState(false);
  const frames = useRef(0);
  const [assets] = useState(() => {
    const map = solidTexture('#f4f1ea');
    const geometry = new PlaneGeometry(1, 1);
    geometry.setAttribute(
      'color',
      new Float32BufferAttribute(new Float32Array(12).fill(1), 3),
    );
    const base = { toneMapped: false } as const;
    const shade = {
      color: '#000000',
      alphaMap: map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    } as const;
    const materials = [
      new MeshBasicMaterial({ ...base, map, vertexColors: true }),
      new MeshBasicMaterial({
        ...base,
        map,
        vertexColors: true,
        side: BackSide,
      }),
      new MeshBasicMaterial({ ...base, color: '#e6e1d5' }),
      new MeshBasicMaterial({ ...base, map }),
      new MeshBasicMaterial({ ...shade, side: DoubleSide }),
      new MeshBasicMaterial({ ...shade, side: FrontSide }),
    ];
    const letter = new MeshBasicMaterial({
      color: '#0a0a0a',
      transparent: true,
      opacity: 0,
      clippingPlanes: [new Plane(new Vector3(0, 1, 0), 0)],
      depthWrite: false,
    });
    return {
      geometry,
      materials,
      letter,
      dispose: () => {
        for (const d of [map, geometry, letter, ...materials]) d.dispose();
      },
    };
  });
  useEffect(() => () => assets.dispose(), [assets]);

  /**
   * Link the programs in parallel first (KHR_parallel_shader_compile), so the
   * frames below only bind them instead of stalling on a synchronous link.
   */
  useEffect(() => {
    if (!synced) return;
    const ready = () => {
      setCompiled(true);
      invalidate();
    };
    gl.compileAsync(scene, camera).then(ready, ready);
  }, [synced, gl, scene, camera, invalidate]);

  useFrame(() => {
    if (!compiled || done) return;
    frames.current++;
    if (frames.current >= 2) setDone(true);
    invalidate();
  });

  return (
    <group scale={0.001} visible={!done}>
      {assets.materials.map((material, i) => (
        <mesh key={i} geometry={assets.geometry} material={material} />
      ))}
      <Text
        font={GEIST}
        fontSize={10}
        material={assets.letter}
        frustumCulled={false}
        onSync={() => {
          setSynced(true);
          invalidate();
        }}
      >
        Aa
      </Text>
    </group>
  );
};

/** On close the scene empties; draw that once so a reopen starts blank. */
const ClearOnEmpty = ({ empty }: { empty: boolean }) => {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (empty) invalidate();
  }, [empty, invalidate]);
  return null;
};

/**
 * The one WebGL canvas the 3D reader draws into. Mounted ahead of the first
 * open and never unmounted, so opening skips context creation and shader
 * compiles, and closing skips the context teardown.
 */
export default function ReaderGL() {
  const node = useSyncExternalStore(
    glStore.subscribe,
    glStore.node,
    () => null,
  );
  useEffect(() => () => setRenderer(null), []);
  return (
    <div
      aria-hidden
      data-fps-surface="reader"
      className="pointer-events-none fixed inset-0 z-[121]"
      style={{ visibility: node ? 'visible' : 'hidden' }}
    >
      <Canvas
        className="!absolute inset-0"
        dpr={[1, 1.5]}
        frameloop="demand"
        flat
        gl={{
          antialias: window.devicePixelRatio < 1.5,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        camera={{ fov: 30, near: 10, far: 20000, position: [0, 0, 1600] }}
        onCreated={({ gl }) => {
          gl.localClippingEnabled = true;
          setRenderer(gl);
        }}
      >
        <ClearOnEmpty empty={!node} />
        <Prewarm />
        {node}
      </Canvas>
    </div>
  );
}
