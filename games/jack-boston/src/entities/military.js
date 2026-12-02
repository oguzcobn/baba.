// 5 yıldız: KURGUSAL askerî tepki (arcade). Tank: paletler (kayan doku), oyuncuya dönen kule, yükselen namlu, ağır motor sesi.
// Adil oyun: ateşten önce yerde 1.6 sn kırmızı hedef halkası (kaçma şansı), yalnız görüş varsa ve ≤45 m; yavaş (7 m/s), binalardan geçemez; tek tank.
import * as THREE from 'three';

const olive = () => new THREE.MeshPhongMaterial({ color: 0x4a5236, specular: 0x222222, shininess: 18 });
function trackTex() {
  const c = document.createElement('canvas'); c.width = 16; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#1b1b1b'; x.fillRect(0, 0, 16, 64); x.fillStyle = '#3a3a36'; for (let i = 0; i < 8; i++) x.fillRect(0, i * 8, 16, 4);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 6); return t;
}

export class Tank {
  constructor(game, x, z) {
    this.game = game; this.x = x; this.z = z; this.a = 0; this.v = 0; this.hp = 600; this.aimT = 0; this.cool = 3; this.t = 0;
    const G = this.G = new THREE.Group(), m = olive(), dark = new THREE.MeshPhongMaterial({ color: 0x2a2e22 });
    const add = (g, mat, px, py, pz, par = G) => { const o = new THREE.Mesh(g, mat); o.position.set(px, py, pz); o.castShadow = true; par.add(o); return o; };
    // gövde (eğimli ön plaka) + paletler
    const hull = new THREE.BoxGeometry(3.4, 1.0, 7.2); const p = hull.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 3 && p.getY(i) > 0) p.setZ(i, 2.4); hull.computeVertexNormals();
    add(hull, m, 0, 1.15, 0);
    this.trackMat = new THREE.MeshPhongMaterial({ map: trackTex(), shininess: 5 });
    for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(0.9, 1.05, 7.6), this.trackMat, sx * 1.85, 0.55, 0); for (let i = 0; i < 6; i++) { const wg = new THREE.CylinderGeometry(0.42, 0.42, 0.95, 12); wg.rotateZ(Math.PI / 2); add(wg, dark, sx * 1.85, 0.45, -2.9 + i * 1.16); } }
    // kule + namlu (ayrı eksenler)
    this.turret = new THREE.Group(); this.turret.position.set(0, 1.75, -0.4); G.add(this.turret);
    const tg = new THREE.CylinderGeometry(1.35, 1.6, 0.85, 8); add(tg, m, 0, 0.35, 0, this.turret); add(new THREE.BoxGeometry(0.7, 0.35, 0.7), dark, 0.6, 0.9, -0.4, this.turret);
    this.gun = new THREE.Group(); this.gun.position.set(0, 0.45, 1.2); this.turret.add(this.gun);
    const bg = new THREE.CylinderGeometry(0.13, 0.16, 4.6, 10); bg.rotateX(Math.PI / 2); bg.translate(0, 0, 2.3); add(bg, dark, 0, 0, 0, this.gun);
    const mb = new THREE.CylinderGeometry(0.22, 0.22, 0.5, 10); mb.rotateX(Math.PI / 2); add(mb, dark, 0, 0, 4.5, this.gun);
    // ateş uyarı halkası
    this.ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.2, 32), new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0, depthWrite: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.08; game.scene.add(this.ring);
    game.scene.add(G); this.target = { x, z };
  }
  update(dt) {
    const g = this.game, P = g.police, pp = g.playerPos(); this.t += dt;
    const sees = !P.search; const goal = sees ? pp : (P.lastSeen || pp);
    // sürüş: hedefe dön, önü kapalıysa geri/yan dene (binalardan geçmez)
    const dx = goal.x - this.x, dz = goal.z - this.z, d = Math.hypot(dx, dz); let da = Math.atan2(dx, dz) - this.a; da = Math.atan2(Math.sin(da), Math.cos(da));
    this.a += Math.max(-0.6, Math.min(0.6, da)) * dt; const want = d > 18 ? 7 : 0; this.v += (want - this.v) * dt * 0.8;
    const nx = this.x + Math.sin(this.a) * this.v * dt, nz = this.z + Math.cos(this.a) * this.v * dt;
    if (!g.blockedAt(nx + Math.sin(this.a) * 3.5, nz + Math.cos(this.a) * 3.5, 1.8)) { this.x = nx; this.z = nz; } else { this.v = 0; this.a += dt * 0.9; }
    this.trackMat.map.offset.y -= this.v * dt * 0.25;
    this.G.position.set(this.x, (g.world.heightAt?.(this.x, this.z) || 0) + Math.sin(this.t * 9) * 0.02 * this.v, this.z); this.G.rotation.y = this.a;
    // kule oyuncuya döner (sınırlı hız), namlu mesafeye göre yükselir
    let ta = Math.atan2(pp.x - this.x, pp.z - this.z) - this.a - this.turret.rotation.y; ta = Math.atan2(Math.sin(ta), Math.cos(ta)); this.turret.rotation.y += Math.max(-1, Math.min(1, ta)) * dt * 0.9;
    const dist = Math.hypot(pp.x - this.x, pp.z - this.z); this.gun.rotation.x = -Math.min(0.2, dist / 400);
    // ateş: görüş + menzil + kule hizalı → 1.6 sn uyarı → mermi
    this.cool -= dt; const aligned = Math.abs(ta) < 0.12;
    if (this.aimT > 0) { this.aimT -= dt; this.ring.material.opacity = g.a11y?.lowFlash ? 0.55 : 0.35 + 0.35 * Math.sin(this.t * 18); if (this.aimT <= 0) this.fire(); }
    else if (sees && dist < 45 && aligned && this.cool <= 0) { this.aimT = 1.6; this.aimAt = { x: pp.x, z: pp.z }; this.ring.position.x = pp.x; this.ring.position.z = pp.z; g.audio.tone?.({ f0: 900, f1: 1100, dur: 0.15, type: 'square', gain: 0.06 }); }
    else this.ring.material.opacity = 0;
    if (g.audio.ctx && !this.snd) this.audioInit(); if (this.snd) { const dd = Math.hypot(this.x - g.camT.x, this.z - g.camT.z), tt = g.audio.ctx.currentTime; this.snd.g.gain.setTargetAtTime(0.16 * Math.max(0, 1 - dd / 120) ** 1.4, tt, 0.2); this.snd.o.frequency.setTargetAtTime(38 + this.v * 4, tt, 0.2); }
  }
  fire() {
    const g = this.game, t = this.aimAt; this.cool = 6; this.ring.material.opacity = 0;
    const mx = this.x + Math.sin(this.a + this.turret.rotation.y) * 6, mz = this.z + Math.cos(this.a + this.turret.rotation.y) * 6;
    g.fx.muzzleFlash(mx, 2.3, mz, Math.sin(this.a + this.turret.rotation.y), Math.cos(this.a + this.turret.rotation.y), 3); g.audio.gun(this.x, this.z, 'sniper'); g.shake(0.5);
    setTimeout(() => { // isabet: alan etkisi (kurgusal)
      g.fx.explosion(t.x, t.z, (s) => g.shake(s * 0.6)); g.audio.explosion(t.x, t.z);
      for (const p of [g.player, ...g.peds]) { if (p.dead || p.vehicle) continue; const d = Math.hypot(p.x - t.x, p.z - t.z); if (d < 4.5) g.combat.damagePed(p, this, 55 * (1 - d / 6), (p.x - t.x) / (d || 1), (p.z - t.z) / (d || 1), 'bat'); }
      for (const v of g.vehicles) { const d = Math.hypot(v.x - t.x, v.z - t.z); if (d < 5) v.impact(t.x, t.z, (v.x - t.x) / (d || 1), (v.z - t.z) / (d || 1), 30, g.env, { mult: 2 }); }
    }, 350);
  }
  audioInit() {
    const c = this.game.audio.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 40; f.type = 'lowpass'; f.frequency.value = 220; g.gain.value = 0;
    o.connect(f).connect(g).connect(this.game.audio.master); o.start(); this.snd = { o, g };
  }
  dispose() { this.game.scene.remove(this.G, this.ring); if (this.snd) { try { this.snd.o.stop(); this.snd.g.disconnect(); } catch { } } }
}
