import * as THREE from 'three';

export interface Room {
  root: THREE.Group;
  monitor: THREE.Group; // pickable
  screen: THREE.Mesh; // 16:9 plane, uv 0..1, faces -X
  screenSize: [number, number];
  shelf: THREE.Group; // pickable (records are added by records.ts)
  table: THREE.Mesh;
  globe: THREE.Mesh;
  sun: THREE.DirectionalLight | null;
  boards: number[]; // shelf board top heights
}

const lin = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);
const std = (
  color: THREE.ColorRepresentation,
  roughness = 0.7,
  metalness = 0,
  extra: Partial<THREE.MeshStandardMaterialParameters> = {},
) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function rugTexture() {
  const c = typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e9dfcf';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#c98a4a';
  for (let y = 0; y < 128; y += 16)
    for (let x = 0; x < 256; x += 32) {
      const o = (y / 16) % 2 ? 16 : 0;
      g.fillRect(x + o, y, 12, 6);
      g.fillRect(x + o + 6, y + 6, 12, 6);
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  t.anisotropy = 4;
  return t;
}

// Soft dappled leaves for the window: an alpha-tested plane that only casts shadows (never seen by the camera)
function leafCaster() {
  const c = typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 256, 256);
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#000';
  for (let i = 0; i < 46; i++) {
    g.save();
    g.translate(rnd() * 256, rnd() * 256);
    g.rotate(rnd() * Math.PI);
    g.beginPath();
    g.ellipse(0, 0, 10 + rnd() * 26, 4 + rnd() * 9, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.6),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  );
  m.castShadow = true;
  m.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    alphaMap: t,
    alphaTest: 0.5,
  });
  return m;
}

// the soft halo Cycles gets around the lamp globe (scatter + glare): an additive radial sprite, cheaper than bloom
export function lampHalo(at: THREE.Vector3) {
  const c = typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!,
    gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,205,135,0.48)');
  gr.addColorStop(0.12, 'rgba(255,155,85,0.29)');
  gr.addColorStop(0.25, 'rgba(255,120,60,0.13)');
  gr.addColorStop(0.55, 'rgba(255,100,38,0.04)');
  gr.addColorStop(1, 'rgba(255,90,30,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: t,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    }),
  );
  sp.position.copy(at);
  sp.scale.setScalar(1.1);
  sp.renderOrder = 2;
  sp.raycast = () => {};
  return sp;
}

