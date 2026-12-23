// Shared shading: every surface is lit by the two blades as line lights, with fog that glows around them.
import * as THREE from 'three';
const V = THREE.Vector3;
export const U = { uA0: { value: new V(0, -9, 0) }, uA1: { value: new V(0, -8, 0) }, uB0: { value: new V(0, -9, 0) }, uB1: { value: new V(0, -8, 0) }, uCa: { value: new V() }, uCb: { value: new V() }, uF: { value: new V(0, -9, 0) }, uFc: { value: new V() }, uTime: { value: 0 }, uSky: { value: 1 }, uS0: { value: new V(.030, .042, .062) }, uS1: { value: new V(.006, .010, .020) }, uSm: { value: new V(.10, .13, .18) }, uFg: { value: 1 }, uMd: { value: new V(-.62, .30, -.72).normalize() }, uCaps: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -9, 0, .1)) } };
export const lightGLSL = /* glsl */`
uniform vec3 uA0,uA1,uB0,uB1,uCa,uCb,uF,uFc; uniform float uTime,uSky,uFg; uniform vec3 uS0,uS1,uSm,uMd; uniform vec4 uCaps[12];
vec3 skyCol(vec3 d){ float h=max(d.y,0.); vec3 c=mix(uS0,uS1,smoothstep(0.,.55,h)); vec3 m=uMd; float mu=max(0.,dot(d,m)); c+=uSm*(pow(mu,9.)*.55+pow(mu,60.)*.9); return c*uSky; }
vec3 airOne(vec3 o,vec3 v,float L,vec3 p,vec3 c,float a){ vec3 q=p-o; float t=dot(q,v); float h=sqrt(max(0.,dot(q,q)-t*t)+a); return c*(atan((L-t)/h)+atan(t/h))/h; }
vec3 fogged(vec3 c,vec3 wp,vec3 cam){ vec3 v=wp-cam; float d=length(v); v/=d; float D=(d*.016+.0010*d*d)*uFg; float k=1.-exp(-D); c=mix(c,skyCol(normalize(vec3(v.x,max(v.y,.04),v.z)))*1.15,k);
  vec3 g=airOne(cam,v,d,mix(uA0,uA1,.25),uCa,.004)+airOne(cam,v,d,mix(uA0,uA1,.6),uCa,.004)+airOne(cam,v,d,mix(uA0,uA1,.92),uCa,.004)+airOne(cam,v,d,mix(uB0,uB1,.25),uCb,.004)+airOne(cam,v,d,mix(uB0,uB1,.6),uCb,.004)+airOne(cam,v,d,mix(uB0,uB1,.92),uCb,.004)+airOne(cam,v,d,uF,uFc,.03)*3.; return c+g*.00095; }
vec3 segP(vec3 p,vec3 a,vec3 b){ vec3 d=b-a; return a+d*clamp(dot(p-a,d)/dot(d,d),0.,1.); }
vec3 segR(vec3 p,vec3 r,vec3 a,vec3 b){ vec3 l0=a-p,ld=b-a; float rl=dot(r,ld); float t=(dot(r,l0)*rl-dot(l0,ld))/max(1e-5,dot(ld,ld)-rl*rl); return a+ld*clamp(t,0.,1.); }
float shad(vec3 p,vec3 l){ vec3 d=l-p; float L=length(d); d/=L; float s=1.; for(int i=0;i<12;i++){ vec3 q=uCaps[i].xyz-p; float t=dot(q,d),r=uCaps[i].w; if(t>r*1.3&&t<L-r*.9){ float h=length(q-d*t); s=min(s,smoothstep(r*.55,r*1.25+t*.10,h)); } } return s; }
void lineL(vec3 p,vec3 n,vec3 v,float rg,vec3 a,vec3 b,vec3 c,inout vec3 df,inout vec3 sp){ vec3 q=segP(p,a,b)-p; vec3 m=mix(q,(a+b)*.5-p,.35); float d2=dot(q,q); vec3 l=m/max(length(m),.004); float sh=shad(p+n*.01,p+m); df+=c*max(0.,(dot(n,l)+.12)/1.12)/(d2+.035)*sh;
  vec3 r=reflect(-v,n); vec3 s=segR(p,r,a,b)-p; float sd=max(length(s),.004); vec3 L=s/sd,H=normalize(L+v+n*1e-3); float al=max(.0016,rg*rg*rg*rg); float nh=max(0.,dot(n,H)); float D=al/(3.1416*pow(nh*nh*(al-1.)+1.,2.)); float f=.04+.96*pow(clamp(1.-dot(H,v),0.,1.),5.); sp+=c*min(D,60.)*f*max(0.,dot(n,L))*.25/(sd*sd+.10)*sh; }
void blades(vec3 p,vec3 n,vec3 v,float rg,inout vec3 df,inout vec3 sp){ lineL(p,n,v,rg,uA0,uA1,uCa,df,sp); lineL(p,n,v,rg,uB0,uB1,uCb,df,sp); vec3 q=uF-p; float d2=dot(q,q); df+=uFc*max(0.,dot(n,normalize(q))*.8+.2)/(d2+.06); vec3 h=normalize(normalize(q)+v); sp+=uFc*pow(max(0.,dot(n,h)),mix(120.,12.,rg))*.25/(d2+.1); }`;
export function patch(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uTime;\n' + (o.vPars || '')).replace('#include <beginnormal_vertex>', o.vNormal || '#include <beginnormal_vertex>').replace('#include <begin_vertex>', o.vBegin || '#include <begin_vertex>')
      .replace('#include <project_vertex>', `#include <project_vertex>\n { vec4 w_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n w_=instanceMatrix*w_;\n#endif\n vWP=(modelMatrix*w_).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + lightGLSL + (o.fPars || '')).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat roughnessFactor_=-1.; vec3 emit_=vec3(0.);\n' + (o.fTop || ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.fColor || '')).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if(roughnessFactor_>=0.) roughnessFactor=roughnessFactor_;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.fNormal || ''))
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n { float ds_=1.; vec3 Nw=normalize((vec4(normal,0.)*viewMatrix).xyz),Vw=normalize(cameraPosition-vWP); vec3 df_=vec3(0.),sp_=vec3(0.); blades(vWP,Nw,Vw,clamp(roughnessFactor,.12,1.),df_,sp_); reflectedLight.directDiffuse+=df_*diffuseColor.rgb*(1.-metalnessFactor)*.3183; reflectedLight.directSpecular+=sp_*mix(vec3(1.),diffuseColor.rgb*22.,metalnessFactor)*${(o.spec ?? 1).toFixed(2)}; ${o.fLight || ''} }`)
      .replace('#include <opaque_fragment>', `outgoingLight+=emit_; ${o.fOut || ''}\n#include <opaque_fragment>`).replace('#include <fog_fragment>', 'gl_FragColor.rgb=fogged(gl_FragColor.rgb,vWP,cameraPosition); if(!(dot(gl_FragColor.rgb,vec3(1.))<1e4)) gl_FragColor.rgb=vec3(.02);');
  };
  m.customProgramCacheKey = () => o.key || 'p'; return m;
}
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
export function blit(r, mat, target) { quad.material = mat; r.setRenderTarget(target); r.render(qs, qc); }
export const FSV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
