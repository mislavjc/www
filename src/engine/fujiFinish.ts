import * as THREE from 'three';
import { uNight } from './daylight';
import { isMesh, standardOf } from './guards';

export function batchBody(scene: THREE.Group) {
  const parts: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
  scene.updateMatrixWorld();
  scene.traverse((o) => {
    if (!isMesh(o) || !o.geometry.index || o.geometry.attributes.uv) return;
    const [mat] = standardOf(o);
    if (mat && !mat.transparent) parts.push({ mesh: o, mat });
  });
  if (!parts.length) return;
  const count = parts.reduce((n, { mesh }) => n + mesh.geometry.attributes.position.count, 0);
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const color = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const surface = new THREE.BufferAttribute(new Uint8Array(count * 2), 2, true);
  const indices: number[] = [];
  const v = new THREE.Vector3();
  let offset = 0;
  for (const { mesh, mat } of parts) {
    const { attributes, index } = mesh.geometry;
    const { color: c, metalness, roughness } = mat;
    for (let i = 0; i < attributes.position.count; i++) {
      v.fromBufferAttribute(attributes.position, i).applyMatrix4(mesh.matrixWorld);
      position.setXYZ(offset + i, v.x, v.y, v.z);
      v.fromBufferAttribute(attributes.normal, i).transformDirection(mesh.matrixWorld);
      normal.setXYZ(offset + i, v.x, v.y, v.z);
      color.setXYZ(offset + i, c.r, c.g, c.b);
      surface.setXY(offset + i, metalness, roughness);
    }
    if (index) for (let i = 0; i < index.count; i++) indices.push(offset + index.getX(i));
    offset += attributes.position.count;
    mesh.removeFromParent();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setAttribute('color', color);
  geometry.setAttribute('surface', surface);
  geometry.setIndex(indices);
  scene.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true })));
}

