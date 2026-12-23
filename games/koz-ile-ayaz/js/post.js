import * as THREE from 'three';
import { blit, FSV } from './mats.js';
export class Post {
  constructor(r, samples) { this.r = r; this.s = samples; this.rt = null; const M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.dn = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first,ex; vec3 g(vec2 o){ vec3 c=max(vec3(0.),texture2D(t,vUv+o*px).rgb); if(first>.5){ c*=ex; c=min(c,vec3(24.)); float l=dot(c,vec3(.3,.6,.1)); c*=smoothstep(.9,3.2,l); } return c; } void main(){ gl_FragColor=vec4((g(vec2(0.))*4.+g(vec2(1.,1.))*2.+g(vec2(-1.,1.))*2.+g(vec2(1.,-1.))*2.+g(vec2(-1.,-1.))*2.+g(vec2(2.,0.))+g(vec2(-2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))/16.,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 }, ex: { value: 1 } });
    this.up = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i<2?1.:-1.,(i&1)==0?1.:-1.); c+=texture2D(t,vUv+d*px).rgb*2.; c+=texture2D(t,vUv+(i<2?vec2(d.y,0.):vec2(0.,d.y))*px*1.4).rgb; } gl_FragColor=vec4(c/16.,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } }); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.fin = M(/* glsl */`varying vec2 vUv; uniform sampler2D t,b; uniform float ex,time,heat,hz,asp,night; uniform vec2 res;
      vec3 aces(vec3 v){ mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=A*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(B*v,0.,1.); }
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 uv=vUv; float d=texture2D(t,uv).a; // heat shimmer: only distant air just above hot ground bends
        float k=heat*smoothstep(45.,420.,d)*exp(-pow((uv.y-hz)/.055,2.)); if(k>.0005){ float a=sin(uv.y*420.+time*5.3+sin(uv.x*46.+time*1.7)*2.)*.6+sin(uv.y*770.-time*8.1+uv.x*90.)*.4; vec2 u2=uv+vec2(a*.0011,sin(uv.x*130.+time*4.+uv.y*260.)*.0013)*k; if(texture2D(t,u2).a>40.) uv=u2; }
        vec3 c=texture2D(t,uv).rgb*ex; c+=texture2D(b,uv).rgb*.17; vec2 q=(vUv-.5)*vec2(min(asp,1.6),1.); c*=1.-.36*smoothstep(.25,1.15,dot(q,q)*1.6);
        c=aces(c*1.65); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,mix(1.10,.86,night)); c=mix(c,c*vec3(.90,.97,1.12),night*.5);
        c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); float g=h(gl_FragCoord.xy+fract(time*7.13)*517.)+h(gl_FragCoord.xy*1.3+fract(time*3.7)*911.)-1.; c+=g*(.026*(1.-l*.6)); gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, b: { value: null }, ex: { value: 1 }, time: { value: 0 }, heat: { value: 0 }, hz: { value: .5 }, asp: { value: 1 }, night: { value: 0 }, res: { value: new THREE.Vector2() } }); }
  size(w, h) { this.rt?.dispose(); this.b?.forEach(x => x.dispose()); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.s }); this.b = []; for (let i = 0; i < 6; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.b.push(new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false })); } }
  render(scene, cam, o) { const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); let s = this.rt; r.autoClear = false;
    for (let i = 0; i < 6; i++) { const u = this.dn.uniforms; u.t.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); u.first.value = i ? 0 : 1; u.ex.value = o.ex; blit(r, this.dn, this.b[i]); s = this.b[i]; }
    for (let i = 5; i > 0; i--) { const u = this.up.uniforms; u.t.value = this.b[i].texture; u.px.value.set(1.5 / this.b[i].width, 1.5 / this.b[i].height); blit(r, this.up, this.b[i - 1]); }
    const u = this.fin.uniforms; u.t.value = this.rt.texture; u.b.value = this.b[0].texture; u.ex.value = o.ex; u.time.value = o.time; u.heat.value = o.heat; u.hz.value = o.hz; u.asp.value = this.rt.width / this.rt.height; u.night.value = o.night; blit(r, this.fin, null); r.autoClear = true; }
}
