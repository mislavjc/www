import * as THREE from 'three';
import restore from './fuji-light.png?url';

export class FujiLight {
  readonly pose = new THREE.Matrix4();
  private control = new THREE.Vector3();
  private tile = { value: new THREE.Texture() };
  private loaded = false;
  private started = false;
  uniforms = {
    uBody: { value: this.pose },
    uGap: { value: this.control },
    uRestore: this.tile,
  };
  warm(invalidate: () => void) {
    if (this.started) return;
    this.started = true;
    void fetch(restore)
      .then((r) => r.blob())
      .then((blob) => createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))
      .then((image) => {
        const tile = new THREE.Texture(image);
        tile.flipY = false;
        tile.anisotropy = 4;
        tile.needsUpdate = true;
        this.tile.value = tile;
        this.loaded = true;
        invalidate();
      })
      .catch(() => {
        this.started = false;
      });
  }
  update(body: THREE.Object3D) {
    this.pose.makeRotationFromQuaternion(body.quaternion).setPosition(body.position);
    const m = this.pose.elements;
    const height = body.position.y - 0.74;
    const gap = Math.max(0, height - Math.abs(m[1]) * 0.063 - Math.abs(m[9]) * 0.019 + Math.min(m[5] * 0.072, 0));
    this.control.set(gap, this.loaded ? THREE.MathUtils.smoothstep(height, 0, 0.006) : 0, this.loaded ? 1 : 0);
  }
}

export const projection = `
uniform mat4 uBody;
uniform vec3 uGap;
uniform sampler2D uRestore;
vec2 projectAxis(vec3 v, vec2 slope) { return v.xz + slope * v.y; }
float support(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 n = vec2(-a.y,a.x) / max(1e-7,length(a));
  return abs(dot(n,p)) - abs(dot(n,b)) - abs(dot(n,c));
}
float castFuji(vec2 at, vec2 slope, float softness) {
  vec3 root = uBody[3].xyz - vec3(0.,0.74,0.);
  vec2 x = projectAxis(uBody[0].xyz,slope);
  vec2 y = projectAxis(uBody[1].xyz,slope);
  vec2 z = projectAxis(uBody[2].xyz,slope);
  vec2 p = at - projectAxis(root,slope) - y*0.036 - z*0.001;
  vec2 a=x*0.062, b=y*0.035, c=z*0.017;
  float d=max(support(p,a,b,c),max(support(p,b,c,a),support(p,c,a,b)));
  vec2 diagonal = normalize(normalize(x)+normalize(z));
  vec2 other = vec2(-diagonal.y,diagonal.x);
  float bevel = max(support(p,diagonal,b,c)-abs(dot(other,a)),support(p,other,b,c)-abs(dot(diagonal,a)));
  d=max(d+.002,bevel+.008);
  softness+=.0055+.21*uGap.x;
  vec2 q = p - z*0.030 + y*0.006;
  vec2 r = vec2(x.x, y.x)*0.024;
  vec2 s = vec2(x.y, y.y)*0.024;
  vec2 depth = z*0.016;
  float xx=dot(r,r)+depth.x*depth.x, yy=dot(s,s)+depth.y*depth.y, xy=dot(r,s)+depth.x*depth.y;
  float lens = (sqrt(max(0.,(yy*q.x*q.x-2.*xy*q.x*q.y+xx*q.y*q.y)/max(1e-10,xx*yy-xy*xy)))-1.)*0.024;
  return 1.-smoothstep(-softness,softness,min(d,lens-.002));
}
vec3 litDesk(vec3 baked, vec2 uv, vec2 dx, vec2 dy, vec3 world, float night, float gain) {
  if (uGap.y == 0. && any(greaterThan(abs(world.xz-uBody[3].xz),vec2(.13)))) return baked;
  vec2 st = (uv*2048.-vec2(200.,1024.))/vec2(512.,320.);
  vec3 cleared = baked;
  if (uGap.y>0. && st.x>0. && st.x<0.5 && st.y>0. && st.y<1.) {
    vec2 k=vec2(4.,6.4);
    vec3 dayDelta = textureGrad(uRestore,st,dx*k,dy*k).rgb/5.;
    vec3 lampDelta = textureGrad(uRestore,st+vec2(.5,0.),dx*k,dy*k).rgb*gain/12.;
    if (night>0.) {
      float raw = baked.r/0.955;
      float bounce = min(raw+lampDelta.r,0.11/16.)-min(raw,0.11/16.);
      lampDelta += vec3(-0.045,0.069,0.092)*bounce;
    }
    cleared += mix(dayDelta,lampDelta,night);
  }
  vec2 at = world.xz;
  float gap = uGap.x;
  if (uGap.y>0. && night<1.) {
    float sun = castFuji(at,vec2(-0.401,0.864)/0.305,0.0028+0.043*gap);
    vec3 ambient = vec3(0.022,0.017,0.014);
    cleared -= (1.-night)*sun*max(cleared-ambient,vec3(0.))*0.97;
  }
  if (uGap.y>0. && night>0. && gap<0.21) {
    vec2 slope=(uBody[3].xz-vec2(1.72,-0.76))/0.444;
    float lamp = castFuji(at,slope,0.048+0.77*gap);
    cleared *= 1.-night*lamp*vec3(.58,.27,.13)*(1.-smoothstep(0.,.21,gap));
  }
  if (gap<0.10) {
    vec2 delta=at-uBody[3].xz;
    vec2 local=vec2(dot(delta,uBody[0].xz),dot(delta,uBody[2].xz));
    vec2 edge=max(abs(local)-vec2(.054,.012),vec2(0.));
    float radius=.011+gap*.65;
    float contact=exp2(-dot(edge,edge)/(radius*radius));
    vec2 q = local-vec2(.011,.029);
    float w = .019+.65*gap;
    float barrel=exp2(-dot(q,q)/(w*w));
    float foot=exp2(-dot(edge,edge)/(.000065+gap*.002));
    vec3 result=mix(baked,cleared,uGap.y);
    result *= 1.-max(foot*.70,.49*barrel)/(1.+gap*160.);
    result *= 1.-max(.43*contact,.33*barrel)*(1.-smoothstep(.01,.1,gap))/(1.+gap*19.);
    return result;
  }
  return mix(baked,cleared,uGap.y);
}
`;
