import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh,
  LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, Points, ShaderMaterial, SRGBColorSpace, Vector2, Vector3,
} from 'three';
import { AIRPORT, STRIP, height, stripElev } from './terrain-height';
import { hash2 } from '../aircraft/textures';

/** Main air base: runway with markings, taxiways, apron, lights (edge, threshold, approach, PAPI, taxi), hangars, tower. */
export class Airport {
  readonly group = new Group();
  readonly lights: Points[] = [];
  private lightMat: ShaderMaterial;
  readonly papi: { pos: Vector3; mats: Color[] } = { pos: new Vector3(), mats: [] };
  private papiPoints!: Points;
  private papiColors!: BufferAttribute;
  readonly windsock = new Object3D();

  constructor() {
    this.group.name = 'airport';
    const E = AIRPORT.elevation;
    const R = AIRPORT.runway;
    // ---- runway ----
    const rw = new Mesh(new PlaneGeometry(R.width + 6, R.z1 - R.z0 + 30), new MeshStandardMaterial({ map: runwayTexture(), roughness: 0.82, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    rw.rotation.x = -Math.PI / 2; rw.position.set(R.x, E + 0.03, (R.z0 + R.z1) / 2); rw.receiveShadow = true; rw.name = 'runway';
    this.group.add(rw);
    // shoulders / overrun
    const conc = new MeshStandardMaterial({ map: concreteTexture(), roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    (conc.map as CanvasTexture).repeat.set(1, 1);
    const T = AIRPORT.taxiway;
    const taxi = (cx: number, cz: number, w: number, l: number, along = true) => {
      const g = new PlaneGeometry(along ? w : l, along ? l : w);
      const uv = g.getAttribute('uv') as BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (along ? w : l) / 25, uv.getY(i) * (along ? l : w) / 25);
      const m = new Mesh(g, conc); m.rotation.x = -Math.PI / 2; m.position.set(cx, E + 0.02, cz); m.receiveShadow = true; this.group.add(m);
      return m;
    };
    taxi(T.x, (T.z0 + T.z1) / 2, T.width, T.z1 - T.z0 + T.width);
    for (const cz of AIRPORT.connectors) taxi((R.width / 2 + T.x) / 2, cz, T.width, T.x - R.width / 2, false);
    const A = AIRPORT.apron;
    taxi((A.x0 + A.x1) / 2, (A.z0 + A.z1) / 2, A.x1 - A.x0, A.z1 - A.z0);
    // taxiway centre lines (yellow) as thin strips
    const yel = new MeshStandardMaterial({ color: '#d8b02a', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const line = (x: number, z: number, w: number, l: number) => { const m = new Mesh(new PlaneGeometry(w, l), yel); m.rotation.x = -Math.PI / 2; m.position.set(x, E + 0.035, z); this.group.add(m); };
    line(T.x, 0, 0.3, T.z1 - T.z0);
    for (const cz of AIRPORT.connectors) { const m = new Mesh(new PlaneGeometry(T.x - R.width / 2 - 4, 0.3), yel); m.rotation.x = -Math.PI / 2; m.position.set((R.width / 2 + T.x) / 2 + 2, E + 0.035, cz); this.group.add(m); }

    // ---- buildings ----
    this.buildStructures(E);

    // ---- lights ----
    this.lightMat = new ShaderMaterial({
      uniforms: { uNight: { value: 0 }, uScale: { value: 1 } },
      vertexShader: `attribute vec3 color; attribute float size; varying vec3 vC; uniform float uScale;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        float d = -mv.z; gl_PointSize = clamp(size * uScale * 900.0 / d, 1.5, 14.0);
        #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `varying vec3 vC; uniform float uNight;
        #include <common>
        #include <logdepthbuf_pars_fragment>
        void main(){
        #include <logdepthbuf_fragment>
        vec2 p = gl_PointCoord - 0.5; float r = length(p); float a = exp(-r*r*18.0) + 0.6*exp(-r*r*120.0);
        gl_FragColor = vec4(vC * a * (0.25 + 2.5 * uNight), a); }`,
      transparent: true, depthWrite: false, blending: AdditiveBlending,
    });
    const pts: number[] = [], cols: number[] = [], sizes: number[] = [];
    const add = (x: number, z: number, c: string, s = 1, y = E + 0.4) => { pts.push(x, y, z); const cc = new Color(c); cols.push(cc.r, cc.g, cc.b); sizes.push(s); };
    for (let z = R.z0; z <= R.z1; z += 60) { const c = z < R.z0 + 600 ? '#ffd27a' : '#fff6e0'; add(-R.width / 2 - 1.5, z, c); add(R.width / 2 + 1.5, z, z > R.z1 - 600 ? '#ffd27a' : '#fff6e0'); }
    for (let x = -R.width / 2; x <= R.width / 2; x += 3) { add(x, R.z1 + 2, '#3cff6a', 1.2); add(x, R.z0 - 2, '#3cff6a', 1.2); add(x, R.z1 + 6, '#ff3030', 0.9); add(x, R.z0 - 6, '#ff3030', 0.9); }
    // approach lighting systems (both ends): centre-line barrettes + crossbar
    for (const [end, dir] of [[R.z1, 1], [R.z0, -1]] as const) {
      for (let d = 30; d <= 900; d += 30) {
        const z = end + dir * d;
        const y = Math.max(height(0, z) + 1 + d * 0.004, E + 0.5);
        for (let k = -2; k <= 2; k++) add(k * 1.0, z, '#fff3d8', 1.1, y);
        if (d === 300) for (let k = -15; k <= 15; k++) add(k * 1.5, z, '#fff3d8', 1.1, y);
      }
    }
    // taxiway edge lights (blue)
    for (let z = T.z0; z <= T.z1; z += 45) { add(T.x - T.width / 2 - 1, z, '#3a6cff', 0.8); add(T.x + T.width / 2 + 1, z, '#3a6cff', 0.8); }
    const lg = new BufferGeometry();
    lg.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
    lg.setAttribute('color', new BufferAttribute(new Float32Array(cols), 3));
    lg.setAttribute('size', new BufferAttribute(new Float32Array(sizes), 1));
    const lp = new Points(lg, this.lightMat); lp.frustumCulled = false; lp.name = 'airfieldLights';
    this.group.add(lp); this.lights.push(lp);

    // PAPI (left of runway, 300 m past threshold, for runway 36 landing northbound)
    this.papi.pos.set(-R.width / 2 - 15, E + 1, R.z1 - 320);
    const pp = new BufferGeometry();
    const ppos: number[] = []; for (let i = 0; i < 4; i++) ppos.push(this.papi.pos.x - i * 9, E + 1, this.papi.pos.z);
    pp.setAttribute('position', new BufferAttribute(new Float32Array(ppos), 3));
    this.papiColors = new BufferAttribute(new Float32Array(12).fill(1), 3);
    pp.setAttribute('color', this.papiColors);
    pp.setAttribute('size', new BufferAttribute(new Float32Array([2, 2, 2, 2]), 1));
    this.papiPoints = new Points(pp, this.lightMat); this.papiPoints.frustumCulled = false; this.group.add(this.papiPoints);
    // PAPI housings
    for (let i = 0; i < 4; i++) { const b = new Mesh(new BoxGeometry(1.2, 0.7, 1.0), new MeshStandardMaterial({ color: '#d8d8d0', roughness: 0.6 })); b.position.set(this.papi.pos.x - i * 9, E + 0.4, this.papi.pos.z + 0.6); this.group.add(b); }

    // mountain strip (simple paved strip + edge lights)
    const se = stripElev();
    const sm = new Mesh(new PlaneGeometry(STRIP.width, STRIP.length), new MeshStandardMaterial({ map: runwayTexture(true), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    sm.rotation.set(-Math.PI / 2, 0, -STRIP.heading);
    sm.position.set(STRIP.x, se + 0.05, STRIP.z);
    sm.receiveShadow = true; sm.name = 'mountainStrip';
    this.group.add(sm);
  }

  private buildStructures(E: number): void {
    const A = AIRPORT.apron;
    const metal = new MeshStandardMaterial({ color: '#8d9399', roughness: 0.55, metalness: 0.6 });
    const walls = new MeshStandardMaterial({ color: '#b9b5a8', roughness: 0.85 });
    const dark = new MeshStandardMaterial({ color: '#202326', roughness: 0.7 });
    const glass = new MeshStandardMaterial({ color: '#2a3a44', roughness: 0.1, metalness: 0.9, emissive: new Color('#ffd9a0'), emissiveIntensity: 0 });
    glass.name = 'towerGlass';
    // hardened aircraft shelters (arched) along the apron edge
    const archProfile: Vector2[] = [];
    for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; archProfile.push(new Vector2(Math.cos(a) * 14, Math.sin(a) * 9)); }
    for (let i = 0; i < 5; i++) {
      const g = new LatheGeometry(archProfile.map((p) => new Vector2(Math.abs(p.x) + 0.01, p.y)), 2, 0, 0.0001);
      void g;
      const shelterShape = new BufferGeometry();
      // extruded arch: build as a half-cylinder
      const cyl = new CylinderGeometry(14, 14, 32, 24, 1, true, -Math.PI / 2, Math.PI);
      cyl.rotateZ(Math.PI / 2); cyl.rotateY(Math.PI / 2);
      cyl.scale(1, 0.62, 1);
      const m = new Mesh(cyl, walls); m.castShadow = m.receiveShadow = true;
      m.position.set(A.x1 + 30, E, A.z0 + 60 + i * 120);
      m.rotation.y = Math.PI / 2;
      this.group.add(m);
      const back = new Mesh(new CylinderGeometry(14, 14, 1, 24, 1, false, -Math.PI / 2, Math.PI), walls);
      back.rotation.set(0, 0, Math.PI / 2); back.scale.set(0.62, 1, 1); back.rotation.y = 0;
      back.position.set(A.x1 + 46, E, A.z0 + 60 + i * 120);
      back.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      this.group.add(back);
      void shelterShape;
      const door = new Mesh(new BoxGeometry(0.5, 7.5, 26), dark); door.position.set(A.x1 + 14.2, E + 3.75, A.z0 + 60 + i * 120); this.group.add(door);
    }
    // large maintenance hangars
    for (let i = 0; i < 2; i++) {
      const hz = A.z1 + 70 + i * 90;
      const h = new Mesh(new BoxGeometry(70, 18, 60), walls); h.position.set(A.x0 + 120, E + 9, hz); h.castShadow = h.receiveShadow = true; this.group.add(h);
      const roof = new Mesh(new CylinderGeometry(36, 36, 60, 24, 1, false, -0.6, 1.2), metal); roof.rotation.z = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.rotation.set(0, Math.PI / 2, Math.PI / 2);
      roof.scale.set(1, 1, 0.3); roof.position.set(A.x0 + 120, E + 18 - 36 * 0.3 + 2.8, hz); this.group.add(roof);
      const door = new Mesh(new BoxGeometry(60, 15, 0.5), metal); door.position.set(A.x0 + 120, E + 7.5, hz - 30.3); this.group.add(door);
    }
    // control tower
    const tx = A.x0 + 10, tz = A.z0 - 120;
    const shaft = new Mesh(new CylinderGeometry(3.2, 4, 30, 16), walls); shaft.position.set(tx, E + 15, tz); shaft.castShadow = true; this.group.add(shaft);
    const cab = new Mesh(new CylinderGeometry(6.5, 5.5, 5, 12), glass); cab.position.set(tx, E + 32.5, tz); this.group.add(cab);
    const cabRoof = new Mesh(new CylinderGeometry(7.2, 7.2, 0.8, 12), dark); cabRoof.position.set(tx, E + 35.4, tz); this.group.add(cabRoof);
    const base = new Mesh(new BoxGeometry(40, 8, 24), walls); base.position.set(tx + 20, E + 4, tz - 6); base.castShadow = base.receiveShadow = true; this.group.add(base);
    // fuel tanks
    for (let i = 0; i < 3; i++) { const t = new Mesh(new CylinderGeometry(9, 9, 10, 24), new MeshStandardMaterial({ color: '#d4d6d2', roughness: 0.5, metalness: 0.3 })); t.position.set(A.x1 + 140, E + 5, A.z1 + 40 + i * 24); t.castShadow = true; this.group.add(t); }
    // windsock
    this.windsock.position.set(-60, E, AIRPORT.runway.z1 - 450);
    const pole = new Mesh(new CylinderGeometry(0.08, 0.1, 6, 8), new MeshStandardMaterial({ color: '#d9d9d9' })); pole.position.y = 3; this.windsock.add(pole);
    const sock = new Mesh(new CylinderGeometry(0.45, 0.2, 3.2, 12, 4, true), new MeshStandardMaterial({ color: '#ff6a1a', roughness: 0.8, side: DoubleSide }));
    sock.rotation.z = Math.PI / 2; sock.position.set(1.6, 6, 0); sock.name = 'sock';
    const sockPivot = new Object3D(); sockPivot.position.y = 0; sockPivot.add(sock); sockPivot.name = 'sockPivot';
    this.windsock.add(sockPivot);
    this.group.add(this.windsock);
    // apron flood-light masts
    for (let i = 0; i < 4; i++) { const m = new Mesh(new CylinderGeometry(0.25, 0.35, 22, 8), metal); m.position.set(A.x0 + 15 + i * 100, E + 11, A.z1 - 5); this.group.add(m); }
    // scattered small buildings (instanced)
    const box = new BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const inst = new InstancedMesh(box, walls, 40);
    const M = new Matrix4();
    for (let i = 0; i < 40; i++) {
      const x = A.x1 + 80 + hash2(i, 1) * 260, z = A.z0 - 380 + hash2(i, 2) * 400;
      M.compose(new Vector3(x, E, z), new Object3D().quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.round(hash2(i, 3) * 2) * Math.PI / 2), new Vector3(10 + hash2(i, 4) * 25, 4 + hash2(i, 5) * 6, 8 + hash2(i, 6) * 20));
      inst.setMatrixAt(i, M);
    }
    inst.castShadow = inst.receiveShadow = true;
    this.group.add(inst);
    void glass;
  }

  update(night: number, eye: Vector3, windFrom: number, windSpeed: number, t: number): void {
    (this.lightMat.uniforms.uNight.value as number) = night;
    this.lightMat.uniforms.uNight.value = night;
    // PAPI: 4 lights, each shows white above its angle and red below (3° glide path)
    const dx = eye.x - this.papi.pos.x, dz = eye.z - this.papi.pos.z;
    const ang = Math.atan2(eye.y - this.papi.pos.y, Math.hypot(dx, dz)) * 180 / Math.PI;
    const thresholds = [3.5, 3.17, 2.83, 2.5];
    for (let i = 0; i < 4; i++) { const white = ang > thresholds[i]; this.papiColors.setXYZ(i, white ? 1 : 1, white ? 1 : 0.1, white ? 1 : 0.08); }
    this.papiColors.needsUpdate = true;
    // windsock points downwind and fills with speed
    const sp = this.windsock.getObjectByName('sockPivot')!;
    sp.rotation.y = -(windFrom + Math.PI) + Math.PI / 2 + Math.sin(t * 1.3) * 0.08 * Math.min(1, windSpeed / 5);
    const sock = this.windsock.getObjectByName('sock')!;
    sock.rotation.z = Math.PI / 2 + (1 - Math.min(1, windSpeed / 8)) * 0.9;
    const glass = this.group.getObjectByProperty('name', 'towerGlass');
    void glass;
  }
}

function runwayTexture(short = false): CanvasTexture {
  const W = 512, H = short ? 4096 : 8192;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const len = short ? STRIP.length : AIRPORT.runway.z1 - AIRPORT.runway.z0 + 30;
  const wid = short ? STRIP.width : AIRPORT.runway.width + 6;
  const mx = W / wid, my = H / len;
  // asphalt with grain & patches
  g.fillStyle = '#3a3c3e'; g.fillRect(0, 0, W, H);
  const img = g.getImageData(0, 0, W, H);
  for (let i = 0; i < W * H; i++) {
    const x = i % W, y = (i / W) | 0;
    const n = (hash2(x, y, 3) - 0.5) * 18 + (hash2(x >> 4, y >> 5, 4) - 0.5) * 14 + (hash2(x >> 6, y >> 7, 5) - 0.5) * 10;
    // darker centre (rubber & oil) and touchdown skid marks
    const cx = Math.abs(x - W / 2) / (W / 2);
    const tdz = Math.min(Math.abs(y - H * 0.88), Math.abs(y - H * 0.12)) / H;
    const rubber = (1 - Math.min(1, cx * 1.6)) * (tdz < 0.06 ? 22 * (1 - tdz / 0.06) : 4);
    img.data[i * 4] = Math.max(0, 64 + n - rubber); img.data[i * 4 + 1] = Math.max(0, 62 + n - rubber); img.data[i * 4 + 2] = Math.max(0, 58 + n - rubber);
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = 'rgba(236,236,230,0.92)';
  const rect = (x: number, y: number, w: number, h: number) => g.fillRect((wid / 2 + x) * mx, y * my, w * mx, h * my);
  const ends = [0, len];
  // edge lines
  rect(-wid / 2 + 3, 0, 0.9, len); rect(wid / 2 - 3.9, 0, 0.9, len);
  // centreline dashes
  for (let y = 120; y < len - 120; y += 60) rect(-0.45, y, 0.9, 36);
  for (const e of ends) {
    // threshold piano keys
    const n = short ? 6 : 12;
    for (let k = 0; k < n; k++) { const x = -wid / 2 + 4.5 + k * ((wid - 9) / n) + (k >= n / 2 ? 2 : 0); rect(x, e === 0 ? 8 : len - 38, (wid - 13) / n - 1.2, 30); }
    // aiming point & touchdown zones
    if (!short) {
      rect(-wid / 2 + 8, e === 0 ? 400 : len - 460, 10, 60); rect(wid / 2 - 18, e === 0 ? 400 : len - 460, 10, 60);
      for (const d of [150, 300, 600, 750]) { for (const s of [-1, 1]) { const y = e === 0 ? d : len - d - 22; const bars = d < 300 ? 3 : 2; for (let b = 0; b < bars; b++) rect(s > 0 ? 5 + b * 3 : -8 - b * 3, y, 1.8, 22); } }
    }
    // runway designators (rotated so they read from the approach)
    g.save();
    const label = short ? (e === 0 ? '16' : '34') : e === 0 ? '18' : '36';
    const yNum = e === 0 ? 70 : len - 70;
    g.translate(W / 2, yNum * my);
    g.scale(1, my / mx); // glyph tops face the approach direction; the 18 end is rotated below
    g.font = `bold ${Math.round(18 * mx)}px Arial`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (e === 0) g.rotate(Math.PI);
    g.fillText(label, 0, 0);
    g.restore();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 16;
  return t;
}

function concreteTexture(): CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!;
  const img = g.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const x = i % S, y = (i / S) | 0;
    const n = (hash2(x, y, 9) - 0.5) * 16 + (hash2(x >> 3, y >> 3, 8) - 0.5) * 10;
    const joint = x % 128 < 2 || y % 128 < 2 ? -30 : 0;
    const v = 128 + n + joint;
    img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v - 4; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = 1000; t.anisotropy = 8;
  return t;
}
