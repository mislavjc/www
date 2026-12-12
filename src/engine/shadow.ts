import * as THREE from 'three';
const masks = new Map<string, THREE.Texture>();
function contactMask(w: number, h: number) {
  const key = `${w}:${h}`;
  const cached = masks.get(key);
  if (cached) return cached;
  const size = 96;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = Math.abs((x + 0.5) / size - 0.5) * w - (w * 0.42 - 0.003);
      const dy = Math.abs((y + 0.5) / size - 0.5) * h - (h * 0.43 - 0.003);
      const d = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - 0.003;
      const core = 1 - THREE.MathUtils.smoothstep(d, -0.002, 0.002);
      const penumbra = 1 - THREE.MathUtils.smoothstep(d, -0.004, Math.min(w, h) * 0.075);
      data[(y * size + x) * 4 + 1] = 150 * core + 105 * penumbra;
    }
  const t = new THREE.DataTexture(data, size, size);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  masks.set(key, t);
  return t;
}

export function blobShadow(w: number, h: number, strength = 0.55) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      color: '#000',
      alphaMap: contactMask(w, h),
      transparent: true,
      opacity: strength,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.0004;
  m.renderOrder = -1;
  m.raycast = () => {};
  m.name = 'contact-shadow';
  m.userData.noOutline = true;
  return m;
}
