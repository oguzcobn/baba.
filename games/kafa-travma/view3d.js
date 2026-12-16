// Kafa Travması Simülatörü — 3D anatomik görünüm
// Anatomi verisi: BodyParts3D, © The Database Center for Life Science, CC BY 4.0.
import * as THREE from '../../js/vendor/three.module.min.js';
import { OrbitControls } from '../../js/vendor/OrbitControls.js';

const COL = { skull: 0xeadcc0, face: 0xe2d3b4, teeth: 0xf6f2e6, spine: 0xd9cfb9, cortex: 0xdcaaa1, white: 0xf1e7df, deep: 0xc8968f, csf: 0x5fb2d8, stem: 0xdcb7ab, cerebellum: 0xc98c86, dura: 0xead0c6 };
const CAP = { skull: 0xf6e9cc, face: 0xf3e6c8, teeth: 0xfbf8ee, spine: 0xeee3cb, cortex: 0xb79c9b, white: 0xf4ece6, deep: 0xb88d88, csf: 0x7cc3e0, stem: 0xe5cfc7, cerebellum: 0xb47c78, dura: 0xead0c6 };
const BRAIN = new Set(['cortex', 'white', 'deep', 'csf', 'stem', 'cerebellum', 'dura']);
const BONE = new Set(['skull', 'face']);
const DIRS = { side: [1, 0, 0], front: [0, 0, 1], back: [0, 0, -1], top: [0, 1, 0] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = (d, s) => Math.exp(-(d * d) / (2 * s * s));

const SHADER_HEAD = `
uniform vec3 uU; uniform vec3 uIP; uniform vec3 uT1; uniform vec3 uT2;
uniform float uRmax; uniform float uPc; uniform float uMode; uniform float uStress; uniform float uCrackOn; uniform sampler2D uCrack;
varying vec3 vP; varying float vD;
vec3 divCol(float t){ t=clamp(t,-1.,1.); vec3 W=vec3(.87); return t<0.? mix(W,vec3(.23,.3,.75),-t): mix(W,vec3(.71,.02,.15),t); }
vec3 inferno(float t){ t=clamp(t,0.,1.); return mix(mix(vec3(.02,0.,.06),vec3(.62,.16,.4),smoothstep(0.,.45,t)), vec3(.99,.93,.55), smoothstep(.45,1.,t)); }
`;

export async function create(host, opts) {
  const { onReady } = opts || {};
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;border-radius:8px';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1017);
  scene.fog = new THREE.Fog(0x0a1017, 900, 2200);
  const camera = new THREE.PerspectiveCamera(32, 4 / 3, 5, 4000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 160; controls.maxDistance = 1200;

  scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x3a2a22, 0.75));
  const key = new THREE.DirectionalLight(0xfff3e6, 2.1); key.position.set(-300, 420, 520); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb8ff, 1.2); rim.position.set(380, 200, -480); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe2d0, 0.5); fill.position.set(400, -200, 300); scene.add(fill);
  // zemin gölgesi yerine yumuşak disk
  const floorGlow = new THREE.Mesh(new THREE.CircleGeometry(260, 48), new THREE.MeshBasicMaterial({ color: 0x15202c, transparent: true, opacity: 0.8 }));
  floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.y = -230; scene.add(floorGlow);

  /* ---------- veri ---------- */
  const [meta, buf] = await Promise.all([fetch('head3d.json?v=1').then(r => r.json()), fetch('head3d.bin?v=1').then(r => r.arrayBuffer())]);
  const P16 = new Int16Array(buf, meta.posOff, meta.vertices * 3);
  const N8 = new Int8Array(buf, meta.nrmOff, meta.vertices * 3);
  const I16 = new Uint16Array(buf, meta.idxOff, meta.indices);
  const headRoot = new THREE.Group(), brainG = new THREE.Group(), boneG = new THREE.Group();
  headRoot.add(boneG, brainG); scene.add(headRoot);
  const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const uniforms = {
    uU: { value: new THREE.Vector3(1, 0, 0) }, uIP: { value: new THREE.Vector3() }, uT1: { value: new THREE.Vector3() }, uT2: { value: new THREE.Vector3() },
    uRmax: { value: 70 }, uPc: { value: 0 }, uMode: { value: 0 }, uStress: { value: 0 }, uCrackOn: { value: 0 }, uCrack: { value: null }
  };
  const crackCanvas = document.createElement('canvas'); crackCanvas.width = crackCanvas.height = 512;
  const crackTex = new THREE.CanvasTexture(crackCanvas); uniforms.uCrack.value = crackTex;

  function patch(mat, kind) {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = 'attribute float aD;\nvarying vec3 vP; varying float vD;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vD = aD;');
      let frag = SHADER_HEAD + sh.fragmentShader;
      if (kind === 'brain') {
        frag = frag.replace('#include <color_fragment>', `#include <color_fragment>
          if (uMode > .5 && uMode < 1.5) { float s = dot(vP, uU) / uRmax; diffuseColor.rgb = mix(diffuseColor.rgb, divCol(uPc * s / 160.), .88); }
          if (uMode > 1.5) { diffuseColor.rgb = mix(diffuseColor.rgb, inferno(vD / 3.), clamp(vD / .4, 0., .9)); }`);
      } else if (kind === 'bone') {
        frag = frag.replace('#include <color_fragment>', `#include <color_fragment>
          vec3 d = vP - uIP; float al = dot(d, uU);
          float pr = length(d - uU * al);
          if (uStress > .02 && al > -16.) { float h = exp(-pr*pr/(2.*pow(16.+34.*min(uStress,1.5),2.))) * min(uStress,1.2); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(1.,.7,.2), vec3(1.,.15,.08), clamp(h,0.,1.)), clamp(h*.85,0.,.85)); }
          if (uCrackOn > .5 && al > -18.) { vec2 uv = vec2(dot(d, uT1), dot(d, uT2)) / 170. + .5; float c = texture2D(uCrack, uv).a; diffuseColor.rgb *= 1. - c * .9; }`);
      }
      sh.fragmentShader = frag;
    };
    mat.customProgramCacheKey = () => kind;
  }
  const mats = {}, capMats = {};
  for (const g of Object.keys(COL)) {
    const transparentish = g === 'csf' || g === 'dura';
    const m = new THREE.MeshPhysicalMaterial({
      color: COL[g], roughness: BRAIN.has(g) ? 0.42 : 0.62, clearcoat: BRAIN.has(g) ? 0.45 : 0.12, clearcoatRoughness: 0.4,
      sheen: BRAIN.has(g) ? 0.3 : 0, sheenColor: new THREE.Color(0xffd6cc), transparent: transparentish, opacity: g === 'csf' ? 0.72 : g === 'dura' ? 0.42 : 1,
      side: g === 'dura' ? THREE.DoubleSide : THREE.FrontSide, clippingPlanes: [clip], depthWrite: !transparentish
    });
    patch(m, BRAIN.has(g) ? 'brain' : BONE.has(g) ? 'bone' : 'plain');
    mats[g] = m;
    capMats[g] = new THREE.MeshBasicMaterial({ color: CAP[g], side: THREE.BackSide, clippingPlanes: [clip] });
    if (BRAIN.has(g)) patch(capMats[g], 'brain');
  }
  const parts = [], rand = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  for (const p of meta.parts) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(p.vc * 3);
    for (let k = 0; k < p.vc * 3; k++) pos[k] = P16[p.v * 3 + k] * meta.scale;
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(N8.slice(p.v * 3, (p.v + p.vc) * 3), 3, true));
    geo.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(p.vc), 1));
    geo.setIndex(new THREE.BufferAttribute(I16.slice(p.i, p.i + p.ic), 1));
    geo.computeBoundingSphere();
    let mat = mats[p.g];
    if (p.g === 'cortex' || p.g === 'deep') { mat = mat.clone(); mat.color.offsetHSL((rand() - 0.5) * 0.02, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.04); patch(mat, 'brain'); }
    const mesh = new THREE.Mesh(geo, mat); mesh.userData = p; mesh.renderOrder = p.g === 'csf' ? 2 : p.g === 'dura' ? 3 : 0;
    const cap = new THREE.Mesh(geo, capMats[p.g]); cap.visible = p.g !== 'csf' && p.g !== 'dura';
    const grp = BRAIN.has(p.g) ? brainG : boneG; grp.add(mesh); grp.add(cap);
    parts.push({ mesh, cap, rest: pos.slice(), g: p.g });
  }
  const brainParts = parts.filter(p => BRAIN.has(p.g)), boneParts = parts.filter(p => BONE.has(p.g));

  /* ---------- çarpan cisimler ---------- */
  const tools = new THREE.Group(); scene.add(tools);
  const protG = new THREE.Group(); headRoot.add(protG);
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xc4ccd3, metalness: 0.35, roughness: 0.25, clearcoat: 0.6 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.7 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xd2a084, roughness: 0.6 });
  const glove = new THREE.MeshPhysicalMaterial({ color: 0xc0281e, roughness: 0.35, clearcoat: 0.6 });
  function concreteTex() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#717880'; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 2600; k++) { const v = 80 + Math.random() * 100 | 0; g.fillStyle = `rgba(${v},${v + 4},${v + 8},${0.3 + Math.random() * 0.5})`; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 0.5 + Math.random() * 2.5, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function buildTool(kind, glovedFist) {
    tools.clear();
    const g = new THREE.Group();
    if (kind === 'hammer') {
      const head = new THREE.Mesh(new THREE.BoxGeometry(30, 26, 26), steel); head.position.x = 15; g.add(head);
      const face = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 3, 32), steel); face.rotation.z = Math.PI / 2; face.position.x = 1.5; g.add(face);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 300, 20), wood); h.position.set(15, -160, 0); g.add(h);
    } else if (kind === 'wrench') {
      const head = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 9, 6), steel); head.rotation.x = Math.PI / 2; head.position.x = 12; g.add(head);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(220, 14, 7), steel); bar.position.x = 130; g.add(bar);
    } else if (kind === 'fist') {
      const r = glovedFist ? 48 : 34;
      const f = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), glovedFist ? glove : skin); f.scale.set(1, 0.85, 1.1); f.position.x = r; g.add(f);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(glovedFist ? 40 : 30, 34, 260, 24), glovedFist ? glove : skin); arm.rotation.z = Math.PI / 2; arm.position.x = r + 140; g.add(arm);
    } else if (kind === 'floor') {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(50, 520, 520), new THREE.MeshStandardMaterial({ map: concreteTex(), roughness: 0.95 })); slab.position.x = 30; g.add(slab);
    }
    tools.add(g);
    return g;
  }
  function buildProt(kind) {
    protG.clear();
    if (kind !== 'hardhat' && kind !== 'helmet') return;
    const hard = kind === 'hardhat';
    const shellMat = hard ? new THREE.MeshPhysicalMaterial({ color: 0xf2b324, roughness: 0.35, clearcoat: 0.8, clippingPlanes: [clip], side: THREE.DoubleSide })
                          : new THREE.MeshPhysicalMaterial({ color: 0x2f7fd0, roughness: 0.3, clearcoat: 0.9, clippingPlanes: [clip], side: THREE.DoubleSide });
    const R0 = hard ? 112 : 104;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(R0, 64, 32, 0, Math.PI * 2, 0, Math.PI * (hard ? 0.44 : 0.47)), shellMat);
    shell.scale.set(0.86, 0.82, 1.0); shell.position.set(0, hard ? -8 : -14, -8); protG.add(shell);
    if (hard) {
      const brim = new THREE.Mesh(new THREE.TorusGeometry(R0 * 0.95, 4, 8, 64), shellMat); brim.rotation.x = Math.PI / 2; brim.scale.set(0.9, 1.06, 1); brim.position.set(0, -8 + R0 * 0.82 * Math.cos(Math.PI * 0.44), -4); protG.add(brim);
      const strap = new THREE.MeshStandardMaterial({ color: 0x4b5661, roughness: 0.8, clippingPlanes: [clip] });
      for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.TorusGeometry(78, 2.2, 6, 48, Math.PI), strap); s.rotation.y = k * Math.PI / 4; s.position.y = 4; s.scale.set(0.95, 0.72, 1); protG.add(s); }
    } else {
      const eps = new THREE.Mesh(new THREE.SphereGeometry(R0 - 3, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.47), new THREE.MeshStandardMaterial({ color: 0xeef1f3, roughness: 0.95, side: THREE.BackSide, clippingPlanes: [clip] }));
      eps.scale.copy(shell.scale); eps.position.copy(shell.position); protG.add(eps);
    }
  }

  /* ---------- durum ---------- */
  const st = { u: new THREE.Vector3(1, 0, 0), ip: new THREE.Vector3(), Rs: 75, Rmax: 70, key: '', lastI: -1, section: true, boneOpacity: 1, toolGroup: null, extra: 0, autoRotate: false, crackKey: '' };
  const ray = new THREE.Raycaster();
  function configure(state, SCEN) {
    const key = state.scen + state.site + state.prot;
    if (key === st.key) return;
    st.key = key; st.lastI = -1; st.crackKey = '';
    const u = new THREE.Vector3(...DIRS[state.site]); st.u.copy(u);
    // darbe noktası: dıştan içe ışın
    headRoot.position.set(0, 0, 0); resetBones(); scene.updateMatrixWorld(true);
    ray.set(u.clone().multiplyScalar(600), u.clone().negate());
    const hit = ray.intersectObjects(boneParts.map(p => p.mesh), false)[0];
    st.ip.copy(hit ? hit.point : u.clone().multiplyScalar(75)); st.Rs = st.ip.dot(u);
    let rmax = 0; for (const p of brainParts) { if (p.g === 'csf' || p.g === 'dura') continue; const r = p.rest; for (let k = 0; k < r.length; k += 3) rmax = Math.max(rmax, r[k] * u.x + r[k + 1] * u.y + r[k + 2] * u.z); } st.Rmax = rmax;
    const t1 = Math.abs(u.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const t2 = new THREE.Vector3().crossVectors(u, t1).normalize(); t1.crossVectors(t2, u).normalize();
    uniforms.uU.value.copy(u); uniforms.uIP.value.copy(st.ip); uniforms.uT1.value.copy(t1); uniforms.uT2.value.copy(t2); uniforms.uRmax.value = rmax;
    // kesit düzlemi: koronal (yan/tepe) ya da sagital (ön/arka)
    if (state.site === 'front' || state.site === 'back') clip.set(new THREE.Vector3(-1, 0, 0), 0); else clip.set(new THREE.Vector3(0, 0, -1), 0);
    setSection(st.section);
    st.extra = state.prot === 'hardhat' ? 30 : state.prot === 'helmet' ? 22 : 0;
    st.toolGroup = buildTool(SCEN[state.scen].draw, state.prot === 'boxing');
    st.toolGroup.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), u);
    if (u.y > 0.5) st.toolGroup.rotateX(Math.PI / 2);
    buildProt(state.prot);
    // kamera
    const side = state.site === 'front' || state.site === 'back' ? new THREE.Vector3(1, 0.25, 0) : new THREE.Vector3(0, 0.25, 1);
    const fixed = !!SCEN[state.scen].fixed;
    const cam = u.clone().multiplyScalar(fixed ? -0.35 : 0.75).add(side).normalize().multiplyScalar(fixed ? 620 : 560);
    camera.position.copy(cam); controls.target.set(0, -10, 0); controls.update();
  }
  function setSection(on) {
    st.section = on;
    for (const m of [...Object.values(mats), ...Object.values(capMats)]) m.clippingPlanes = on ? [clip] : [];
    parts.forEach(p => { if (p.mesh.material !== mats[p.g]) p.mesh.material.clippingPlanes = on ? [clip] : []; p.cap.visible = on && p.g !== 'csf' && p.g !== 'dura'; });
    protG.traverse(o => { if (o.material) o.material.clippingPlanes = on ? [clip] : []; });
  }
  function resetBones() { for (const p of boneParts) { p.mesh.geometry.attributes.position.array.set(p.rest); p.mesh.geometry.attributes.position.needsUpdate = true; } }
  function drawCracks(R, fracAge) {
    const g = crackCanvas.getContext('2d'); g.clearRect(0, 0, 512, 512);
    if (R.fracture === 'none' || fracAge <= 0) { crackTex.needsUpdate = true; return; }
    const net = window.crackNetwork ? window.crackNetwork(R.fracture, 1234 + R.cfg.scen.length * 7) : [];
    const grow = clamp(fracAge / 2.2, 0, 1), s = 512 / 170;
    g.strokeStyle = 'rgba(0,0,0,1)'; g.lineCap = g.lineJoin = 'round';
    for (const c of net) {
      const f = clamp((grow - c.t0) / (1 - c.t0 + 1e-6), 0, 1); if (f <= 0) continue;
      const n = Math.max(2, Math.round(c.pts.length * f));
      g.lineWidth = c.w * 2.2; g.beginPath(); c.pts.slice(0, n).forEach((p, k) => k ? g.lineTo(256 + p[0] * s * 0.9, 256 + p[1] * s * 0.9) : g.moveTo(256 + p[0] * s * 0.9, 256 + p[1] * s * 0.9)); g.stroke();
    }
    if (R.fracture === 'depressed') { const rg = g.createRadialGradient(256, 256, 0, 256, 256, 60); rg.addColorStop(0, `rgba(0,0,0,${0.45 * grow})`); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, 512, 512); }
    crackTex.needsUpdate = true;
  }

  function update(R, i, state, mode, ctx) {
    configure(state, ctx.SCEN);
    const u = st.u, sdt = R.sdt, t = R.t[i];
    const xs = R.xsA[i] * 1000;
    headRoot.position.copy(u).multiplyScalar(-xs);
    // çarpan cisim konumu
    const along = st.Rs + st.extra - R.xiA[i] * 1000;
    st.toolGroup.position.copy(u).multiplyScalar(along);
    const Fn = R.F[i] / Math.min(R.thrLin, R.thrDep);
    const bend = clamp(R.F[i] / 1.5e6 * 1000, 0, 5);
    const fracNow = R.fracture !== 'none' && t >= R.fracT, fracAge = fracNow ? (t - R.fracT) * 1000 : 0;
    const dep = R.fracture === 'depressed' && fracNow ? clamp(2 + (R.Fmax / R.thrDep - 1) * 5, 2, 8) * clamp(fracAge / 1.2, 0, 1) : 0;
    uniforms.uStress.value = Fn; uniforms.uMode.value = mode === 'pressure' ? 1 : mode === 'strain' ? 2 : 0;
    uniforms.uPc.value = 1040 * R.a[i] * 9.81 * ctx.SITES[state.site].L / 2 / 1000;
    const ck = R.fracture + '|' + Math.round(fracAge * 20);
    if (ck !== st.crackKey) { st.crackKey = ck; drawCracks(R, fracAge); uniforms.uCrackOn.value = fracNow ? 1 : 0; }
    if (i === st.lastI) return;
    st.lastI = i;
    // kemik: içe bükülme + çökme
    const ip = st.ip;
    for (const p of boneParts) {
      const a = p.mesh.geometry.attributes.position, arr = a.array, r = p.rest;
      let touched = false;
      for (let k = 0; k < r.length; k += 3) {
        const dx = r[k] - ip.x, dy = r[k + 1] - ip.y, dz = r[k + 2] - ip.z, al = dx * u.x + dy * u.y + dz * u.z;
        if (al < -30) continue;
        const pr = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - al * al));
        if (pr > 70) continue;
        const m = bend * (gauss(pr, 16) - 0.2 * gauss(pr - 40, 12)) + dep * (1 - clamp((pr - 10) / 6, 0, 1));
        arr[k] = r[k] - u.x * m; arr[k + 1] = r[k + 1] - u.y * m; arr[k + 2] = r[k + 2] - u.z * m; touched = true;
      }
      if (touched) a.needsUpdate = true;
    }
    // beyin: kayma dalgası + darbe bölgesinde basma
    const rel = k => R.rel[clamp(k, 0, R.rel.length - 1)] * 1000;
    const exag = 2.5, cS = 6, Rmax = st.Rmax;
    for (const p of brainParts) {
      const a = p.mesh.geometry.attributes.position, arr = a.array, r = p.rest, dAttr = p.mesh.geometry.attributes.aD, dArr = dAttr.array;
      for (let k = 0, v = 0; k < r.length; k += 3, v++) {
        const x = r[k], y = r[k + 1], z = r[k + 2], proj = x * u.x + y * u.y + z * u.z, s = Rmax - proj;
        const lag = Math.round((s / cS) / 1000 / sdt);
        const rr = Math.sqrt(x * x + y * y + z * z) || 1;
        const w = 0.45 + 0.55 * (1 - Math.pow(clamp(rr / 78, 0, 1), 4));
        const ang = Math.acos(clamp(proj / rr, -1, 1));
        const push = (bend + dep * 0.8) * gauss(ang, 0.28) * Math.exp(-Math.max(0, 74 - rr) / 9);
        const phys = rel(i - lag);
        const m = clamp(phys * exag, -4, 4) * w + push;
        arr[k] = x - u.x * m; arr[k + 1] = y - u.y * m; arr[k + 2] = z - u.z * m;
        dArr[v] = Math.abs(phys * w) + push * 0.4;
      }
      a.needsUpdate = true; dAttr.needsUpdate = true;
    }
  }

  /* ---------- etiket (fareyle üzerine gelince) ---------- */
  const tip = document.createElement('div');
  tip.style.cssText = 'position:absolute;pointer-events:none;padding:4px 8px;border-radius:6px;background:rgba(7,12,18,.88);color:#e6edf3;font:600 12px system-ui;border:1px solid #22313f;display:none;white-space:nowrap;z-index:3';
  host.appendChild(tip);
  const mouse = new THREE.Vector2(); let hoverT = 0;
  renderer.domElement.addEventListener('pointermove', e => {
    const now = performance.now(); if (now - hoverT < 60) return; hoverT = now;
    const rc = renderer.domElement.getBoundingClientRect();
    mouse.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const vis = parts.filter(p => p.mesh.visible && p.mesh.material.opacity > 0.3).map(p => p.mesh);
    const hits = ray.intersectObjects(vis, false).filter(h => !st.section || clip.distanceToPoint(h.point.clone().sub(headRoot.position)) >= 0);
    if (hits.length) { tip.textContent = hits[0].object.userData.tr; tip.style.left = (e.clientX - rc.left + 14) + 'px'; tip.style.top = (e.clientY - rc.top + 10) + 'px'; tip.style.display = 'block'; }
    else tip.style.display = 'none';
  });
  renderer.domElement.addEventListener('pointerleave', () => { tip.style.display = 'none'; });

  /* ---------- döngü ---------- */
  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host); resize();
  let raf = 0, active = true;
  function loop() { raf = requestAnimationFrame(loop); if (!active) return; controls.autoRotate = st.autoRotate; controls.autoRotateSpeed = 1.2; controls.update(); renderer.render(scene, camera); }
  loop();

  const api = {
    update, setSection,
    setLayer(g, on) { parts.forEach(p => { if (p.g === g || (g === 'face' && p.g === 'teeth')) { p.mesh.visible = on; p.cap.visible = on && st.section && p.g !== 'csf' && p.g !== 'dura'; } }); },
    setBoneOpacity(v) { st.boneOpacity = v; for (const g of ['skull', 'face', 'teeth', 'spine']) { const m = mats[g]; m.transparent = v < 0.99; m.opacity = v; m.depthWrite = v >= 0.99; m.needsUpdate = true; } parts.forEach(p => { if (BONE.has(p.g) || p.g === 'teeth' || p.g === 'spine') p.cap.visible = st.section && v >= 0.99 && p.mesh.visible; }); },
    setAutoRotate(v) { st.autoRotate = v; },
    setActive(v) { active = v; },
    snapshot() { return renderer.domElement.toDataURL('image/png'); },
    stats: { parts: parts.length, vertices: meta.vertices },
    attribution: meta.attribution
  };
  onReady && onReady(api);
  return api;
}
