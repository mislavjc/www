import {
  Color,
  DoubleSide,
  Matrix3,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type Texture,
} from 'three';

import { PAPER_PHYSICS } from './paper';

/**
 * One leaf, both faces, one draw: the vertex shader curls a flat grid with
 * the closed form in paper.ts and derives its normal; the fragment shader
 * picks the face, lights it, and darkens it where the turning leaf above
 * shades it.
 */
const vertex = /* glsl */ `
#define PAPER_PI 3.141592653589793
#define LIGHT_SLOPE 0.32
uniform vec2 uSize;
uniform vec4 uShape;
uniform vec4 uCast;
uniform float uRecv;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vPage;
varying vec4 vCast;
varying float vCastH;

vec3 bendRow(float u, float y, vec4 s) {
  float w = uSize.x;
  float d0 = w * ${PAPER_PHYSICS.curlFrom.toFixed(4)};
  float d = clamp(d0 - s.w * y, 0.0, w);
  float k = s.y / (w - d0);
  float ca = cos(s.x);
  float sa = sin(s.x);
  if (u <= d || abs(k) < 1e-6) return vec3(ca * u, sa * u, s.x);
  float cap = k > 0.0 ? (PAPER_PI - s.x) / k : s.x / -k;
  float len = min(u - d, cap);
  float e = s.x + k * len;
  float ce = cos(e);
  float se = sin(e);
  float rest = u - d - len;
  return vec3(
    ca * d + (se - sa) / k + ce * rest,
    sa * d + (ca - ce) / k + se * rest,
    e
  );
}

void main() {
  vUv = uv;
  float u = position.x;
  float y = position.y;
  vec3 p = bendRow(u, y, uShape);
  vec3 q = bendRow(u, y + 2.0, uShape);
  vec3 tu = vec3(cos(p.z), 0.0, sin(p.z));
  vec3 tv = vec3((q.x - p.x) * 0.5, 1.0, (q.y - p.y) * 0.5);
  vec3 n = normalize(cross(tu, tv));
  vPage = vec3(u, y, p.z);
  vCast = vec4(0.0);
  vCastH = 0.0;
  if (uRecv > 0.5) {
    float w = uSize.x;
    vec3 edge = bendRow(w, y, uCast);
    float pe = edge.x + LIGHT_SLOPE * edge.y;
    vec4 span = pe > 0.0 ? vec4(0.0, 0.0, pe, edge.y) : vec4(pe, edge.y, 0.0, 0.0);
    float d0 = w * ${PAPER_PHYSICS.curlFrom.toFixed(4)};
    float d = clamp(d0 - uCast.w * y, 0.0, w);
    float k = uCast.y / (w - d0);
    if (abs(k) > 1e-6) {
      float uc = d + (PAPER_PI * 0.5 + atan(LIGHT_SLOPE) - uCast.x) / k;
      if (uc > d && uc < w) {
        vec3 c = bendRow(uc, y, uCast);
        float pc = c.x + LIGHT_SLOPE * c.y;
        if (pc > span.z) span.zw = vec2(pc, c.y);
        if (pc < span.x) span.xy = vec2(pc, c.y);
      }
    }
    vCast = span;
    vCastH = edge.y;
    vPage.x = p.x;
  }
  vec4 mv = modelViewMatrix * vec4(p.x, y, p.y, 1.0);
  vView = mv.xyz;
  vNormal = normalize(normalMatrix * n);
  gl_Position = projectionMatrix * mv;
}
`;

