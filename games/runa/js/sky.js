// Physically based sky: single scattering (Rayleigh, dust Mie, ozone) plus a multiple-scattering term,
// integrated on the CPU into a small HDR sky map. The same map lights the scene (spherical harmonics) and tints the haze.
import * as THREE from 'three';
const RG = 6360, RT = 6440, HR = 8, HM = 1.3;
const BR = [5.8e-3, 13.5e-3, 33.1e-3], OZ = [0.65e-3, 1.88e-3, 0.085e-3];
const BMs = [3.6e-3, 3.6e-3, 3.7e-3], BMe = [4.0e-3, 4.0e-3, 4.1e-3]; // clean, cold air
const G = 0.76, E0 = [20, 19.4, 18.4];
const dist = (r, mu, R) => { const d = r * r * (mu * mu - 1) + R * R; return -r * mu + Math.sqrt(Math.max(0, d)); };
const oz = h => Math.max(0, 1 - Math.abs(h - 25) / 15);
function depth(h, mu, out) { // optical depth to space
  const r = RG + h, L = dist(r, mu, RT), n = 14; let a = 0, b = 0, c = 0, p = 0;
  for (let i = 1; i <= n; i++) { const t = L * (i / n) ** 2, m = (t + p) / 2, d = t - p; p = t;
    const hh = Math.max(0, Math.sqrt(r * r + m * m + 2 * r * mu * m) - RG);
    a += Math.exp(-hh / HR) * d; b += Math.exp(-hh / HM) * d; c += oz(hh) * d; }
  const s = 1; for (let k = 0; k < 3; k++) out[k] = Math.exp(-(BR[k] * a + BMe[k] * b + OZ[k] * c) * s); return out;
}
const TW = 96, TH = 24, LUT = new Float32Array(TW * TH * 3);
{ const o = [0, 0, 0]; for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
  const u = i / (TW - 1) * 2 - 1, mu = Math.sign(u) * u * u, h = 60 * (j / (TH - 1)) ** 2, hor = -Math.sqrt(1 - (RG / (RG + h)) ** 2);
  depth(h, mu, o); const vis = THREE.MathUtils.smoothstep(mu, hor - 0.012, hor + 0.004);
  for (let k = 0; k < 3; k++) LUT[(j * TW + i) * 3 + k] = o[k] * vis; } }
