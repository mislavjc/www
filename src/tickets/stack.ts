import * as THREE from 'three';
import { framePose } from '../engine/rig';
import { blobShadow } from '../engine/shadow';
import { shows } from './shows';
import { face, paper, type Pen } from './print';
import { ticketTurn } from './turn';

const center = new THREE.Vector3(-0.78, 0.745, -2.047);
const yaw = -Math.PI / 2 + 0.09;
function paint(c: Pen, n: number) {
  c.clearRect(0, 0, 1200, 800);
  c.save();
  c.translate(600, 400);
  for (const [i, angle, dx, dy] of [
    [3, 0.16, -21, 24],
    [2, -0.115, 22, 16],
    [1, 0.057, 11, -11],
    [0, ((n % 3) - 1) * 0.016, 0, 0],
  ]) {
    const ticket = ((n - 1 + i) % shows.length) + 1;
    c.save();
    c.translate(dx, dy);
    c.rotate(angle);
    c.translate(-500, -250);
    paper(c, ticket);
    c.shadowColor = '#271407ae';
    c.shadowOffsetY = c.canvas.width / (i ? 250 : 160);
    c.shadowOffsetX = -c.canvas.width / 410;
    c.shadowBlur = c.canvas.width / (i ? 180 : 105);
    c.fillStyle = '#e9ddc9';
    c.fill();
    c.shadowColor = 'transparent';
    face(c, ticket, !i);
    if (i) {
      paper(c, ticket);
      c.fillStyle = '#44220e38';
      c.fill();
    }
    c.restore();
  }
  c.restore();
}

export function ticketPose(aspect: number) {
  const dir = new THREE.Vector3(0, 1, 0.13).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const aim = center.clone().addScaledVector(new THREE.Vector3(dir.x, 0, dir.z), 0.055);
  return framePose(aim, dir, 0.093, 0.077, aspect, 34);
}

function curlingSheet(group: THREE.Group, tint: THREE.Color) {
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(1000, 500) : document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 500;
  const ctx = canvas.getContext('2d')!;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.PlaneGeometry(0.16, 0.08, 36, 8);
  const { position, uv } = geometry.attributes;
  const shades = new THREE.Float32BufferAttribute(new Float32Array(position.count * 3), 3);
  geometry.setAttribute('color', shades);
  const material = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  material.color = tint;
  material.forceSinglePass = true;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      #include <map_fragment>
      if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuse * vec3(0.83,0.74,0.57), diffuseColor.rgb, 0.09);
    `,
    );
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.005;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  const shadow = blobShadow(0.18, 0.096);
  shadow.position.y = 0.0048;
  shadow.renderOrder = 3;
  group.add(shadow, mesh);
  let skew = 0;
  function lift(n: number) {
    ctx.clearRect(0, 0, 1000, 500);
    face(ctx, n, true);
    map.needsUpdate = true;
    skew = -((n % 3) - 1) * 0.016;
  }
  function bend(p: number, d: number) {
    mesh.visible = p > 0 && p < 1;
    shadow.visible = mesh.visible && p < 0.5;
    if (!mesh.visible) return;
    const rise = Math.sin(p * Math.PI);
    const angle = Math.PI * THREE.MathUtils.smoothstep(p, 0, 1);
    const travel = -d * 0.047 * rise * rise;
    mesh.renderOrder = p < 0.5 ? 4 : 1;
    mesh.rotation.z = skew + d * 0.07 * rise;
    mesh.position.x = travel;
    mesh.position.z = 0.003 * rise;
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i),
        s = d === 1 ? u : 1 - u;
      const roll = angle + rise * (0.64 * (s - 0.5) + 0.32 * (0.5 - v));
      const bow = rise * (0.006 + 0.024 * s + 0.013 * Math.sin(s * Math.PI) + 0.009 * s * (1 - v));
      const x = (u - 0.5) * 0.16 * Math.cos(roll);
      position.setXYZ(i, x * (1 - 0.58 * rise * rise), (v - 0.5) * 0.08 + rise * s * s * 0.004, bow);
      const light = 1 + rise * (0.12 - 0.45 * Math.sin(roll) + 0.2 * Math.cos(roll * 4));
      shades.setXYZ(i, light, light, light);
    }
    position.needsUpdate = shades.needsUpdate = true;
    shadow.position.x = travel * 0.73;
    shadow.position.z = mesh.position.z + 0.006 * rise;
    shadow.rotation.z = mesh.rotation.z;
    shadow.scale.x = Math.max(0.12, 1 - 0.85 * rise);
    shadow.material.opacity = 0.43 * (1 - rise * rise);
  }
  return { lift, bend };
}

export function ticketStack() {
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(450, 300) : document.createElement('canvas');
  canvas.width = 450;
  canvas.height = 300;
  const c = canvas.getContext('2d')!;
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const geometry = new THREE.PlaneGeometry(0.192, 0.128, 18, 8);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / 0.08,
      y = pos.getY(i) / 0.04;
    pos.setZ(i, 0.0013 * x * x * (1 + 0.45 * y) + 0.0008 * Math.sin(4 * x + y));
  }
  const hit = new THREE.Mesh(geometry, material);
  hit.renderOrder = 2;
  hit.rotation.x = -Math.PI / 2;
  hit.position.y = 0.0045;
  const group = new THREE.Group();
  group.name = 'concert-tickets';
  group.rotation.y = yaw;
  group.position.copy(center);
  group.position.y = 0.7405;
  group.add(hit, blobShadow(0.194, 0.101));
  const daylight = new THREE.Color(1.62, 1.53, 1.45);
  const night = new THREE.Color(0.55, 0.43, 0.39);
  let front = -1;
  function paintStack(n: number) {
    if (front === n) return;
    front = n;
    if (!material.map || (n && canvas.width < 1200)) {
      material.map?.dispose();
      if (n) {
        canvas.width = 1200;
        canvas.height = 800;
      }
      c.scale(canvas.width / 1200, canvas.height / 800);
      material.map = new THREE.CanvasTexture(canvas);
      material.map.colorSpace = THREE.SRGBColorSpace;
    }
    paint(c, n || 1);
    material.map.needsUpdate = true;
  }
  let sheet: ReturnType<typeof curlingSheet> | undefined;
  const motion = ticketTurn(
    paintStack,
    (n) => (sheet ??= curlingSheet(group, material.color)).lift(n),
    (p, d) => {
      sheet?.bend(p, d);
      const fan = Math.sin(p * Math.PI);
      hit.rotation.z = -d * 0.04 * fan;
      hit.position.x = d * 0.003 * fan;
    },
  );
  return { group, hit, ...motion, light: (n: number) => material.color.lerpColors(daylight, night, n) };
}