const fragment = /* glsl */ `
uniform sampler2D uFront;
uniform sampler2D uBack;
uniform mat3 uFrontM;
uniform mat3 uBackM;
uniform vec2 uSize;
uniform vec4 uShape;
uniform float uRecv;
uniform float uOpen;
uniform float uReveal;
uniform vec3 uPaper;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vPage;
varying vec4 vCast;
varying float vCastH;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

void main() {
  bool front = gl_FrontFacing;
  vec3 colF = texture2D(uFront, (uFrontM * vec3(vUv, 1.0)).xy).rgb;
  vec3 colB = texture2D(uBack, (uBackM * vec3(vUv, 1.0)).xy).rgb;
  vec3 base = front ? colF : colB;
  vec3 other = front ? colB : colF;
  float w = uSize.x;
  float u = vPage.x;
  float along = uRecv > 0.5 ? abs(u) : u;

  float lifted = sin(clamp(vPage.z, 0.0, 3.14159));
  float ink = clamp(1.0 - luma(other) / max(luma(uPaper), 1e-3), 0.0, 1.0);
  base *= 1.0 - ink * 0.09 * smoothstep(0.02, 0.5, lifted);
  base = mix(uPaper, base, uReveal);

  float grain = hash(floor(vUv * vec2(w, uSize.y) * 0.9)) - 0.5;
  base *= vec3(1.0, 0.992, 0.972) * (1.0 + grain * 0.03);

  vec3 n = normalize(vNormal) * (front ? 1.0 : -1.0);
  vec3 l = normalize(vec3(-0.32, 0.42, 1.0));
  vec3 v = normalize(-vView);
  vec3 hv = normalize(l + v);
  float flatDiffuse = 0.62 + 0.38 * l.z;
  float diffuse = (0.62 + 0.38 * max(dot(n, l), 0.0)) / flatDiffuse;
  float spec = pow(max(dot(n, hv), 0.0), 20.0);
  float flatSpec = pow(max(hv.z, 0.0), 20.0);
  vec3 col = base * diffuse + vec3(0.045 * max(spec - flatSpec, 0.0));

  float open = uOpen * (1.0 - 0.85 * sin(uShape.x));
  float crease = 0.26 * exp(-along / (0.03 * w)) + 0.12 * exp(-along / (0.14 * w));
  col *= 1.0 - crease * open;

  if (uRecv > 0.5) {
    float penL = 1.5 + vCast.y * 0.45;
    float penR = 1.5 + vCast.w * 0.45;
    float inside = (1.0 - smoothstep(-penL, penL, vCast.x - u))
      * (1.0 - smoothstep(-penR, penR, u - vCast.z));
    float z = u > 0.0 ? vCast.w : vCast.y;
    float contact = inside * mix(0.46, 0.16, smoothstep(0.0, 0.6 * w, z));
    float s = max(u - vCast.z, vCast.x - u);
    float reach = 0.14 * w + 0.5 * vCastH;
    float occl = 0.3 * smoothstep(0.0, 0.35 * w, vCastH) * exp(-max(s, 0.0) / reach);
    col *= 1.0 - max(contact, occl);
  }

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const transform = (texture: Texture, out: Matrix3) => {
  texture.updateMatrix();
  out.copy(texture.matrix);
};

export const paperColour = (hex: string) => new Color(hex);

export const createSheetMaterial = (w: number, h: number, paper: Color) =>
  new ShaderMaterial({
    uniforms: {
      uSize: { value: new Vector2(w, h) },
      uShape: { value: new Vector4() },
      uCast: { value: new Vector4() },
      uRecv: { value: 0 },
      uOpen: { value: 0 },
      uReveal: { value: 1 },
      uPaper: { value: new Vector3(paper.r, paper.g, paper.b) },
      uFront: { value: null },
      uBack: { value: null },
      uFrontM: { value: new Matrix3() },
      uBackM: { value: new Matrix3() },
    },
    vertexShader: vertex,
    fragmentShader: fragment,
    side: DoubleSide,
    toneMapped: false,
  });

export const setSheetMaps = (
  material: ShaderMaterial,
  front: Texture,
  back: Texture,
) => {
  const u = material.uniforms;
  u.uFront.value = front;
  u.uBack.value = back;
  transform(front, u.uFrontM.value);
  transform(back, u.uBackM.value);
};

/**
 * The top of a page block. Under the sheets it is plain paper; past the
 * fore-edge, where the block now reaches beyond the page by a width that
 * follows its thickness, it shows the stacked edges of the pages beneath.
 */
export const createEdgeMaterial = (side: 1 | -1, paper: Color, edge: Color) =>
  new ShaderMaterial({
    uniforms: {
      uEdge: { value: new Vector3(1, 0, side) },
      uLeaves: { value: 1 },
      uPaper: { value: new Vector3(paper.r, paper.g, paper.b) },
      uEdgeCol: { value: new Vector3(edge.r, edge.g, edge.b) },
    },
    vertexShader: /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,
    fragmentShader: /* glsl */ `
uniform vec3 uEdge;
uniform float uLeaves;
uniform vec3 uPaper;
uniform vec3 uEdgeCol;
varying vec2 vUv;
float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float w = uEdge.x;
  float e = uEdge.y;
  float x = (uEdge.z > 0.0 ? vUv.x : 1.0 - vUv.x) * (w + e);
  float t = (x - w) / max(e, 1e-3);
  vec3 col = uPaper;
  if (t > 0.0) {
    float line = floor(t * uLeaves);
    float stripe = 0.9 + 0.1 * hash(line);
    float tuck = smoothstep(0.0, 0.35, t);
    col = uEdgeCol * stripe * mix(0.72, 1.0, tuck) * mix(1.0, 0.86, t);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`,
    toneMapped: false,
  });
