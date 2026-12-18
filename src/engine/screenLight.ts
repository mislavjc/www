import { Vector3, type MeshStandardMaterial } from 'three';
import { standardOf } from './guards';
import { uNight } from './daylight';
import type { Room } from './room';
import type { Site } from '../places';

const photography = [0.832, 0.833, 0.813, 0.803, 0.807, 0.791, 0.825, 0.82, 0.803];
const samples: Record<Site, number[]> = {
  ferry: [0.899, 0.902, 0.927, 0.897, 0.902, 0.938, 0.894, 0.9, 0.908],
  rack: [0.753, 0.711, 0.687, 0.77, 0.706, 0.676, 0.774, 0.713, 0.685],
  photography,
  constellator: photography,
  cadro: [0.953, 0.942, 0.917, 0.897, 0.873, 0.816, 0.937, 0.925, 0.9],
  acj: [0.902, 0.915, 0.93, 0.777, 0.813, 0.856, 0.897, 0.912, 0.928],
  doseg: [0.994, 0.995, 0.997, 0.942, 0.948, 0.956, 1, 1, 1],
  logokod: [0.827, 0.826, 0.823, 0.794, 0.791, 0.789, 0.805, 0.804, 0.801],
  stamped: [0.934, 0.934, 0.932, 0.889, 0.888, 0.889, 0.926, 0.924, 0.925],
};

const response = {
  table: `
    vec3 finish = min(vec3(1.0), sqrt(max(outgoingLight, vec3(0.0))) * 2.35);
    float reach = smoothstep(-0.056, 0.045, panel.x) * (1.0 - smoothstep(0.31, 0.54, panel.x));
    outgoingLight += lit * finish * strength * reach * 0.47;`,
  tools: `
    vec3 base = diffuseColor.rgb / diffuse;
    vec3 reflected = reflect(-normalize(vViewPosition), normal);
    vec3 bounce = (vec4(reflected, 0.0) * viewMatrix).xyz;
    vec2 hit = (bounce * panel.x / max(0.01, bounce.x) - panel).yz;
    float sheen = (1.0 - smoothstep(0.11, 0.28, abs(hit.x))) * (1.0 - smoothstep(0.22, 0.42, abs(hit.y)));
    outgoingLight += lit * strength * (base * 0.8 + sheen * (0.06 + 0.25 * vFinish.w + 0.16 * vFinish.z));`,
  metal: `
    float foot = smoothstep(-0.082, 0.035, panel.x);
    float arm = 1.0 - smoothstep(0.22, 0.267, panel.y);
    vec3 indirect = uZones[1] * (0.026 + 0.038 * max(-surface.x, 0.0)) * (1.0 - arm * 0.8);
    outgoingLight += strength * (lit * foot * 0.79 + indirect) * satin(vec2(vProp.z, vProp.x + vProp.y) * 1000.0);`,
};

export function screenLight(initial: Site) {
  const zones = { value: [new Vector3(), new Vector3(), new Vector3()] };
  const center = { value: new Vector3() };
  const white = new Vector3(0.79, 0.93, 1.15);
  let current: Site | undefined;
  function update(site: Site) {
    if (current === site) return false;
    current = site;
    zones.value.forEach((zone, i) => {
      zone.fromArray(samples[site], i * 3);
      const mean = (zone.x + zone.y + zone.z) / 3;
      zone.multiplyScalar(2).subScalar(mean).multiply(white);
    });
    return true;
  }
  update(initial);
  function patch(mat: MeshStandardMaterial, kind: keyof typeof response) {
    const prior = mat.onBeforeCompile.bind(mat);
    const key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + '|spill-' + kind;
    mat.onBeforeCompile = (sh, r) => {
      prior(sh, r);
      Object.assign(sh.uniforms, { uZones: zones, uCenter: center, uDusk: uNight });
      sh.fragmentShader =
        `
        uniform float uDusk;
        uniform vec3 uZones[3], uCenter;
        vec3 panelFlux(vec3 p, vec3 n) {
          vec3 sum = vec3(0.0);
          for (int i = 0; i < 3; i++) {
            vec3 ray = vec3(max(p.x, 0.0), max(p.y - 0.058, 0.0), p.z + 0.198 * float(i - 1));
            float distanceSq = dot(ray, ray) + 0.025;
            sum += uZones[i] * (0.065 * (ray.x + 0.04) * max(dot(n, ray), 0.0) / (distanceSq * distanceSq));
          }
          return sum;
        }
      ` +
        sh.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        {
          vec3 panel = uCenter - (cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz);
          vec3 surface = (vec4(normal, 0.0) * viewMatrix).xyz;
          vec3 lit = panelFlux(panel, surface);
          float strength = 0.24 * mix(0.46, 1.0, uDusk);
          ${response[kind]}
        }
        #include <opaque_fragment>`,
        );
    };
  }
  return {
    install(room: Room, tools: MeshStandardMaterial) {
      room.screen.getWorldPosition(center.value);
      for (const m of standardOf(room.table)) patch(m, 'table');
      const seen = new Set<MeshStandardMaterial>();
      room.monitor.traverse((o) => {
        if (!['arm', 'foot', 'bend', 'knuckle'].includes(o.name)) return;
        for (const m of standardOf(o))
          if (!seen.has(m) && ['rt_alu', 'rt_alu_dark'].includes(m.name)) {
            seen.add(m);
            patch(m, 'metal');
          }
      });
      patch(tools, 'tools');
    },
    update,
  };
}
