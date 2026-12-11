import * as THREE from 'three';
// a soft rectangular contact shadow (multiply-blended), for objects that move over baked surfaces
export function blobShadow(w: number, h: number, strength = 0.55) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.filter = 'blur(7px)';
  g.fillStyle = '#000';
  g.fillRect(14, 14, 36, 36);
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      color: '#000',
      alphaMap: t,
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
