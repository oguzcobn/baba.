import * as THREE from 'three';
import { patch, fieldU } from './mats.js';
import { height } from './field.js';
export const sandU = { uRip: { value: null }, uGrain: { value: null }, uPrint: { value: null }, uPc: { value: new THREE.Vector3(0, 0, 40) }, uWind: { value: 0.4 }, uDrift: { value: 0 } };
const PRINTS = 1000;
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
          vec2 P=vWP.xz; float dist=length(vWP-cameraPosition); vec4 D=duneS(P); float sl=length(D.xy); float slip=smoothstep(.50,.60,sl);
          vec4 lo=texture2D(uGrain,P*.0041), mid=texture2D(uGrain,R2(.7)*P*.037), big=texture2D(uGrain,R2(1.9)*P*.00063);
          float br=smoothstep(.40,.60,lo.z);
          vec2 wp_=P+(mid.xy-.5)*.16+(lo.xy-.5)*1.1; 
          vec3 r1=nm(texture2D(uRip,R2(.10)*wp_/2.05)), r2=nm(texture2D(uRip,R2(-.21)*wp_/2.63+.37)); vec3 rp=mix(r1,r2,br);
          vec3 rb=nm(texture2D(uRip,R2(.03)*wp_/10.5));
          float ra=(1.-slip)*(.35+.65*smoothstep(.30,.62,mid.z*.5+big.z*.5))*(1.-.75*D.w);
          vec3 g1=nm(texture2D(uGrain,P*2.9)), g2=nm(texture2D(uGrain,R2(.5)*P*.43));
          vec2 pu=(P-uPc.xy)/uPc.z+.5; float pr=0.; vec2 pg=vec2(0.);
          if(max(abs(pu.x-.5),abs(pu.y-.5))<.495){ float t=1./float(textureSize(uPrint,0).x),w=uPc.z*t; pr=texture2D(uPrint,pu).r; pg=vec2(texture2D(uPrint,pu+vec2(t,0.)).r-texture2D(uPrint,pu-vec2(t,0.)).r,texture2D(uPrint,pu+vec2(0.,t)).r-texture2D(uPrint,pu-vec2(0.,t)).r)/(2.*w); }
          float pm=clamp(abs(pr)*60.,0.,1.); ra*=1.-pm*.85;
          vec2 av=vec2(-(D.y)*.35,D.x*.35); 
          vec2 streak=nm(texture2D(uGrain,vec2(dot(P,normalize(vec2(-D.y,D.x)+1e-5))*.21,dot(P,normalize(D.xy+1e-5))*.017))).xy*slip;
          vec2 sG=D.xy+rp.xy*.36*ra+rb.xy*.10*ra+g1.xy*.17+g2.xy*.10+pg+streak.x*.10*normalize(vec2(-D.y,D.x)+1e-5);
          vec3 sN=normalize(vec3(-sG.x,1.,-sG.y));
          vec3 cA=vec3(.500,.300,.150), cB=vec3(.585,.390,.215), cC=vec3(.400,.215,.105);
          vec3 alb=mix(cA,cB,smoothstep(.25,.75,lo.z*.45+mid.z*.25+big.z*.30)); alb=mix(alb,cC,smoothstep(.52,.80,big.z)*.42);
          alb=mix(alb,cB*1.05,slip*.45); alb=mix(alb,cC*.95,(1.-rp.z)*ra*.30); alb=mix(alb,cB*1.12,rp.z*ra*.20);
          alb*=.90+.20*g1.z*(.6+.4*g2.z)+.03; alb*=1.-clamp(-pr*9.,0.,.34);
          // saltation: thin sheets of sand snaking downwind close to the ground
          vec2 q=vec2(P.x*.10-uDrift*.62,P.y*.55+sin(P.x*.21-uDrift*.8+lo.x*9.)*.42); float sn=texture2D(uGrain,q*.085).z*texture2D(uGrain,q*.19+vec2(-uDrift*.02,.3)).z;
          float salt=smoothstep(.30,.48,sn)*smoothstep(.25,1.,uWind)*(1.-slip)*(.35+.65*D.w+.3*smoothstep(.0,.3,-D.x))*smoothstep(3.,14.,dist);
          diffuseColor.rgb=mix(alb,cB*1.22,salt*.42); sN=normalize(mix(sN,vec3(-D.x,1.,-D.y),salt*.5));`,
        fNormal: `normal=normalize((viewMatrix*vec4(sN,0.)).xyz);`,
        fLight: /* glsl */`vec3 V_=normalize(cameraPosition-vWP), Ls=normalize((vec4(directionalLights[0].direction,0.)*viewMatrix).xyz);
          float hv=pow(1.-max(0.,dot(sN,V_)),3.); reflectedLight.directDiffuse*=1.+.35*hv; float cav=mix(1.,.78+.30*rp.z,ra); reflectedLight.indirectDiffuse*=cav*(1.-clamp(-pr*14.,0.,.45));
          float gl=0.; float fd=1.-smoothstep(4.,16.,dist); if(fd>0.) gl=spark(P*420.,V_,Ls)*fd+spark(P*190.+7.,V_,Ls)*(1.-smoothstep(9.,30.,dist))*.8;
          reflectedLight.directSpecular+=directionalLights[0].color*gl*.42*ds_*max(0.,dot(sN,Ls));` });
      const mesh = new THREE.Mesh(l ? ring : full, m); mesh.frustumCulled = false; mesh.receiveShadow = l < 4; mesh.renderOrder = l; scene.add(mesh);
      this.levels.push({ mesh, u: u.uO.value, c: base * 2 ** l });
    }
    const R = mobile ? 1024 : 2048;
    this.prt = new THREE.WebGLRenderTarget(R, R, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false }); sandU.uPrint.value = this.prt.texture; this.R = R;
    const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(2, 2).index; g.setAttribute('position', new THREE.PlaneGeometry(2, 2).attributes.position);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS * 4), 4); g.setAttribute('a', this.a); g.setAttribute('b', this.b); g.instanceCount = 0;
    this.pm = new THREE.ShaderMaterial({ transparent: true, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uPc: sandU.uPc, uGrain: sandU.uGrain },
      vertexShader: `attribute vec4 a,b; uniform vec3 uPc; varying vec2 q; varying vec4 vb; void main(){ q=position.xy*vec2(.14,.24); if(b.x>.5) q=position.xy*(b.x>3.5?.15:.07);  vec2 f=vec2(sin(a.z),cos(a.z)),r=vec2(f.y,-f.x); vec2 w=a.xy+r*q.x+f*q.y; vb=b; gl_Position=vec4((w-uPc.xy)/uPc.z*2.,0.,1.); }`,
      fragmentShader: `varying vec2 q; varying vec4 vb; uniform sampler2D uGrain; float el(vec2 p,vec2 r){ float k=length(p/r); return (k-1.)*min(r.x,r.y); }
        void main(){ vec2 n=(texture2D(uGrain,q*1.7+vb.zz).xy-.5); vec2 p=q+n*.012; p.x*=vb.w; float d; if(vb.x>3.5) d=min(el(p-vec2(-.034,.008),vec2(.050,.078)),el(p-vec2(.034,.008),vec2(.050,.078))); else if(vb.x>2.5) d=max(abs(p.x)-.022,-1.); else if(vb.x>1.5) { d=min(el(p-vec2(0.,-.012),vec2(.020,.016)),min(min(el(p-vec2(-.017,.014),vec2(.008,.012)),el(p-vec2(.017,.014),vec2(.008,.012))),min(el(p-vec2(-.007,.027),vec2(.008,.013)),el(p-vec2(.007,.027),vec2(.008,.013))))); d*=2.2; } else if(vb.x>.5) d=length(p)-.016; else { float a=el(p-vec2(0.,-.088),vec2(.036,.046)),b=el(p-vec2(-.006,.052),vec2(.050,.082)),c=el(p-vec2(.004,-.02),vec2(.030,.07)); d=min(min(a,b),c); }
          float in_=smoothstep(.016,-.012,d); float rim=exp(-pow((d-.022)/.013,2.)); float push=vb.x>.5?1.:1.+.5*smoothstep(-.05,-.16,p.y); float h=-.027*in_*(1.+n.y*.5)+.0105*rim*push*(1.+n.x*1.6); if(vb.x>3.5) h*=.9; else if(vb.x>2.5) h*=.62*exp(-pow(p.y/.040,2.)); else if(vb.x>1.5) h*=.5; gl_FragColor=vec4(h*vb.y,0.,0.,1.); }` });
    this.pmesh = new THREE.Mesh(g, this.pm); this.pmesh.frustumCulled = false; this.ps = new THREE.Scene(); this.ps.add(this.pmesh); this.pc = new THREE.Camera();
    this.prints = []; this.k = 0; this.dirty = true; this.last = -9;
  }
  addPrint(x, z, yaw, kind, side, t) { const p = { x, z, yaw, kind, side, t, s: Math.random() * 9 }; if (this.prints.length < PRINTS) this.prints.push(p); else { this.prints[this.k] = p; this.k = (this.k + 1) % PRINTS; } this.dirty = true; }
  update(r, cx, cz, t, wind, center) {
    for (const l of this.levels) { const s = l.c * 2; l.u.set(Math.round(cx / s) * s, Math.round(cz / s) * s, l.c); }
    if (this.dirty || t - this.last > 0.7) { this.dirty = false; this.last = t; const life = 420 - 330 * wind, C = sandU.uPc.value, tx = C.z / this.R; C.x = Math.round(center.x / tx) * tx; C.y = Math.round(center.z / tx) * tx; let n = 0;
      for (const p of this.prints) { const f = 1 - (t - p.t) / life; if (f <= 0 || Math.abs(p.x - C.x) > 21 || Math.abs(p.z - C.y) > 21) continue; this.a.setXYZW(n, p.x, p.z, p.yaw, 0); this.b.setXYZW(n, p.kind, Math.min(1, f * 1.25), p.s, p.side); n++; }
      this.pmesh.geometry.instanceCount = n; this.a.needsUpdate = this.b.needsUpdate = true; const col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(this.prt); r.clear(); if (n) r.render(this.ps, this.pc); r.setRenderTarget(null); r.setClearColor(col, al); }
  }
}
