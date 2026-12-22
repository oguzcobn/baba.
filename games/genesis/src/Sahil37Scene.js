// GENESIS · Aşama 37 — Sahil alanının 3B yapımı ve fizik gövdeleri (bahçenin doğusunda, aynı dünya)
import * as THREE from 'three';
import { LANDMARKS37, VIEWPOINT, SHORE, showDetail } from './Sahil37.js';

export class SahilScene {
  constructor(scene, physics) {
    this.group = new THREE.Group(); this.group.name = 'sahil37'; scene.add(this.group); this.far = []; this.physics = physics;
    const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
    const box = (w, h, d, mat, x, y, z, { far = false, kind = null, shadow = true } = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; if (kind) m.userData.kind23 = kind; if (far) { m.userData.far = true; this.far.push(m); } this.group.add(m); return m; };
    // Aşama 39: tekrarlı parçalar tek çizim çağrısı (InstancedMesh)
    const many = (w, h, d, mat, pts, shadow) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(w, h, d), mat, pts.length), M4 = new THREE.Matrix4(); m.position.set(23, 0, 0); pts.forEach(([x, y, z], i) => m.setMatrixAt(i, M4.makeTranslation(x - 23, y, z))); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.castShadow = shadow; m.receiveShadow = true; m.userData.far = true; this.far.push(m); this.group.add(m); };
    const solid = (id, x, y, z, hx, hy, hz, tag = 'wall') => physics.addStaticBox(id, new THREE.Vector3(x, y, z), new THREE.Vector3(hx, hy, hz), { tag, surface: 'wood' });
    // Zemin: sahil tahta yolu ve geçit
    physics.addStaticBox('ground_sahil', new THREE.Vector3(23, -0.25, 0), new THREE.Vector3(8, 0.25, 4.2), { tag: 'ground', surface: 'wood', friction: 0.7, restitution: 0.2 });
    const wood = M(0x9a7350), plank = M(0x7d5c40);
    box(SHORE.maxX - 15, 0.04, 7.4, wood, (SHORE.maxX + 15) / 2, 0.0, 0, { shadow: false });
    const lines = []; for (let x = 15.5; x < SHORE.maxX; x += 0.6) lines.push([x, 0.005, 0]); many(0.04, 0.045, 7.4, plank, lines, false);
    // Deniz (kuzey) — yeşilimsi Karadeniz tonu: görme sisteminin renk bantlarına girmez
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(80, 45), M(0x2c6b6e, { roughness: 0.25, metalness: 0.1 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(40, -0.12, -26.2); sea.userData.kind23 = 'sea'; this.group.add(sea); this.sea = sea;
    // Kıyı korkulukları ve görünmez sınır (top denize düşmesin)
    const rail = M(0xd8dde0);
    const posts = []; for (let x = 16; x <= 30; x += 2) posts.push([x, 0.45, -3.75], [x, 0.45, 3.75]); many(0.06, 0.9, 0.06, rail, posts, true);
    box(14.2, 0.05, 0.05, rail, 23, 0.88, -3.75, { far: true }); box(14.2, 0.05, 0.05, rail, 23, 0.88, 3.75, { far: true });
    solid('sahil_n', 23, 0.45, -3.85, 7.2, 0.45, 0.08); solid('sahil_s', 23, 0.45, 3.85, 7.2, 0.45, 0.08); solid('sahil_e', 30.25, 0.45, 0, 0.08, 0.45, 4);
    solid('gate_n', 15.9, 0.45, -1.0, 1.0, 0.45, 0.1); solid('gate_s', 15.9, 0.45, 1.0, 1.0, 0.45, 0.1);
    // Gözlenebilir nesneler
    const [boat, table, ring] = LANDMARKS37;
    box(1.9, 0.45, 0.75, M(0x2f5fd0), boat.x, boat.y, boat.z, { kind: 'boat' }); box(0.6, 0.35, 0.5, M(0xeeeeee), boat.x + 0.3, 0.62, boat.z);
    box(0.9, 0.06, 0.9, M(0x7a3fd0), table.x, table.y, table.z, { kind: 'table' }); box(0.08, 0.52, 0.08, wood, table.x, 0.26, table.z);
    for (const [dx, dz] of [[-0.75, 0], [0.75, 0]]) box(0.35, 0.3, 0.35, plank, table.x + dx, 0.15, table.z + dz, { far: true });
    solid('masa37', table.x, 0.3, table.z, 0.45, 0.3, 0.45);
    box(0.1, 1.3, 0.1, wood, ring.x, 0.65, ring.z - 0.1);
    const tor = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 12, 28), M(0xff7a1a)); tor.position.set(ring.x, ring.y, ring.z); tor.userData.kind23 = 'ring'; tor.castShadow = true; this.group.add(tor);
    // Seyir terası
    box(2.6, 0.08, 3.6, M(0xb08a62), VIEWPOINT.x, 0.04, VIEWPOINT.z, { kind: 'viewpoint' });
    box(0.5, 0.42, 1.4, plank, VIEWPOINT.x - 0.7, 0.21, VIEWPOINT.z + 1.3);
    // Uzak ayrıntı: kıyıdaki yeşil tepeler ve fener kulesi (mobilde uzaktaysa gizlenir)
    const hill = M(0x3f6b3a, { flatShading: true });
    for (const [x, z, r, h] of [[38, 14, 7, 6], [50, 18, 9, 8], [62, 12, 8, 7], [45, 26, 10, 10], [33, 22, 6, 5]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), hill); c.position.set(x, h / 2 - 0.3, z); c.userData.far = true; this.far.push(c); this.group.add(c); }
    box(0.7, 5, 0.7, M(0xf2f2f2), 44, 2.5, -12, { far: true }); box(0.75, 0.9, 0.75, M(0xc0392b), 44, 5.4, -12, { far: true });
    this.mobile = typeof matchMedia === 'function' && matchMedia('(max-width: 720px)').matches;
    this._t = 0;
  }
  /** Mobilde uzak süsleri kamera mesafesine göre gizler (0,5 sn'de bir). */
  update(dt, camera) {
    this._t += dt; if (this._t < 0.5 || !camera) return; this._t = 0; let hidden = 0;
    for (const m of this.far) { const v = showDetail({ mobile: this.mobile, dist: camera.position.distanceTo(m.position), far: true }); m.visible = v; if (!v) hidden++; }
    this.hiddenFar = hidden;
  }
}