export function buildPlaceholder(lowShadow: boolean): Room {
  const root = new THREE.Group();
  root.name = 'room-placeholder';
  // the room shell (inside of a box), taupe plaster
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(4.82, 2.8, 4.2),
    std('#776f68', 0.92, 0, { side: THREE.BackSide }),
  );
  shell.position.set(-0.39, 1.4, -1.5);
  shell.receiveShadow = true;
  root.add(shell);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.82, 4.2), std('#6a5747', 0.8));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(-0.39, 0.001, -1.5);
  floor.receiveShadow = true;
  root.add(floor);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.7), std('#ffffff', 0.95, 0, { map: rugTexture() }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-0.45, 0.004, -1.8);
  rug.receiveShadow = true;
  root.add(rug);

  // table: Egger F221 cream top with a black core edge, chrome legs
  const edge = std('#141312', 0.6),
    top = std('#cdbfac', 0.55);
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.025, 1.9), [edge, edge, top, edge, edge, edge]);
  table.position.set(-0.42, 0.7275, -1.8);
  table.castShadow = table.receiveShadow = true;
  root.add(table);
  const chrome = std('#d6d6d6', 0.22, 1);
  for (const [x, z] of [
    [-1.05, -2.7],
    [-1.05, -0.9],
    [0.21, -2.7],
    [0.21, -0.9],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.715, 12), chrome);
    leg.position.set(x, 0.3575, z);
    leg.castShadow = true;
    root.add(leg);
  }

  // Studio Display: aluminium body, black glass, 16:9 panel, tilt arm and foot. Screen faces -X.
  const monitor = new THREE.Group();
  monitor.name = 'monitor';
  monitor.position.set(-0.41, 0, -1.8);
  monitor.rotation.y = -Math.PI / 2;
  const alu = std('#bfc1c4', 0.32, 1);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.623, 0.362, 0.02), alu);
  body.position.set(0, 1.037, -0.011);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.623, 0.362), std('#050505', 0.08, 0));
  glass.position.set(0, 1.037, 0.0002);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.597, 0.336),
    new THREE.MeshBasicMaterial({ color: '#0b0b0b', toneMapped: false }),
  );
  screen.position.set(0, 1.037, 0.0006);
  screen.name = 'screen';
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.012), alu);
  arm.position.set(0, 0.88, -0.1);
  arm.rotation.x = -0.25;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.008, 0.2), alu);
  foot.position.set(0, 0.744, -0.09);
  for (const m of [body, glass, arm, foot]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  monitor.add(body, glass, screen, arm, foot);
  root.add(monitor);

  // shelf: four boards with coloured front edges on chrome ladder frames, against the east wall
  const shelf = new THREE.Group();
  shelf.name = 'shelf';
  const boards = [0.355, 0.705, 1.055, 1.4];
  const colours = ['#c85a2a', '#d7b532', '#3d7bb8', '#2f9a4f'];
  const white = std('#e7e2d8', 0.7);
  boards.forEach((y, i) => {
    const ed = std(colours[i], 0.6);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 1.86), [white, ed, i === 3 ? ed : white, white, ed, ed]);
    b.position.set(1.83, y - 0.01, -1.8);
    b.castShadow = b.receiveShadow = true;
    shelf.add(b);
  });
  for (const z of [-2.2, -1.42])
    for (const x of [1.7, 1.96]) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.72, 8), chrome);
      r.position.set(x, 0.86, z);
      r.castShadow = true;
      shelf.add(r);
    }
  const books = new THREE.Group();
  (
    [
      ['#d9d2c4', 0.03],
      ['#8a6b50', 0.025],
      ['#efe9dd', 0.028],
    ] as const
  ).forEach(([c, h], i) => {
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.2, h, 0.26), std(c, 0.8));
    bk.position.set(1.85, 0.355 + 0.016 + i * 0.028, -1.05);
    bk.rotation.y = (i - 1) * 0.06;
    bk.castShadow = bk.receiveShadow = true;
    books.add(bk);
  });
  shelf.add(books);
  root.add(shelf);

  // GRAU Fire floor lamp: brass pole, glowing globe
  const brass = std('#b08d57', 0.3, 1);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.07, 10), brass);
  pole.position.set(1.72, 0.535, -0.76);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 24), brass);
  base.position.set(1.72, 0.006, -0.76);
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 32, 16),
    new THREE.MeshStandardMaterial({
      color: '#f3d2bd',
      emissive: lin(1, 0.42, 0.22),
      emissiveIntensity: 2.2,
      roughness: 0.9,
    }),
  );
  globe.position.set(1.72, 1.184, -0.76);
  globe.name = 'globe';
  pole.castShadow = base.castShadow = true;
  root.add(pole, base, globe);
  root.add(lampHalo(globe.position));

  // lights: one sun through the window (13:30, low and from -Z), the lamp, and Cycles' probe as ambient (main.ts)
  const sun = new THREE.DirectionalLight(lin(1, 0.93, 0.84), 3.2);
  const dir = new THREE.Vector3(-0.40096, -0.3054, 0.86369).normalize();
  sun.target.position.set(-0.3, 0.74, -1.8);
  sun.position.copy(sun.target.position).addScaledVector(dir, -4);
  sun.castShadow = true;
  const s = sun.shadow;
  s.mapSize.set(lowShadow ? 1024 : 2048, lowShadow ? 1024 : 2048);
  const oc = s.camera;
  oc.left = -2.2;
  oc.right = 2.2;
  oc.top = 1.8;
  oc.bottom = -1.8;
  oc.near = 1;
  oc.far = 9;
  s.bias = -0.0004;
  s.normalBias = 0.02;
  s.radius = 6;
  s.blurSamples = 12;
  root.add(sun, sun.target);
  const leaves = leafCaster();
  leaves.position.copy(sun.target.position).addScaledVector(dir, -1.6);
  leaves.lookAt(sun.target.position);
  root.add(leaves);

  const lamp = new THREE.PointLight(lin(1, 0.3, 0.06), 0.9, 0, 2);
  lamp.position.set(1.72, 1.184, -0.76);
  root.add(lamp);

  return { root, monitor, screen, screenSize: [0.597, 0.336], shelf, table, globe, sun, boards };
}
