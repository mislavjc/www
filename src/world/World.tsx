import { useEffect, useMemo, useRef } from 'react';
import { isMesh, isPhysical, standardOf } from '../engine/guards';
import * as THREE from 'three';
import { useFrame, useLoader, useThree, type ThreeEvent } from '@react-three/fiber';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { nav, usePlace, same, type Place } from '../nav';
import { room as store, domRefs } from '../store';
import { clock } from '../engine/clock';
import { Rig, basePose, framePose, CYCLES, type Pose } from '../engine/rig';
import { buildPlaceholder, type Room } from '../engine/room';
import { buildBaked, BAKED_NAMES, SLEEVE_Q, ROOM, nightMaps } from '../engine/baked';
import { nightness, patchDayNight, uNight } from '../engine/daylight';
import { blobShadow } from '../engine/shadow';
import { Records } from '../engine/records';
import { Passport40 as Passport, setPageNight } from '../engine/passport40';
import { prepareCover, pageArt } from '../passport40/materials';
import { Binder, SPREADS as BSPREADS } from '../binder3d/binder';
import { ROOM as BINDER_ROOM } from '../binder3d/config';
import { Monitor, HIC_OK, type ScreenMode } from '../engine/monitor';
import { Outline } from '../engine/outline';
import { RestDof } from '../engine/dof';
import { perf } from '../perf';
import { ShadowPatch } from '../engine/shadowpatch';
import { flip, turnBinder } from '../actions';
import { WallClock, zagrebLabel } from '../engine/wallclock';
import { coverKey } from '../engine/coverkey';
import { phoneQuery } from '../screen/Screen';

const q = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('reduced');
const coarse = matchMedia('(pointer: coarse)').matches;
const adaptive = !clock.fixed && !q.has('dpr');
function softwareGL(gl: THREE.WebGLRenderer) {
  const ctx = gl.getContext();
  const debug = ctx.getExtension('WEBGL_debug_renderer_info');
  return (
    !!debug &&
    /software rasterizer|swiftshader|llvmpipe|softpipe|microsoft basic render/i.test(
      String(ctx.getParameter(debug.UNMASKED_RENDERER_WEBGL)),
    )
  );
}
export const BAKED = !q.has('placeholder');
// sleeve art overrides, applied before the first frame: WWW-6 is re-exporting the "E" sleeve (room.glb carries a
// wrong cover with text on it); once they name the clean file it goes here, e.g. { 6: '/assets/room/sleeve_6.webp' }.
// ?sleeve6=<url> tries one without a rebuild.
const T0 = Date.now();
const SCREEN_TINT = new THREE.Color('#aca79f'),
  WHITE = new THREE.Color('#fff');
const SLEEVE_ART: Record<number, string> = {};
for (let i = 1; i <= 8; i++) {
  const u = q.get('sleeve' + i);
  if (u) SLEEVE_ART[i] = u;
}
async function swapSleeve(group: THREE.Object3D, url: string) {
  const bmp = await new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'none' }).loadAsync(url);
  group.traverse((o) => {
    if (!/sleeve/.test(o.name)) return;
    for (const mat of standardOf(o)) {
      if (!mat.map) continue;
      const t = mat.map.clone();
      t.image = bmp;
      t.needsUpdate = true;
      mat.map = t;
    }
  });
}

// the scene's own click (World) tells the canvas's missed-click handler (App) it was taken
export const clicks = { handled: -1e9 };
export const ui2d = { bottom: 64 }; // the room's own controls keep clear of a HUD along the bottom

// the probe, prefiltered once (cached per texture)
const pmCache = new WeakMap<THREE.Texture, THREE.Texture>();
function pm0(gl: THREE.WebGLRenderer, t: THREE.Texture) {
  let e = pmCache.get(t);
  if (e) return e;
  const pm = new THREE.PMREMGenerator(gl);
  t.mapping = THREE.EquirectangularReflectionMapping;
  e = pm.fromEquirectangular(t).texture;
  pm.dispose();
  pmCache.set(t, e);
  return e;
}
// Day and night by the Zagreb sun: one uniform mixes the two lightmap sets, the exposure follows in stops (day −1.3 EV,
// night +0.1, camera.json), the probe swaps halfway, the lamp's halo grows. Re-read every minute, eased over 2 s.
export type DayNight = { ready: Promise<void>; n: number; sharpen: () => void };
const fetchNight = () => Promise.all([nightMaps(), new HDRLoader().loadAsync(ROOM + 'probe-desk-night.hdr')]);
let nightAssets: ReturnType<typeof fetchNight> | undefined;
if (BAKED && nightness() > 0 && !(phoneQuery.matches && nav.get().at === 'screen')) {
  nightAssets = fetchNight();
  void nightAssets.catch(() => {});
}
const NIGHT_OUT = 0.08;
const idle = (f: () => void) =>
  (
    (window as unknown as { requestIdleCallback?: (f: () => void, o?: object) => void }).requestIdleCallback ??
    ((g: () => void) => setTimeout(g, 1500))
  )(f, { timeout: 4000 });
const fetchOk = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
};
const bitmap = async (url: string) =>
  createImageBitmap(await (await fetchOk(url)).blob(), { imageOrientation: 'none' });
