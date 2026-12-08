// Araç: bisiklet sürüş modeli, OBB gövde, bölgesel görünür hasar (göçük/çizik/far/tampon), duman/alev/bozulma
import * as THREE from 'three';
import { xrayMat } from './ped.js?v=75';
import { buildShell, shapeFor, paintMaterial, glassMaterial } from './carshape.js?v=75';
import { VEHICLES, kindFromSpec, driveStep } from '../config/vehicles.js?v=75';
import * as T from '../engine/textures.js?v=75';
import { axes } from '../physics/collide.js?v=75';

// Şekil parametreleri: bh gövde yüksekliği, cl kabin boyu (oran), cz kabin kayması, ch kabin yüksekliği, tx/tz kabin daralması, wr teker yarıçapı, bed kasa, spoiler, rack, box (kamyonet kasası)
export const KINDS = {
  sedan: { w: 1.9, l: 4.6, mass: 1300, maxV: 31, acc: 8.5, grip: 8.5, name: '1988 Oakridge Sedan', eng: 'i4', turn: 1, rg: 0.95, roll: 1.1 },
  hatch: { w: 1.75, l: 3.9, mass: 1050, maxV: 29, acc: 9, grip: 9, name: 'Şehir Hatch', eng: 'i4s', cl: 0.56, cz: -0.1, tz: 0.8, turn: 1.15, rg: 1.05, roll: 0.9, brk: 1.1 },
  coupe: { w: 1.85, l: 4.3, mass: 1200, maxV: 36, acc: 11, grip: 9.5, name: 'Coupe', eng: 'v6', cl: 0.42, cz: -0.08, ch: 0.52, bh: 0.64, turn: 1.08, rg: 0.9, roll: 0.8, brk: 1.15 },
  pickup: { w: 2.0, l: 5.1, mass: 1800, maxV: 28, acc: 7.5, grip: 8, name: 'Pikap', eng: 'diesel', bed: true, wr: 0.4, turn: 0.85, rg: 0.85, roll: 1.4, brk: 0.85 },
  police: { w: 1.95, l: 4.8, mass: 1500, maxV: 38, acc: 12, grip: 10, name: 'Polis Aracı', eng: 'v8', turn: 1.05, rg: 0.95, roll: 0.9, brk: 1.2 },
  taxi: { w: 1.9, l: 4.7, mass: 1350, maxV: 31, acc: 9, grip: 8.5, name: 'Taksi', eng: 'i4', turn: 1, rg: 0.95, roll: 1.1 },
  ambulance: { w: 2.1, l: 5.6, mass: 2400, maxV: 30, acc: 8, grip: 8, name: 'Ambulans', eng: 'diesel', cl: 0.82, cz: -0.06, ch: 1.15, tx: 0.98, tz: 0.96, wr: 0.4, turn: 0.8, rg: 1, roll: 1.4, brk: 0.8 },
  suv: { w: 2.05, l: 5.0, mass: 2000, maxV: 30, acc: 8, grip: 8.5, name: 'Kamp SUV', eng: 'diesel', cl: 0.62, cz: -0.1, ch: 0.78, bh: 0.86, tx: 0.94, tz: 0.86, wr: 0.42, rack: true, turn: 0.88, rg: 1, roll: 1.5, brk: 0.9 },
  muscle: { w: 1.95, l: 4.8, mass: 1500, maxV: 40, acc: 12, grip: 8, name: 'Klasik Muscle', eng: 'v8', cl: 0.4, cz: -0.12, ch: 0.54, bh: 0.7, turn: 0.95, rg: 0.72, roll: 1.0, brk: 0.95, nitro: false },
  sports: { w: 1.95, l: 4.4, mass: 1250, maxV: 44, acc: 14, grip: 11, name: 'Spor Araba', eng: 'v6', cl: 0.36, cz: -0.06, ch: 0.42, bh: 0.55, tz: 0.6, wr: 0.34, spoiler: true, turn: 1.2, rg: 0.88, roll: 0.6, brk: 1.35, nitro: true },
  wagon: { w: 1.9, l: 4.9, mass: 1450, maxV: 30, acc: 8, grip: 8.5, name: 'Station Wagon', eng: 'i4', cl: 0.66, cz: -0.12, tz: 0.9, rack: true, turn: 0.95, rg: 0.95, roll: 1.2 },
  classic: { w: 1.75, l: 4.3, mass: 1050, maxV: 27, acc: 7, grip: 8, name: 'Klasik Türk Sedanı', eng: 'i4old', cl: 0.46, cz: 0.0, ch: 0.66, tx: 0.94, tz: 0.82, chrome: true, turn: 0.92, rg: 0.8, roll: 1.5, brk: 0.75 },
  van: { w: 2.0, l: 5.2, mass: 2100, maxV: 28, acc: 7.5, grip: 8, name: 'Dolmuş Minibüs', eng: 'diesel', cl: 0.86, cz: -0.04, ch: 1.12, tx: 0.98, tz: 0.95, wr: 0.38, turn: 0.8, rg: 1, roll: 1.6, brk: 0.8 },
  bus: { w: 2.5, l: 10.5, mass: 9000, maxV: 22, acc: 4.5, grip: 7, name: 'Belediye Otobüsü', eng: 'bus', cl: 0.94, cz: 0.0, ch: 1.6, bh: 0.9, tx: 0.99, tz: 0.99, wr: 0.5, turn: 0.55, rg: 1.1, roll: 1.2, brk: 0.7 },
  motor: { w: 0.78, l: 2.15, mass: 230, maxV: 44, acc: 14, grip: 9.5, name: 'Motosiklet', eng: 'moto', bike: true, bh: 0.34, bw: 0.4, cl: 0.4, cz: -0.12, ch: 0.16, tx: 0.95, tz: 0.9, wr: 0.33, turn: 1.4, rg: 0.9, roll: 5, brk: 1.25 },
  scooter: { w: 0.72, l: 1.85, mass: 130, maxV: 23, acc: 8.5, grip: 8.5, name: 'Scooter', eng: 'scooter', bike: true, scooter: true, bh: 0.3, bw: 0.5, cl: 0.46, cz: -0.12, ch: 0.14, tx: 0.95, tz: 0.9, wr: 0.24, turn: 1.45, rg: 1, roll: 4, brk: 1.1 },
  compact: { w: 1.7, l: 3.6, mass: 950, maxV: 28, acc: 9.5, grip: 9, name: 'Mini Şehirli', eng: 'i4s', wr: 0.32, turn: 1.25, rg: 1.05, roll: 0.9, brk: 1.1 },
  convertible: { w: 1.9, l: 4.5, mass: 1350, maxV: 39, acc: 12, grip: 9.5, name: 'Üstü Açık Cabrio', eng: 'v6', turn: 1.1, rg: 0.9, roll: 0.8, brk: 1.15, nitro: true },
  jeep: { w: 1.95, l: 4.2, mass: 1700, maxV: 29, acc: 8.5, grip: 8.5, name: 'Arazi Cipi', eng: 'diesel', wr: 0.46, rack: true, turn: 0.95, rg: 1.05, roll: 1.7, brk: 0.9 },
  minivan: { w: 2.0, l: 5.0, mass: 1900, maxV: 29, acc: 7.5, grip: 8.2, name: 'Aile Minivanı', eng: 'i4', wr: 0.38, turn: 0.88, rg: 1, roll: 1.4, brk: 0.85 },
  limo: { w: 2.05, l: 7.2, mass: 2800, maxV: 33, acc: 8, grip: 8.5, name: 'Limuzin', eng: 'v8', wr: 0.38, turn: 0.65, rg: 0.95, roll: 1.0, brk: 0.85 },
  hotrod: { w: 1.85, l: 4.1, mass: 1100, maxV: 42, acc: 15, grip: 7.5, name: 'Hot Rod', eng: 'v8', wr: 0.4, chrome: true, turn: 1.0, rg: 0.65, roll: 0.8, brk: 1.0, nitro: true },
  firetruck: { w: 2.4, l: 8.0, mass: 9000, maxV: 26, acc: 5, grip: 7.5, name: 'İtfaiye', eng: 'bus', cl: 0.26, cz: 0.32, ch: 1.05, tx: 0.97, tz: 0.92, wr: 0.5, box: true, fire: true, turn: 0.6, rg: 1, roll: 1.2, brk: 0.75 },
  apc: { w: 2.7, l: 7.4, mass: 14000, maxV: 22, acc: 4, grip: 8, name: 'Zırhlı Personel Taşıyıcı', eng: 'diesel', cl: 0.26, cz: 0.32, ch: 1.0, tx: 0.97, tz: 0.9, wr: 0.6, box: true, apc: true, turn: 0.6, rg: 1, roll: 1.1, brk: 0.8, armor: 0.75 },
  armytruck: { w: 2.4, l: 7.0, mass: 6000, maxV: 24, acc: 5, grip: 8, name: 'Askerî Kamyon', eng: 'diesel', cl: 0.26, cz: 0.32, ch: 1.0, tx: 0.97, tz: 0.9, wr: 0.55, box: true, turn: 0.65, rg: 1, roll: 1.2, brk: 0.8, armor: 0.5 },
  truck: { w: 2.2, l: 6.2, mass: 3500, maxV: 25, acc: 5.5, grip: 7.5, name: 'Kamyonet', eng: 'diesel', cl: 0.26, cz: 0.3, ch: 0.95, tx: 0.97, tz: 0.9, wr: 0.44, box: true, turn: 0.7, rg: 0.95, roll: 1.3, brk: 0.75 },
};
for (const id in VEHICLES) KINDS[id] = kindFromSpec(id); // veri odaklı kayıttan gelen araçlar

