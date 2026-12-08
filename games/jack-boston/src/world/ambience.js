// Çevre zenginliği: sokak eşyaları (instanced), kuşlar, buhar, rüzgârla savrulan yapraklar/kâğıtlar. Bölgeye göre kimlik.
import * as THREE from 'three';
import { worldMat } from './materials.js?v=76';

// bölge kimliği: hangi eşyalar, hangi renkler, hangi kuşlar
const REGION = {
  boston:   { props: ['hydrant', 'mailbox', 'bin', 'bench', 'bollard'], steam: 14, bird: { n: 12, col: 0x8a8d93, s: 0.9 }, debris: { col: 0xe8e4d8, n: 22 }, binCol: 0x2f3b36, benchCol: 0x3b3a38 },
  oakridge: { props: ['mailbox', 'bin', 'bench', 'hydrant'],           steam: 0,  bird: { n: 10, col: 0x3a3430, s: 1.0 }, debris: { col: 0xc2742a, n: 26 }, binCol: 0x3a5a3a, benchCol: 0x7a5a3a },
  trabzon:  { props: ['bin', 'bench', 'bollard', 'stool'],             steam: 0,  bird: { n: 14, col: 0xeeeeee, s: 1.15 }, debris: { col: 0x6a8a3a, n: 20 }, binCol: 0x6a7077, benchCol: 0x6a4a2a },
};
const rngf = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