function dayNight(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  root: THREE.Object3D,
  dayEnv: THREE.Texture,
  invalidate: () => void,
): DayNight {
  const atl = patchDayNight(root),
    halo = root.getObjectByName('lamp-halo'),
    aniso = Math.min(gl.capabilities.getMaxAnisotropy(), coarse ? 4 : 8);
  const day = new Map<string, THREE.Texture>();
  for (const [a, list] of Object.entries(atl)) {
    const t = list[0].mat.emissiveMap!;
    t.anisotropy = aniso;
    day.set(a, t);
    for (const { mat } of list) mat.emissiveMap = t;
  }
  const atlasTexture = (a: string, img: ImageBitmap) => {
    const t = day.get(a)!.clone();
    t.source = new THREE.Source(img);
    t.needsUpdate = true;
    return t;
  };
  // the windows at night: the street near black, the glass a faint cool sky instead of a bright reflection
  const glass: THREE.MeshPhysicalMaterial[] = [];
  root.traverse((o) => {
    for (const m of standardOf(o).filter(isPhysical)) if (m.userData.glass && !glass.includes(m)) glass.push(m);
  });
  const DAYG = new THREE.Color('#e8eef0'),
    SKY = new THREE.Color('#2a3446');
  let nightEnv: THREE.Texture | null = null,
    loading: Promise<void> | null = null,
    cur = -1,
    to = nightness(),
    raf = 0;
  const load = () =>
    (loading ??= (async () => {
      const [maps, hdr] = await (nightAssets ??= fetchNight());
      for (const [a, list] of Object.entries(atl)) {
        const m = maps[a];
        if (!m) continue;
        const t = atlasTexture(a, m.img);
        for (const { mat, map, k } of list) {
          map.value = t;
          k.value = (m.strength / (mat.emissiveIntensity || 1)) * (a === 'outside' ? NIGHT_OUT : 1);
        }
      }
      nightEnv = pm0(gl, hdr);
    })());
  const apply = (n: number) => {
    if (cur < 0 || (cur === 1) !== (n === 1)) {
      for (const [a, list] of Object.entries(atl))
        for (const { mat, map } of list) mat.emissiveMap = n === 1 ? map.value : day.get(a)!;
    }
    cur = n;
    uNight.value = n;
    gl.toneMappingExposure = 2 ** (-1.3 + 1.4 * n);
    setPageNight(n);
    scene.environment = n > 0.5 && nightEnv ? nightEnv : dayEnv;
    if (halo) halo.scale.setScalar(1.5 * (1 + 0.3 * n));
    document.documentElement.toggleAttribute('data-night', n > 0.5);
    for (const g of glass) {
      g.color.lerpColors(DAYG, SKY, n);
      g.envMapIntensity = 1.6 - 1.3 * n;
      g.opacity = 0.12 + 0.1 * n;
    }
    gl.shadowMap.needsUpdate = true;
    invalidate();
  };
  const ease = () => {
    cancelAnimationFrame(raf);
    const from = cur < 0 ? to : cur,
      t0 = performance.now(),
      dur = cur < 0 ? 0 : 2000;
    const f = () => {
      const k = dur ? Math.min(1, (performance.now() - t0) / dur) : 1;
      apply(from + (to - from) * k * k * (3 - 2 * k));
      if (k < 1) raf = requestAnimationFrame(f);
    };
    f();
  };
  const set = (n: number) => {
    to = n;
    if (n > 0)
      void load()
        .then(ease)
        .catch((err: unknown) => console.warn('Night lighting', err));
    else ease();
  };
  const ready =
    to > 0
      ? load()
          .then(() => apply(to))
          .catch(() => apply(0))
      : Promise.resolve(apply(0));
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const big =
    innerWidth >= 1024 &&
    matchMedia('(pointer: fine)').matches &&
    (mem === undefined || mem >= 4) &&
    !new URLSearchParams(location.search).has('lm2k');
  const swap4k = async () => {
    await ready;
    const mode = cur > 0.5 ? 'night' : 'day';
    const info = (await (await fetchOk(ROOM + 'lightmaps.json')).json()) as Record<
      'day' | 'night',
      Record<string, { file_4k?: string }>
    >;
    for (const a of ['records', 'shelf']) {
      const file = info[mode][a]?.file_4k;
      if (!file || !atl[a]) continue;
      const t = atlasTexture(a, await bitmap(ROOM + file));
      await new Promise<void>((resolve) => idle(resolve));
      const old = mode === 'day' ? day.get(a)! : atl[a][0].map.value;
      if (mode === 'day') day.set(a, t);
      for (const { mat, map } of atl[a]) {
        if (mode === 'night') map.value = t;
        if (mat.emissiveMap === old) mat.emissiveMap = t;
      }
      old.dispose();
      invalidate();
    }
  };
  let sharp = false;
  const sharpen = () => {
    if (!big || sharp) return;
    sharp = true;
    void swap4k().catch((err: unknown) => console.warn('4k lightmaps', err));
  };
  if (!clock.fixed)
    setInterval(() => {
      const n = nightness();
      if (Math.abs(n - to) > 0.002) set(n);
    }, 60_000);
  const dn: DayNight = {
    ready,
    sharpen,
    get n() {
      return cur;
    },
  };
  (window as unknown as { __daynight?: (n: number) => void }).__daynight = set;
  return dn;
}
export interface Engine {
  drawable: boolean;
  software: boolean;
  ready: Promise<unknown>;
  clock: WallClock | null;
  room: Room;
  records: Records;
  passport: Passport;
  binder: Binder;
  bhit: THREE.Mesh;
  binderT?: number;
  monitor: Monitor;
  glare: THREE.Mesh;
  seat: number;
  seatT?: number;
  daynight?: DayNight;
  rig: Rig;
  outline: Outline;
  dof: RestDof | null;
}
// where the binder lies: WWW-40's spot_photos height and turn, moved to the passport's depth and 0.48 m left of it (on
// spot_photos itself it sat 0.16 m nearer the camera, half out of the desk and table frames)
const BINDER_AT: [number, number, number] = [-0.67, BINDER_ROOM.position[1], -2.15];
export let engine: Engine | null = null; // for the UI layer and automation (flip, perf)

