import * as THREE from 'three';
import { patch, fieldU } from './mats.js';
import { height } from './field.js';
export const sandU = { uRip: { value: null }, uGrain: { value: null }, uPrint: { value: null }, uPc: { value: new THREE.Vector3(0, 0, 40) }, uWind: { value: 0.4 }, uDrift: { value: 0 } };
const PRINTS = 640;
export class Terrain {
  constructor(scene, tx, mobile) {
    sandU.uRip.value = tx.ripple; sandU.uGrain.value = tx.grain; this.scene = scene;
    const n = this.n = mobile ? 80 : 128, base = mobile ? 0.32 : 0.2, L = 9;
    const mk = hole => { const p = [], ix = [], h = n / 2, q = n / 4 - 2; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push(i - h, 0, j - h);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = i - h, b = j - h; if (hole && a >= -q && a < q && b >= -q && b < q) continue; const k = j * (n + 1) + i; ix.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); return g; };
    const full = mk(false), ring = mk(true);
    this.levels = []; 
    for (let l = 0; l < L; l++) {
      const u = { uO: { value: new THREE.Vector3() } };
      const m = patch(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), { key: 'terrain', vField: true, fField: true, uniforms: { ...sandU, ...u },
        vPars: `uniform vec3 uO; `,
        vBegin: `vec2 g_=position.xz; float e_=max(abs(g_.x),abs(g_.y))/${(n / 2).toFixed(1)}; float a_=smoothstep(.72,.94,e_); g_-=fract(g_*.5)*2.*a_; vec2 w2=uO.xy+g_*uO.z; vec3 transformed=vec3(w2.x,duneH(w2),w2.y);`,
        fPars: /* glsl */`uniform sampler2D uRip,uGrain,uPrint; uniform vec3 uPc; uniform float uWind,uDrift;
          vec3 nm(vec4 t){ return vec3((t.xy*255.-128.)/127.,t.z); }
          mat2 R2(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
          float spark(vec2 p,vec3 v,vec3 l){ vec2 c=floor(p); vec3 r=fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9))))*43758.5453); vec3 n=normalize(r-.5+vec3(0.,.15,0.)); float a=max(0.,dot(n,normalize(v+l))); return smoothstep(.9985,1.,a); }`,
        fColor: /* glsl */`
          vec2 P=vWP.xz; float dist=length(vWP-cameraPosition); vec4 D=duneS(P); float sl=length(D.xy);
          vec4 lo=texture2D(uGrain,P*.0061), mid=texture2D(uGrain,R2(.7)*P*.037), big=texture2D(uGrain,R2(1.9)*P*.0011);
          float wear=smoothstep(.05,.40,min(D.w,.47)), ice=smoothstep(.62,.9,D.w);
          float rock=smoothstep(.74,.96,sl+(mid.z-.5)*.45+(lo.z-.5)*.5); float beach=1.-smoothstep(.55,2.1,D.z+(mid.z-.5)*1.3+(lo.z-.5)*1.2);
          float heath=smoothstep(.60,.72,mid.z*.5+lo.z*.32+big.z*.30)*(1.-smoothstep(24.,34.,D.z)); float bare=clamp(max(max(wear*smoothstep(.30,.60,mid.z+.22*lo.z),heath*.75),beach),0.,1.); bare*=1.-ice;
          vec2 wp_=P+(mid.xy-.5)*.16+(lo.xy-.5)*1.1;
          vec3 r1=nm(texture2D(uRip,R2(.35)*wp_/3.4)), rb=nm(texture2D(uRip,R2(.20)*wp_/13.5));
          float ra=(1.-rock)*(1.-bare)*(1.-ice)*smoothstep(.36,.66,mid.z*.45+big.z*.55)*(1.-wear);
          vec3 g1=nm(texture2D(uGrain,P*2.9)), g2=nm(texture2D(uGrain,R2(.5)*P*.43)), g3=nm(texture2D(uGrain,R2(1.1)*P*.11));
          vec2 pu=(P-uPc.xy)/uPc.z+.5; float pr=0.; vec2 pg=vec2(0.);
          if(max(abs(pu.x-.5),abs(pu.y-.5))<.495){ float t=1./float(textureSize(uPrint,0).x),w=uPc.z*t; pr=texture2D(uPrint,pu).r; pg=vec2(texture2D(uPrint,pu+vec2(t,0.)).r-texture2D(uPrint,pu-vec2(t,0.)).r,texture2D(uPrint,pu+vec2(0.,t)).r-texture2D(uPrint,pu-vec2(0.,t)).r)/(2.*w); } pr*=1.-ice; pg*=1.-ice;
          float pm=clamp(abs(pr)*40.,0.,1.); ra*=1.-pm*.85;
          vec2 sG=D.xy+r1.xy*.20*ra+rb.xy*.13*ra+(g1.xy*(.10+.40*bare+.9*rock)+g2.xy*(.12+.34*bare+1.1*rock)+g3.xy*(.10+.9*rock))*(1.-ice*.9)+pg*1.15; sG=mix(sG,D.xy*.2+g2.xy*.02,ice);
          vec3 sN=normalize(vec3(-sG.x,1.,-sG.y));
          vec3 snow=mix(vec3(.74,.78,.84),vec3(.84,.865,.90),lo.z*.5+g2.z*.5); snow*=.93+.09*g1.z;
          vec3 st1=texture2D(uGrain,vec2(P.x+P.y,vWP.y*2.1)*.21).xyz; vec3 rk=mix(vec3(.055,.056,.06),vec3(.20,.195,.19),clamp(g2.z*.45+g1.z*.3+st1.z*.45-.12,0.,1.)); rk=mix(rk,vec3(.12,.13,.07),smoothstep(.6,.8,g3.z)*.5);
          vec3 mud=mix(vec3(.095,.070,.050),vec3(.25,.19,.13),clamp(g1.z*.6+g2.z*.55-.1,0.,1.)); mud=mix(mud,vec3(.20,.155,.075),heath*(1.-wear)*.7*g1.z*1.6); mud=mix(mud,mix(vec3(.05,.052,.055),vec3(.21,.205,.20),smoothstep(.35,.75,g1.z)),beach); mud*=mix(1.,.45,smoothstep(.5,.05,D.z));
          float cov=bare*(1.-.92*smoothstep(.44,.60,g2.z*.5+mid.z*.35+g1.z*.2)*(1.-beach)); vec3 alb=mix(snow,mud,cov); float ledge=smoothstep(.38,.58,mid.z*.62+g3.z*.38)*.95*smoothstep(1.7,1.0,sl); alb=mix(alb,rk,rock*(1.-ledge));
          vec3 ic=mix(vec3(.055,.085,.10),vec3(.30,.38,.42),smoothstep(.40,.75,mid.z*.6+lo.z*.4)); float cr=smoothstep(.007,.0,abs(texture2D(uGrain,P*.009+.3).z-.5))*.6+smoothstep(.006,.0,abs(texture2D(uGrain,P*.021).z-.46))*.35; ic=mix(ic,vec3(.78,.85,.88),cr); ic=mix(ic,snow,smoothstep(.56,.74,g3.z*.6+lo.z*.4)); alb=mix(alb,ic,ice);
          alb*=1.-clamp(-pr*6.,0.,.30)*(1.-ice); float snw=(1.-cov)*(1.-rock)*(1.-ice);
          // spindrift: thin sheets of snow snaking downwind close to the ground
          vec2 q=vec2(P.x*.10-uDrift*.62,P.y*.55+sin(P.x*.21-uDrift*.8+lo.x*9.)*.42); float sn=texture2D(uGrain,q*.085).z*texture2D(uGrain,q*.19+vec2(-uDrift*.02,.3)).z;
          float salt=smoothstep(.30,.48,sn)*smoothstep(.35,1.,uWind)*smoothstep(3.,14.,dist)*(1.-beach);
          diffuseColor.rgb=mix(alb,vec3(.86,.88,.92),salt*.5); sN=normalize(mix(sN,vec3(-D.x,1.,-D.y),salt*.5));`,
        fNormal: `normal=normalize((viewMatrix*vec4(sN,0.)).xyz);`,
        fLight: /* glsl */`vec3 V_=normalize(cameraPosition-vWP), Ls=normalize((vec4(directionalLights[0].direction,0.)*viewMatrix).xyz);
          float hv=pow(1.-max(0.,dot(sN,V_)),3.); reflectedLight.directDiffuse*=1.+.25*hv*snw; reflectedLight.indirectDiffuse*=(1.-clamp(-pr*9.,0.,.42)); reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,reflectedLight.indirectDiffuse*vec3(.98,1.,1.02),snw);
          float gl=0.; float fd=(1.-smoothstep(4.,16.,dist))*snw; if(fd>0.) gl=spark(P*330.,V_,Ls)*fd+spark(P*150.+7.,V_,Ls)*(1.-smoothstep(9.,30.,dist))*snw;
          reflectedLight.directSpecular+=directionalLights[0].color*gl*1.2*ds_*max(0.,dot(sN,Ls));
          if(ice>.01){ vec3 rd=reflect(-V_,sN); float fr=.04+.60*pow(1.-max(0.,dot(sN,V_)),4.); reflectedLight.indirectSpecular+=skyCol(rd)*fr*ice; reflectedLight.directSpecular+=directionalLights[0].color*pow(max(0.,dot(rd,Ls)),260.)*3.*ice*ds_; }
          float wet=cov*smoothstep(1.3,.1,D.z); if(wet>.01) reflectedLight.indirectSpecular+=skyCol(reflect(-V_,sN))*.10*wet;` });
      const mesh = new THREE.Mesh(l ? ring : full, m); mesh.frustumCulled = false; mesh.receiveShadow = l < 6; mesh.renderOrder = l; scene.add(mesh);
      this.levels.push({ mesh, u: u.uO.value, c: base * 2 ** l });
    }
    const R = mobile ? 1024 : 2048;
    this.prt = new THREE.WebGLRenderTarget(R, R, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false }); sandU.uPrint.value = this.prt.texture; this.R = R;
    const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(2, 2).index; g.setAttribute('position', new THREE.PlaneGeometry(2, 2).attributes.position);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS * 4), 4); g.setAttribute('a', this.a); g.setAttribute('b', this.b); g.instanceCount = 0;
    this.pm = new THREE.ShaderMaterial({ transparent: true, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uPc: sandU.uPc, uGrain: sandU.uGrain },
      vertexShader: `attribute vec4 a,b; uniform vec3 uPc; varying vec2 q; varying vec4 vb; void main(){ q=position.xy*vec2(.14,.24); if(b.x>.5) q=position.xy*.07;  vec2 f=vec2(sin(a.z),cos(a.z)),r=vec2(f.y,-f.x); vec2 w=a.xy+r*q.x+f*q.y; vb=b; gl_Position=vec4((w-uPc.xy)/uPc.z*2.,0.,1.); }`,
      fragmentShader: `varying vec2 q; varying vec4 vb; uniform sampler2D uGrain; float el(vec2 p,vec2 r){ float k=length(p/r); return (k-1.)*min(r.x,r.y); }
        void main(){ vec2 n=(texture2D(uGrain,q*1.7+vb.zz).xy-.5); vec2 p=q+n*.012; p.x*=vb.w; float d; if(vb.x>2.5) d=max(abs(p.x)-.022,-1.); else if(vb.x>1.5) { d=min(el(p-vec2(0.,-.012),vec2(.020,.016)),min(min(el(p-vec2(-.017,.014),vec2(.008,.012)),el(p-vec2(.017,.014),vec2(.008,.012))),min(el(p-vec2(-.007,.027),vec2(.008,.013)),el(p-vec2(.007,.027),vec2(.008,.013))))); d*=2.2; } else if(vb.x>.5) d=length(p)-.016; else { float a=el(p-vec2(0.,-.088),vec2(.041,.050)),b=el(p-vec2(-.006,.052),vec2(.054,.086)),c=el(p-vec2(.004,-.02),vec2(.040,.08)); d=min(min(a,b),c); }
          float in_=smoothstep(.016,-.012,d); float rim=exp(-pow((d-.022)/.013,2.)); float push=vb.x>.5?1.:1.+.5*smoothstep(-.05,-.16,p.y); float h=-.046*in_*(1.+n.y*.5)+.017*rim*push*(1.+n.x*1.6); if(vb.x>2.5) h*=.62*exp(-pow(p.y/.040,2.)); else if(vb.x>1.5) h*=.5; gl_FragColor=vec4(h*vb.y,0.,0.,1.); }` });
    this.pmesh = new THREE.Mesh(g, this.pm); this.pmesh.frustumCulled = false; this.ps = new THREE.Scene(); this.ps.add(this.pmesh); this.pc = new THREE.Camera();
    this.prints = []; this.k = 0; this.dirty = true; this.last = -9;
  }
  addPrint(x, z, yaw, kind, side, t) { const p = { x, z, yaw, kind, side, t, s: Math.random() * 9 }; if (this.prints.length < PRINTS) this.prints.push(p); else { this.prints[this.k] = p; this.k = (this.k + 1) % PRINTS; } this.dirty = true; }
  update(r, cx, cz, t, wind, center) {
    for (const l of this.levels) { const s = l.c * 2; l.u.set(Math.round(cx / s) * s, Math.round(cz / s) * s, l.c); }
    if (this.dirty || t - this.last > 0.7) { this.dirty = false; this.last = t; const life = 520 - 400 * wind, C = sandU.uPc.value, tx = C.z / this.R; C.x = Math.round(center.x / tx) * tx; C.y = Math.round(center.z / tx) * tx; let n = 0;
      for (const p of this.prints) { const f = 1 - (t - p.t) / life; if (f <= 0 || Math.abs(p.x - C.x) > 21 || Math.abs(p.z - C.y) > 21) continue; this.a.setXYZW(n, p.x, p.z, p.yaw, 0); this.b.setXYZW(n, p.kind, Math.min(1, f * 1.25), p.s, p.side); n++; }
      this.pmesh.geometry.instanceCount = n; this.a.needsUpdate = this.b.needsUpdate = true; const col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(this.prt); r.clear(); if (n) r.render(this.ps, this.pc); r.setRenderTarget(null); r.setClearColor(col, al); }
  }
}
