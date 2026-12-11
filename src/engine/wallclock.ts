import * as THREE from 'three';

// Mislav's Braun BC26 on the wall, on his time: Europe/Zagreb, whatever the visitor's zone. Hands are WWW-6's
// clock_hour / clock_minute / clock_second (pivots at the dial centre, modelled pointing at 12). Only rotations change;
// the second hand sweeps (quartz sweep, no tick). World asks for a frame ~20x a second only while the dial is on screen.
const ZONE = 'Europe/Zagreb';
const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
let offset = 0,
  offsetAt = -1e12;
// Zagreb's offset from UTC, re-read once a minute (DST changes on the hour, so that's plenty)
export function zagrebMs(now = Date.now()) {
  if (now - offsetAt > 60_000) {
    const p = Object.fromEntries(fmt.formatToParts(now).map((x) => [x.type, x.value]));
    offset = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(now / 1000) * 1000;
    offsetAt = now;
  }
  return now + offset;
}
export const zagrebLabel = () => {
  const d = new Date(zagrebMs());
  return `Zagreb, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};

// ?time=HH:MM:SS pins the hands (as WWW-6's viewer does) for side-by-sides
const pin = new URLSearchParams(location.search).get('time')?.split(':').map(Number);
const PIN = pin ? ((pin[0] * 60 + (pin[1] ?? 0)) * 60 + (pin[2] ?? 0)) * 1000 : null;

export class WallClock {
  group: THREE.Object3D;
  private hands: { o: THREE.Object3D; per: number }[] = [];
  private box = new THREE.Box3();
  private frustum = new THREE.Frustum();
  private m = new THREE.Matrix4();
  static find(root: THREE.Object3D) {
    const h = root.getObjectByName('clock_hour'),
      m = root.getObjectByName('clock_minute'),
      s = root.getObjectByName('clock_second');
    return h && m ? new WallClock(root, h, m, s ?? null) : null;
  }
  // WWW-6's pivots: identity at 12 o'clock, local +x points into the wall, positive rotation.x is clockwise from the room
  private constructor(root: THREE.Object3D, h: THREE.Object3D, mi: THREE.Object3D, s: THREE.Object3D | null) {
    this.group = root.getObjectByName('static_clock') ?? h.parent ?? root;
    for (const [o, per] of [
      [h, 43_200_000],
      [mi, 3_600_000],
      [s, 60_000],
    ] as const)
      if (o) this.hands.push({ o, per });
    this.box.setFromObject(this.group);
  }
  update(now = Date.now()) {
    const t = PIN ?? zagrebMs(now);
    for (const h of this.hands) h.o.rotation.x = ((t % h.per) / h.per) * Math.PI * 2;
  }
  onScreen(cam: THREE.Camera) {
    this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m);
    return this.frustum.intersectsBox(this.box);
  }
}
