import * as THREE from 'three';

export const brush = `
float satin(vec2 mm) {
  float line = mm.y * 0.46 + mm.x * 0.013;
  float row = floor(line);
  vec2 seed = fract(vec2(row, row + 1.0) * 0.1031);
  seed *= seed + 33.33;
  seed = fract(seed * (seed + seed));
  float grain = mix(seed.x, seed.y, smoothstep(0.0, 1.0, fract(line))) - 0.5;
  return 1.0 + 0.18 * grain * (1.0 - smoothstep(0.48, 1.25, fwidth(line)));
}`;

export function finishTools(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>, pad: number) {
  const mat = mesh.material;
  const previous = mat.onBeforeCompile.bind(mat);
  const key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '|tactile';
  mat.onBeforeCompile = (sh, renderer) => {
    previous(sh, renderer);
    sh.uniforms.uPad = { value: pad };
    const varying = 'varying vec4 vFinish;\n';
    sh.vertexShader =
      varying +
      'uniform float uPad;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float onPad = 1.0 - step(81.0, abs(position.x - uPad));
        float height = position.y - 4.2 + 5.0 * position.z / 114.9;
        float metal = 1.0 - step(2.4, height);
        vFinish = vec4(position.x - onPad * uPad, position.z, metal, onPad * (1.0 - metal));`,
      );
    sh.fragmentShader =
      varying +
      brush +
      '\n' +
      sh.fragmentShader
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
          roughnessFactor -= 0.11 * vFinish.z + 0.18 * vFinish.w;
          metalnessFactor += 0.32 * vFinish.z;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
          outgoingLight *= mix(1.0, satin(vFinish.xy), vFinish.z);
          vec3 eye = normalize(vViewPosition);
          float pane = vFinish.x - 0.52 * vFinish.y + 26.0 + 46.0 * eye.x;
          float sky = 1.0 - smoothstep(5.0, 56.0, abs(pane));
          float rim = 1.0 - max(dot(normal, eye), 0.0);
          outgoingLight *= mix(vec3(1.0), vec3(0.90,0.92,0.95) + vec3(0.21,0.24,0.27) * sky + 0.16 * rim * rim, vFinish.w);
          #include <opaque_fragment>`,
        );
  };
}

const sun = { value: new THREE.Vector2() };
export function setDeskSun(hourAngle: number, elevation: number) {
  sun.value.set(-0.62 + 0.43 * Math.sin(hourAngle), THREE.MathUtils.smoothstep(elevation, -0.83, 10));
}

export function finishTable(sh: THREE.WebGLProgramParametersWithUniforms) {
  sh.uniforms.uDeskSun = sun;
  const varying = 'varying float vStripe;\n';
  sh.vertexShader =
    varying +
    sh.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vec3 deskPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vStripe = deskPos.x + 0.45 * (deskPos.z + 1.8);`,
    );
  sh.fragmentShader =
    varying +
    'uniform vec2 uDeskSun;\n' +
    sh.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float sunlit = 1.0 - smoothstep(0.035, 0.32, abs(vStripe - uDeskSun.x));
      vec3 warmth = mix(vec3(-0.12,-0.10,-0.07), vec3(0.40,0.32,0.22), sunlit);
      outgoingLight *= 1.0 + warmth * uDeskSun.y * (1.0 - uNight);
      #include <opaque_fragment>`,
    );
}
