'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Text } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import {
  MeshBasicMaterial,
  Plane,
  Vector3,
  type Group,
  type Mesh,
} from 'three';

import { DISPLAY_TRACKING, GEIST, INK } from '../../tokens';

type Shown = { current: number };

/**
 * "Letter up" in the scene: crisp SDF glyphs (troika) laid out once as a whole
 * line for real kerning, then drawn one mesh per letter so each can rise out
 * of a clipping plane at the baseline. The stagger shrinks with the line so
 * the whole sequence, delay included, ends within its budget.
 */
export const LetterLine = ({
  text,
  x,
  y,
  size,
  color = INK,
  align = 'left',
  font = GEIST,
  tracking = DISPLAY_TRACKING,
  delay = 0,
  budget = 0.5,
  duration = 0.26,
  fade = false,
  shown,
}: {
  text: string;
  /** Anchor point in world px (y up), on the baseline. */
  x: number;
  y: number;
  size: number;
  color?: string;
  align?: 'left' | 'right';
  font?: string;
  tracking?: number;
  delay?: number;
  /** Seconds from the start until the last letter has landed. */
  budget?: number;
  /** Seconds each letter takes to rise. */
  duration?: number;
  /** Fade each letter in as it rises, opacity 0 → 1. */
  fade?: boolean;
  /** 0 hidden, 1 shown; letters chase it with their own stagger. */
  shown: Shown;
}) => {
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const [carets, setCarets] = useState<Float32Array | null>(null);
  const [linked, setLinked] = useState(false);
  const group = useRef<Group>(null);
  const meshes = useRef<(Mesh | null)[]>([]);
  const line = useRef<Mesh>(null);
  const clock = useRef({ value: 0, last: -1 });

  const materials = useMemo(() => {
    const plane = new Plane(new Vector3(0, 1, 0), -(y - size * 0.28));
    return [...text.split(''), 'line'].map(
      (char) =>
        new MeshBasicMaterial({
          color,
          transparent: true,
          opacity: fade && char !== 'line' ? 0 : 1,
          clippingPlanes: [plane],
          depthWrite: false,
        }),
    );
  }, [color, y, size, text, fade]);
  useEffect(
    () => () => materials.forEach((material) => material.dispose()),
    [materials],
  );

  const width = carets ? carets[(text.length - 1) * 4 + 1] : 0;
  const offset = align === 'right' ? -width : 0;
  const stagger = Math.min(
    0.03,
    Math.max(0, budget - delay - duration) / Math.max(1, text.length - 1),
  );
  const total = delay + stagger * (text.length - 1) + duration;

  /**
   * The glyph program links in parallel before any letter draws: the line
   * mounts as the reader lands, often before the canvas's prewarm finished
   * that link, and a first draw mid-link stalls the frame on it.
   */
  useEffect(() => {
    const root = group.current;
    if (!carets || !root) return;
    const mounted = { live: true };
    root.visible = true;
    const done = () => {
      if (!mounted.live) return;
      setLinked(true);
      invalidate();
    };
    gl.compileAsync(root, camera, scene).then(done, done);
    root.visible = false;
    return () => {
      mounted.live = false;
    };
  }, [carets, gl, camera, scene, invalidate]);

  useFrame((_, dt) => {
    if (!carets || !linked || meshes.current.length === 0) return;
    const c = clock.current;
    const target = shown.current > 0.5 ? total : 0;
    if (c.value === target && c.last === target) return;
    const speed = target > c.value ? 1 : 2.2;
    c.value =
      target > c.value
        ? Math.min(target, c.value + dt * speed)
        : Math.max(target, c.value - dt * speed);
    c.last = c.value;
    const leaving = target === 0;
    meshes.current.forEach((mesh, i) => {
      if (!mesh) return;
      const local = leaving
        ? (c.value - (text.length - i) * stagger * 0.3) / duration
        : (c.value - delay - i * stagger) / duration;
      const p = Math.min(1, Math.max(0, local));
      const eased = 1 - Math.pow(1 - p, 4);
      mesh.position.y = y - (1 - eased) * size * 1.05;
      if (fade) materials[i].opacity = Math.min(1, p * 1.4);
    });
    /** Landed, the whole line is one mesh: one draw call instead of one per letter. */
    const landed = !leaving && c.value === total;
    if (line.current) line.current.visible = landed;
    meshes.current.forEach((mesh) => {
      if (mesh) mesh.visible = !landed;
    });
    invalidate();
  });

  return (
    <group ref={group} visible={linked}>
      <Text
        ref={line}
        font={font}
        fontSize={size}
        letterSpacing={tracking}
        anchorX="left"
        anchorY="top-baseline"
        material={materials[text.length]}
        position={[x + offset, y, 0]}
        visible={false}
        onSync={(t: { textRenderInfo?: { caretPositions?: Float32Array } }) => {
          const next = t.textRenderInfo?.caretPositions;
          if (!next) return;
          setCarets((prev) =>
            prev &&
            prev.length === next.length &&
            prev.every((value, i) => value === next[i])
              ? prev
              : next.slice(),
          );
        }}
      >
        {text}
      </Text>
      {carets
        ? text.split('').map((char, i) =>
            char === ' ' ? null : (
              <Text
                key={i}
                ref={(mesh: Mesh | null) => {
                  meshes.current[i] = mesh;
                }}
                font={font}
                fontSize={size}
                anchorX="left"
                anchorY="top-baseline"
                material={materials[i]}
                position={[x + offset + carets[i * 4], y - size * 1.05, 0]}
              >
                {char}
              </Text>
            ),
          )
        : null}
    </group>
  );
};
