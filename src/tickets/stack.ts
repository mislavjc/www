import * as THREE from 'three';
import { framePose } from '../engine/rig';
import { blobShadow } from '../engine/shadow';
import { shows } from './shows';
import { ticketTurn } from './turn';

const center = new THREE.Vector3(-0.78, 0.745, -2.047);
const yaw = -Math.PI / 2 + 0.09;
const stocks = ['#ff7148', '#8dbdce', '#ffbb3e', '#b7c991', '#eda9bd'];
const ink = '#221c18';
type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function paper(c: Pen) {
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(780, 0, 16, Math.PI, 0, true);
  c.lineTo(1000, 0);
  for (let i = 0; i < 25; i++) c.arc(1000, 10 + 20 * i, 4, -Math.PI / 2, Math.PI / 2, true);
  c.lineTo(1000, 500);
  c.arc(780, 500, 16, 0, Math.PI, true);
  c.lineTo(0, 500);
  for (let i = 24; i >= 0; i--) c.arc(0, 10 + 20 * i, 4, Math.PI / 2, -Math.PI / 2, true);
  c.closePath();
}

function face(c: Pen, n: number, top: boolean) {
  const { artist, location, date } = shows[n - 1];
  const [year, month, day] = date.split('-');
  const dye = stocks[(n - 1) % stocks.length];
  const num = String(n).padStart(2, '0');
  c.save();
  paper(c);
  c.clip();
  c.fillStyle = '#f8eed6';
  c.fillRect(0, 0, 1000, 500);
  c.fillStyle = dye;
  c.fillRect(0, 0, 1000, 94);
  c.fillRect(780, 0, 220, 500);
  c.strokeStyle = 'rgba(120,68,32,0.16)';
  c.lineWidth = 1.2;
  const loops = top ? 48 : 0;
  for (let i = 0; i < loops; i++) {
    c.beginPath();
    c.ellipse(720, 226, 236, 66 + i, i * 0.057, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = ink;
  c.strokeStyle = ink;
  c.fillRect(36, 352, 708, 4);
  c.fillRect(36, 456, 708, 4);
  c.lineWidth = 3;
  c.setLineDash([8, 7]);
  c.beginPath();
  c.moveTo(780, 15);
  c.lineTo(780, 485);
  c.stroke();
  c.font = 'bold 44px monospace';
  c.fillText('LIVE IN CONCERT', 36, 63);
  c.fillText(year, 636, 63);
  c.fillText('Nº ' + num, 822, 63);
  c.font = 'bold 60px monospace';
  c.fillText(`${day}.${month}.${year.slice(2)}`, 34, 427);
  c.textAlign = 'right';
  c.fillText(location.toUpperCase(), 745, 427, 373);
  c.textAlign = 'left';
  const lines = artist
    .replace(' Search ', ' Search\n')
    .replace(' & ', ' &\n')
    .replace(', ', ',\n')
    .replaceAll(' / ', '\n')
    .toUpperCase()
    .split('\n');
  const [size, first, leading] =
    lines.length === 1 ? [196, 293, 0] : lines.length === 2 ? [122, 211, 106] : [86, 178, 77];
  c.font = `bold ${size}px sans-serif`;
  lines.forEach((s, i) => c.fillText(s, 30, first + leading * i, 718));
  if (top) {
    const crease = c.createLinearGradient(0, 0, 1000, 65);
    crease.addColorStop(0, '#341d120d');
    crease.addColorStop(0.44, '#fffff21a');
    crease.addColorStop(0.485, '#411a0015');
    crease.addColorStop(0.49, '#fffff240');
    crease.addColorStop(0.56, '#fffff200');
    crease.addColorStop(1, '#341d1212');
    c.fillStyle = crease;
    c.fillRect(0, 0, 1000, 500);
    c.fillStyle = ink;
  }
  c.translate(823, 453);
  c.rotate(-Math.PI / 2);
  c.font = 'bold 40px monospace';
  c.fillText(date, 0, 137);
  const bars = [
    '111221211',
    '211211112',
    '112211112',
    '212211111',
    '111221112',
    '211221111',
    '112221111',
    '111211212',
    '211211211',
    '112211211',
    '121121211',
  ];
  let x = 0;
  for (const digit of `*${date.replaceAll('-', '')}*`) {
    const code = bars[digit === '*' ? 10 : Number(digit)];
    for (let i = 0; i < code.length; i++) {
      const w = Number(code[i]) * 2.6;
      if (!(i % 2)) c.fillRect(x, 0, w, 89);
      x += w;
    }
    x += 2.6;
  }
  c.restore();
}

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
    c.save();
    c.translate(dx, dy);
    c.rotate(angle);
    c.translate(-500, -250);
    paper(c);
    c.shadowColor = '#2a180eaa';
    c.shadowOffsetY = c.canvas.width / 240;
    c.shadowBlur = c.canvas.width / 135;
    c.fillStyle = '#e9ddc9';
    c.fill();
    c.shadowColor = 'transparent';
    face(c, ((n - 1 + i) % shows.length) + 1, !i);
    if (i) {
      paper(c);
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
    const travel = -d * 0.073 * rise * rise;
    mesh.renderOrder = p < 0.5 ? 4 : 1;
    mesh.rotation.z = skew + d * 0.115 * rise;
    mesh.position.x = travel;
    mesh.position.z = -0.009 * rise;
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i),
        s = d === 1 ? u : 1 - u;
      const roll = angle + rise * (0.82 * (s - 0.5) + 0.48 * (0.5 - v));
      const bow = rise * (0.004 + 0.039 * s + 0.021 * Math.sin(s * Math.PI) + 0.013 * s * (1 - v));
      position.setXYZ(i, (u - 0.5) * 0.16 * Math.cos(roll), (v - 0.5) * 0.08 + rise * s * s * 0.006, bow);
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
  const hit = new THREE.Mesh(new THREE.PlaneGeometry(0.192, 0.128), material);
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
