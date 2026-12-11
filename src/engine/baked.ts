import * as THREE from 'three';
import { isPhysical, standardOf } from './guards';
import type { Room } from './room';
import { lampHalo } from './room';

// WWW-6's real-time export (handoffs/realtime-room): static meshes carry Cycles-baked radiance as emissive
// (atlas on uv1, emissiveStrength = HDR headroom); metals, glass, the screen and the lamp globe stay real-time and
// take their specular from the HDR probe. Nodes have no rotation (geometry is in world orientation).
export const ROOM = '/assets/room/';

// records.glb's sleeve orientations (lean against the wall), so a pulled record turns from its real resting angle
export const SLEEVE_Q: Record<number, [number, number, number, number]> = {
  1: [-0.0456377, -0.7147684, -0.0468484, 0.6962964],
  2: [-0.0723722, -0.6880338, -0.0692814, 0.7187293],
  3: [-0.0393821, -0.7181829, -0.0407814, 0.6935412],
  4: [-0.0841923, -0.6929535, -0.0820165, 0.7113371],
  5: [-0.1017453, -0.7174069, -0.1072171, 0.6807936],
  6: [-0.0663729, -0.685467, -0.0629856, 0.7223314],
  7: [-0.0501786, -0.6929662, -0.0484569, 0.7175876],
  8: [-0.0842742, -0.7169796, -0.088034, 0.6863586],
};
export const BAKED_NAMES = (i: number) => ({
  sleeve: 'record_sleeve_' + i,
  disc: i === 1 ? 'record_disc_1_clear' : 'record_disc_' + i,
  label: 'record_label_' + i,
  inner: i === 1 ? 'record_inner_1' : '',
  extra: i === 6 ? 'poly_sleeve_6' : '',
});

export function buildBaked(scene: THREE.Group): Room {
  const root = new THREE.Group();
  root.name = 'room-baked';
  root.add(scene);
  scene.updateMatrixWorld(true);
  const byName = new Map<string, THREE.Object3D>();
  scene.traverse((o) => byName.set(o.name, o));
  scene.traverse((o) => {
    for (const mat of standardOf(o)) {
      mat.dithering = true; // 8-bit lightmaps x headroom band on the dark walls; dither the output
      // the lightmaps are seen at grazing angles (the shelf boards): full anisotropy (three clamps it to the GPU's max)
      if (mat.emissiveMap) mat.emissiveMap.anisotropy = 16;
      // transmission costs an extra full scene pass per frame: keep the clear disc and window glass as simple sheets
      if (isPhysical(mat) && mat.transmission > 0) {
        mat.transmission = 0;
        mat.transparent = true;
        mat.opacity = 0.12;
        mat.color.set('#e8eef0');
        mat.roughness = 0.08;
        mat.depthWrite = false;
        mat.envMapIntensity = 1.6;
        mat.userData.glass = true;
      }
    }
  });
  // monitor: gather the display parts into one pickable group
  const monitor = new THREE.Group();
  monitor.name = 'monitor';
  root.add(monitor);
  for (const n of ['disp_body', 'disp_glass', 'arm', 'knuckle', 'foot', 'bend', 'monitor_screen']) {
    const o = byName.get(n);
    if (o) monitor.attach(o);
  }
  // the live screen: our own 16:9 plane where WWW-6's screen is (their plane faces -X with uv flipY=false)
  const src = byName.get('monitor_screen') as THREE.Mesh;
  const sp = src.getWorldPosition(new THREE.Vector3());
  src.visible = false;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.598, 0.336),
    new THREE.MeshBasicMaterial({ color: '#2a2826', toneMapped: false }),
  );
  screen.name = 'screen';
  screen.position.copy(sp).add(new THREE.Vector3(-0.0004, 0, 0));
  screen.rotation.y = -Math.PI / 2;
  monitor.add(screen);
  // shelf: boards + galvanised frame + the records
  const shelf = new THREE.Group();
  shelf.name = 'shelf';
  root.add(shelf);
  for (const [n, o] of byName)
    if (/^(static_shelf|3DGeom|xbrace|xclamp|record_|poly_sleeve)/.test(n) && o.parent === scene) shelf.attach(o);
  const globe = byName.get('lamp_globe') as THREE.Mesh;
  // Cycles' opal globe reads peach with a wide soft halo, not a white disc: calm the emissive, widen the halo
  (globe.material as THREE.MeshStandardMaterial).emissiveIntensity *= 0.5;
  const halo = lampHalo(globe.getWorldPosition(new THREE.Vector3()));
  halo.scale.setScalar(1.5);
  halo.name = 'lamp-halo';
  root.add(halo);
  const table = byName.get('static_table') as THREE.Mesh;
  return { root, monitor, screen, screenSize: [0.598, 0.336], shelf, table, globe, sun: null, boards: [] };
}

// night: swap each baked material's emissive image for the night atlas (clone keeps channel/flipY, per WWW-6's README)
export async function goNight(root: THREE.Object3D) {
  const info = (await (await fetch(ROOM + 'lightmaps.json')).json()) as Record<
    'night',
    Record<string, { file: string; emissive_strength: number }>
  >;
  const imgs: Record<string, [ImageBitmap, number]> = {};
  await Promise.all(
    Object.entries(info.night).map(async ([k, v]) => {
      const r = await fetch(ROOM + 'night/' + v.file.split('/').pop());
      if (!r.ok) throw new Error(`${r.status} night lightmap ${k}`);
      const blob = await r.blob();
      imgs[k] = [await createImageBitmap(blob, { imageOrientation: 'none' }), v.emissive_strength];
    }),
  );
  root.traverse((o) => {
    const a = (o.userData.lightmap_atlas ?? o.parent?.userData.lightmap_atlas) as string | undefined;
    if (!a || !imgs[a]) return;
    for (const mat of standardOf(o)) {
      if (!mat.emissiveMap) continue;
      const t = mat.emissiveMap.clone();
      t.image = imgs[a][0];
      t.needsUpdate = true;
      mat.emissiveMap = t;
      mat.emissiveIntensity = imgs[a][1];
    }
  });
}

// the night atlases, decoded once, for the day/night mix (the day set is in room.glb)
export async function nightMaps() {
  const info = (await (await fetch(ROOM + 'lightmaps.json')).json()) as Record<
    'night',
    Record<string, { file: string; emissive_strength: number }>
  >;
  const out: Record<string, { img: ImageBitmap; strength: number }> = {};
  await Promise.all(
    Object.entries(info.night).map(async ([k, v]) => {
      const r = await fetch(ROOM + 'night/' + v.file.split('/').pop());
      if (!r.ok) throw new Error(`${r.status} night lightmap ${k}`);
      const blob = await r.blob();
      out[k] = { img: await createImageBitmap(blob, { imageOrientation: 'none' }), strength: v.emissive_strength };
    }),
  );
  return out;
}
