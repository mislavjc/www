import * as THREE from 'three';
import { blobShadow } from '../engine/shadow';
import type { Issue } from './issues';

export function magazine(issue: Issue, invalidate: () => void) {
  const group = new THREE.Group();
  group.name = 'rack-magazine';
  group.position.set(-0.28, 0.7405, -1.552);
  group.rotation.y = -Math.PI / 2 - 0.207;
  const w = 0.16,
    h = 0.218;
  const shadow = blobShadow(w * 1.22, h * 1.19, 0.59);
  shadow.position.set(0.001, 0.0004, 0.002);

  const block = new THREE.BoxGeometry(w - 0.002, 0.005, h - 0.002, 1, 10, 1);
  const edges = [];
  for (let i = 0; i < block.attributes.position.count; i++) {
    const row = Math.round(block.attributes.position.getY(i) * 2000);
    const shade = row % 3 ? 0.65 : 0.36;
    edges.push(shade, shade * 0.87, shade * 0.68);
  }
  block.setAttribute('color', new THREE.Float32BufferAttribute(edges, 3));
  const paper = new THREE.MeshBasicMaterial({ vertexColors: true });
  const pages = new THREE.Mesh(block, paper);
  pages.position.y = 0.0025;

  const cover = new THREE.PlaneGeometry(w, h, 40, 12);
  const { position, uv } = cover.attributes;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    const fold = Math.exp(-((u - 0.05) ** 2) * 1400);
    const curl = Math.max(0, (u - v - 0.7) / 0.3) ** 2;
    const rise = 0.0014 * Math.exp(-u * 11) + 0.003 * curl;
    position.setZ(i, 0.0053 + rise - 0.00075 * fold);
    const shade = 1 - 0.32 * fold - (u === 0 ? 0.38 : 0) + 0.21 * curl;
    colors.push(shade, shade, shade);
  }
  cover.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(320, 436) : document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 436;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#df5234';
  ctx.fillRect(0, 0, 320, 436);
  ctx.fillStyle = '#fff6e1';
  ctx.font = 'bold 48px serif';
  ctx.fillText(issue.title, 20, 67, 280);
  ctx.font = '28px serif';
  ctx.fillText(issue.date, 20, 400);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const ink = new THREE.MeshBasicMaterial({ map, vertexColors: true });
  const hit = new THREE.Mesh(cover, ink);
  hit.rotation.x = -Math.PI / 2;
  group.add(shadow, pages, hit);

  const loader = new THREE.ImageBitmapLoader();
  loader.load(issue.cover, (image) => {
    ctx.drawImage(image, 0, 0, 320, 436);
    image.close();
    map.needsUpdate = true;
    invalidate();
  });
  const day = new THREE.Color(1.95, 1.88, 1.76);
  const night = new THREE.Color(0.52, 0.39, 0.35);
  const light = (n: number) => {
    ink.color.lerpColors(day, night, n);
    paper.color.copy(ink.color);
  };
  light(0);
  return { group, hit, light };
}
