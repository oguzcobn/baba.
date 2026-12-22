// Shared shader patches: every surface gets dune shadows and aerial haze, and writes its distance to alpha for the heat haze.
import * as THREE from 'three';
import { fieldGLSL, tex } from './field.js';
import { skyGLSL, skyU } from './sky.js';
export const shU = { uShN: { value: null }, uShF: { value: null }, uShNc: { value: new THREE.Vector3(0, 0, 400) }, uShFc: { value: new THREE.Vector3(0, 0, 3600) } };
export const FIRES = 6, fireU = { uFire: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -999, 0, 0)) }, uFc: { value: new THREE.Color(1, .40, .11) } };
export const fieldU = { uH: { value: null }, uS: { value: null } };
export const shadeGLSL = /* glsl */`
uniform sampler2D uShN,uShF; uniform vec3 uShNc,uShFc;
float duneShade(vec2 p){ vec2 a=(p-uShNc.xy)/uShNc.z+.5,b=(p-uShFc.xy)/uShFc.z+.5; vec2 e=abs(a-.5); float k=smoothstep(.42,.49,max(e.x,e.y));
  vec2 eb=abs(b-.5); float f=max(eb.x,eb.y)<.499?texture2D(uShF,b).r:1.; return k<1.?mix(texture2D(uShN,a).r,f,k):f; }`;
export function patch(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uSky: skyU.uSky, uSunAz: skyU.uSunAz, uHaze: skyU.uHaze, uTime: skyU.uTime, uSunDir: skyU.uSunDir }, shU, fieldU, fireU, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + (o.vField ? fieldGLSL : '') + (o.vPars || ''))
      .replace('#include <beginnormal_vertex>', o.vNormal || '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', (o.vBegin || '#include <begin_vertex>'))
      .replace('#include <project_vertex>', `#include <project_vertex>\n { vec4 w_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n w_=instanceMatrix*w_;\n#endif\n vWP=(modelMatrix*w_).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uTime; uniform vec3 uSunDir,uFc; uniform vec4 uFire[6];\n' + skyGLSL + shadeGLSL + (o.fField ? fieldGLSL : '') + (o.fPars || ''))
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + (o.fTop || ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.fColor || ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.fNormal || ''))
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n { float ds_=duneShade(vWP.xz); reflectedLight.directDiffuse*=ds_; reflectedLight.directSpecular*=ds_; ${o.fLight || ''} for(int i=0;i<6;i++) if(uFire[i].w>0.){ vec3 fl_=uFire[i].xyz-vWP; float d2_=dot(fl_,fl_); if(d2_>2500.) continue; vec3 L_=(viewMatrix*vec4(fl_/sqrt(d2_),0.)).xyz; float nl_=max(0.,dot(normal,L_)*.8+.2); reflectedLight.directDiffuse+=uFc*uFire[i].w*nl_/(2.+d2_)*(1.-smoothstep(900.,2500.,d2_))*BRDF_Lambert(material.diffuseColor); ${o.shine ? `vec3 hf_=normalize(L_+normalize(vViewPosition)); reflectedLight.directSpecular+=uFc*uFire[i].w/(1.+d2_)*pow(max(0.,dot(normal,hf_)),30.)*${o.shine};` : ''} } }`)
      .replace('#include <opaque_fragment>', `${o.fOut || ''}\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `gl_FragColor.rgb=aerial(gl_FragColor.rgb,vWP,cameraPosition); gl_FragColor.a=${o.alpha || 'length(vWP-cameraPosition)'};`);
  };
  m.customProgramCacheKey = () => o.key || 'p'; return m;
}
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
export function blit(r, mat, target) { quad.material = mat; r.setRenderTarget(target); r.render(qs, qc); }
export const FSV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
// Long dune shadows: the heightfield is marched toward the sun into two maps (near 0.4 m, far 3.5 m texels) = soft, cascaded.
export class DuneShadow {
  constructor(res) {
    this.rt = [0, 1].map(() => new THREE.WebGLRenderTarget(res, res, { depthBuffer: false, format: THREE.RGBAFormat, type: THREE.UnsignedByteType }));
    this.res = res; shU.uShN.value = this.rt[0].texture; shU.uShF.value = this.rt[1].texture; this.k = 0;
    this.m = new THREE.ShaderMaterial({ uniforms: { ...fieldU, uC: { value: new THREE.Vector3() }, uL: { value: new THREE.Vector3() }, uT: { value: 700 } }, vertexShader: FSV, depthTest: false,
      fragmentShader: fieldGLSL + /* glsl */`varying vec2 vUv; uniform vec3 uC,uL; uniform float uT; void main(){ vec2 p=uC.xy+(vUv-.5)*uC.z; float h=duneHfast(p)+.05; float s=1.; float hl=length(uL.xz); vec2 d=uL.xz/hl; float g=uL.y/hl;
        float t=.9; for(int i=0;i<44;i++){ float y=h+g*t; if(y>125.) break; float c=(y-duneHfast(p+d*t))/(t*.030+.10); s=min(s,c); if(s<-1.) break; t+=.55+t*.085; if(t>uT) break; }
        s=clamp(s*.5+.5,0.,1.); gl_FragColor=vec4(vec3(s*s*(3.-2.*s)),1.); }` });
  }
  update(r, x, z, L, both) {
    for (const i of both ? [0, 1] : [this.k ^= 1]) { const c = i ? shU.uShFc.value : shU.uShNc.value, t = c.z / this.res * 4; c.x = Math.round(x / t) * t; c.y = Math.round(z / t) * t;
      this.m.uniforms.uC.value.copy(c); this.m.uniforms.uL.value.copy(L); blit(r, this.m, this.rt[i]); }
    r.setRenderTarget(null);
  }
}
export function bindField() { fieldU.uH.value = tex.height; fieldU.uS.value = tex.slope; }