export const CAR_COLORS = ['#27355B', '#8e2f2f', '#d9d4c7', '#2f5a4a', '#c9a646', '#5b6770', '#7a4a6b', '#3d6a8a', '#b86a3a', '#1f1f22', '#a8b8b0', '#6b2b2b'];

const tmpV = new THREE.Vector3();

function bodyMaterials(color, kind, standard) {
  const side = paintMaterial(0xffffff, 1, standard, T.carBodyTex(color, kind));
  const top = paintMaterial(0xffffff, 1, standard, T.carTopTex(color, kind));
  const front = paintMaterial(0xffffff, 0.6, standard, T.grilleTex(color));
  const back = paintMaterial(new THREE.Color(color).multiplyScalar(0.8), 1, standard);
  const bottom = new THREE.MeshLambertMaterial({ color: 0x111111 });
  return [side, side, top, bottom, front, back];
}

// Boya desenleri (vertex color çarpanı): polis iki renk, taksi damalı şerit, ambulans kırmızı bant, herkeste koyu marşpiyel
function liveryFor(kind, S) {
  return (u, y, x) => {
    if (y < S.clear + 0.16) return [0.32, 0.32, 0.34];
    if (kind === 'police') return (u < 0.27 || u > 0.8) ? [0.1, 0.1, 0.12] : [1, 1, 1];
    if (kind === 'taxi') { const belt = 0.82; if (y > belt - 0.07 && y < belt + 0.02 && u > 0.3 && u < 0.82) return Math.floor(u * 40 + (y > belt - 0.025 ? 1 : 0)) % 2 ? [0.1, 0.1, 0.1] : [1, 1, 1]; return [1, 1, 1]; }
    if (kind === 'ambulance') { if (y > 0.86 && y < 1.0) return [1, 0.12, 0.12]; return [1, 1, 1]; }
    if (kind === 'firetruck') { if (y > 0.86 && y < 0.95) return [1.6, 1.6, 1.4]; return [1, 1, 1]; }
    return [1, 1, 1];
  };
}
// Tekerlek kaynakları tüm araçlarca paylaşılır. Silindirin iki kapak grubu tek gruba indirilir:
// tekerlek başına 3 yerine 2 çizim çağrısı.
const _wheelGeos = new Map(); let _wheelMats = null;
export function wheelGeometry(r, w) {
  const k = r.toFixed(3) + ':' + w.toFixed(3);
  let g = _wheelGeos.get(k);
  if (!g) {
    g = new THREE.CylinderGeometry(r, r, w, 14); g.rotateZ(Math.PI / 2);
    const [side, top, bottom] = g.groups;
    if (top && bottom && top.start + top.count === bottom.start) { g.clearGroups(); g.addGroup(side.start, side.count, 0); g.addGroup(top.start, top.count + bottom.count, 1); }
    _wheelGeos.set(k, g);
  }
  return g;
}
export function wheelMaterials() {
  return _wheelMats || (_wheelMats = [new THREE.MeshStandardMaterial({ map: T.tireTex(), roughness: 0.9 }), new THREE.MeshLambertMaterial({ map: T.rimTex() })]);
}