// how wide the table view frames (half-width, m): both objects, side by side along the table
const TABLE_W = { landscape: 0.56, portrait: 0.5 };
function poseFor(p: Place, e: Engine, aspect: number): Pose {
  switch (p.at) {
    case 'desk':
      return basePose('desk', aspect);
    case 'shelf':
    case 'record':
      return basePose('shelf', aspect);
    case 'table': {
      if (CYCLES) return basePose('table', aspect);
      // looking down at the table: the passport and the photo binder side by side, the Mac's foot along the top
      const c = e.passport.group
        .getWorldPosition(new THREE.Vector3())
        .add(e.binder.group.getWorldPosition(new THREE.Vector3()))
        .multiplyScalar(0.5)
        .add(new THREE.Vector3(-0.02, 0, 0));
      // portrait: the pair lies along the room's z, across the frame. Framed at 40° that put the camera through the
      // ceiling (a blank stage at 390). The phone looks nearly straight down through a wide lens: everything fits under the
      // ceiling, and the frame's extra height stays on the table instead of running out onto the rug
      return aspect < 1
        ? framePose(
            c.add(new THREE.Vector3(0.06, 0, 0)),
            new THREE.Vector3(-0.15, 1, 0),
            TABLE_W.portrait,
            0.3,
            aspect,
            70,
          )
        : framePose(c, new THREE.Vector3(-0.62, 1, 0), TABLE_W.landscape, 0.2, aspect, 38);
    }
    case 'screen': {
      // the glass sits a little high, so the bar's pill below it lands on the bezel and the desk, never on the page
      const c = e.room.screen.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.008, 0));
      return framePose(c, new THREE.Vector3(-1, 0, 0), (0.597 / 2) * 1.06, (0.336 / 2) * 1.2, aspect, 30);
    }
    case 'photos':
    case 'print': {
      const g = e.binder.group,
        c = g.getWorldPosition(new THREE.Vector3());
      c.add(new THREE.Vector3(-0.105, 0, 0).applyQuaternion(g.quaternion));
      const dir = new THREE.Vector3(-0.42, 1, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y + Math.PI / 2);
      return framePose(c, dir, aspect < 1 ? 0.232 : 0.215, 0.125, aspect, aspect < 1 ? 50 : 30);
    }
    case 'passport': {
      const g = e.passport.group,
        c = g.getWorldPosition(new THREE.Vector3());
      const dir = new THREE.Vector3(-0.42, 1, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y + Math.PI / 2);
      return framePose(c, dir, 0.1, 0.075, aspect, 30);
    }
  }
}

// picking: the nearest registered target in the current place, and whether a hit lies under a given root
const targetOf = (o: THREE.Object3D | null) => {
  const at = nav.get().at,
    list = store.targetsIn(at);
  for (let n = o; n; n = n.parent) {
    const t = list.find((x) => x.object === n);
    if (t) return t;
  }
  return null;
};
const under = (o: THREE.Object3D | null, root: THREE.Object3D) => {
  for (let n = o; n; n = n.parent) if (n === root) return true;
  return false;
};

