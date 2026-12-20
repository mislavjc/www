import { isMesh, isPhysical, standardOf } from '../engine/guards';
import * as THREE from 'three';
import { roomLoader } from './model';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { same, parent, type Place } from '../places';
import { createRoom, deskTargets, ticketTarget, type SceneTarget as Target } from './state';
import { ticketStack, ticketPose } from '../tickets/stack';
import { Fuji } from '../engine/fuji';
import { offset } from '../tickets/turn';
import {
  options,
  type Input,
  type Output,
  type Pointer,
  type Send,
  type Start,
  type Size,
  type Mode,
} from './protocol';
import { clock } from '../engine/clock';
import { Rig, basePose, framePose, CYCLES, type Pose } from '../engine/rig';
import { buildPlaceholder, type Room } from '../engine/room';
import { buildBaked, BAKED_NAMES, SLEEVE_Q, ROOM, nightMaps } from '../engine/baked';
import { nightness, patchDayNight, uNight, updateDeskSun } from '../engine/daylight';
import { blobShadow } from '../engine/shadow';
import { deskTools } from '../engine/deskTools';
import { screenLight } from '../engine/screenLight';
import { Records } from '../engine/records';
import { Passport40 as Passport, setPageNight } from '../engine/passport40';
import { prepareCover, pageArt } from '../passport40/materials';
import { Binder, SPREADS as BSPREADS } from '../binder3d/binder';
import { ROOM as BINDER_ROOM } from '../binder3d/config';
import { Panel } from './Panel';
import { Outline } from '../engine/outline';
import { RestDof } from '../engine/dof';
import { perf } from '../perf';
import { ShadowPatch } from '../engine/shadowpatch';
import { WallClock } from '../engine/wallclock';
import { zagrebLabel } from '../engine/zagreb';
import { coverKey } from '../engine/coverkey';
const q = new URLSearchParams(options.search);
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
export type DayNight = {
  set: (n: number) => void;
  toggle: () => void;
  ready: Promise<void>;
  n: number;
  sharpen: () => void;
};
const fetchNight = () => Promise.all([nightMaps(), new HDRLoader().loadAsync(ROOM + 'probe-desk-night.hdr')]);
let nightAssets: ReturnType<typeof fetchNight> | undefined;
const NIGHT_OUT = 0.08;
const idle = (f: () => void) =>
  (
    (globalThis as unknown as { requestIdleCallback?: (f: () => void, o?: object) => void }).requestIdleCallback ??
    ((g: () => void) => setTimeout(g, 1500))
  )(f, { timeout: 4000 });
const fetchOk = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
};
const bitmap = async (url: string) =>
  createImageBitmap(await (await fetchOk(url)).blob(), { imageOrientation: 'none' });
