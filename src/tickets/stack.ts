import * as THREE from 'three';
import { framePose } from '../engine/rig';
import { blobShadow } from '../engine/shadow';
import { shows } from './shows';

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

export function ticketStack() {
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(450, 300) : document.createElement('canvas');
  canvas.width = 450;
  canvas.height = 300;
  const c = canvas.getContext('2d')!;
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const hit = new THREE.Mesh(new THREE.PlaneGeometry(0.192, 0.128), material);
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
  function show(n = 0) {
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
  show();
  return { group, hit, show, light: (n: number) => material.color.lerpColors(daylight, night, n) };
}
