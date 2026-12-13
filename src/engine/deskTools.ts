import * as THREE from 'three';
import { blobShadow } from './shadow';
import { keycaps } from './keycaps';
import { finishTools } from './tactile';

type Key = string | [string, number];
const rows: Key[][] = [
  [['esc', 1.5], '☀', '☼', '▥', '⌕', '♩', '☾', '◀◀', '▶Ⅱ', '▶▶', '◁', '◁)', '◁))', ['Touch ID', 1.5]],
  [...'`1234567890-='.split(''), ['delete', 2]],
  [['tab', 1.5], ...'QWERTYUIOP[]'.split(''), ['\\', 1.5]],
  [['caps lock', 1.75], ..."ASDFGHJKL;'".split(''), ['return', 2.25]],
  [['shift', 2.25], ...'ZXCVBNM,./'.split(''), ['shift', 2.75]],
  ['fn', 'control', 'option', ['⌘', 1.25], ['', 5.5], ['⌘', 1.25], 'option', '←', '↕', '→'],
];

export function deskTools(reduced: boolean) {
  const atlas = typeof document === 'undefined' ? new OffscreenCanvas(1024, 432) : document.createElement('canvas');
  atlas.width = 1024;
  atlas.height = 432;
  const ctx = atlas.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, atlas.width, atlas.height);
  ctx.scale(3.6, 3.6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const positions: number[] = [],
    normals: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const tint = new THREE.Color();
  const depth = 114.9;
  const slope = (z: number) => 4.2 - (5 * z) / depth;

  function slab(
    x: number,
    z: number,
    w: number,
    h: number,
    r: number,
    base: number,
    top: number,
    surface: string,
    key = false,
  ) {
    const steps = key ? 2 : 6;
    const count = 4 * (steps + 1);
    const start = positions.length / 3;
    for (let layer = 0; layer < 3; layer++) {
      const inset = layer === 2 ? 0.42 : 0;
      for (let i = 0; i < count; i++) {
        const corner = Math.floor(i / (steps + 1));
        const angle = ((corner + (i % (steps + 1)) / steps) * Math.PI) / 2;
        const u = x + (corner === 0 || corner === 3 ? 1 : -1) * (w / 2 - r) + (r - inset) * Math.cos(angle);
        const v = z + (corner < 2 ? 1 : -1) * (h / 2 - r) + (r - inset) * Math.sin(angle);
        const y = layer === 0 ? base + (base ? slope(v) : 0) : slope(v) + top - (layer === 1 ? 0.4 : 0);
        positions.push(u, y, v);
        if (layer === 2) normals.push(0, 1, 5 / depth);
        else normals.push(Math.cos(angle), 0, Math.sin(angle));
        tint.set(layer === 0 ? '#545558' : layer === 1 ? '#b9bbbe' : surface);
        const light = 1 - 0.16 * (v / depth + u / 450);
        colors.push(light * tint.r, light * tint.g, light * tint.b);
        if (key) uv.push(((u + 139.45) * 3.6) / atlas.width, 1 - ((v + depth / 2) * 3.6) / atlas.height);
        else uv.push(0.99, 0.01);
        if (layer) {
          const a = start + (layer - 1) * count + i;
          const b = i === count - 1 ? a - i : a + 1;
          indices.push(a, a + count, b, b, a + count, b + count);
        }
      }
    }
    const face = start + count * 2;
    for (let i = 2; i < count; i++) indices.push(face, face + i, face + i - 1);
  }

  slab(0, 0, 278.9, depth, 9, 0, 1.8, '#a4a6a9');
  const pad = -(139.45 + 14 + 80);
  slab(pad, 0, 160, depth, 10, 0, 2.1, '#c6c8cb');
  slab(pad, 0, 158.6, depth - 1.4, 9.4, 1.9, 3.1, '#f0f1f3');

  const ranges = new Map<string, [number, number]>();
  function cap(x: number, z: number, w: number, h: number, label: string, secondary = '') {
    const start = positions.length;
    slab(x, z, w, h, 2.4, 1.7, 4.2, '#fafafa', true);
    ranges.set(label === 'esc' ? 'Esc' : secondary || label, [start, positions.length]);
    x += 139.45;
    z += depth / 2;
    if (label === 'Touch ID') {
      for (const [radius, color] of [
        [6.4, '#65676b'],
        [5.7, '#d7d9dc'],
        [5, '#f5f5f5'],
      ] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, z, radius, 0, 2 * Math.PI);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#393a3f';
      ctx.font = `${label.length > 1 ? 3.3 : 5}px sans-serif`;
      ctx.fillText(label, x, secondary ? z - 2.4 : z, w - 2);
      if (secondary) {
        ctx.font = '3.1px sans-serif';
        ctx.fillText(secondary, x, z + 3.7, w - 2);
      }
      if (label === 'caps lock') {
        ctx.beginPath();
        ctx.arc(x - w / 2 + 3, z - 5, 0.7, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  }
  rows.forEach((row, i) => {
    let left = -135;
    const z = (i - 2.5) * 18.2;
    for (const [column, k] of row.entries()) {
      const [label, units] = typeof k === 'string' ? [k, 1] : k;
      const width = units * 18;
      const x = left + width / 2;
      if (label === '↕') {
        cap(x, z - 4.4, 16, 7.4, '↑');
        cap(x, z + 4.4, 16, 7.4, '↓');
      } else {
        const symbol = i === 1 && column < 13 ? '~!@#$%^&*()_+'[column] : '';
        const fn = !i && column > 0 && column <= 12 ? `F${column}` : '';
        cap(x, z, width - 2, 16.2, symbol || label, symbol ? label : fn);
      }
      left += width;
    }
  });
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.Float32BufferAttribute(positions, 3);
  const color = new THREE.Float32BufferAttribute(colors, 3);
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', color);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const map = new THREE.CanvasTexture(atlas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.48 }));
  finishTools(mesh, pad);
  mesh.scale.setScalar(0.001);
  const group = new THREE.Group();
  group.name = 'magic-keyboard-and-trackpad';
  group.rotation.y = -Math.PI / 2;
  group.position.set(-0.646, 0.7405, -1.8);
  const shadow = blobShadow(0.19, 0.134);
  shadow.position.x = pad / 1000;
  group.add(mesh, blobShadow(0.332, 0.134), shadow);
  const windowLight = new THREE.Color(2.1, 2.35, 2.48);
  const screenLight = new THREE.Color(0.66, 0.5, 0.55);
  return {
    group,
    keys: keycaps(ranges, position, color, reduced),
    material: mesh.material,
    light: (night: number) => mesh.material.color.lerpColors(windowLight, screenLight, night),
  };
}