function roomInterval(signal: AbortSignal | undefined, ms: number, tick: () => void) {
  if (clock.fixed || signal?.aborted) return;
  const id = setInterval(tick, ms);
  signal?.addEventListener('abort', () => clearInterval(id), { once: true });
}
function dayNight(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  root: THREE.Object3D,
  dayEnv: THREE.Texture,
  tools: ReturnType<typeof deskTools>,
  tickets: ReturnType<typeof ticketStack>,
  invalidate: () => void,
  send: Send,
  coarse: boolean,
  bigScreen: boolean,
  reduced: boolean,
  signal?: AbortSignal,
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
    })().catch((err: unknown) => {
      loading = null;
      nightAssets = undefined;
      throw err;
    }));
  const apply = (n: number) => {
    if (cur < 0 || (cur === 1) !== (n === 1)) {
      for (const [a, list] of Object.entries(atl))
        for (const { mat, map } of list) mat.emissiveMap = n === 1 ? map.value : day.get(a)!;
    }
    cur = n;
    uNight.value = n;
    gl.toneMappingExposure = 2 ** (-1.3 + 1.4 * n);
    setPageNight(n);
    tools.light(n);
    tickets.light(n);
    scene.environment = n > 0.5 && nightEnv ? nightEnv : dayEnv;
    if (halo) halo.scale.setScalar(1.5 * (1 + 0.3 * n));
    send({ type: 'night', value: n > 0.5 });
    for (const g of glass) {
      g.color.lerpColors(DAYG, SKY, n);
      g.envMapIntensity = 1.6 - 1.3 * n;
      g.opacity = 0.12 + 0.1 * n;
    }
    gl.shadowMap.needsUpdate = true;
    invalidate();
  };
  const ease = (duration: number, done: () => void) => {
    cancelAnimationFrame(raf);
    const from = cur < 0 ? to : cur,
      t0 = performance.now(),
      dur = cur < 0 || reduced ? 0 : duration;
    const f = () => {
      if (signal?.aborted) return;
      const k = dur ? Math.min(1, (performance.now() - t0) / dur) : 1;
      apply(from + (to - from) * k * k * (3 - 2 * k));
      if (k < 1) raf = requestAnimationFrame(f);
      else done();
    };
    f();
  };
  let preview = false;
  let restoreTimer: ReturnType<typeof setTimeout>;
  signal?.addEventListener('abort', () => clearTimeout(restoreTimer), { once: true });
  const set = (n: number, temporary = false) => {
    clearTimeout(restoreTimer);
    const clockShift = preview || temporary;
    preview = temporary;
    to = n;
    const fade = () => {
      if (signal?.aborted || to !== n || preview !== temporary) return;
      const duration = clockShift ? (softwareGL(gl) ? 0 : temporary ? 600 : 1500) : 2000;
      ease(duration, () => {
        if (temporary) restoreTimer = setTimeout(() => set(nightness()), 5000);
      });
    };
    if (n > 0 && !nightEnv)
      void load()
        .then(fade)
        .catch((err: unknown) => {
          preview = false;
          console.warn('Night lighting', err);
        });
    else fade();
  };
  const ready =
    to > 0
      ? load()
          .then(() => apply(to))
          .catch(() => apply(0))
      : Promise.resolve(apply(0));
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const big = bigScreen && (mem === undefined || mem >= 4) && !q.has('lm2k');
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
  roomInterval(signal, 60_000, () => {
    if (preview) return;
    const n = nightness();
    if (Math.abs(n - to) > 0.002) set(n);
    else if (!n && !q.has('mode') && !q.has('at')) invalidate();
  });
  const dn: DayNight = {
    ready,
    set,
    toggle: () => (preview ? set(nightness()) : set(nightness() > 0.5 && nightEnv ? 0 : 1, true)),
    sharpen,
    get n() {
      return cur;
    },
  };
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
  monitor: Panel;
  glare: THREE.Mesh;
  seat: number;
  seatT?: number;
  daynight?: DayNight;
  rig: Rig;
  outline: Outline;
  dof: RestDof | null;
}
const BINDER_AT: [number, number, number] = [-0.67, BINDER_ROOM.position[1], -2.26];

