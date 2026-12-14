import * as THREE from 'three';
import { framePose } from '../engine/rig';
import { blobShadow } from '../engine/shadow';
import { shows } from './shows';
import { face, paper, type Pen } from './print';
import { fanFrame, fanPlace, offset, ticketTurn, wrap } from './turn';

export const ticketDesk = new THREE.Vector3(-0.664, 0.7405, -1.562);
const tilt = 0.14;
export const ticketYaw = -Math.PI / 2 + tilt;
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

const upright = new THREE.Vector3(-0.84, 0.7405, -1.562);
const wide = new THREE.Vector3(-0.81, 0.7405, -1.665);
export const fanCenter = (vertical: boolean) => (vertical ? upright : wide);
export function ticketPose(aspect: number) {
  const { width, vertical } = fanFrame(aspect);
  const reading = fanCenter(vertical);
  const aim = reading.clone().add(new THREE.Vector3(-0.011, 0.004, 0));
  return framePose(aim, new THREE.Vector3(-0.115, 1, 0), width, width / aspect, aspect);
}

function texture(width: number, height: number) {
  const canvas =
    typeof document === 'undefined' ? new OffscreenCanvas(width, height) : document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, ctx: canvas.getContext('2d')! };
}

function leaf(tint: THREE.Color, large: boolean) {
  const { map, ctx } = large ? texture(1200, 800) : texture(1000, 500);
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), material);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.x = -Math.PI / 2;
  const shadow = blobShadow(0.19, 0.096);
  const root = new THREE.Group();
  root.add(shadow, mesh);
  root.visible = false;
  mesh.raycast = function (ray, hits) {
    if (root.visible) THREE.Mesh.prototype.raycast.call(this, ray, hits);
  };
  let number = 0;
  let shade = 1;
  const light = () => material.color.copy(tint).multiplyScalar(shade);
  function print(n: number) {
    if (number === n) return;
    number = n;
    mesh.userData.ticket = n;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.save();
    ctx.scale(ctx.canvas.width / 1000, ctx.canvas.height / 500);
    face(ctx, n, true);
    ctx.restore();
    map.needsUpdate = true;
  }
  function pose(rank: number, open: number, vertical: boolean) {
    const { x, z, angle, height } = fanPlace(rank, number, vertical);
    shade = 1 - 0.27 * THREE.MathUtils.smoothstep(Math.abs(rank), 0.25, 1.7);
    light();
    root.visible = true;
    root.position.set(x * open, 0, z * open);
    root.rotation.y = angle * open + (1 - open) * Math.sign(rank) * Math.min(Math.abs(rank), 2) * 0.056;
    mesh.position.y = height;
    root.renderOrder = 3 - Math.abs(rank);
    mesh.renderOrder = 2;
    shadow.renderOrder = 1;
    shadow.position.set(-height * 0.25, height - 0.0002, height * 0.4);
    shadow.material.opacity = 0.42 - height * 14;
    shadow.scale.set(1 + height * 3, 1 + height * 7, 1);
  }
  return {
    light,
    dispose() {
      map.dispose();
      material.dispose();
      mesh.geometry.dispose();
      shadow.material.dispose();
      shadow.geometry.dispose();
    },
    root,
    print,
    pose,
    get number() {
      return number;
    },
  };
}

export function ticketStack(aspect: () => number = () => 1) {
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const hit = new THREE.Mesh(new THREE.PlaneGeometry(0.192, 0.128), material);
  hit.rotation.x = -Math.PI / 2;
  hit.position.y = 0.0045;
  hit.renderOrder = 2;
  hit.raycast = function (ray, hits) {
    if (this.visible) THREE.Mesh.prototype.raycast.call(this, ray, hits);
  };
  const group = new THREE.Group();
  group.name = 'concert-tickets';
  group.rotation.y = ticketYaw;
  group.position.copy(ticketDesk);
  const base = blobShadow(0.194, 0.101);
  group.add(hit, base);
  const daylight = new THREE.Color(1.62, 1.53, 1.45);
  const night = new THREE.Color(0.55, 0.43, 0.39);
  const leaves: ReturnType<typeof leaf>[] = [];
  let progress = 0,
    passportOpen = 0,
    opening = false,
    started = false,
    instant = false;
  let at = 1,
    chosen = 1,
    origin = 1,
    last = 0;
  let print: ReturnType<typeof texture> | undefined;
  function rest() {
    if (!print || (leaves.length && print.ctx.canvas.width < 1200)) {
      print?.map.dispose();
      print = leaves.length ? texture(1200, 800) : texture(450, 300);
      print.ctx.scale(print.ctx.canvas.width / 1200, print.ctx.canvas.height / 800);
      material.map = print.map;
    }
    paint(print.ctx, wrap(Math.round(at)));
    print.map.needsUpdate = true;
  }
  function layout() {
    const vertical = fanFrame(aspect()).vertical;
    const pull = THREE.MathUtils.smoothstep(progress, 0, vertical ? 0.76 : 0.6);
    const sweep = THREE.MathUtils.smoothstep(progress, 0.36, 0.8);
    const spread = THREE.MathUtils.smoothstep(progress, 0.38, 1);
    const center = fanCenter(vertical);
    group.position.lerpVectors(ticketDesk, upright, passportOpen);
    group.position.x = THREE.MathUtils.lerp(group.position.x, center.x, pull);
    group.position.z = THREE.MathUtils.lerp(ticketDesk.z, center.z, sweep);
    group.rotation.y = ticketYaw - tilt * pull;
    hit.visible = base.visible = !progress;
    if (!progress) {
      for (const c of leaves) {
        group.remove(c.root);
        c.dispose();
      }
      leaves.length = 0;
      return;
    }
    while (leaves.length < 5) {
      const card = leaf(material.color, !leaves.length);
      leaves.push(card);
      group.add(card.root);
    }
    const nearest = Math.round(at);
    const wanted = [0, -1, 1, -2, 2].map((d) => wrap(nearest + d));
    const free = leaves.filter((card) => !wanted.includes(card.number));
    for (const [i, n] of wanted.entries()) {
      const card = instant ? leaves[i] : (leaves.find((s) => s.number === n) ?? free.shift()!);
      card.print(n);
      card.pose(offset(nearest, n) + nearest - at, spread, vertical);
    }
  }
  const turn = ticketTurn(
    (n) => {
      if (n) chosen = n;
    },
    (n) => {
      origin = n;
    },
    (p, d) => {
      if (opening) at = p ? origin + d * p : chosen;
    },
  );
  function show(n: number, now: number, reduced = false) {
    const enter = !!n !== opening;
    if (enter) last = now;
    opening = !!n;
    instant = reduced;
    if (!started || reduced) progress = n ? 1 : 0;
    started = true;
    if (!n && (!print || enter)) rest();
    turn.show(n, now, reduced);
    layout();
  }
  function update(now: number, openness: number) {
    passportOpen = openness;
    const moving = turn.update(now);
    const previous = progress;
    const dt = Math.max(0, now - last);
    last = now;
    progress = opening ? Math.min(1, progress + dt / 880) : Math.max(0, progress - dt / 660);
    if (progress || previous) layout();
    else group.position.lerpVectors(ticketDesk, upright, passportOpen);
    return moving || progress !== (opening ? 1 : 0);
  }
  return {
    group,
    hit,
    show,
    update,
    drag: turn.drag,
    light: (n: number) => {
      material.color.lerpColors(daylight, night, n);
      for (const card of leaves) card.light();
    },
  };
}