export class Vehicle {
  constructor(game, o) {
    this.game = game; this.kind = o.kind || 'sedan'; const K = KINDS[this.kind]; this.K = K;
    this.color = o.color || K.color || (this.kind === 'armytruck' || this.kind === 'apc' ? '#4a5236' : this.kind === 'firetruck' ? '#b3191b' : this.kind === 'limo' ? (Math.random() < 0.6 ? '#141416' : '#e8e6e0') : CAR_COLORS[(Math.random() * CAR_COLORS.length) | 0]);
    this.hx = K.w / 2; this.hz = K.l / 2; this.mass = K.mass; this.inertia = K.mass * (K.w * K.w + K.l * K.l) / 12;
    this.x = o.x; this.z = o.z; this.a = o.a || 0; this.y = 0;
    this.vx = 0; this.vz = 0; this.w = 0; this.steer = 0;
    this.in = { throttle: 0, brake: 0, steer: 0, hand: false };
    this.hp = 100; this.dmg = { front: 0, rear: 0, left: 0, right: 0 };
    this.broken = false; this.burnT = 0; this.exploded = false;
    this.driver = null; this.passengers = []; this.ai = null; this.isPolice = this.kind === 'police'; this.isEmergency = this.isPolice || this.kind === 'ambulance';
    this.lightsOn = false; this.siren = false; this.sirenT = 0; this.parked = !!o.parked;
    this.horn = 0; this.lastHitT = 0; this.wheelSpin = 0; this.pitch = 0; this.roll = 0;
    this.build();
    game.scene.add(this.mesh);
  }
  build() {
    this.simplePaint = this.game.simpleVehiclePaint;
    const K = this.K, W = K.w, L = K.l;
    const g = new THREE.Group(); this.mesh = g; this.body = new THREE.Group(); g.add(this.body);
    const isPickup = !!K.bed; const BH = K.bh || 0.72, WR = K.wr || 0.36, lift = WR - 0.36;
    const SH = !K.bike && shapeFor(K.shape || this.kind);
    let topY, CH, cz, cl, TX = K.tx || 0.86, TZ = K.tz || 0.72, lightFY, lightRY, BW = W * (K.bw || 1), shell = null;
    if (SH) {
      // GERÇEKÇİ KABUK: süperelips kesitler + spline profil + daire kemerler
      const inset = this.kind === 'bus' ? 2.0 : this.kind === 'limo' ? 1.0 : 0.85; shell = buildShell(K.shape || this.kind, W, L, WR, [L / 2 - inset, -(L / 2 - inset)], liveryFor(this.kind, shapeFor(K.shape || this.kind))); this.shell = shell;
      const bg = shell.body; bg.computeBoundingBox(); const bcy = (bg.boundingBox.min.y + bg.boundingBox.max.y) / 2; bg.translate(0, -bcy, 0);
      this.bodyGeo = bg; this.bodyOrig = Float32Array.from(bg.attributes.position.array);
      const paint = paintMaterial(this.color, this.kind === 'bus' || this.kind === 'van' ? 0.6 : 1, this.simplePaint); this.paintMat = paint; this.mats = [paint, paint, paint, new THREE.MeshLambertMaterial({ color: 0x111111 }), paint, paint];
      const body = new THREE.Mesh(bg, paint); body.position.y = bcy + lift; body.castShadow = true; body.receiveShadow = true; this.body.add(body); this.bodyMesh = body;
      const cgm = shell.cab; cgm.computeBoundingBox(); const ccy = (cgm.boundingBox.min.y + cgm.boundingBox.max.y) / 2; cgm.translate(0, -ccy, 0);
      this.cabGeo = cgm; this.cabOrig = Float32Array.from(cgm.attributes.position.array); this.paintCabRoof(this.color);
      const glass = glassMaterial(); this.glassMat = glass; const cab = new THREE.Mesh(cgm, glass); cab.position.set(0, ccy + lift, 0); cab.castShadow = true; this.body.add(cab); this.cabMesh = cab;
      if (shell.S.open) { const seat = new THREE.MeshLambertMaterial({ color: 0x3a2a20 }); for (const sz of [0.05, -0.18]) { const st = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 0.5, 0.42), seat); st.position.set(0, shell.T(0.5) + 0.1 + lift, sz * L); this.body.add(st); } }
      topY = (shell.frontY + shell.rearY) / 2 + lift; CH = shell.roofY - topY + lift; cz = shell.roofZ; cl = Math.max(0.6, (shell.S.roof - shell.S.ws[1]) * L); TX = 1; TZ = 1;
      lightFY = shell.frontY - 0.14 + lift; lightRY = shell.rearY - 0.1 + lift;
    } else {
    // alt gövde (göçük için bölümlü)
    const bodyGeo = new THREE.BoxGeometry(BW, BH, K.bike ? L * 0.62 : L, 4, 2, 10);
    const cols = new Float32Array(bodyGeo.attributes.position.count * 3).fill(1); bodyGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const p = bodyGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i), x = p.getX(i); const e = Math.abs(z) / (L / 2); if (e > 0.85 && y > 0) p.setY(i, y - (e - 0.85) * 0.9); if (e > 0.9) p.setX(i, x * 0.96); }
    bodyGeo.computeVertexNormals();
    this.bodyGeo = bodyGeo; this.bodyOrig = Float32Array.from(p.array);
    this.mats = bodyMaterials(this.color, this.kind, this.simplePaint);
    const body = new THREE.Mesh(bodyGeo, this.mats); body.position.y = 0.26 + BH / 2 + lift; body.castShadow = true; this.body.add(body); this.bodyMesh = body; topY = 0.26 + BH + lift;
    cl = isPickup ? L * 0.36 : L * (K.cl || 0.5); cz = isPickup ? L * 0.08 : L * (K.cz ?? -0.04); CH = K.ch || 0.62;
    const cabGeo = new THREE.BoxGeometry(K.bike ? BW * 1.1 : W * 0.9, CH, cl, 2, 1, 3);
    const cp = cabGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) if (cp.getY(i) > 0) { cp.setX(i, cp.getX(i) * TX); cp.setZ(i, cp.getZ(i) * TZ + (cp.getZ(i) > 0 ? -0.05 : 0)); }
    cabGeo.computeVertexNormals();
    const cc = new Float32Array(cp.count * 3).fill(1); cabGeo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    this.cabGeo = cabGeo; this.cabOrig = Float32Array.from(cp.array);
    const glass = glassMaterial(T.glassTex());
    this.glassMat = glass;
    const roof = this.mats[2];
    const seatM = K.bike ? new THREE.MeshLambertMaterial({ color: 0x1c1a18 }) : null; const cab = new THREE.Mesh(cabGeo, K.bike ? seatM : [glass, glass, roof, glass, glass, glass]); cab.position.set(0, topY + CH / 2 - 0.02, cz); cab.castShadow = true; this.body.add(cab); this.cabMesh = cab;
    lightFY = topY - 0.25; lightRY = topY - 0.23;
    }
    if (isPickup) { const bed = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.1, L * 0.38), new THREE.MeshLambertMaterial({ color: 0x2a2a2a })); bed.position.set(0, topY + 0.01, -L * 0.28); this.body.add(bed); }
    if (K.apc) { // zırhlı personel taşıyıcı: eğimli zırh gövdesi, 8 tekerlek, küçük taret, periskoplar
      const ol = new THREE.MeshPhongMaterial({ color: 0x4a5236, shininess: 15 }), dk = new THREE.MeshPhongMaterial({ color: 0x23261c });
      const hull = new THREE.BoxGeometry(W * 0.98, 1.25, L * 0.96); const hp2 = hull.attributes.position; for (let i = 0; i < hp2.count; i++) { if (hp2.getY(i) > 0 && Math.abs(hp2.getZ(i)) > L * 0.4) hp2.setZ(i, Math.sign(hp2.getZ(i)) * L * 0.33); if (hp2.getY(i) > 0) hp2.setX(i, hp2.getX(i) * 0.86); } hull.computeVertexNormals();
      const h = new THREE.Mesh(hull, ol); h.position.y = topY + 0.1; h.castShadow = true; this.body.add(h);
      for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const wg = new THREE.CylinderGeometry(0.55, 0.55, 0.45, 12); wg.rotateZ(Math.PI / 2); const w = new THREE.Mesh(wg, dk); w.position.set(sx * W * 0.44, 0.55, -L * 0.33 + i * L * 0.22); this.body.add(w); }
      const tur = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.45, 8), ol); tur.position.set(0, topY + 0.95, L * 0.05); this.body.add(tur);
      const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.6, 8), dk); gun.rotation.x = Math.PI / 2; gun.position.set(0, topY + 1.05, L * 0.05 + 0.95); this.body.add(gun);
      for (const sx of [-0.5, 0.5]) { const pr = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.12), dk); pr.position.set(sx, topY + 0.8, L * 0.3); this.body.add(pr); } }
    else if (K.fire) { const red = new THREE.MeshPhongMaterial({ color: 0xb3191b, shininess: 60, specular: 0x444444 }), chrome = new THREE.MeshPhongMaterial({ color: 0xcfd3d6, shininess: 120, specular: 0xffffff });
      const bx = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 1.35, L * 0.64), red); bx.position.set(0, topY + 0.66, -L * 0.17); bx.castShadow = true; this.body.add(bx);
      for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.BoxGeometry(W + 0.02, 0.5, L * 0.1), chrome); d.position.set(0, topY + 0.6, -L * 0.45 + i * L * 0.12); this.body.add(d); }
      const lad = new THREE.Group(); for (const sx of [-0.35, 0.35]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, L * 0.82), chrome); r.position.x = sx; lad.add(r); }
      for (let i = 0; i < 14; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.05), chrome); r.position.z = -L * 0.39 + i * L * 0.06; lad.add(r); }
      lad.position.set(0, topY + 1.42, -L * 0.05); lad.rotation.x = -0.04; this.body.add(lad); }
    else if (K.box) { const bx = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 1.7, L * 0.62), [new THREE.MeshLambertMaterial({ map: T.sidingTex('#d8d8d0', 1, false) }), new THREE.MeshLambertMaterial({ map: T.sidingTex('#d8d8d0', 1, false) }), new THREE.MeshLambertMaterial({ color: 0xcfcfc8 }), new THREE.MeshLambertMaterial({ color: 0x222222 }), new THREE.MeshLambertMaterial({ color: 0xbdbdb5 }), new THREE.MeshLambertMaterial({ color: 0x9a9a92 })]); bx.position.set(0, topY + 0.85, -L * 0.17); bx.castShadow = true; this.body.add(bx); }
    if (K.spoiler) { const sm = new THREE.MeshPhongMaterial({ color: new THREE.Color(this.color).multiplyScalar(0.7), shininess: 60 }); const sp = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 0.06, 0.32), sm); sp.position.set(0, topY + 0.32, -L / 2 + 0.25); this.body.add(sp); for (const sx of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.1), sm); st.position.set(sx * W * 0.32, topY + 0.16, -L / 2 + 0.25); this.body.add(st); } }
    if (K.rack) { const rm = new THREE.MeshLambertMaterial({ color: 0x1a1a1a }); for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, cl * TZ * 0.9), rm); r.position.set(sx * W * 0.34, topY + CH + 0.04, cz); this.body.add(r); } }
    if (this.kind === 'bus') { const bt = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.8, 0.3), new THREE.MeshBasicMaterial({ color: 0xf0c040 })); bt.rotation.y = Math.PI / 2; bt.position.set(W / 2 + 0.01, topY + CH * 0.85, 0); this.body.add(bt); }
    // tamponlar
    const bm = new THREE.MeshPhongMaterial({ color: K.chrome || this.kind === 'muscle' || this.kind === 'sedan' ? 0xcfcfcf : 0x2a2a2a, shininess: 90, specular: 0x999999 });
    this.bumpers = {};
    if (K.bike) this.buildBikeParts(topY, BW, L);
    for (const s of (K.bike ? [] : [1, -1])) { const b = new THREE.Mesh(new THREE.BoxGeometry(SH ? W * 0.86 : W * 1.02, SH ? 0.14 : 0.22, SH ? 0.14 : 0.22), bm); b.position.set(0, (SH ? 0.36 : 0.42) + lift, s * (L / 2 + (SH ? -0.02 : 0.06))); b.castShadow = true; this.body.add(b); this.bumpers[s > 0 ? 'front' : 'rear'] = b; }
    // farlar / stoplar
    this.headMat = new THREE.MeshStandardMaterial({ color: 0xfff0d4, emissive: 0xfff0d4, emissiveIntensity: 0, toneMapped: false });
    this.tailMat = new THREE.MeshStandardMaterial({ color: 0x8a1010, emissive: 0xff2b1a, emissiveIntensity: 0, toneMapped: false });
    this.lights = { fl: null, fr: null, rl: null, rr: null };
    const hlG = new THREE.BoxGeometry(0.36, 0.16, 0.06);
    for (const sx of [1, -1]) {
      const h = new THREE.Mesh(hlG, this.headMat.clone()); h.position.set(K.bike ? sx * 0.05 : sx * W * 0.33, K.bike ? topY + 0.18 : lightFY, K.bike ? L / 2 - 0.12 : L / 2 + (SH ? -0.04 : 0.01)); if (K.bike) h.scale.set(0.45, 1.1, 1); if (SH) { h.scale.set(0.9, 0.8, 1); h.rotation.x = -0.25; } this.body.add(h); this.lights[sx > 0 ? 'fl' : 'fr'] = h;
      const t = new THREE.Mesh(hlG, this.tailMat.clone()); t.position.set(K.bike ? sx * 0.06 : sx * W * 0.35, K.bike ? topY + 0.02 : lightRY, K.bike ? -L / 2 + 0.05 : -L / 2 + (SH ? 0.03 : -0.01)); if (K.bike) t.scale.set(0.4, 0.8, 1); this.body.add(t); this.lights[sx > 0 ? 'rl' : 'rr'] = t;
      // CTW tarzı yıldız parlaması (gece/yağmur) — ışık kaynağının hemen önünde, ek (additive) karışım
      const fM = Vehicle.flareMats || (Vehicle.flareMats = { h: new THREE.SpriteMaterial({ map: T.flareTex(), color: 0xfff1c8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }), t: new THREE.SpriteMaterial({ map: T.flareTex(), color: 0xff2a1a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }) });
      const fh = new THREE.Sprite(fM.h); fh.position.set(h.position.x, h.position.y, h.position.z + 0.18); fh.scale.setScalar(K.bike ? 2.2 : 2.6); fh.visible = false; fh.renderOrder = 3; this.body.add(fh);
      const ft = new THREE.Sprite(fM.t); ft.position.set(t.position.x, t.position.y, t.position.z - 0.16); ft.scale.setScalar(1.1); ft.visible = false; ft.renderOrder = 3; this.body.add(ft);
      (this.flares || (this.flares = [])).push([h, fh, 'h'], [t, ft, 't']);
    }
    // tekerlekler
    this.wheels = [];
    // Paylaşılan tekerlek geometrisi/malzemesi: her araç için yenisi üretilmez (eski hâli araç başına 1 geometri + 3 malzeme sızdırıyordu)
    const wg = wheelGeometry(WR, this.kind === 'bus' ? 0.34 : K.bike ? 0.13 : 0.26), tm = wheelMaterials();
    for (const [sx, sz] of (K.bike ? [[0, 1], [0, -1]] : [[1, 1], [-1, 1], [1, -1], [-1, -1]])) {
      const piv = new THREE.Group(); piv.position.set(sx * (W / 2 - 0.08), WR, sz * (L / 2 - (this.kind === 'bus' ? 2.0 : K.bike ? WR + 0.02 : 0.85))); const wm = new THREE.Mesh(wg, tm); wm.castShadow = false; /* yukarıdan kamerada tekerlek gölgesi gövde gölgesinin içinde kalır */ piv.add(wm); (K.bike ? this.body : g).add(piv);
      this.wheels.push({ piv, wm, front: sz > 0, sx, sz });
    }
    // polis tepe lambası
    if (this.isEmergency) {
      const bar = new THREE.Group(); bar.position.set(0, topY + CH + 0.06, cz);
      this.sirenR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.3), new THREE.MeshBasicMaterial({ color: 0x550000 }));
      this.sirenB = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.3), new THREE.MeshBasicMaterial({ color: 0x000055 }));
      this.sirenR.position.x = 0.32; this.sirenB.position.x = -0.32; bar.add(this.sirenR, this.sirenB); this.body.add(bar);
      this.sirenGlow = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: T.softDotTex(), color: 0xff2020, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
      this.sirenGlow.rotation.x = -Math.PI / 2; this.sirenGlow.position.y = 0.3; g.add(this.sirenGlow);
    }
    // far ışık konisi (zemin, gece)
    this.cone = new THREE.Mesh(new THREE.PlaneGeometry(9, 18), new THREE.ShaderMaterial({
      uniforms: { beamOpacity: { value: 0 }, beamColor: { value: new THREE.Color('#ffe9c2') } },
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      vertexShader: `
        varying vec2 beamUv;
        void main() {
          beamUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 beamUv;
        uniform vec3 beamColor;
        uniform float beamOpacity;
        void main() {
          float width = mix(0.11, 0.50, beamUv.y);
          float horizontal = 1.0 - smoothstep(0.0, width, abs(beamUv.x - 0.5));
          float axial = smoothstep(0.0, 0.10, beamUv.y) * (1.0 - smoothstep(0.18, 1.0, beamUv.y));
          gl_FragColor = vec4(beamColor, beamOpacity * horizontal * axial);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.cone.rotation.x = -Math.PI / 2; this.cone.rotation.z = Math.PI; this.cone.position.set(0, 0.12, L / 2 + 8.5); if (K.bike) this.cone.scale.set(0.6, 0.85, 1); this.cone.renderOrder = 3; this.cone.visible = false; g.add(this.cone);
    // gölge lekesi (yumuşak)
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.5, L * 1.25), new THREE.MeshBasicMaterial({ map: T.softDotTex(), color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.06; sh.renderOrder = 1; g.add(sh);
    this.sync();
  }
  setPaintQuality(simple) {
    if (this.simplePaint === simple) return;
    this.simplePaint = simple;
    const previous = this.mats;
    if (this.shell) {
      const finish = this.kind === 'bus' || this.kind === 'van' ? 0.6 : 1;
      this.paintMat = paintMaterial(this.paintMat.color, finish, simple);
      this.mats = previous.map((mat, i) => i === 3 ? mat : this.paintMat);
      this.bodyMesh.material = this.paintMat;
    } else {
      this.mats = bodyMaterials(this.color, this.kind, simple);
      this.bodyMesh.material = this.mats;
      if (Array.isArray(this.cabMesh.material)) this.cabMesh.material[2] = this.mats[2];
    }
    for (const material of new Set(previous)) if (!this.mats.includes(material)) material.dispose();
  }

  paintCabRoof(color) {
    if (!this.shell) return; const c = new THREE.Color(color), A = this.cabGeo.attributes.color, roof = new Set(this.shell.roofIdx);
    for (let k = 0; k < A.count; k++) roof.has(k) ? A.setXYZ(k, c.r, c.g, c.b) : A.setXYZ(k, 0.05, 0.07, 0.1); A.needsUpdate = true; this._cabCol = Float32Array.from(A.array);
  }
  buildBikeParts(topY, BW, L) {
    const K = this.K, dark = new THREE.MeshLambertMaterial({ color: 0x1a1a1c }), chrome = new THREE.MeshPhongMaterial({ color: 0xcfcfcf, shininess: 90, specular: 0x999999 });
    const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; this.body.add(m); return m; };
    // gidon + çatal
    add(new THREE.BoxGeometry(0.72, 0.05, 0.05), chrome, 0, topY + 0.32, L / 2 - 0.42);
    add(new THREE.BoxGeometry(0.05, 0.62, 0.05), chrome, 0.07, topY - 0.02, L / 2 - 0.3, -0.35); add(new THREE.BoxGeometry(0.05, 0.62, 0.05), chrome, -0.07, topY - 0.02, L / 2 - 0.3, -0.35);
    if (K.scooter) { // ön kalkan + ayak tabanı
      add(new THREE.BoxGeometry(0.5, 0.62, 0.08), this.mats[2] || dark, 0, topY - 0.08, L / 2 - 0.5, -0.2); add(new THREE.BoxGeometry(0.42, 0.05, 0.6), dark, 0, 0.34, 0.05);
    } else { // egzoz + motor bloğu
      add(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 8), chrome, 0.2, 0.36, -0.38, Math.PI / 2); add(new THREE.BoxGeometry(0.36, 0.3, 0.42), dark, 0, 0.42, 0.1);
    }
  }
  applyMods(m = {}) {
    const B = KINDS[this.kind]; this.mods = { ...m };
    this.K = { ...B, acc: B.acc * (1 + 0.14 * (m.eng || 0)), maxV: B.maxV * (1 + 0.06 * (m.eng || 0)), grip: B.grip * (1 + 0.1 * (m.tire || 0)), brk: (B.brk || 1) * (1 + 0.2 * (m.brk || 0)), armor: 0.18 * (m.armor || 0), nitro: B.nitro || !!m.nitro };
    this.nitro = 1; return this;
  }
  obb() { return { x: this.x, z: this.z, hx: this.hx, hz: this.hz, a: this.a }; }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get fwdSpeed() { const s = Math.sin(this.a), c = Math.cos(this.a); return this.vx * s + this.vz * c; }
  get headlightsOk() { return this.lights.fl.visible || this.lights.fr.visible; }

  update(dt, env) {
    const K = this.K, { fx, fz, rx, rz } = axes(this.a);
    let vF = this.vx * fx + this.vz * fz, vR = this.vx * rx + this.vz * rz;
    let inp = this.in; const surf = env.surfaceAt(this.x, this.z);
    const nitroOn = inp.nitro && K.nitro && this.nitro > 0.02 && !this.broken; if (K.nitro) this.nitro = Math.min(1, (this.nitro ?? 1) + (nitroOn ? -dt * 0.32 : dt * 0.035)); this.nitroOn = nitroOn;
    let power = this.broken ? 0 : (nitroOn ? 1.9 : 1) * K.acc * (this.hp < 30 ? 0.45 + Math.random() * 0.25 : this.hp < 60 ? 0.85 : 1);
    if (this.hp < 30 && Math.random() < dt * 1.5) power = 0; // tekleme
    let maxV = K.maxV * (nitroOn ? 1.28 : 1) * (this.hp < 30 ? 0.55 : 1) * (surf === 'grass' || surf === 'sand' ? 0.6 : 1);
    if (!this.driver && !this.ai) { inp.throttle = 0; inp.brake = 0; inp.steer = 0; inp.hand = true; inp.nitro = false; } // boş araç: el freni çekili, asla geri gitmez
    // ileri/geri
    const dry = this.driver?.isPlayer && this.fuel !== undefined && this.fuel <= 0; if (dry) inp = { ...inp, throttle: 0 };
    if (K.spec && !this.broken && vF > -0.5) {
      // tork eğrisi + vites + çekiş + aero/yuvarlanma direnci (config/vehicles.js) — gerçek birimler
      const ds = this.ds || (this.ds = { gear: 1, rpm: 0 }); const hpK = this.hp < 30 ? 0.5 : this.hp < 60 ? 0.85 : 1;
      const surfMu = surf === 'road' || surf === 'conc' ? (env.wet ? 0.7 : 1) : surf === 'sand' ? 0.45 : 0.6;
      const a = driveStep({ ...K.spec, mu: K.spec.mu * surfMu, hp: K.spec.hp * hpK * (nitroOn ? 1.4 : 1) }, vF, inp.throttle || 0, ds);
      if (inp.throttle > 0 || vF > 0.3) vF = Math.max(inp.throttle > 0 ? vF : 0, vF + a * dt);
      this.rpm = ds.rpm; this.gear = ds.gear; this.wheelSpin2 = ds.slip;
    } else if (inp.throttle > 0) { if (vF < maxV) vF += power * inp.throttle * dt * (1 - Math.max(0, vF) / (maxV * 1.15)); }
    if (inp.brake > 0) {
      // gerçekçi modda fren de lastik sınırıyla (≈1,15 g kuru; ıslakta/çimde düşer) — 100 km/s'ten ~34 m; arcade: eski 22 m/s²
      const brakeDecel = this.driver?.isPlayer && this.game?.handling !== 'arcade' && !K.bike ? Math.min(22 * (K.brk || 1), 9.81 * 1.15 * (K.grip * (env.wet && surf === 'road' ? 0.62 : 1) * (surf === 'sand' ? 0.45 : surf === 'grass' || surf === 'dirt' ? 0.6 : 1)) / 8.5 * (K.brk || 1)) : 22 * (K.brk || 1);
      if (vF > 0.8) vF -= brakeDecel * inp.brake * dt; else if (vF > -K.maxV * 0.3) vF -= power * 0.7 * inp.brake * dt;
    }
    if (this.owned) { this.km = (this.km || 0) + Math.abs(vF) * dt / 1000; if (this.rec) { this.rec.km = this.km; this.rec.hp = this.hp; this.rec.fuel = this.fuel; } } // kilometre + durum kaydı
    // yakıt/batarya: yalnız oyuncunun kullandığı araçta; ~25 dk tam gazda biter; görev sırasında %5'te sabitlenir (görev kilitlenmesin)
    if (this.driver?.isPlayer) { this.fuel ??= 40 + Math.random() * 50; const use = (0.012 + 0.05 * (inp.throttle || 0)) * (0.3 + Math.min(1.5, Math.abs(vF) / 25)) * dt * (K.spec?.ev ? 0.8 : 1); this.fuel = Math.max(this.game.mission?.active ? 5 : 0, this.fuel - use);
      if (this.fuel < 12 && !this._lowWarn) { this._lowWarn = true; this.game.ui.toast(K.spec?.ev ? '🔋 Batarya azaldı — 📱 Yol Yardımı' : '⛽ Yakıt azaldı — 📱 Yol Yardımı', 'warn'); } if (this.fuel > 20) this._lowWarn = false; }
    const rolling = K.spec ? (surf === 'road' || surf === 'conc' ? 0 : 0.9) + (this.broken ? 2.5 : 0) : (surf === 'road' ? 0.35 : 1.2) + (this.broken ? 2.5 : 0); // spec araçlarda direnç driveStep'te
    vF -= vF * (rolling * 0.25 + (K.spec ? 0 : 0.0015) * Math.abs(vF)) * dt;
    if (!inp.throttle && !inp.brake && Math.abs(vF) < 0.3 && Math.abs(this.slopeF || 0) < 0.04) vF *= 0.8;
    if (inp.hand) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 6 * dt);
    // eğim (bayır): yerçekimi bileşeni — yokuş aşağı hızlanır, yukarı yavaşlar; el freni yokuşta tutar
    const H = env.heightAt, h0 = H(this.x, this.z), gx = (H(this.x + 1, this.z) - H(this.x - 1, this.z)) / 2, gz = (H(this.x, this.z + 1) - H(this.x, this.z - 1)) / 2;
    this.slopeF = gx * fx + gz * fz; this.slopeR = gx * rx + gz * rz;
    if (Math.abs(this.slopeF) > 0.005 || Math.abs(this.slopeR) > 0.005) {
      if ((inp.hand || (!inp.throttle && !inp.brake)) && Math.abs(vF) < 1.5) vF *= 0.5; else vF -= 9.81 * this.slopeF * dt * (this.mass > 1700 ? 1.15 : 1);
      vR -= 9.81 * this.slopeR * dt * 0.35;
    }
    // yanal tutuş
    let grip = K.grip * (env.wet && surf === 'road' ? 0.62 : 1) * (surf === 'sand' ? 0.45 : surf === 'grass' || surf === 'dirt' ? 0.6 : 1);
    // Gerçekçi sürüş (oyuncunun aracı, ayarlardan kapatılabilir): lastik yanal kuvveti doyar. En fazla ≈1,9 g (kuru, sedan);
    // ıslakta, çimde, kumda orantılı düşer. Frenle girişte ön aksa yük biner → tutuş %10 artar (ağırlık transferi).
    const realistic = !!this.driver?.isPlayer && this.game?.handling !== 'arcade' && !K.bike;
    const latMax = realistic ? 9.81 * 1.9 * (grip / 8.5) * (inp.brake > 0 && vF > 5 ? 1.1 : 1) : Infinity;
    if (inp.hand) grip *= 0.16;
    if (inp.throttle > 0 && Math.abs(inp.steer) > 0.3 && vF > 8) grip *= (K.rg || 1);
    const slip = Math.abs(vR);
    const dec = vR * (1 - Math.exp(-grip * dt));
    vR -= realistic && !inp.hand ? Math.sign(dec) * Math.min(Math.abs(dec), latMax * dt) : dec; // tutuş sınırını aşan yanal hız kayma olarak kalır
    // direksiyon
    const steerTarget = inp.steer * 0.62 / (1 + Math.abs(vF) * 0.045);
    this.steer += (steerTarget - this.steer) * Math.min(1, dt * 7);
    let yawTarget = -vF * Math.tan(this.steer) / (K.l * 0.6) * (K.turn || 1);
    if (realistic && !inp.hand) { const wMax = latMax * 1.08 / Math.max(Math.abs(vF), 3); yawTarget = Math.max(-wMax, Math.min(wMax, yawTarget)); } // limitte hafif önden kayma
    const yawResp = inp.hand ? 3.5 : 9;
    this.w += (yawTarget * (inp.hand ? 1.35 : 1) - this.w) * Math.min(1, dt * yawResp);
    this.vx = fx * vF + rx * vR; this.vz = fz * vF + rz * vR;
    this.x += this.vx * dt; this.z += this.vz * dt; this.a += this.w * dt;
    const yPrev = this.y; this.y = env.heightAt(this.x, this.z);
    // görsel süspansiyon
    const accel = (vF - (this._lastVF ?? vF)) / Math.max(dt, 1e-3); this._lastVF = vF;
    if (K.bike) {
      this.pitch += ((-accel * 0.006) - this.pitch) * Math.min(1, dt * 6); this.pitch = Math.max(-0.07, Math.min(0.07, this.pitch));
      this.roll += ((this.w * vF * 0.004 * (K.roll || 1)) - this.roll) * Math.min(1, dt * 6); this.roll = Math.max(-0.5, Math.min(0.5, this.roll));
    } else this.suspension(dt, accel, vF, surf, yPrev);
    if (nitroOn && Math.random() < dt * 40) { const bx = this.x - fx * (this.hz + 0.2), bz = this.z - fz * (this.hz + 0.2); env.fx.fire(bx, 0.5 + this.y, bz, 0.45); }
    { const dw = vF * dt / 0.36; this.wheelSpin += Math.sign(dw) * Math.min(Math.abs(dw), 0.3); }
    // lastik izi + duman
    const skidding = (slip > 3.2 && Math.abs(vF) > 3) || (inp.brake > 0 && vF > 9 && inp.brake > 0.5) || (inp.hand && Math.abs(vF) > 6) || (inp.throttle > 0 && Math.abs(vF) < 4 && power > 0 && this.driver?.isPlayer && env.keysBurnout);
    this.skidding = skidding;
    if (skidding) {
      for (const wh of this.wheels) if (!wh.front || inp.brake > 0.5) {
        const wx = this.x + rx * wh.sx * (this.hx - 0.1) + fx * wh.sz * (this.hz - 0.85), wz = this.z + rz * wh.sx * (this.hx - 0.1) + fz * wh.sz * (this.hz - 0.85);
        if (surf === 'road' || surf === 'conc') env.fx.skid(wh.sx + '' + wh.sz, wx, wz, this);
        if (Math.random() < dt * 30) env.fx.tireSmoke(wx, wz, surf === 'sand' || surf === 'dirt' || surf === 'grass', env.wet);
      }
    } else env.fx.endSkid(this);
    // hasar dumanı / alev
    const ex = this.x + fx * (this.hz - 0.9), ez = this.z + fz * (this.hz - 0.9);
    if (this.hp < 60 && !this.exploded) { const rate = this.hp < 30 ? 22 : 8; if (Math.random() < dt * rate) env.fx.engineSmoke(ex, 1.1 + this.y, ez, this.hp < 30, [env.wind[0] - this.vx * 0.2, env.wind[1] - this.vz * 0.2]); }
    if (this.broken && !this.exploded) {
      this.burnT += dt; if (Math.random() < dt * 40) env.fx.fire(ex, 1.1 + this.y, ez, 0.8 + this.burnT * 0.08);
      if (Math.random() < dt * 4) env.fx.sparks(ex, 0.9, ez, 2);
      if (this.burnT > 10) this.explode(env);
    }
    if (this.exploded && Math.random() < dt * 6) env.fx.engineSmoke(this.x, 1.2, this.z, true);
    // polis sireni
    if (this.isEmergency) {
      this.sirenT += dt;
      const on = this.siren && !this.broken; const ph = Math.floor(this.sirenT * 6) % 2;
      this.sirenR.material.color.set(on && ph ? 0xff2020 : 0x550000); this.sirenB.material.color.set(on && !ph ? (this.isPolice ? 0x2040ff : 0xffffff) : 0x000055);
      this.sirenGlow.material.opacity = on ? 0.5 : 0; this.sirenGlow.material.color.set(ph ? 0xff2020 : 0x2040ff);
    }
    // farlar
    const night = env.night;
    this.cone.visible = Boolean(night && this.headlightsOk && !this.exploded && (this.driver || this.ai));
    this.cone.material.uniforms.beamOpacity.value = this.cone.visible
      ? 0.28 * (this.lights.fl.visible && this.lights.fr.visible ? 1 : 0.55) : 0;
    const braking = inp.brake > 0 && vF > 0.5;
    const illuminated = night && (this.driver || this.ai || this.lightsOn) && !this.exploded;
    for (const k of ['fl', 'fr']) this.lights[k].material.emissiveIntensity = illuminated ? 3.5 : 0;
    for (const k of ['rl', 'rr']) this.lights[k].material.emissiveIntensity = braking ? 3.0 : illuminated ? 1.4 : 0;
    for (const k of ['rl', 'rr']) this.lights[k].material.color.set(braking ? 0xff2a2a : night && this.driver ? 0xb81818 : 0x6a1010);
    if (this.flares) { const lit = (night || env.wet) && !this.exploded && (this.driver || this.ai || this.lightsOn), fl = 0.92 + Math.random() * 0.08;
      for (const [src, sp, ty] of this.flares) { const on = lit && src.visible && (ty === 'h' || night || braking); sp.visible = on; if (on) sp.scale.setScalar(ty === 'h' ? (this.K.bike ? 2.2 : 2.6) * fl * (night ? 1 : 0.7) : braking ? 1.9 : 1.05); } }
    this.sync();
  }
  sync() {
    this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.order = 'YXZ'; this.mesh.rotation.y = this.a;
    this.tiltX = (this.tiltX || 0) + ((-Math.atan(this.slopeF || 0)) - (this.tiltX || 0)) * 0.25; this.tiltZ = (this.tiltZ || 0) + ((Math.atan(this.slopeR || 0)) - (this.tiltZ || 0)) * 0.25;
    this.mesh.rotation.x = this.tiltX; this.mesh.rotation.z = this.tiltZ;
    this.body.rotation.x = this.pitch; this.body.rotation.z = this.K.bike && !this.driver && !this.ai ? 0.22 : this.roll;
    if (!this.K.bike) this.body.position.y = this.heave || 0;
    for (const wh of this.wheels) { wh.piv.rotation.y = wh.front ? -this.steer : 0; wh.wm.rotation.x = this.wheelSpin; }
  }
  // Yay-sönümleyici süspansiyon (gövde: baş vurma, yalpa, sekme). ~1,7 Hz, sönüm oranı ~0,32: frenden sonra gövde bir kez
  // ileri-geri salınıp oturur; ağır araçlar daha yumuşak. Bozuk zemin ve kaldırım/yükseklik değişimi gövdeyi zıplatır.
  suspension(dt, accel, vF, surf, yPrev) {
    const K = this.K, k = 140 / Math.sqrt((K.mass || 1300) / 1300), c = 2 * 0.32 * Math.sqrt(k);
    const tP = Math.max(-0.08, Math.min(0.08, -accel * 0.006)), tR = Math.max(-0.13, Math.min(0.13, this.w * vF * 0.004 * (K.roll || 1)));
    this.pitchV = (this.pitchV || 0) + (k * (tP - this.pitch) - c * this.pitchV) * dt; this.pitch += this.pitchV * dt;
    this.rollV = (this.rollV || 0) + (k * (tR - this.roll) - c * this.rollV) * dt; this.roll += this.rollV * dt;
    this.heave = this.heave || 0; this.heaveV = (this.heaveV || 0) + (k * -this.heave - c * this.heaveV) * dt; this.heave += this.heaveV * dt;
    const sp = Math.abs(vF);
    if (sp > 2.5) {
      const rough = surf === 'dirt' || surf === 'grass' || surf === 'sand' ? 1 : 0.1;
      if (Math.random() < dt * sp * 0.35) { const kick = (Math.random() - 0.5) * rough * Math.min(1, sp / 14); this.heaveV += kick * 0.5; this.pitchV += kick * 0.35; this.rollV += (Math.random() - 0.5) * rough * 0.25; }
      const dy = this.y - (yPrev ?? this.y); if (Math.abs(dy) > 0.04) { this.heaveV -= dy * 6; this.pitchV += dy * Math.sign(vF) * 3; } // kaldırım/tümsek
    }
    if (!Number.isFinite(this.pitch + this.roll + this.heave + this.pitchV + this.rollV + this.heaveV)) { this.pitch = this.roll = this.heave = this.pitchV = this.rollV = this.heaveV = 0; }
    this.pitch = Math.max(-0.11, Math.min(0.11, this.pitch)); this.roll = Math.max(-0.16, Math.min(0.16, this.roll)); this.heave = Math.max(-0.09, Math.min(0.09, this.heave));
  }
  // Çarpışma darbesi: (lx,lz) yerel temas, nx/nz dünya normali (araçtan dışarı), dv hız değişimi
  impact(cxw, czw, nx, nz, dv, env, opts = {}) {
    if (!Number.isFinite(dv) || !Number.isFinite(nx) || !Number.isFinite(nz)) return 0; // geçersiz temas (ör. çakışık merkez) yok sayılır
    if (this.K.bike && dv > 7 && this.driver) this.ejectT = dv;
    if (dv < 1.2) return 0;
    if (!this.K.bike) { // gövde sarsıntısı: darbe yönüne göre baş vurma/yalpa, ağır araçta daha az
      const m = Math.min(dv, 14) * Math.sqrt(1300 / (this.K.mass || 1300)), ca = Math.cos(this.a), sa = Math.sin(this.a);
      const lfz = nx * sa + nz * ca, lrx = nx * ca - nz * sa; // normali yerel eksenlere
      this.pitchV = (this.pitchV || 0) + lfz * m * 0.09; this.rollV = (this.rollV || 0) - lrx * m * 0.11; this.heaveV = (this.heaveV || 0) + m * 0.025;
    }
    const { fx, fz, rx, rz } = axes(this.a);
    const dx = cxw - this.x, dz = czw - this.z; const lx = dx * rx + dz * rz, lz = dx * fx + dz * fz;
    const region = Math.abs(lz) / this.hz > Math.abs(lx) / this.hx * 0.9 ? (lz > 0 ? 'front' : 'rear') : (lx > 0 ? 'left' : 'right');
    const dmg = Math.max(0, (dv - 1.6)) * (opts.mult || 3.4);
    this.applyDamage(dmg, region, lx, lz, dv, env);
    return dmg;
  }
  // kayıttan göçükleri yeniden uygula (kaporta, kırık farlar) — can/duman zaten hp'den gelir
  // LOD: uzak araçta küçük parçalar (farlar, parlamalar, tampon/ayna gibi ufak mesh'ler) gizlenir; gövde/cam/tekerlek kalır
  setLod(far) {
    if (this._lod === far) return; this._lod = far; const keep = new Set([this.bodyMesh, this.cabMesh]);
    this.body.traverse(o => { if ((o.isMesh || o.isSprite) && !keep.has(o) && o !== this.body) { if (far) { o.userData._v = o.visible; o.visible = false; } else if (o.userData._v !== undefined) { o.visible = o.userData._v; delete o.userData._v; } } });
    if (!this.K?.bike) for (const w of this.wheels || []) w.wm.visible = !far; // uzak araçta tekerlek görünmez (yukarıdan kamera)
  }
  restoreDamage(rec) {
    if (!rec?.dents || !this.bodyGeo) return; for (const [lx, lz, sev] of rec.dents) { this.dent(this.bodyGeo, this.bodyOrig, lx, 0, lz, sev, 1.1, this.bodyMesh.position.y); if (this.cabGeo) this.dent(this.cabGeo, this.cabOrig, lx, 0, lz - this.cabMesh.position.z, sev * 0.6, 0.9, this.cabMesh.position.y); }
    if (rec.dmg) { Object.assign(this.dmg, rec.dmg); if (this.dmg.front > 0.35) { this.lights.fl.visible = this.lights.fr.visible = false; } if (this.dmg.rear > 0.35) { this.lights.rl.visible = this.lights.rr.visible = false; } }
  }
  applyDamage(dmg, region, lx, lz, dv, env) {
    if (this.exploded) return;
    this.hp = Math.max(0, this.hp - dmg * (1 - (this.K.armor || 0))); this.dmg[region] = Math.min(1, this.dmg[region] + dmg / 60);
    // göçük: gövde köşelerini içeri it
    const sev = Math.min(0.45, dv * 0.03 + dmg * 0.008);
    if (this.rec) { const D = (this.rec.dents ||= []); D.push([+lx.toFixed(2), +lz.toFixed(2), +sev.toFixed(3), region]); if (D.length > 30) D.shift(); this.rec.dmg = { ...this.dmg }; } // kalıcı göçük kaydı
    this.dent(this.bodyGeo, this.bodyOrig, lx, 0.0, lz, sev, 1.1, this.bodyMesh.position.y);
    this.dent(this.cabGeo, this.cabOrig, lx, 0, lz - (this.cabMesh.position.z), sev * 0.6, 0.9, this.cabMesh.position.y);
    // farlar / stoplar kırılsın
    const lt = region === 'front' ? ['fl', 'fr'] : region === 'rear' ? ['rl', 'rr'] : [];
    for (const k of lt) { const L = this.lights[k]; if (L.visible && (this.dmg[region] > 0.35 || dv > 9) && (Math.random() < 0.6 || Math.abs((k.endsWith('l') ? 1 : -1) * this.hx * 0.35 - lx) < 0.6)) { L.visible = false; env.fx.sparks(this.x + Math.sin(this.a) * this.hz * (region === 'front' ? 1 : -1), 0.7, this.z + Math.cos(this.a) * this.hz * (region === 'front' ? 1 : -1), 6, 0, 0, [0.9, 0.95, 1]); env.audio?.glass(); } }
    // tampon düşsün
    if ((region === 'front' || region === 'rear') && this.dmg[region] > 0.6 && this.bumpers[region] && this.bumpers[region].parent) {
      const b = this.bumpers[region]; b.updateWorldMatrix(true, false); b.getWorldPosition(tmpV); this.body.remove(b);
      const m = b.clone(); m.rotation.y = this.a; env.fx.addDebris(m, tmpV.x, tmpV.y, tmpV.z, this.vx * 0.5 + (Math.random() - .5) * 2, 2, this.vz * 0.5 + (Math.random() - .5) * 2); this.bumpers[region] = null;
    }
    if (this.hp <= 0 && !this.broken) { this.broken = true; this.burnT = 0; env.onCarBroken?.(this); }
  }
  dent(geo, orig, lx, ly, lz, sev, radius, yOff) {
    const p = geo.attributes.position, c = geo.attributes.color; let changed = false;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const d = Math.hypot(vx - lx, vz - lz); if (d > radius) continue;
      const f = (1 - d / radius) ** 1.5 * sev;
      // merkeze doğru it + biraz aşağı
      const ox = orig[i * 3], oz = orig[i * 3 + 2];
      let nx = vx - vx * f * 0.6 * (Math.abs(lx) > Math.abs(lz) * 0.4 ? 1 : 0.3), nz = vz - vz * f * 0.35 * (Math.abs(lz) > Math.abs(lx) ? 1 : 0.2);
      // çok fazla ezilmeyi önle
      if (Math.abs(nx) < Math.abs(ox) * 0.55) nx = ox * 0.55; if (Math.abs(nz) < Math.abs(oz) * 0.75) nz = oz * 0.75;
      p.setXYZ(i, nx + (Math.random() - .5) * f * 0.15, vy - f * 0.18 * (vy > 0 ? 1 : 0), nz);
      const m = Math.max(0.55, 1 - f * 1.2); c.setXYZ(i, Math.max(0.12, c.getX(i) * m), Math.max(0.12, c.getY(i) * m * 0.99), Math.max(0.12, c.getZ(i) * m * 0.97)); changed = true;
    }
    if (changed) { p.needsUpdate = true; c.needsUpdate = true; geo.computeVertexNormals(); }
  }
  explode(env) {
    if (this.exploded) return; this.exploded = true; this.broken = true; this.hp = 0;
    env.fx.explosion(this.x, this.z, (s) => env.shake(s)); env.audio?.explosion(this.x, this.z);
    for (const m of this.mats) if (m.color) m.color.set(0x1a1714); this.glassMat.color.set(0x111111);
    for (const k in this.lights) this.lights[k].visible = false;
    this.vx += (Math.random() - .5) * 3; this.vz += (Math.random() - .5) * 3; this.w += (Math.random() - .5) * 2;
    env.onExplosion?.(this.x, this.z, this);
  }
  repair(newColor) {
    this.hp = 100; this.broken = false; this.exploded = false; this.burnT = 0; this.dmg = { front: 0, rear: 0, left: 0, right: 0 };
    this.bodyGeo.attributes.position.array.set(this.bodyOrig); this.bodyGeo.attributes.position.needsUpdate = true; this.bodyGeo.attributes.color.array.fill(1); this.bodyGeo.attributes.color.needsUpdate = true; this.bodyGeo.computeVertexNormals();
    this.cabGeo.attributes.position.array.set(this.cabOrig); this.cabGeo.attributes.position.needsUpdate = true; this.cabGeo.attributes.color.array.fill(1); this.cabGeo.attributes.color.needsUpdate = true; this.cabGeo.computeVertexNormals();
    for (const k in this.lights) this.lights[k].visible = true;
    for (const s of ['front', 'rear']) if (!this.bumpers[s]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(this.K.w * 1.02, 0.22, 0.22), new THREE.MeshPhongMaterial({ color: 0xcfcfcf, shininess: 90 })); b.position.set(0, 0.42, (s === 'front' ? 1 : -1) * (this.hz + 0.06)); this.body.add(b); this.bumpers[s] = b;
    }
    if (newColor) {
      this.color = newColor;
      if (this.shell) { this.paintMat.color.set(newColor); this.paintCabRoof(newColor); }
      else { const nm = bodyMaterials(newColor, this.kind, this.simplePaint); this.bodyMesh.material = nm; this.mats = nm; this.cabMesh.material = [this.glassMat, this.glassMat, nm[2], this.glassMat, this.glassMat, this.glassMat]; }
    }
    this.glassMat.color.set(0xffffff);
  }
  setXray(color) {
    if (this._xrayColor === color) return; this._xrayColor = color;
    if (this._xray) { for (const m of this._xray) m.parent?.remove(m); this._xray = null; }
    if (!color) return; const mat = xrayMat(color); this._xray = [];
    for (const o of [this.bodyMesh, this.cabMesh]) { if (!o) continue; const x = new THREE.Mesh(o.geometry, mat); x.userData.xray = true; x.renderOrder = 50; o.add(x); this._xray.push(x); }
  }
  dispose() {
    this.game.scene.remove(this.mesh);
    // Araca özel tüm geometriler GPU'dan bırakılır (eskiden yalnız gövde/kabin bırakılıyordu → trafik araçları her silinişte ~2 geometri sızdırıyordu)
    const shared = new Set(_wheelGeos.values());
    this.mesh.traverse(o => { if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose(); });
    this.bodyGeo?.dispose(); this.cabGeo?.dispose(); this.cone?.material.dispose(); // far konisi araca özel ShaderMaterial
  }
}