class RoomLoader extends GLTFLoader {
  onModel?: () => void;
  override load(
    url: string,
    onLoad: (model: GLTF) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (error: unknown) => void,
  ) {
    if (!url.endsWith('.bin')) return super.load(url, onLoad, onProgress, onError);
    void fetchOk(url)
      .then((r) => new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
      .then((data) => {
        this.onModel?.();
        return this.parseAsync(data, ROOM);
      })
      .then(onLoad)
      .catch(() => super.load(ROOM + 'room.glb', onLoad, onProgress, onError));
  }
}

export function World() {
  const { gl, scene, camera, size, invalidate, viewport } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  // three's own loaders, not drei's useGLTF/Environment: those pull three-stdlib and gainmap-js (~80 kB gz) we don't use
  const model = document.querySelector<HTMLLinkElement>('#room-model')?.href ?? ROOM + 'room.glb';
  const gltf = useLoader(RoomLoader, BAKED ? model : '/assets/records.glb', (l) => {
    l.setMeshoptDecoder(MeshoptDecoder);
    l.onModel = () => {
      prepareCover(coarse);
      if (nav.get().at === 'passport') for (const id of ['ic', 'p1']) void pageArt(id, coarse, gl).catch(() => {});
    };
  });
  const probe = useLoader(HDRLoader, BAKED ? ROOM + 'probe-desk-day.hdr' : '/assets/probe-desk.hdr');
  const place = usePlace();
  const aspect = size.width / size.height;

  const e = useMemo<Engine>(() => {
    try {
      return build();
    } catch (err) {
      console.error('BUILD', (err as Error).stack);
      throw err;
    }
  }, []); // eslint-disable-line react/memo-dependencies, react-hooks/exhaustive-deps -- the room is built once per canvas
  function build(): Engine {
    const constrained = adaptive && softwareGL(gl);
    const room = BAKED ? buildBaked(gltf.scene) : buildPlaceholder(coarse);
    const records = BAKED
      ? new Records(room.shelf, null, BAKED_NAMES, (i) => SLEEVE_Q[i])
      : new Records(gltf.scene, room.shelf);
    records.reduced = reduced;
    if (BAKED) {
      const meshes: THREE.Mesh[] = [];
      for (const n of ['static_walls', 'static_shelf'])
        room.root.getObjectByName(n)?.traverse((o) => {
          if (isMesh(o)) meshes.push(o);
        });
      const patch = new ShadowPatch(meshes);
      for (const r of records.recs) {
        const b = new THREE.Box3().setFromObject(r.group);
        b.min.x -= 0.01;
        b.max.x += 0.09;
        b.min.y -= 0.004;
        b.max.y += 0.05;
        b.min.z -= 0.02;
        b.max.z += 0.02;
        patch.setBox(r.i - 1, b);
      }
      records.patch = patch;
      const ck = coverKey(records, () => invalidate());
      records.cover = (i, k) => ck.set(i, k);
      records.loadCovers = ck.load;
    }
    if (BAKED) gl.toneMappingExposure = 2 ** -1.3; // camera.json exposure_ev (day)
    const passport = new Passport(gl, coarse, () => invalidate());
    passport.onArt = () => invalidate();
    // right of the monitor's foot, inside the landscape desk frame (WWW-6's spot_passport sits below it); book space (+x pages, -z top) turned so it reads from the chair, a few degrees off square
    passport.group.position.set(-0.5, 0.7405, -1.5);
    passport.group.rotation.y = -Math.PI / 2 + 0.16;
    // nothing that moves is in the bake: a soft contact shadow keeps the passport on the table
    const shadow = blobShadow(0.105, 0.145, 0.55);
    shadow.rotation.z = passport.book.rotation.y;
    passport.group.add(shadow);
    // WWW-40's photo binder on spot_photos, turned like the passport (+x sleeves, -z head, read from the chair)
    const binder = new Binder(gl, coarse);
    binder.onArt = () => invalidate();
    binder.group.position.set(...BINDER_AT);
    binder.group.rotation.y = BINDER_ROOM.rotationY;
    // picking and the hover outline: r2's binder.hit, one invisible box over the closed binder or the open spread that
    // follows the cover (every other binder mesh ignores rays)
    const bhit = binder.hit;
    const mode = (q.get('screen') as ScreenMode) ?? (HIC_OK && !constrained ? 'hic' : 'css3d');
    const monitor = new Monitor(gl, room.screen, room.screenSize, mode === 'hic' && !HIC_OK ? 'css3d' : mode, () =>
      invalidate(),
    );
    // glass: a specular-only sheet over the panel, so the room reflects in the screen as in Cycles
    const glare = new THREE.Mesh(
      new THREE.PlaneGeometry(...room.screenSize),
      new THREE.MeshStandardMaterial({
        color: '#000',
        roughness: 0.2,
        envMapIntensity: 2.2,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    glare.position.z = 0.0008;
    room.screen.add(glare);
    const sleeves = Promise.all(
      Object.entries(SLEEVE_ART).map(([i, u]) => {
        const r = records.recs.find((x) => x.i === +i);
        return r ? swapSleeve(r.group, u).catch((err: unknown) => console.warn('sleeve', i, err)) : Promise.resolve();
      }),
    );
    const x: Engine = {
      drawable: false,
      software: constrained,
      ready: Promise.all([passport.ready, binder.ready, sleeves]),
      clock: WallClock.find(room.root),
      room,
      records,
      passport,
      binder,
      bhit,
      monitor,
      glare,
      seat: 0,
      rig: new Rig(cam),
      outline: new Outline(gl),
      dof: q.has('nodof') ? null : new RestDof(1.01, 7, constrained),
    };
    const panel = room.screen.material as THREE.MeshBasicMaterial;
    panel.onBeforeCompile = (sh) => {
      sh.uniforms.uSeat = {
        get value() {
          return x.seat;
        },
      };
      sh.fragmentShader =
        'uniform float uSeat;\n' +
        sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a += uSeat;');
    };
    // Cycles' HDR probe at the passport spot, prefiltered once: the room's only ambient light
    scene.environment = pm0(gl, probe);
    scene.environmentIntensity = +(q.get('env') ?? (BAKED ? 1 : 0.55));
    passport.pinEnv(scene.environment);
    if (BAKED) {
      x.daynight = dayNight(gl, scene, room.root, pm0(gl, probe), invalidate);
      x.ready = Promise.all([x.ready, x.daynight.ready]);
    }
    engine = x;
    return x;
  }

  // pickable targets per place
  useEffect(() => {
    const { room, records, passport } = e;
    const x100 = room.root.getObjectByName('cam_x100vi') ?? null;
    const offs = [
      store.register({
        id: 'shelf',
        in: 'desk',
        order: 0,
        label: 'Records',
        sub: 'Top artists',
        object: room.shelf,
        go: { at: 'shelf' },
      }),
      store.register({
        id: 'monitor',
        in: 'desk',
        order: 1,
        label: 'Projects',
        sub: 'Photography',
        object: room.monitor,
        go: { at: 'screen', tab: 'photography' },
      }),
      store.register({
        id: 'passport',
        in: 'desk',
        order: 2,
        label: 'Passport',
        sub: '54 countries',
        object: passport.group,
        outline: passport.hit,
        get go(): Place {
          return { at: phoneQuery.matches ? 'passport' : 'table' };
        },
      }),
      store.register({
        id: 'tpassport',
        in: 'table',
        order: 0,
        label: 'Open the passport',
        object: passport.group,
        outline: passport.hit,
        go: { at: 'passport' },
      }),
      // at the desk the binder lies below the frame: the camera that took the photographs stands in for it there
      store.register({
        id: 'photos',
        in: 'desk',
        order: 3,
        label: 'Photos',
        sub: '12 prints',
        object: x100 ?? e.binder.group,
        outline: x100 ? undefined : e.bhit,
        go: { at: 'photos' },
      }),
      store.register({
        id: 'tphotos',
        in: 'table',
        order: 2,
        label: 'Open the photographs',
        object: e.binder.group,
        outline: e.bhit,
        go: { at: 'photos' },
      }),
      store.register({
        id: 'tmonitor',
        in: 'table',
        order: 1,
        label: 'Projects',
        sub: 'Photography',
        object: room.monitor,
        go: { at: 'screen', tab: 'photography' },
      }),
      // WWW-6's X100VI on the table: the camera the photographs were taken with opens them (at the table the binder keeps the prompt)
      ...(x100
        ? [
            store.register({
              id: 'tx100',
              in: 'table',
              order: 3,
              label: 'Fujifilm X100VI',
              sub: 'Opens the photographs',
              object: x100,
              go: { at: 'photos' },
              quiet: true,
            }),
          ]
        : []),
      ...(e.clock
        ? [
            store.register({
              id: 'clock',
              in: 'desk',
              order: 4,
              get label() {
                return zagrebLabel();
              },
              object: e.clock.group,
            }),
          ]
        : []),
      ...records.recs
        .toSorted((a, b) => b.home.p.y - a.home.p.y || a.home.p.z - b.home.p.z)
        .map((r, k) => {
          const [artist, album] = r.label.split(' — ');
          return store.register({
            id: 'rec' + r.i,
            in: 'shelf',
            order: k,
            label: album,
            sub: artist,
            object: r.group,
            go: { at: 'record', n: r.i },
          });
        }),
    ];
    return () => offs.forEach((f) => f());
  }, [e]);

  // place changes: move the camera, and run each place's own entrance/exit
  const prev = useRef<Place | null>(null);
  const openOnApproach = useRef(false);
  function openPassport() {
    if (!openOnApproach.current) return;
    openOnApproach.current = false;
    if (store.get().spread || e.passport.waiting || e.passport.spread) return;
    e.passport.go(1);
    store.set({ spread: 1 });
  }
  useEffect(() => {
    const was = prev.current;
    prev.current = place;
    const { rig, records, passport, monitor } = e;
    e.seatT = clock.now();
    store.set({ hover: null });
    if (was?.at === 'record' && !(place.at === 'record')) {
      const r = records.out;
      if (r) records.put(r);
    }
    if (was?.at === 'passport' && place.at !== 'passport') {
      passport.go(0);
      store.set({ spread: 0 });
    }
    if (place.at === 'table' || place.at === 'passport') passport.loadPages();
    // the binder: a lifted print goes back when you leave it; the binder closes when you leave it; a print's sleeve
    // opens on the way to it (the lift itself waits for the turn: see the frame loop)
    const inB = (p: Place | null) => p?.at === 'photos' || p?.at === 'print';
    if (was?.at === 'print' && place.at !== 'print') e.binder.putBack();
    if (inB(was) && !inB(place)) {
      e.binder.close();
      store.set({ bspread: 0 });
    }
    if (place.at === 'print') {
      const k = BSPREADS.findIndex((x) => x.n.includes(place.n));
      if (k > 0 && e.binder.idx !== k) {
        e.binder.go(k);
        store.set({ bspread: k });
      }
    }
    if (place.at === 'table' || (place.at === 'photos' && !e.binder.idx)) e.binder.stream(1);
    monitor.setInteractive(false);
    const to = poseFor(place, e, aspect);
    if (place.at === 'record') {
      const r = records.recs.find((x) => x.i === place.n);
      const c = { position: to.p, quaternion: to.q, fov: to.fov };
      if (r) records.pull(r, c, aspect);
    }
    const arrive = () => {
      nav.arrived(place);
      if (place.at === 'shelf' || place.at === 'record') {
        e.daynight?.sharpen();
        void records.loadCovers?.();
      }
      if (place.at === 'screen') monitor.setInteractive(true);
      openPassport();
      if (place.at === 'photos' && e.binder.idx === 0) {
        e.binder.go(1);
        store.set({ bspread: 1 });
      }
      invalidate();
    };
    openOnApproach.current = place.at === 'passport';
    if (!was) {
      rig.set(to);
      arrive();
    } else if (same(was, place)) arrive();
    else if ((was.at === 'shelf' || was.at === 'record') && (place.at === 'shelf' || place.at === 'record')) {
      rig.go(to, { reduced, onArrive: arrive, dur: 400 });
    } else if (inB(was) && inB(place)) arrive();
    else rig.go(to, { reduced, onArrive: arrive });
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [place]); // eslint-disable-line react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps

  useEffect(() => {
    const wc = e.clock;
    if (!wc || clock.fixed) return;
    let stageOn = true;
    const st = document.getElementById('stage');
    const io = st
      ? new IntersectionObserver(([x]) => {
          stageOn = x.isIntersecting;
        })
      : null;
    if (st) io!.observe(st);
    let last = clock.now();
    const id = setInterval(() => {
      if (e.software && clock.now() - last < 10000) return;
      last = clock.now();
      if (stageOn && document.visibilityState === 'visible' && wc.onScreen(cam)) invalidate();
    }, 1000);
    return () => {
      clearInterval(id);
      io?.disconnect();
    };
  }, [e]); // eslint-disable-line react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps

  // resize: re-fit the resting pose (fov cover-fit, portrait cameras below 1:1)
  useEffect(() => {
    e.outline.setSize(size.width * viewport.dpr, size.height * viewport.dpr);
    const arrive = e.rig.moving ? e.rig.onArrive : null;
    e.rig.set(poseFor(nav.get(), e, aspect));
    if (e.records.out && nav.get().at === 'record') e.records.pull(e.records.out, cam, aspect);
    arrive?.();
    invalidate();
  }, [size.width, size.height]); // eslint-disable-line react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps

  // the single render loop: animate, render, outline, then keep going only while something moves
  const box = useMemo(() => new THREE.Box3(), []),
    v = useMemo(() => new THREE.Vector3(), []);
  const fade = useRef(0);
  const missed = useRef(0);
  const slow = useRef(0);
  const _near = useMemo(() => new THREE.Vector3(-0.075, 0, 0), []);
  const _bnear = useMemo(() => new THREE.Vector3(-0.105, 0, 0.125), []);
  const place2d = (el: HTMLElement, w: THREE.Vector3, gap: number) => {
    w.project(cam);
    const x =
        coarse || aspect < 1
          ? size.width / 2
          : THREE.MathUtils.clamp(((w.x + 1) / 2) * size.width, 120, size.width - 120),
      y = Math.min(((1 - w.y) / 2) * size.height + gap, size.height - ui2d.bottom);
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)`;
  };
  useFrame(() => {
    if (!e.drawable) return;
    const { rig, records, passport, monitor, outline } = e;
    const camMoving = rig.update();
    if (rig.moving && rig.t0 + rig.dur - clock.now() <= 380) openPassport();
    cam.updateMatrixWorld();
    // seated, the page shows its true colours: the room-matched tint goes to white and the glass reflection fades out
    const seatTo = nav.get().at === 'screen' ? 1 : 0,
      seatGo = Math.abs(seatTo - e.seat) > 0.002;
    if (seatGo || e.seat !== seatTo) {
      const now = clock.now(),
        dt = Math.max(0, (now - (e.seatT ?? now)) / 1000);
      e.seatT = now;
      e.seat = seatGo && !reduced ? THREE.MathUtils.damp(e.seat, seatTo, 8, dt) : seatTo;
      (e.glare.material as THREE.MeshStandardMaterial).opacity = 1 - e.seat;
      e.glare.visible = e.seat < 0.995;
      const sm = e.room.screen.material as THREE.MeshBasicMaterial;
      if (sm.map) sm.color.copy(SCREEN_TINT).lerp(WHITE, e.seat);
    }
    e.clock?.update(clock.fixed ? T0 + clock.now() : Date.now());
    const rec = records.update(),
      pp = passport.update();
    const bnow = clock.now(),
      bdt = perf.was ? Math.max(0, (bnow - (e.binderT ?? bnow)) / 1000) : 1 / 60;
    e.binderT = bnow;
    const np = nav.get();
    if (np.at === 'print' && e.binder.lifted !== np.n && !e.binder.busy && BSPREADS[e.binder.idx]?.n.includes(np.n))
      e.binder.liftN(np.n);
    e.binder.printReserve = Math.min(0.6, (Math.max(ui2d.bottom, coarse ? 150 : 120) + 12) / size.height);
    const bm = e.binder.step(bdt, cam);
    // a turn waiting on its pages shows in the controls (the turn is kept, never dropped)
    if (passport.waiting !== store.get().turning) store.set({ turning: passport.waiting });
    if (pp) {
      const sh = passport.group.getObjectByName('contact-shadow');
      if (sh) {
        sh.scale.x = 1 + passport.openness;
        sh.rotation.z = passport.book.rotation.y;
      }
    }
    if (rec || pp || bm) gl.shadowMap.needsUpdate = true;
    const hov = store.hovered();
    outline.selected = hov ? [hov.outline ?? hov.object] : [];
    const want = hov ? 1 : 0;
    if (e.software) fade.current = want;
    const fading = fade.current !== want;
    if (fading) fade.current = want ? Math.min(1, fade.current + 0.2) : Math.max(0, fade.current - 0.25);
    outline.amount = fade.current;
    if (hov) {
      box.setFromObject(hov.outline ?? hov.object);
      v.set((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2).project(cam);
      const x = THREE.MathUtils.clamp(((v.x + 1) / 2) * size.width, 70, size.width - 70),
        y = Math.max(46, ((1 - v.y) / 2) * size.height);
      const was = domRefs.tagAt;
      if (!was || Math.abs(was.x - x) > 0.5 || Math.abs(was.y - y) > 0.5) {
        domRefs.tagAt = { x, y };
        domRefs.tagMoved?.();
      }
    } else domRefs.tagAt = null;
    // controls sit just under their object: the passport's near edge, the pulled record's bottom edge
    const at = nav.get().at;
    if (domRefs.pp && at === 'passport') place2d(domRefs.pp, v.copy(passport.group.position).add(_near), 14);
    if (domRefs.bp && at === 'print') {
      const y = Math.min(size.height - ui2d.bottom, size.height * e.binder.printBottom + 12);
      domRefs.bp.style.transform = `translate(${size.width / 2}px, ${y}px) translate(-50%, 0)`;
    }
    if (domRefs.bp && at === 'photos')
      place2d(domRefs.bp, v.copy(_bnear).applyQuaternion(e.binder.group.quaternion).add(e.binder.group.position), 14);
    if (domRefs.rec && at === 'record' && records.out) {
      box.setFromObject(records.out.group);
      place2d(domRefs.rec, v.set(records.out.group.position.x, box.min.y, records.out.group.position.z), 16);
    }
    const hiddenScreen = !rig.moving && (at === 'shelf' || at === 'record' || at === 'print');
    if (hiddenScreen && monitor.mode !== 'hic') monitor.layer.hidden = true;
    if (!hiddenScreen) monitor.sync(cam, size.width, size.height);
    const dof = e.dof;
    // depth of field at rest: on the screen at the desk; on a pulled record, stronger and with the room dimmed behind
    const out = records.out,
      atRec = nav.here().at === 'record' && nav.get().at === 'record' && !!out;
    if (dof && (!camMoving || atRec)) {
      dof.focus = atRec
        ? cam.position.distanceTo(out.group.position)
        : cam.position.distanceTo(e.room.screen.getWorldPosition(v));
      dof.boost = atRec ? 2.6 : 1;
      dof.dim = atRec ? 0.4 : 0;
    }
    const active = rig.moving || rec || pp || bm;
    if (active && perf.was && !document.hidden) {
      const elapsed = performance.now() - perf.last;
      if (elapsed > 24) missed.current++;
      if (slow.current < 4) slow.current = elapsed > 90 ? slow.current + 1 : 0;
    } else {
      missed.current = 0;
      slow.current = 0;
    }
    dof?.set(!camMoving && !active && (atRec || (nav.here().at === 'desk' && at === 'desk')), e.software);
    const moving = seatGo || camMoving || rec || pp || bm || fading || !!dof?.fading;
    const dpr = viewport.dpr;
    const pixels =
      e.software || slow.current >= 4 ? (active ? 125000 : 840000) : missed.current >= 3 ? 540000 : 1350000;
    const target =
      adaptive && (active || e.software) ? Math.min(dpr, Math.sqrt(pixels / (size.width * size.height))) : dpr;
    if (gl.getPixelRatio() !== target) gl.setDrawingBufferSize(size.width, size.height, target);
    if (dof && !active) dof.setSize(gl.domElement.width, gl.domElement.height);
    perf.frame(
      moving,
      () => {
        if (dof) dof.render(gl, scene, cam, active);
        else gl.render(scene, cam);
        outline.render(scene, cam);
      },
      gl,
    );
    if (moving && !clock.fixed) invalidate();
  }, 1);

  // picking: one handler for the whole room; the nearest registered target in the current place wins
  // for the hit-area overlay (tools/hitmap.mjs): what the pointer would hit at a client point, as the scene's own events
  // see it (the first intersection, then the target that owns it; an open passport or binder counts as itself)
  (window as unknown as { __hitTest?: (x: number, y: number) => string | null }).__hitTest = (x, y) => {
    const r = gl.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), cam);
    const h = ray.intersectObjects([e.room.root, e.passport.group, e.binder.group], true)[0];
    if (!h) return null;
    const t = targetOf(h.object);
    if (t) return t.id;
    if (under(h.object, e.passport.group)) return 'passport-open';
    if (under(h.object, e.binder.group)) return 'binder-open';
    return null;
  };
  const onMove = (ev: ThreeEvent<PointerEvent>) => {
    if (ev.pointerType !== 'mouse' || e.rig.moving) return;
    ev.stopPropagation();
    const at = nav.get().at;
    if (at === 'passport' || at === 'photos' || at === 'print') {
      const a = bookAt(ev.nativeEvent.clientX, ev.nativeEvent.clientY);
      gl.domElement.style.cursor =
        a === 'next'
          ? 'e-resize'
          : a === 'prev'
            ? 'w-resize'
            : typeof a === 'number'
              ? 'zoom-in'
              : at === 'print'
                ? 'zoom-out'
                : '';
      return;
    }
    const t = targetOf(ev.object);
    if ((t?.id ?? null) !== store.get().hover) {
      store.set({ hover: t?.id ?? null });
      invalidate();
    }
    gl.domElement.style.cursor = t ? 'pointer' : '';
  };
  const onOut = () => {
    if (store.get().hover) {
      store.set({ hover: null });
      invalidate();
    }
    gl.domElement.style.cursor = '';
  };
  // one grammar for clicks: a thing goes in, the empty scene around it goes exactly one level up
  // a click is a press and a release that stayed put on the screen, and it acts on what was under the press. Both
  // matter while the page scrolls the stage into view: R3F measures click travel in canvas offsets (the stage moving
  // under a still finger reads as a drag) and hit-tests the release, where the thing has scrolled away from the
  // finger. So the scene takes its clicks from its own press and release, in client coordinates.
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const pressAt = useRef<{ x: number; y: number; obj: THREE.Object3D; id: number } | null>(null);
  // what a click at this point does inside a book, from the book's own geometry (the same answer drives the cursor):
  // a page turns that way (split at the spine, out past the edges), a print lifts, anything else goes up. The leaves
  // are bent on the GPU, so the test is on the book's page plane with a margin, never on a mesh that lags the curl.
  const bookAt = (cx: number, cy: number): 'next' | 'prev' | 'up' | number => {
    const at = nav.get().at,
      r = gl.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), cam);
    if (at === 'print') return 'up';
    if (at === 'photos') {
      const h = e.binder.hitTest(ray.ray);
      if (!h) return 'up';
      if (h.kind === 'print') return h.n;
      if (h.kind === 'page') return h.side === 'R' ? 'next' : 'prev';
      return e.binder.idx === 0 ? 'next' : 'up';
    }
    const p = e.passport,
      o = p.openness,
      P = 0.014;
    p.book.updateWorldMatrix(true, false);
    const lr = ray.ray.clone().applyMatrix4(new THREE.Matrix4().copy(p.book.matrixWorld).invert());
    const hit = lr.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.003), v);
    if (!hit || Math.abs(hit.z) > Passport.H / 2 + P || hit.x < -Passport.W * o - P || hit.x > Passport.W + P)
      return 'up';
    return store.get().spread === 0 || hit.x >= 0 ? 'next' : 'prev';
  };
  Object.assign(window, { __bookAt: bookAt, __cam: cam });
  const pick = (obj: THREE.Object3D, n: PointerEvent) => {
    // a click on the live page (HTML-in-canvas routes it to the DOM inside the canvas) belongs to the page
    if (e.monitor.el.contains(n.target as Node)) return;
    const at = nav.get().at;
    if (at === 'screen') {
      if (!under(obj, e.room.monitor)) nav.up();
      return;
    }
    if (at === 'passport' || at === 'photos' || at === 'print') {
      const a = bookAt(n.clientX, n.clientY);
      if (a === 'up') nav.up();
      else if (a === 'next' || a === 'prev') (at === 'passport' ? flip : turnBinder)(a === 'next' ? 1 : -1, 'click');
      else if (typeof a === 'number') nav.go({ at: 'print', n: a });
      return;
    }
    if (at === 'record') {
      const r = e.records.out;
      if (!r || !under(obj, r.group)) nav.up();
      return;
    }
    const t = targetOf(obj);
    if (t) {
      if (t.go) nav.go(t.go);
    } else nav.up();
  };
  useEffect(() => {
    const up = (n: PointerEvent) => {
      const d = pressAt.current;
      pressAt.current = null;
      if (
        !d ||
        d.id !== n.pointerId ||
        n.button > 0 ||
        Math.hypot(n.clientX - d.x, n.clientY - d.y) > (n.pointerType === 'touch' ? 10 : 6)
      )
        return;
      clicks.handled = performance.now();
      pick(d.obj, n);
    };
    // a press that misses because the page was still scrolling the stage into view: the finger went where the thing
    // was drawn a moment ago. Look again at that spot as the page sat over the last few frames and take the first hit.
    const scrolls: { t: number; y: number }[] = [];
    let lastY = scrollY;
    const onScroll = () => {
      const t = performance.now();
      scrolls.push({ t, y: lastY });
      lastY = scrollY;
      while (scrolls.length && t - scrolls[0].t > 900) scrolls.shift();
    };
    const late = (n: PointerEvent) => {
      const cur = pressAt.current;
      if (
        !n.isPrimary ||
        n.target !== gl.domElement ||
        n.button > 0 ||
        (cur && (targetOf(cur.obj) || under(cur.obj, e.passport.group)))
      )
        return;
      const t = performance.now(),
        recent = scrolls.filter((x) => t - x.t < 180).slice(-4);
      if (!recent.length || (n.target as Element).closest?.('a,button,input,textarea,select,[role=button],.card'))
        return;
      const r = gl.domElement.getBoundingClientRect(),
        seen = new Set<number>();
      for (let i = recent.length - 1; i >= 0; i--) {
        const y = n.clientY - Math.round(scrollY - recent[i].y);
        if (seen.has(y)) continue;
        seen.add(y);
        if (n.clientX < r.left || n.clientX > r.right || y < r.top || y > r.bottom) continue;
        ray.setFromCamera(
          new THREE.Vector2(((n.clientX - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1),
          cam,
        );
        const hit = ray
          .intersectObjects([e.room.root, e.passport.group, e.binder.group], true)
          .find((h) => h.object.visible || h.object === e.passport.hit || h.object === e.bhit);
        if (!hit || (!targetOf(hit.object) && !under(hit.object, e.passport.group))) continue;
        pressAt.current = { x: n.clientX, y: n.clientY, obj: hit.object, id: n.pointerId };
        (window as unknown as { __press?: string }).__press = 'late:' + (targetOf(hit.object)?.id ?? hit.object.name);
        return;
      }
    };
    const cancel = () => {
      pressAt.current = null;
    };
    addEventListener('pointercancel', cancel, true);
    addEventListener('blur', cancel);
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('pointerdown', late);
    addEventListener('pointerup', up, true);
    return () => {
      removeEventListener('pointercancel', cancel, true);
      removeEventListener('blur', cancel);
      removeEventListener('pointerup', up, true);
      removeEventListener('pointerdown', late);
      removeEventListener('scroll', onScroll);
    };
  });
  const onDown = (ev: ThreeEvent<PointerEvent>) => {
    if (ev.nativeEvent.button > 0 || !ev.nativeEvent.isPrimary) return;
    ev.stopPropagation();
    pressAt.current = {
      x: ev.nativeEvent.clientX,
      y: ev.nativeEvent.clientY,
      obj: ev.object,
      id: ev.nativeEvent.pointerId,
    };
    (window as unknown as { __press?: string }).__press = targetOf(ev.object)?.id ?? ev.object.name;
  };

  return (
    <>
      <group onPointerMove={onMove} onPointerOut={onOut} onPointerDown={onDown}>
        <primitive object={e.room.root} />
        <primitive object={e.passport.group} />
        <primitive object={e.binder.group} />
      </group>
    </>
  );
}