// how wide the table view frames (half-width, m): both objects, side by side along the table
const TABLE_W = { landscape: 0.61, portrait: 0.54 };
function poseFor(p: Place, e: Engine, aspect: number): Pose {
  switch (p.at) {
    case 'shows':
      return ticketPose(aspect);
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
            74,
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
const under = (o: THREE.Object3D | null, root: THREE.Object3D) => {
  for (let n = o; n; n = n.parent) if (n === root) return true;
  return false;
};

const inB = (p: Place | null) => p?.at === 'photos' || p?.at === 'print';
export async function start(
  init: Start & { signal?: AbortSignal },
  send: Send,
  model?: Promise<Response>,
  onWarm?: (warm: () => void) => void,
) {
  const { canvas, coarse, hic: HIC_OK, signal } = init;
  const reduced = init.reduced || q.has('reduced');
  let size = init.size,
    aspect = size.width / size.height,
    visible = true;
  const store = createRoom<Target>();
  let current = init.place,
    here = current;
  const nav = {
    get: () => current,
    here: () => here,
    go: (place: Place) => send({ type: 'go', place }),
    up: () => {
      const p = parent(current);
      if (p) nav.go(p);
    },
    arrived: (place: Place) => {
      here = place;
      send({ type: 'arrived', place });
    },
  };
  const targetOf = (o: THREE.Object3D | null) => {
    const at = nav.get().at,
      list = store.targetsIn(at);
    if (at === 'desk' && o?.name.startsWith('clock_')) return list.find((t) => t.id === 'clock') ?? null;
    for (let n = o; n; n = n.parent) {
      const t = list.find((x) => x.object === n);
      if (t) return t;
    }
    return null;
  };
  if (BAKED && nightness() > 0 && !(init.phone && nav.get().at === 'screen')) {
    nightAssets = fetchNight();
    void nightAssets.catch(() => {});
  }

  const gl = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: q.has('nodof'),
    powerPreference: coarse ? 'default' : 'high-performance',
    stencil: false,
  });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.VSMShadowMap;
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = true;
  gl.toneMapping = THREE.AgXToneMapping;
  gl.toneMappingExposure = +(q.get('exp') ?? 1);
  canvas.addEventListener('webglcontextlost', () => send({ type: 'broken' }), { signal });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2b241f');
  const cam = new THREE.PerspectiveCamera(40, aspect, 0.03, 30);
  let scheduled = false,
    started = false;
  const invalidate = () => {
    if (!started || scheduled || signal?.aborted) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (!signal?.aborted) frame();
    });
  };
  const warmPassport = () => {
    for (const id of ['ic', 'p1']) void pageArt(id, coarse, gl).catch(() => {});
  };
  onWarm?.(warmPassport);
  if (init.place.at === 'passport') warmPassport();
  const loadRoom = async () => {
    const loader = roomLoader();
    if (!BAKED) return loader.loadAsync('/assets/records.glb');
    if (!init.model.endsWith('.bin')) return loader.loadAsync(init.model);
    try {
      const response = await (model ?? fetchOk(init.model));
      if (!response.ok || !response.body) throw new Error(`Room: ${response.status}`);
      const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      prepareCover(coarse);
      return await loader.parseAsync(data, ROOM);
    } catch {
      return loader.loadAsync(ROOM + 'room.glb');
    }
  };

  const assets = Promise.all([
    loadRoom(),
    new HDRLoader().loadAsync(BAKED ? ROOM + 'probe-desk-day.hdr' : '/assets/probe-desk.hdr'),
  ]);
  const tools = deskTools(reduced);
  const light = screenLight(init.place.at === 'screen' ? init.place.tab : 'photography');
  const tickets = ticketStack(() => aspect);
  const [gltf, probe] = await assets;
  const x100 = gltf.scene.getObjectByName('cam_x100vi');
  let fuji: Fuji | undefined;
  const panelCutout = { value: false };
  const e = build();
  const pickables = [e.room.root, e.passport.group, e.binder.group, tickets.group];
  let lcdSize: Size | undefined;
  scene.add(...pickables, tools.group);
  function build(): Engine {
    const constrained = adaptive && softwareGL(gl);
    const room = BAKED ? buildBaked(gltf.scene) : buildPlaceholder(coarse);
    if (x100) fuji = new Fuji(x100, room.table, reduced, invalidate, () => send({ type: 'fujiError' }));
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
    const mode = (q.get('screen') as Mode) ?? (HIC_OK && !constrained ? 'hic' : 'css3d');
    const monitor = new Panel(gl, room.screen, room.screenSize, mode === 'hic' && !HIC_OK ? 'css3d' : mode, () =>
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
      dof:
        q.has('nodof') ||
        !(gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float'))
          ? null
          : new RestDof(1.01, 7, constrained || (coarse && typeof document !== 'undefined')),
    };
    const panel = room.screen.material as THREE.MeshBasicMaterial;
    panel.onBeforeCompile = (sh) => {
      sh.uniforms.uCutout = panelCutout;
      sh.uniforms.uKeepSharp = {
        get value() {
          return !!fuji?.lifted && !!x.dof;
        },
      };
      sh.uniforms.uSeat = {
        get value() {
          return x.seat;
        },
      };
      sh.fragmentShader =
        'uniform float uSeat; uniform bool uCutout, uKeepSharp;\n' +
        sh.fragmentShader.replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>
          gl_FragColor.a = uKeepSharp ? 4.0 : 1.0 + uSeat;
          if (uCutout) gl_FragColor = vec4(0.0);`,
        );
    };
    // Cycles' HDR probe at the passport spot, prefiltered once: the room's only ambient light
    scene.environment = pm0(gl, probe);
    scene.environmentIntensity = +(q.get('env') ?? (BAKED ? 1 : 0.55));
    passport.pinEnv(scene.environment);
    tools.material.envMap = scene.environment;
    if (BAKED) {
      x.daynight = dayNight(
        gl,
        scene,
        room.root,
        pm0(gl, probe),
        tools,
        tickets,
        () => {
          if (visible) invalidate();
        },
        send,
        coarse,
        init.fine && size.width >= 1024,
        reduced,
        signal,
      );
      x.ready = Promise.all([x.ready, x.daynight.ready]);
      light.install(room, tools.material);
    }

    return x;
  }

  // pickable targets per place

  {
    const { room, records, passport } = e;
    const items: Target[] = [
      { ...deskTargets.shelf, object: room.shelf },
      { ...deskTargets.monitor, object: room.monitor },
      { ...ticketTarget, object: tickets.group, outline: tickets.hit },
      { ...ticketTarget, id: 'ttickets', in: 'table', object: tickets.group, outline: tickets.hit },
      { ...deskTargets.passport, object: passport.group, outline: passport.hit },
      {
        id: 'tpassport',
        in: 'table',
        order: 0,
        label: 'Open the passport',
        object: passport.group,
        outline: passport.hit,
        go: { at: 'passport' },
      },
      {
        ...deskTargets.photos,
        object: e.binder.group,
        outline: e.bhit,
      },
      {
        id: 'tphotos',
        in: 'table',
        order: 2,
        label: 'Open the photographs',
        object: e.binder.group,
        outline: e.bhit,
        go: { at: 'photos' },
      },
      {
        id: 'tmonitor',
        in: 'table',
        order: 1,
        label: 'Projects',
        object: room.monitor,
        go: { at: 'screen', tab: 'photography' },
      },
      ...(x100
        ? (['desk', 'table'] as const).map(
            (place) =>
              ({
                id: 'x100',
                in: place,
                order: 3,
                label: 'Fujifilm X100VI',
                sub: 'Latest photographs',
                object: x100,
                quiet: true,
              }) satisfies Target,
          )
        : []),
      ...(e.clock
        ? [
            {
              id: 'clock',
              sub: coarse ? 'Double-tap to shift the light' : 'Double-click to shift the light',
              in: 'desk',
              order: 4,
              get label() {
                return zagrebLabel();
              },
              object: e.clock.group,
            } satisfies Target,
          ]
        : []),
      ...records.recs
        .toSorted((a, b) => b.home.p.y - a.home.p.y || a.home.p.z - b.home.p.z)
        .map((r, k): Target => {
          const [artist, album] = r.label.split(' — ');
          return {
            id: 'rec' + r.i,
            in: 'shelf',
            order: k,
            label: album,
            sub: artist,
            object: r.group,
            go: { at: 'record', n: r.i },
          };
        }),
    ];
    store.set({ targets: items.toSorted((a, b) => a.order - b.order) });
  }
  const targets = store.get().targets.map(({ object: _object, outline: _outline, ...data }) => data);
  send({ type: 'targets', targets, mode: e.monitor.mode, count: e.binder.count });
  let last = store.get();
  let applyingInput = false;
  store.subscribe(() => {
    const state = store.get();
    for (const key of ['spread', 'bspread', 'hover', 'turning'] as const)
      if (!applyingInput && last[key] !== state[key]) send({ type: 'state', state: { [key]: state[key] } });
    last = state;
  });
  let prev: Place | null = null,
    openOnApproach = false;
  function openPassport(initial = false) {
    if (!openOnApproach) return;
    openOnApproach = false;
    if (store.get().spread || e.passport.waiting || e.passport.spread) return;
    e.passport.go(1, initial);
    if (initial) e.passport.update(true);
    store.set({ spread: 1 });
  }

  function enter(place: Place) {
    current = place;
    const was = prev;
    prev = place;
    tickets.show(place.at === 'shows' ? place.n : 0, clock.now(), reduced);
    if ((place.at === 'shows' || place.at === 'screen') && was?.at === place.at) {
      if (!e.rig.moving) nav.arrived(place);
      invalidate();
      return;
    }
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
      nav.arrived(place.at === 'shows' || place.at === 'screen' ? current : place);
      if (place.at === 'shelf' || place.at === 'record') {
        e.daynight?.sharpen();
        void records.loadCovers?.();
      }
      if (place.at === 'screen') monitor.setInteractive(true);
      openPassport(!was);
      if (place.at === 'photos' && e.binder.idx === 0) {
        e.binder.go(1);
        store.set({ bspread: 1 });
      }
      invalidate();
    };
    openOnApproach = place.at === 'passport';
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
  }
  if (e.clock) {
    const wc = e.clock;
    let lastTick = clock.now();
    roomInterval(signal, 1000, () => {
      if (e.software && clock.now() - lastTick < 10000) return;
      lastTick = clock.now();
      if (visible && wc.onScreen(cam)) invalidate();
    });
  }
  function frameRoom() {
    const { width, height, bottom } = size;
    if (size.phone && width >= height) {
      cam.setViewOffset(width, height - Math.min(bottom, height * 0.3), 0, 0, width, height);
    } else {
      cam.aspect = aspect;
      cam.clearViewOffset();
    }
  }
  function resize(next: Size) {
    size = next;
    aspect = size.width / size.height;
    frameRoom();
    gl.setDrawingBufferSize(size.width, size.height, size.dpr);
    e.outline.setSize(size.width * size.dpr, size.height * size.dpr);
    const arrive = e.rig.moving ? e.rig.onArrive : null;
    e.rig.set(poseFor(nav.get(), e, aspect));
    if (e.records.out && nav.get().at === 'record') e.records.pull(e.records.out, cam, aspect);
    arrive?.();
    invalidate();
  }
  const box = new THREE.Box3(),
    v = new THREE.Vector3(),
    _near = new THREE.Vector3(-0.075, 0, 0),
    _bnear = new THREE.Vector3(-0.105, 0, 0.125);
  let fade = 0,
    missed = 0,
    slow = 0;
  type Frame = Extract<Output, { type: 'frame' }>;
  function frame() {
    let tag: Frame['tag'] = null,
      control: Frame['control'];
    const place2d = (id: 'bp' | 'pp', w: THREE.Vector3, gap: number) => {
      w.project(cam);
      const x =
          coarse || aspect < 1
            ? size.width / 2
            : THREE.MathUtils.clamp(((w.x + 1) / 2) * size.width, 120, size.width - 120),
        y = Math.min(((1 - w.y) / 2) * size.height + gap, size.height - size.bottom);
      control = { id, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)` };
    };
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
    }
    const sm = e.room.screen.material as THREE.MeshBasicMaterial;
    const lifting = fuji?.update(cam, size);
    const lifted = !!fuji?.lifted;
    if (fuji?.settled && lcdSize !== size) {
      lcdSize = size;
      send({ type: 'lcd', bounds: fuji.bounds(cam, size) });
    } else if (lcdSize && !fuji?.settled) {
      lcdSize = undefined;
      send({ type: 'lcd', bounds: null });
    }
    if (sm.map) sm.color.copy(SCREEN_TINT).lerp(WHITE, e.seat);
    e.clock?.update(clock.fixed ? T0 + clock.now() : Date.now());
    if (BAKED) updateDeskSun();
    const rec = records.update(),
      pp = passport.update();
    const bnow = clock.now(),
      bdt = perf.was ? Math.max(0, (bnow - (e.binderT ?? bnow)) / 1000) : 1 / 60;
    e.binderT = bnow;
    const np = nav.get();
    if (np.at === 'print' && e.binder.lifted !== np.n && !e.binder.busy && BSPREADS[e.binder.idx]?.n.includes(np.n))
      e.binder.liftN(np.n);
    e.binder.printReserve = size.phone
      ? aspect >= 1
        ? 0.04
        : size.bottom / size.height
      : Math.min(0.6, (Math.max(size.bottom, coarse ? 150 : 120) + 12) / size.height);
    const bm = e.binder.step(bdt, cam);
    // a turn waiting on its pages shows in the controls (the turn is kept, never dropped)
    if (passport.busy !== store.get().turning) store.set({ turning: passport.busy });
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
    if (e.software) fade = want;
    const fading = fade !== want;
    if (fading) fade = want ? Math.min(1, fade + 0.2) : Math.max(0, fade - 0.25);
    outline.amount = fade;
    if (hov) {
      box.setFromObject(hov.outline ?? hov.object);
      v.set((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2).project(cam);
      const x = THREE.MathUtils.clamp(((v.x + 1) / 2) * size.width, 70, size.width - 70),
        y = Math.max(46, ((1 - v.y) / 2) * size.height);
      tag = { id: hov.id, x, y };
    }
    const at = nav.get().at;
    if (at === 'passport') place2d('pp', v.copy(passport.group.position).add(_near), 14);
    if (at === 'print') {
      const y = Math.min(size.height - size.bottom, size.height * e.binder.printBottom + 12);
      control = { id: 'bp', transform: `translate(${size.width / 2}px, ${y}px) translate(-50%, 0)` };
    }
    if (at === 'photos')
      place2d('bp', v.copy(_bnear).applyQuaternion(e.binder.group.quaternion).add(e.binder.group.position), 14);
    const hiddenScreen = !rig.moving && (at === 'shelf' || at === 'record' || at === 'print' || at === 'shows');

    const quad = hiddenScreen ? null : monitor.sync(cam, size.width, size.height);
    panelCutout.value = monitor.mode === 'css3d' && !!quad && (at === 'desk' || at === 'table');
    e.glare.visible = !panelCutout.value && e.seat < 0.995;
    const dof = e.dof;
    // depth of field at rest: on the screen at the desk; on a pulled record, stronger and with the room dimmed behind
    const out = records.out,
      atRec = nav.here().at === 'record' && nav.get().at === 'record' && !!out;
    if (dof && (!camMoving || atRec)) {
      dof.focus = fuji?.lifted
        ? fuji.focus
        : atRec
          ? cam.position.distanceTo(out.group.position)
          : cam.position.distanceTo(e.room.screen.getWorldPosition(v));
      dof.boost = atRec || lifted ? 2.6 : 1;
      dof.dim = atRec || lifted ? 0.4 : 0;
    }
    const active = rig.moving || rec || pp || bm || !!lifting;
    if (active && perf.was && visible) {
      const elapsed = performance.now() - perf.last;
      if (elapsed > 24) missed++;
      if (slow < 4) slow = elapsed > 90 ? slow + 1 : 0;
    } else {
      missed = 0;
      slow = 0;
    }
    dof?.set(!camMoving && !active && (lifted || atRec || (nav.here().at === 'desk' && at === 'desk')), e.software);
    const turningTicket = tickets.update(bnow, passport.openness);
    const moving =
      tools.keys.update(bnow) ||
      turningTicket ||
      seatGo ||
      camMoving ||
      rec ||
      pp ||
      bm ||
      !!lifting ||
      fading ||
      !!dof?.fading;
    const dpr = size.dpr;
    const downsample = active && !lifted;
    const pixels = e.software || slow >= 4 ? (downsample ? 125000 : 840000) : missed >= 3 ? 540000 : 1350000;
    const target =
      adaptive && (downsample || e.software) ? Math.min(dpr, Math.sqrt(pixels / (size.width * size.height))) : dpr;
    if (gl.getPixelRatio() !== target) gl.setDrawingBufferSize(size.width, size.height, target);
    if (dof && !active) dof.setSize(gl.domElement.width, gl.domElement.height);
    const { cpu, interval } = perf.frame(
      moving,
      () => {
        if (dof) dof.render(gl, scene, cam, active);
        else gl.render(scene, cam);
        outline.render(scene, cam);
      },
      gl,
    );
    if (moving && !clock.fixed) invalidate();

    send({
      type: 'frame',
      tag,
      control,
      quad,
      underlay: lifted && panelCutout.value,
      interactive: monitor.interactive,
      moving,
      remaining: rig.moving ? Math.max(0, rig.t0 + rig.dur - clock.now()) : 0,
      cpu,
      interval,
      info: perf.info,
    });
  }
  const cursor = (value: string) => send({ type: 'cursor', value });
  const onMove = (ev: Pointer) => {
    if (ev.pointerType !== 'mouse' || e.rig.moving) return;
    const at = nav.get().at;
    if (at === 'shows') {
      cursor(under(objectAt(ev), tickets.group) ? 'grab' : 'zoom-out');
      return;
    }
    if (at === 'passport' || at === 'photos' || at === 'print') {
      const a = bookAt(ev.clientX, ev.clientY, ev.rect);
      e.passport.highlightStamp(typeof a === 'object' ? a.stamp : null);
      cursor(
        a === 'next'
          ? 'e-resize'
          : a === 'prev'
            ? 'w-resize'
            : typeof a === 'number' || typeof a === 'object'
              ? 'zoom-in'
              : at === 'print'
                ? 'zoom-out'
                : '',
      );
      return;
    }
    const t = targetOf(objectAt(ev));
    if (t?.id === 'x100') fuji?.warm();
    if ((t?.id ?? null) !== store.get().hover) {
      store.set({ hover: t?.id ?? null });
      invalidate();
    }
    cursor(t ? 'pointer' : '');
  };
  const onOut = () => {
    e.passport.highlightStamp(null);
    if (store.get().hover) {
      store.set({ hover: null });
      invalidate();
    }
    cursor('');
  };

  const ray = new THREE.Raycaster();
  const objectAt = ({ clientX, clientY, rect: r, pointerType }: Pointer) => {
    ray.setFromCamera(
      new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1),
      cam,
    );
    const hit = ray.intersectObjects(pickables, true)[0]?.object ?? null;
    if (current.at === 'desk' && e.clock && !e.rig.moving && !targetOf(hit)) {
      const center = e.clock.center(v).project(cam);
      const dx = clientX - r.left - ((center.x + 1) * r.width) / 2;
      const dy = clientY - r.top - ((1 - center.y) * r.height) / 2;
      const radius = Math.max(pointerType === 'touch' ? 22 : 16, Math.min(r.width, r.height) * 0.05);
      if (Math.hypot(dx, dy) <= radius) return e.clock.group;
    }
    return hit;
  };
  let pressAt: { x: number; y: number; obj: THREE.Object3D | null; id: number } | null = null;
  // what a click at this point does inside a book, from the book's own geometry (the same answer drives the cursor):
  // a page turns that way (split at the spine, out past the edges), a print lifts, anything else goes up. The leaves
  // are bent on the GPU, so the test is on the book's page plane with a margin, never on a mesh that lags the curl.
  const bookAt = (cx: number, cy: number, r: Pointer['rect']): 'next' | 'prev' | 'up' | number | { stamp: string } => {
    const at = nav.get().at;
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
    const stamp = p.stampAt(lr);
    if (stamp) return { stamp };
    const hit = lr.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.003), v);
    if (!hit || Math.abs(hit.z) > Passport.H / 2 + P || hit.x < -Passport.W * o - P || hit.x > Passport.W + P)
      return 'up';
    return store.get().spread === 0 || hit.x >= 0 ? 'next' : 'prev';
  };

  let lastClockTap = -Infinity;
  let clockHint: ReturnType<typeof setTimeout>;
  signal?.addEventListener('abort', () => clearTimeout(clockHint), { once: true });
  const hintClock = () => {
    if (current.at !== 'desk' || store.get().hover) return;
    store.set({ hover: 'clock' });
    invalidate();
    clockHint = setTimeout(() => {
      if (store.get().hover !== 'clock') return;
      store.set({ hover: null });
      invalidate();
    }, 1800);
  };
  const pick = (obj: THREE.Object3D | null, n: Pointer) => {
    const previous = lastClockTap;
    lastClockTap = -Infinity;
    const at = nav.get().at;
    if (at === 'shows') {
      if (!under(obj, tickets.group)) nav.up();
      else {
        const delta = obj?.userData.ticket && current.at === 'shows' ? offset(current.n, obj.userData.ticket) : 0;
        send({ type: 'turn', book: 'tickets', delta: delta || (n.clientX - n.rect.left < n.rect.width / 2 ? -1 : 1) });
      }
      return;
    }
    if (at === 'screen') {
      if (!under(obj, e.room.monitor)) nav.up();
      return;
    }
    if (at === 'passport' || at === 'photos' || at === 'print') {
      const a = bookAt(n.clientX, n.clientY, n.rect);
      if (typeof a === 'object') {
        e.passport.highlightStamp(null);
        send({ type: 'sheet', selection: a.stamp });
      } else if (a === 'up') nav.up();
      else if (a === 'next' || a === 'prev')
        send({ type: 'turn', book: at === 'passport' ? 'passport' : 'binder', delta: a === 'next' ? 1 : -1 });
      else if (typeof a === 'number') nav.go({ at: 'print', n: a });
      return;
    }
    if (at === 'record') {
      const r = e.records.out;
      if (!r || !under(obj, r.group)) nav.up();
      return;
    }
    const t = targetOf(obj);
    if (t?.id === 'clock') {
      if (n.timeStamp - previous <= 600) e.daynight?.toggle();
      else {
        lastClockTap = n.timeStamp;
        if (n.pointerType === 'touch') clockHint = setTimeout(hintClock, 600);
      }
      return;
    }
    if (t) {
      if (t.id === 'x100') send({ type: 'sheet', selection: 'recent' });
      else if (t.go) nav.go(t.go);
    } else nav.up();
  };

  const pointer = (n: Pointer) => {
    if (n.kind === 'pointerleave') return onOut();
    if (n.kind === 'pointercancel') {
      lastClockTap = -Infinity;
      pressAt = null;
      return;
    }
    if (n.kind === 'pointerup') {
      const d = pressAt;
      pressAt = null;
      if (
        !d ||
        d.id !== n.pointerId ||
        n.button > 0 ||
        Math.hypot(n.clientX - d.x, n.clientY - d.y) > (n.pointerType === 'touch' ? 10 : 6)
      )
        return;
      pick(d.obj, n);

      return;
    }
    if (n.kind === 'pointermove') return onMove(n);
    if (!n.isPrimary || n.button > 0) return;
    clearTimeout(clockHint);
    if (n.pointerType === 'touch' && store.get().hover === 'clock') onOut();
    if (current.at === 'shows' || current.at === 'table' || current.at === 'desk')
      tickets.group.updateMatrixWorld(true);
    const obj = objectAt(n);
    if (targetOf(obj)?.id === 'x100') fuji?.warm();
    pressAt = { x: n.clientX, y: n.clientY, obj, id: n.pointerId };
    if (targetOf(obj) || under(obj, e.passport.group)) return;
    const r = n.rect,
      recent = n.recent,
      seen = new Set<number>();
    for (let i = recent.length - 1; i >= 0; i--) {
      const y = n.clientY - recent[i];
      if (seen.has(y)) continue;
      seen.add(y);
      if (n.clientX < r.left || n.clientX > r.right || y < r.top || y > r.bottom) continue;
      ray.setFromCamera(
        new THREE.Vector2(((n.clientX - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1),
        cam,
      );
      const hit = ray
        .intersectObjects(pickables, true)
        .find(
          (h) =>
            h.object.visible ||
            (x100 && under(h.object, x100)) ||
            h.object === e.passport.hit ||
            h.object === e.bhit ||
            h.object === tickets.hit,
        );
      if (!hit || (!targetOf(hit.object) && !under(hit.object, e.passport.group))) continue;
      pressAt = { x: n.clientX, y: n.clientY, obj: hit.object, id: n.pointerId };
      return;
    }
  };

  enter(init.place);
  resize(size);
  if (e.dof) gl.setRenderTarget(e.dof.rt);
  const compile = gl.extensions.has('KHR_parallel_shader_compile')
    ? gl.compileAsync(scene, cam)
    : gl.compile(scene, cam);
  gl.setRenderTarget(null);
  void Promise.all([e.ready, compile])
    .then(() => {
      if (signal?.aborted) return;
      started = true;
      e.drawable = true;
      if (current.at === 'desk') e.passport.loadPages();
      invalidate();
      requestAnimationFrame(() => requestAnimationFrame(() => send({ type: 'ready' })));
    })
    .catch((err: unknown) => {
      console.error(err);
      send({ type: 'broken' });
    });
  return (event: Input) => {
    switch (event.type) {
      case 'fuji':
        onOut();
        lcdSize = undefined;
        fuji?.hold(event.open, cam, size);
        invalidate();
        break;
      case 'lcd':
        if (fuji) fuji.display(event.image);
        else event.image.close();
        invalidate();
        break;
      case 'clock':
        if (current.at === 'desk') {
          lastClockTap = event.lastTap;
          if (event.shift) e.daynight?.toggle();
        }
        break;
      case 'ticketDrag':
        if (current.at === 'shows' && !reduced) {
          pressAt = null;
          tickets.drag(event.amount, clock.now(), event.velocity);
          invalidate();
        }
        break;
      case 'keys':
        tools.keys.input(event.feedback, clock.now());
        invalidate();
        break;
      case 'place':
        clearTimeout(clockHint);
        lastClockTap = -Infinity;
        enter(event.place);
        break;
      case 'visible':
        if (visible === event.value) break;
        visible = event.value;
        if (visible) invalidate();
        break;
      case 'pointer':
        if (started) pointer(event);
        break;
      case 'resize':
        if (size.width !== event.size.width || size.height !== event.size.height || size.dpr !== event.size.dpr)
          resize(event.size);
        else if (size.bottom !== event.size.bottom || size.phone !== event.size.phone) {
          size = event.size;
          if (aspect >= 1) {
            frameRoom();
            invalidate();
          }
          if (inB(current) || current.at === 'passport' || current.at === 'record') invalidate();
        }
        break;
      case 'picture':
        e.monitor.upload(event);
        send({ type: 'painted' });
        break;
      case 'invalidate':
        applyingInput = true;
        store.set({ hover: event.hover });
        applyingInput = false;
        invalidate();
        break;
      case 'page':
        e[event.book].go(event.k);
        applyingInput = true;
        store.set(event.book === 'binder' ? { bspread: event.k } : { spread: event.k, turning: true });
        applyingInput = false;
        invalidate();
        break;
      case 'screenLight':
        if (light.update(event.site)) invalidate();
        break;
      case 'night':
        e.daynight?.set(event.value);
        break;
      case 'step':
        if (typeof document === 'undefined') clock.step(event.value);
        invalidate();
        requestAnimationFrame(() => send({ type: 'stepped' }));
        break;
    }
  };
}