export function trans(h, mu, o) {
  const x = (Math.sign(mu) * Math.sqrt(Math.abs(mu)) + 1) / 2 * (TW - 1), y = Math.sqrt(Math.min(1, Math.max(0, h) / 60)) * (TH - 1);
  const i = Math.min(TW - 2, x | 0), j = Math.min(TH - 2, y | 0), f = x - i, g = y - j, a = (j * TW + i) * 3, b = a + TW * 3;
  for (let k = 0; k < 3; k++) o[k] = (LUT[a + k] * (1 - f) + LUT[a + 3 + k] * f) * (1 - g) + (LUT[b + k] * (1 - f) + LUT[b + 3 + k] * f) * g;
  return o;
}
const ts = [0, 0, 0];
function scatter(el, caz, sunEl, out) {
  const mu = Math.sin(el), ce = Math.cos(el), ms = Math.sin(sunEl), cs = Math.cos(sunEl), nu = ce * cs * caz + mu * ms;
  const r0 = RG + 0.05, L = Math.min(dist(r0, mu, RT), 900), n = 18;
  const pr = 0.0596831 * (1 + nu * nu), g2 = G * G, pm = 0.1193662 * (1 - g2) * (1 + nu * nu) / ((2 + g2) * Math.pow(1 + g2 - 2 * G * nu, 1.5));
  let oR = 0, oM = 0, oO = 0, p = 0; out[0] = out[1] = out[2] = 0;
  for (let i = 1; i <= n; i++) {
    const t = L * (i / n) ** 2, m = (t + p) / 2, d = t - p; p = t;
    const r = Math.sqrt(r0 * r0 + m * m + 2 * r0 * mu * m), h = Math.max(0, r - RG), dR = Math.exp(-h / HR) * d, dM = Math.exp(-h / HM) * d;
    oR += dR; oM += dM; oO += oz(h) * d;
    trans(h, (r0 * ms + m * nu) / r, ts);
    const tw = Math.exp(-Math.pow(Math.max(0, 0.10 - ms) * 8.5, 1.5)) * 0.055; // multiple scattering, kept into twilight
    for (let k = 0; k < 3; k++) {
      const T = Math.exp(-(BR[k] * (oR - dR / 2) + BMe[k] * (oM - dM / 2) + OZ[k] * oO)), sR = BR[k] * dR, sM = BMs[k] * dM;
      out[k] += T * (ts[k] * (sR * pr + sM * pm) + tw * (sR + sM) * (0.55 + 0.45 * ts[k])) * E0[k];
    }
  }
  return out;
}
const W = 64, HH = 64, HOR = 14; // rows below HOR are the haze under the horizon
export const skyU = {
  uSky: { value: null }, uSunAz: { value: new THREE.Vector2(1, 0) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3() },
  uNight: { value: 0 }, uSunCol: { value: new THREE.Vector3() }, uHaze: { value: 1 / 7500 }, uTime: { value: 0 }, uMilky: { value: null }, uSid: { value: new THREE.Matrix3() }, uAur: { value: 0 }, uCloud: { value: .35 }, uLit: { value: new THREE.Vector3() }, uGrn: { value: null },
};
export const skyGLSL = /* glsl */`
uniform sampler2D uSky; uniform vec2 uSunAz; uniform float uHaze;
vec3 skyCol(vec3 d){ float e=asin(clamp(d.y,-1.,1.))/1.5707963; float v=e>=0.?(${HOR}.5+sqrt(e)*${HH - 1 - HOR}.)/${HH}.:(${HOR}.5-min(1.,-e*6.)*${HOR}.)/${HH}.;
  vec2 h=normalize(d.xz+1e-6); float a=acos(clamp(dot(h,uSunAz),-1.,1.))/3.14159265; return texture2D(uSky,vec2((sqrt(a)*${W - 1}.+.5)/${W}.,v)).rgb; }
vec3 aerial(vec3 c,vec3 wp,vec3 cam){ vec3 v=wp-cam; float d=length(v); vec3 dir=v/d; float k=1.-exp(-d*uHaze*exp(-max(0.,(wp.y+cam.y)*.5-30.)*.0022));
  return mix(c,skyCol(normalize(vec3(dir.x,max(dir.y,.0)*.6+.012,dir.z))),k); }
`;
export class Sky {
  constructor(scene, milky) {
    this.data = [new Uint16Array(W * HH * 4), null]; this.f = new Float32Array(W * HH * 3);
    const t = this.tex = new THREE.DataTexture(this.data[0], W, HH, THREE.RGBAFormat, THREE.HalfFloatType);
    t.magFilter = t.minFilter = THREE.LinearFilter; skyU.uSky.value = t; skyU.uMilky.value = milky;
    this.sun = new THREE.Vector3(); this.moon = new THREE.Vector3(); this.key = new THREE.Vector3(); this.keyCol = new THREE.Color();
    this.probe = new THREE.LightProbe(); scene.add(this.probe); this.row = 0; this.avg = 1;
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: /* glsl */`varying vec3 vD; uniform vec3 uSunDir,uMoonDir,uSunCol; uniform float uNight,uTime,uAur,uCloud; uniform vec3 uLit; uniform sampler2D uMilky,uGrn; uniform mat3 uSid; ${skyGLSL}
      float h1(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
      vec3 stars(vec3 d,float sc,float thr){ vec3 a=abs(d); vec3 q; vec2 uv; float f; if(a.x>a.y&&a.x>a.z){uv=d.yz/d.x;f=d.x>0.?1.:2.;}else if(a.y>a.z){uv=d.xz/d.y;f=d.y>0.?3.:4.;}else{uv=d.xy/d.z;f=d.z>0.?5.:6.;}
        uv*=sc; vec2 c=floor(uv); float r=h1(vec3(c,f)); if(r<thr) return vec3(0.);
        vec2 o=vec2(h1(vec3(c,f+9.)),h1(vec3(c,f+17.)))*.7+.15; float e=length((uv-c-o)); float w=max(fwidth(uv.x),fwidth(uv.y)); 
        float m=pow((r-thr)/(1.-thr),11.)*6.+.10; float tw=1.+.35*sin(uTime*(3.+5.*o.x)+r*900.)*(1.-smoothstep(.1,.6,vD.y));
        float t=h1(vec3(c,f+31.)); vec3 k=mix(vec3(1.,.80,.60),vec3(.72,.84,1.),t); return k*m*tw*exp(-e*e/(w*w*.5)); }
      float n2(vec2 p){ return texture2D(uGrn,p).z; }
      vec3 aurora(vec3 d){ if(d.y<.03) return vec3(0.); vec3 s=vec3(0.); for(int i=0;i<22;i++){ float h=1.+float(i)*.055; vec2 p=d.xz/(d.y+.06)*h; float w=p.y*.16+.32*sin(p.x*.42+uTime*.045)+.16*sin(p.x*1.1-uTime*.07); float b=exp(-pow((fract(w*.55+.5)-.5)*9.,2.)); float r=n2(vec2(p.x*.055+uTime*.0016,w*.03))*n2(vec2(p.x*.19-uTime*.004,.31)); float f=float(i)/22.; s+=b*r*r*exp(-f*3.2)*mix(vec3(.12,1.,.42),vec3(.42,.16,.85),smoothstep(.15,.9,f)); }
        return s*smoothstep(.03,.22,d.y)*(1.-.5*smoothstep(.75,1.,d.y))*.42; }
      void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d); float up=smoothstep(-.02,.22,d.y);
        float mu=dot(d,uSunDir); float r=acos(clamp(mu,-1.,1.)); c+=uSunCol*(smoothstep(.0062,.0050,r)*260.+exp(-r*42.)*.55)*smoothstep(-.012,.004,d.y);
        if(uNight>.001){ vec3 g=uSid*d; float la=asin(clamp(g.y,-1.,1.)),lo=atan(g.z,g.x); vec2 uv=vec2(lo/6.2831853+.5,.5-la/1.5707963);
          vec3 mw=abs(la)<.7853?textureLod(uMilky,uv,0.).rgb:vec3(0.); mw=mw*mw;
          vec3 s=stars(g,170.,.985)+stars(g.zxy,330.,.975)*.42+stars(g.yzx,48.,.988)*1.7;
          c+=uNight*up*(mw*.034+s*.10);
          float mr=acos(clamp(dot(d,uMoonDir),-1.,1.)); c+=uNight*(smoothstep(.0052,.0046,mr)*vec3(1.5,1.45,1.3)+exp(-mr*16.)*vec3(.010,.012,.016)); }
        if(uAur>.01) c+=aurora(d)*uAur;
        if(uCloud>.01&&d.y>.0){ vec2 p=d.xz/(d.y+.16)*.042+vec2(uTime*.00035,0.); float k=n2(p)*.55+n2(p*2.7+.3+vec2(uTime*.0006,0.))*.28+n2(p*7.1+.6)*.17; float q=smoothstep(.62-uCloud*.44,.80-uCloud*.36,k)*smoothstep(.0,.10,d.y); q=mix(q,smoothstep(.0,.05,d.y),smoothstep(.75,1.1,uCloud)); float k2=n2(p+uSunDir.xz*.006)*.55+n2((p+uSunDir.xz*.006)*2.7+.3)*.45; float li=clamp(.55+(k-k2)*3.,.15,1.4); vec3 cc=uLit*(mix(.10*li,.045,smoothstep(.6,1.1,uCloud))+.30*(1.-.8*smoothstep(.6,1.1,uCloud))*pow(max(0.,mu),8.)*(1.-q*.6))+skyCol(normalize(vec3(d.x,.5,d.z)))*(.95-.35*q); c=mix(c,cc,q*min(1.,.45+uCloud*.6)); }
        gl_FragColor=vec4(c,9000.); }` });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
  }
  setHour(t) {
    const ha = (t - 12) * Math.PI / 12, dec = -0.13, lat = 1.04; // east +x, north -z, a Norwegian fjord in late autumn
    const y = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha), x = -Math.cos(dec) * Math.sin(ha), nn = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(ha);
    this.sun.set(x, y, -nn).normalize(); this.el = Math.asin(this.sun.y);
    const mh = ha + Math.PI * 0.80; this.moon.set(-Math.sin(mh) * 0.95, Math.max(0.30, Math.cos(mh) * 0.75), 0.42).normalize();
    this.az = new THREE.Vector2(this.sun.x, this.sun.z).normalize();
    const T = [0, 0, 0]; trans(0.03, this.sun.y, T);
    const ss = THREE.MathUtils.smoothstep(this.el, -0.022, 0.012), ns = THREE.MathUtils.smoothstep(-this.el, 0.07, 0.20);
    this.night = ns; skyU.uNight.value = THREE.MathUtils.smoothstep(-this.el, 0.08, 0.26);
    skyU.uSunCol.value.set(E0[0] * T[0], E0[1] * T[1], E0[2] * T[2]);
    if (this.el > -0.045) { this.key.copy(this.sun); this.keyCol.setRGB(E0[0] * T[0] * ss, E0[1] * T[1] * ss, E0[2] * T[2] * ss); this.key.y = Math.max(this.key.y, 0.012); this.key.normalize(); }
    else { this.key.copy(this.moon); this.keyCol.setRGB(0.070 * ns, 0.092 * ns, 0.135 * ns); }
    skyU.uSunDir.value.copy(this.sun); skyU.uMoonDir.value.copy(this.moon);
    // the galaxy turns about the celestial pole; its bright core stands over the way ahead near 23:00
    const pole = new THREE.Vector3(0, Math.sin(lat), -Math.cos(lat)), C = new THREE.Vector3(0.30, 0.46, -0.84).normalize(), n = new THREE.Vector3(0.80, 0.42, 0.42); n.addScaledVector(C, -n.dot(C)).normalize();
    const back = new THREE.Matrix4().makeRotationAxis(pole, ((t - 23) / 24) * Math.PI * 2), B = new THREE.Matrix4().makeBasis(C, n, new THREE.Vector3().crossVectors(C, n)).transpose(); skyU.uSid.value.setFromMatrix4(B.multiply(back));
  }
  update(rows = 8) {
    if (this.row === 0) { this.e0 = this.el; this.a0 = this.az.clone(); }
    const o = [0, 0, 0], nt = 0.0045 + 0.0;
    for (let c = 0; c < rows && this.row < HH; c++, this.row++) {
      const j = this.row, v = (j - HOR) / (HH - 1 - HOR), el = j >= HOR ? v * v * Math.PI / 2 : 0;
      const dim = j >= HOR ? 1 : 1 - 0.35 * (HOR - j) / HOR;
      for (let i = 0; i < W; i++) { const a = (i / (W - 1)) ** 2 * Math.PI; scatter(Math.max(el, 0.004), Math.cos(a), this.e0, o);
        const q = (j * W + i) * 3, g = 1 + 1.6 * Math.exp(-el * 5); // faint airglow and moonlit haze
        this.f[q] = (o[0] + nt * 0.42 * g) * dim; this.f[q + 1] = (o[1] + nt * 0.62 * g) * dim; this.f[q + 2] = (o[2] + nt * 1.05 * g) * dim; }
    }
    if (this.row < HH) return false;
    this.row = 0; const d = this.data[0], hf = THREE.DataUtils.toHalfFloat;
    for (let i = 0; i < W * HH; i++) { d[i * 4] = hf(this.f[i * 3]); d[i * 4 + 1] = hf(this.f[i * 3 + 1]); d[i * 4 + 2] = hf(this.f[i * 3 + 2]); d[i * 4 + 3] = 15360; }
    this.tex.needsUpdate = true; skyU.uSunAz.value.copy(this.a0); this.sh(); return true;
  }
  full() { this.row = 0; while (!this.update(64)); }
  sh() { // project sky + sunlit sand onto 2nd-order SH: image-based ambient light
    const c = this.probe.sh.coefficients; c.forEach(v => v.set(0, 0, 0)); const b = new Array(9), d = new THREE.Vector3(), L = new THREE.Vector3(), sky = new THREE.Vector3(); let n = 0;
    const pass = (lower, bounce) => { const ne = 10, na = 16; for (let i = 0; i < ne; i++) for (let k = 0; k < na; k++) {
      const y = (i + 0.5) / ne, r = Math.sqrt(1 - y * y), a = (k + 0.5) / na * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      d.set(x, lower ? -y : y, z);
      if (lower) L.copy(bounce); else { const dz = Math.acos(THREE.MathUtils.clamp((x * this.a0.x + z * this.a0.y) / r, -1, 1)) / Math.PI;
        const u = Math.round(Math.sqrt(dz) * (W - 1)), v = Math.round(HOR + Math.sqrt(Math.asin(y) / (Math.PI / 2)) * (HH - 1 - HOR)), q = (v * W + u) * 3; L.set(this.f[q], this.f[q + 1], this.f[q + 2]); sky.addScaledVector(L, y); n++; }
      THREE.SphericalHarmonics3.getBasisAt(d, b); for (let m = 0; m < 9; m++) c[m].addScaledVector(L, b[m] * 4 * Math.PI / 320); } };
    pass(false); const E = sky.multiplyScalar(2 * Math.PI / n), s = Math.max(0, this.key.y);
    const k = this.keyCol, B = new THREE.Vector3((E.x + k.r * s) * 0.70 / Math.PI, (E.y + k.g * s) * 0.73 / Math.PI, (E.z + k.b * s) * 0.78 / Math.PI).multiplyScalar(0.62); pass(true, B); for (const q of c) { const l = (q.x + q.y + q.z) / 3; q.x = q.x * .62 + l * .38; q.y = q.y * .62 + l * .38; q.z = q.z * .62 + l * .38; } this.probe.intensity = 1.28 + .80 * THREE.MathUtils.smoothstep(this.el, .2, 1.0);
    const lum = (r, g, bb) => 0.25 * r + 0.65 * g + 0.10 * bb;
    this.avg = (lum(E.x, E.y, E.z) + lum(k.r, k.g, k.b) * (0.25 + 0.75 * s) * 0.8) * 0.52 / Math.PI;
  }
}