export class FujiFinish {
  blend = { value: 0 };
  constructor(private pose: THREE.Matrix4) {}
  transition(mat: THREE.MeshStandardMaterial, detail: boolean) {
    const prev = mat.onBeforeCompile.bind(mat);
    const key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + '|fuji' + detail;
    mat.onBeforeCompile = (sh, renderer) => {
      prev(sh, renderer);
      sh.uniforms.uDetail = this.blend;
      sh.fragmentShader =
        'uniform float uDetail;\n' +
        sh.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
        if (uDetail>0. && uDetail<1.) {
          float mask = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.005837))));
          if (mask ${detail ? '>=' : '<'} uDetail) discard;
        }`,
        );
    };
  }
  install(mat: THREE.MeshStandardMaterial, name: string) {
    const optic = name === 'detail-320-23' || name === 'detail-320-7';
    const leather = mat.normalMap && mat.metalness < 0.1;
    if (leather && mat.normalMap) {
      mat.normalMap.repeat.multiplyScalar(1.5);
      mat.normalScale.multiplyScalar(0.7);
    }
    const kind = optic ? 3 : leather ? 2 : 0;
    mat.customProgramCacheKey = () => 'fuji-finish';
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, {
        uFujiPose: { value: this.pose },
        uDusk: uNight,
        uSurface: { value: kind },
      });
      if (mat.vertexColors) {
        sh.vertexShader =
          'attribute vec2 surface; varying vec2 vSurface;\n' +
          sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvSurface = surface;');
        sh.fragmentShader =
          'varying vec2 vSurface;\n' +
          sh.fragmentShader
            .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.x;')
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurface.y;')
            .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;');
      }
      sh.fragmentShader =
        `
        uniform mat4 uFujiPose;
        uniform float uDusk, uSurface;
        ` +
        sh.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        {
          vec3 world = cameraPosition - (vec4(vViewPosition,0.)*viewMatrix).xyz;
          vec3 p = (world-uFujiPose[3].xyz)*mat3(uFujiPose);
          vec3 v = normalize(cameraPosition-world);
          vec3 n = (vec4(normal,0.)*viewMatrix).xyz;
          vec3 r = reflect(-v,n);
          vec3 sky = normalize(vec3(-0.73,0.42,-0.55));
          vec3 glow = normalize(vec3(1.72,1.184,-0.76)-world);
          vec3 screen = normalize(vec3(-.18,1.05,-1.8)-world);
          float falloff = smoothstep(0.,.022,world.y-.74);
          float rim = pow(1.-clamp(dot(n,v),0.,1.),3.);
          vec3 key = mix(vec3(1.0,.97,.91),vec3(.32,.152,.073),uDusk);
          float skylight = max(0.,dot(n,sky));
          float lamp = max(0.,dot(n,glow));
          vec3 bounce = mix(vec3(.44,.46,.49),vec3(.136,.114,.128),uDusk);
          float windowBand = exp2(-9.*pow(abs(r.x+.77),2.)-5.*pow(abs(r.y-.21),2.)-3.*pow(abs(r.z+.5),2.));
          float reflection = max(0.,dot(r,glow));
          vec3 light = mix(vec3(1.,.985,.93)*skylight,vec3(.68,.265,.105)*lamp,uDusk);
          vec3 specular = vec3(1.04,1.09,1.12)*windowBand*(1.-.93*uDusk)
            + vec3(1.,.58,.3)*(.55+.8*uDusk)*pow(reflection,28.)
            + vec3(.39,.46,.53)*pow(max(0.,dot(r,screen)),14.);
          if (metalnessFactor>.7 && uSurface!=3.) {
            vec3 ln = n*mat3(uFujiPose);
            vec3 lv = v*mat3(uFujiPose);
            float band = .68+.32*smoothstep(-.064,.04,p.x);
            float roll = .63*ln.x+.32*lv.x+5.2*p.x;
            float stripe = exp2(-130.*pow(abs(roll-.51),2.));
            float window = exp2(-18.*pow(abs(roll+.38),2.));
            float face = abs(ln.z);
            vec3 metal = outgoingLight * (.51+.32*band);
            metal += diffuseColor.rgb*(.24*bounce*band+.42*light+specular*1.35+key*.12*rim);
            metal += diffuseColor.rgb * (key*(.49*window+1.25*stripe)*face+.16*bounce*ln.y*ln.y);
            metal *= 1.-.23*exp2(-54.*pow(abs(roll-.32),2.))*face;
            float rail = (p.x+.055)+.057*ln.x+.035*lv.x;
            float returnLight = exp2(-abs(rail)*184.)*smoothstep(.42,.96,-ln.z);
            metal += mix(vec3(.91,.95,.99),vec3(.39,.27,.19),uDusk)*returnLight;
            float top = smoothstep(.04,.07,p.y);
            metal *= .74+.26*top;
            outgoingLight = metal;
          } else if (uSurface==2.) {
            vec3 localN=n*mat3(uFujiPose);
            float pebble = clamp(.56+1.4*(localN.x+localN.y),.12,1.32);
            float edge = smoothstep(.046,.065,abs(p.x));
            vec3 soft = (.027+.028*edge)*bounce + .019*light + .031*specular;
            outgoingLight = outgoingLight*.86 + soft*(.36+pebble)+.045*rim*key;
            float collar = smoothstep(.024,.032,length(p.xy-vec2(.011,.0306)));
            outgoingLight *= mix(1.,.46+.54*collar,step(.01,p.z));
          } else if (uSurface==3.) {
            vec3 localV = v*mat3(uFujiPose);
            float g = smoothstep(.0,.22,diffuseColor.g);
            vec2 optic = (p.xy-vec2(.011,.0306))/.0066;
            float disk = 1.-smoothstep(.70,1.,length(optic));
            vec2 uv = optic + localV.xy*.42;
            vec2 a=uv-vec2(-.34,.28), b=uv-vec2(.29,-.32);
            vec3 glint = vec3(.22,.42,.39)*exp2(-8.*dot(a,a))+vec3(.51,.30,.28)*exp2(-24.*dot(b,b));
            outgoingLight = outgoingLight*.76 + diffuseColor.rgb*(bounce+.2*light)*(.4+.5*g)
              + disk*glint*(.77-.61*uDusk)+.041*specular;
          } else {
            outgoingLight += (.017*bounce+.01*light+.035*specular)*(.6+rim)+rim*.054*key;
          }
          outgoingLight *= (.25+.75*falloff)*(.73+.27*smoothstep(.0005,.004,p.y));
        }
        #include <opaque_fragment>`,
        );
    };
    this.transition(mat, true);
  }
}