export class Ambience {
  constructor(game) {
    this.game = game; const W = game.world, name = game.worldName; this.R = REGION[name]; this.t = 0;
    this.group = new THREE.Group(); (W.group || game.scene).add(this.group);
    if (!this.R || !W.sidewalkSegs?.length) { this.off = true; return; }
    this.mobile = game.mobile; this.buildProps(W); this.buildBirds(); this.buildDebris();
  }
  buildProps(W) {
    const R = this.R, rnd = rngf(4242), items = Object.fromEntries(R.props.map(k => [k, []])); this.steamSpots = [];
    const near = (x, z, list, d) => list.some(l => Math.hypot(l.x - x, l.z - z) < d);
    const placed = [];
    for (const s of W.sidewalkSegs) {
      if (s.cross) continue; const L = Math.hypot(s.bx - s.ax, s.bz - s.az); if (L < 20) continue;
      const ux = (s.bx - s.ax) / L, uz = (s.bz - s.az) / L, nx = -uz, nz = ux; let t = 8 + rnd() * 10;
      while (t < L - 8) {
        const kind = R.props[(rnd() * R.props.length) | 0], side = rnd() < 0.5 ? -1 : 1, off = 1.75 * side;
        const x = s.ax + ux * t + nx * off, z = s.az + uz * t + nz * off;
        if (!near(x, z, W.lamps || [], 2.2) && !near(x, z, placed, 4)) {
          placed.push({ x, z }); items[kind].push({ x, z, a: Math.atan2(nx * -side, nz * -side), s: 0.9 + rnd() * 0.2 }); // yüzü kaldırım ortasına
          if (kind === 'hydrant' || kind === 'bin' || kind === 'mailbox' || kind === 'bollard') W.statics.add({ type: 'circle', x, z, r: 0.32, tag: 'prop' });
          if (kind === 'bench') W.statics.add({ type: 'obb', x, z, hx: 0.9, hz: 0.3, a: Math.atan2(nx, nz) + Math.PI / 2, tag: 'prop' });
        }
        t += 22 + rnd() * 26;
      }
      if (R.steam && rnd() < 0.18) { const t2 = 6 + rnd() * (L - 12); this.steamSpots.push({ x: s.ax + ux * t2 - nx * 1.7, z: s.az + uz * t2 - nz * 1.7 }); }
    }
    const mk = (geo, col, list, rough = 0.8) => { if (!list.length) return null; const m = new THREE.InstancedMesh(geo, worldMat({ color: col, roughness: rough }, 'prop'), list.length);
      const M = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
      list.forEach((o, i) => { q.setFromEuler(new THREE.Euler(0, o.a, 0)); sc.set(o.s, o.s, o.s); M.compose(new THREE.Vector3(o.x, W.heightAt(o.x, o.z) + 0.15, o.z), q, sc); m.setMatrixAt(i, M); });
      m.castShadow = true; m.frustumCulled = false; this.group.add(m); return m; };
    const cyl = (rt, rb, h, seg = 8) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(0, h / 2, 0); return g; };
    const merge = (parts) => { // basit birleştirme: parçaları tek geometriye topla (instanced mesh tek çizim)
      const pos = [], nor = [], idx = []; let off = 0;
      for (const g of parts) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); }
        if (g.index) for (const i of g.index.array) idx.push(i + off); else for (let i = 0; i < p.count; i++) idx.push(i + off); off += p.count; }
      const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setIndex(idx); return out; };
    const box = (w, h, d, y) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, y, 0); return g; };
    const geo = {
      hydrant: merge([cyl(0.13, 0.16, 0.62), box(0.4, 0.1, 0.1, 0.45), cyl(0.15, 0.15, 0.08).translate(0, 0.62, 0)]),
      mailbox: merge([cyl(0.04, 0.04, 0.9, 6), box(0.5, 0.42, 0.34, 1.05)]),
      bin: merge([cyl(0.26, 0.22, 0.85, 10)]),
      bench: merge([box(1.7, 0.07, 0.45, 0.46), box(1.7, 0.4, 0.06, 0.72).translate(0, 0, -0.2), box(0.08, 0.46, 0.4, 0.23).translate(-0.75, 0, 0), box(0.08, 0.46, 0.4, 0.23).translate(0.75, 0, 0)]),
      bollard: merge([cyl(0.09, 0.09, 0.85, 8)]),
      stool: merge([cyl(0.2, 0.2, 0.06, 10).translate(0, 0.4, 0), cyl(0.03, 0.03, 0.4, 5)]),
    };
    const col = { hydrant: 0xc22b22, mailbox: 0x2b4f9a, bin: R.binCol, bench: R.benchCol, bollard: 0xd8d4c8, stool: 0xb88a4a };
    this.propMeshes = R.props.map(k => mk(geo[k], col[k], items[k])).filter(Boolean);
    this.propCount = Object.values(items).reduce((a, l) => a + l.length, 0);
    // buhar ızgaraları (Boston): koyu disk
    if (this.steamSpots.length) { const g = new THREE.CylinderGeometry(0.45, 0.45, 0.04, 10); const m = new THREE.InstancedMesh(g, worldMat({ color: 0x1c1d20, roughness: 0.6, metalness: 0.4 }, 'prop'), this.steamSpots.length);
      const M = new THREE.Matrix4(); this.steamSpots.forEach((o, i) => { M.makeTranslation(o.x, 0.17, o.z); m.setMatrixAt(i, M); }); m.frustumCulled = false; this.group.add(m); this.propMeshes.push(m); }
  }
  buildBirds() {
    const B = this.R.bird, n = this.mobile ? Math.round(B.n * 0.6) : B.n; this.birds = [];
    const g = new THREE.ConeGeometry(0.09, 0.3, 5); g.rotateX(Math.PI / 2); g.scale(1, 0.8, 1);
    this.birdMesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: B.col }), n); this.birdMesh.frustumCulled = false; this.birdMesh.count = n; this.group.add(this.birdMesh);
    for (let i = 0; i < n; i++) this.birds.push({ x: 0, y: 0, z: 0, a: Math.random() * 6.28, st: 'new', t: 0, ph: Math.random() * 6 });
  }
  buildDebris() {
    const D = this.R.debris, n = this.mobile ? Math.round(D.n * 0.5) : D.n; this.debris = [];
    this.debMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.12), new THREE.MeshBasicMaterial({ color: D.col, side: THREE.DoubleSide, fog: true }), n); this.debMesh.frustumCulled = false; this.group.add(this.debMesh);
    for (let i = 0; i < n; i++) this.debris.push({ x: 0, y: 0.1, z: 0, r: Math.random() * 6, v: 0, init: false });
  }
  landSpot(px, pz) { const segs = this.game.world.sidewalkSegs; for (let k = 0; k < 8; k++) { const s = segs[(Math.random() * segs.length) | 0]; if (s.cross) continue; const t = Math.random(), x = s.ax + (s.bx - s.ax) * t, z = s.az + (s.bz - s.az) * t, d = Math.hypot(x - px, z - pz); if (d > 14 && d < 60) return { x, z }; } return null; }
  update(dt) {
    if (this.off || !this.birds) return; this.t += dt; const g = this.game, pp = g.playerPos(), W = g.world, M = this._M ||= new THREE.Matrix4(), q = this._q ||= new THREE.Quaternion(), sc = this._sc ||= new THREE.Vector3(1, 1, 1), e = this._e ||= new THREE.Euler();
    // kuşlar: yerde gagalar; oyuncu/araç yaklaşınca havalanıp uzağa uçar, sonra başka yere konar
    for (let i = 0; i < this.birds.length; i++) { const b = this.birds[i], dpl = Math.hypot(b.x - pp.x, b.z - pp.z);
      if (b.st === 'new' || dpl > 90) { const s = this.landSpot(pp.x, pp.z); if (!s) { b.y = -50; continue; } b.x = s.x; b.z = s.z; b.y = W.heightAt(b.x, b.z) + 0.16; b.st = 'ground'; b.t = 0; }
      const threat = dpl < 5.5 || g.vehicles.some(v => v.speed > 5 && Math.hypot(v.x - b.x, v.z - b.z) < 9);
      if (b.st === 'ground') { if (threat) { b.st = 'fly'; b.t = 0; b.a = Math.atan2(b.x - pp.x, b.z - pp.z) + (Math.random() - 0.5) * 1.2; b.v = 6 + Math.random() * 2; } }
      else { b.t += dt; b.x += Math.sin(b.a) * b.v * dt; b.z += Math.cos(b.a) * b.v * dt; b.a += Math.sin(this.t * 0.7 + i) * dt * 0.4; const up = b.t < 3 ? 3.2 : -1.6; b.y = Math.max(W.heightAt(b.x, b.z) + 0.16, b.y + up * dt);
        if (b.t > 3 && b.y <= W.heightAt(b.x, b.z) + 0.17) { b.st = 'ground'; b.v = 0; } }
      const fl = b.st === 'fly'; const flap = fl ? 0.7 + Math.sin(this.t * 22 + b.ph) * 0.45 : 1; const peck = !fl ? Math.max(0, Math.sin(this.t * 3 + b.ph)) * 0.5 : 0;
      q.setFromEuler(e.set(fl ? -0.25 : peck * 0.6, b.a, 0)); sc.set(1, flap, 1); M.compose(new THREE.Vector3(b.x, b.y, b.z), q, sc); this.birdMesh.setMatrixAt(i, M); }
    this.birdMesh.instanceMatrix.needsUpdate = true;
    // rüzgâr çöpleri: oyuncu çevresinde 30 m'lik kutuda; rüzgâr yönünde sürüklenip dönerler; yağmurda gizlenir
    const wx = g.wind?.[0] ?? 0.8, wz = g.wind?.[1] ?? 0.4, gust = 0.6 + Math.sin(this.t * 0.35) * 0.5 + Math.sin(this.t * 1.1) * 0.2; this.debMesh.visible = g.rain < 0.3;
    if (this.debMesh.visible) for (let i = 0; i < this.debris.length; i++) { const d = this.debris[i];
      if (!d.init || Math.abs(d.x - pp.x) > 32 || Math.abs(d.z - pp.z) > 32) { d.x = pp.x + (Math.random() - 0.5) * 60; d.z = pp.z + (Math.random() - 0.5) * 60; d.y = 0.1; d.init = true; d.v = 0; }
      d.v = Math.max(0, d.v + (gust * 3.2 - d.v) * dt * 0.6 - (Math.random() < 0.01 ? d.v : 0)); d.x += (wx * 3 + Math.sin(d.r) * 0.8) * d.v * dt * 0.5; d.z += (wz * 3 + Math.cos(d.r) * 0.8) * d.v * dt * 0.5; d.r += dt * (1 + d.v * 2);
      d.y = Math.max(0.05, 0.1 + Math.max(0, Math.sin(d.r * 1.3)) * 0.35 * Math.min(1, d.v / 2)); q.setFromEuler(e.set(1.3 + Math.sin(d.r) * 0.6, d.r, Math.cos(d.r) * 0.5)); sc.set(1, 1, 1); M.compose(new THREE.Vector3(d.x, W.heightAt(d.x, d.z) + d.y, d.z), q, sc); this.debMesh.setMatrixAt(i, M); }
    this.debMesh.instanceMatrix.needsUpdate = true;
    // buhar: yakındaki ızgaralardan yükselen beyaz bulut
    if (this.steamSpots?.length) { this._st = (this._st || 0) - dt; if (this._st <= 0) { this._st = 0.12; for (const s of this.steamSpots) { if (Math.hypot(s.x - pp.x, s.z - pp.z) > 70) continue;
      g.fx.smoke.emit({ x: s.x + (Math.random() - 0.5) * 0.3, y: 0.3, z: s.z + (Math.random() - 0.5) * 0.3, vx: wx * 0.6 + (Math.random() - 0.5) * 0.3, vy: 1.4 + Math.random() * 0.8, vz: wz * 0.6 + (Math.random() - 0.5) * 0.3, life: 2.6, s0: 0.5, s1: 2.6, c0: [0.92, 0.94, 0.97], a0: 0.22, a1: 0, drag: 0.8 }); } } }
  }
}
