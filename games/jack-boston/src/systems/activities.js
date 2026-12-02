// Kültürel aktiviteler. Balıkçılık (Trabzon, Faroz iskelesi): zamanlama mini oyunu → balık sepeti → Balık Pazarı'nda satış.
// Balık türleri Karadeniz'e özgü; kalkan nadir. İlk av ve ilk kalkan anı olarak kaydedilir.
const FISH = [ // ad, olasılık, yeşil bölge genişliği (zorluk), iğne hızı, fiyat ($/adet)
  { id: 'hamsi', n: 'Hamsi', p: 0.62, zone: 0.26, sp: 1.1, price: 4 },
  { id: 'istavrit', n: 'İstavrit', p: 0.22, zone: 0.2, sp: 1.35, price: 6 },
  { id: 'palamut', n: 'Palamut', p: 0.12, zone: 0.14, sp: 1.6, price: 20 },
  { id: 'kalkan', n: 'Kalkan', p: 0.04, zone: 0.09, sp: 1.9, price: 75 },
];
import * as THREE from 'three';
const pick = () => { let r = Math.random(); for (const f of FISH) { if ((r -= f.p) <= 0) return f; } return FISH[0]; };

export class Activities {
  constructor(game) {
    this.g = game; const g = game;
    g.staticInteracts.push({ world: 'trabzon', r: 3.5, cond: () => !g.mission?.busy && !g.playerCar, pos: () => g.world.L.faroz, label: () => '[E] Olta at (balık tut)', fn: () => this.fish() });
    g.staticInteracts.push({ world: 'yayla', r: 4, cond: () => !g.mission?.busy && !g.playerCar && !this.harvest, pos: () => g.world.L.findik, label: () => '[E] Fındık topla (45 sn)', fn: () => this.hazelnut() });
    g.staticInteracts.push({ world: 'trabzon', r: 3.5, cond: () => !g.playerCar && this.basketCount() > 0, pos: () => g.world.L.balikPazari, label: () => `[E] Balıkları sat (${this.basketCount()} adet · ${this.fmt(this.basketValue())})`, fn: () => this.sell() });
  }
  fmt(v) { return this.g.phone?.money ? this.g.phone.money(v) : '$' + v; } // Trabzon'da ₺ gösterimi telefonla aynı
  basket() { return (this.g.story.fish ||= {}); }
  basketCount() { return Object.values(this.basket()).reduce((a, b) => a + b, 0); }
  basketValue() { return Math.round(FISH.reduce((a, f) => a + (this.basket()[f.id] || 0) * f.price, 0) * (this.g.phone?.mult || 1)); }
  // 5 atış; her atışta iğne gidip gelir, yeşil bölgedeyken [E]/[Boşluk]/dokun → balık
  async fish() {
    const g = this.g; if (this.busy) return; this.busy = true; g.paused = true;
    const el = document.createElement('div'); el.id = 'fishui';
    el.style.cssText = 'position:fixed;left:50%;bottom:16%;transform:translateX(-50%);width:min(440px,86vw);background:rgba(14,22,30,.88);border-radius:12px;padding:14px 16px;color:#eee;font:14px Trebuchet MS;z-index:60;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.5)';
    document.body.appendChild(el); const got = []; let firstEver = !g.story.fishStats;
    for (let cast = 1; cast <= 5; cast++) {
      const F = pick(), z0 = 0.15 + Math.random() * (0.7 - F.zone);
      el.innerHTML = `<div style="font:16px Georgia;color:#ffd36a">🎣 Faroz iskelesi — atış ${cast}/5</div><div style="margin:6px 0 10px;opacity:.8">Bir şey vurdu! İğne <b style="color:#7ee08a">yeşilde</b>yken <b>[E] / Boşluk</b> ya da dokun.</div>
        <div id="fbar" style="position:relative;height:22px;background:#24313d;border-radius:11px;overflow:hidden;cursor:pointer"><div style="position:absolute;left:${z0 * 100}%;width:${F.zone * 100}%;top:0;bottom:0;background:#3fae5a"></div><div id="fneedle" style="position:absolute;top:-2px;bottom:-2px;width:4px;background:#fff;border-radius:2px"></div></div><div id="fres" style="height:20px;margin-top:8px"></div>`;
      const res = await new Promise((resolve) => {
        let t = Math.random(), dir = 1, done = false, last = performance.now();
        const tick = (now) => { if (done) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dir * F.sp * dt * 0.9; if (t > 1) { t = 1; dir = -1; } if (t < 0) { t = 0; dir = 1; } const nd = el.querySelector('#fneedle'); if (nd) nd.style.left = `calc(${t * 100}% - 2px)`; requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
        const hit = () => { if (done) return; done = true; cleanup(); resolve(t >= z0 && t <= z0 + F.zone); };
        const key = (e) => { if (e.code === 'Space' || e.key === 'e' || e.key === 'E') { e.preventDefault(); e.stopPropagation(); hit(); } };
        const cleanup = () => { removeEventListener('keydown', key, true); el.querySelector('#fbar')?.removeEventListener('pointerdown', hit); clearTimeout(to); };
        addEventListener('keydown', key, true); el.querySelector('#fbar').addEventListener('pointerdown', hit);
        const to = setTimeout(() => { if (!done) { done = true; cleanup(); resolve(false); } }, 6000); // tepki yoksa balık kaçar (asla kilitlenmez)
      });
      const r = el.querySelector('#fres');
      if (res) { got.push(F); this.basket()[F.id] = (this.basket()[F.id] || 0) + 1; r.innerHTML = `<span style="color:#7ee08a">${F.n} yakaladın!</span>`; g.audio.pickup(); }
      else { r.innerHTML = '<span style="color:#e8846a">Kaçtı…</span>'; g.audio.tone?.({ f0: 300, f1: 180, dur: 0.2, gain: 0.08 }); }
      await new Promise(r2 => setTimeout(r2, 900));
    }
    el.remove(); g.paused = false; g.clock?.getDelta(); this.busy = false;
    const S = (g.story.fishStats ||= { casts: 0, caught: 0, best: null }); S.casts += 5; S.caught += got.length;
    if (got.some(f => f.id === 'kalkan')) { S.best = 'kalkan'; g.remember?.('🐟 Faroz\'da kalkan yakaladın — iskele bir hafta bunu konuştu'); }
    if (firstEver && got.length) g.remember?.('🐟 Faroz iskelesinde ilk balığın');
    g.ui.toast(got.length ? `🎣 Sepette: ${got.map(f => f.n).join(', ')} — Balık Pazarı'nda satabilirsin.` : '🎣 Bugün rast gitmedi. Karadeniz sabır ister.', got.length ? 'good' : '');
    g.setTime?.((g.time + 0.4) % 24); g.save?.({});
  }
  sell() {
    const g = this.g, v = this.basketValue(), n = this.basketCount(); if (!n) return;
    g.money += v; g.story.fish = {}; g.audio.pickup?.(); g.ui.toast(`💰 ${n} balık satıldı: +${this.fmt(v)}`, 'good'); g.trade?.log?.('Balık', v);
  }
  // Fındık hasadı (yayla): bahçeye dağılmış ocakların altındaki fındık kümelerini 45 sn'de topla; kg → ticaret kargosu (Fındık) + yevmiye
  hazelnut() {
    const g = this.g, L = g.world.L.findik, grp = new THREE.Group(), nuts = []; g.world.group.add(grp);
    const bush = new THREE.MeshLambertMaterial({ color: 0x3f6b2a }), nutM = new THREE.MeshLambertMaterial({ color: 0x8a5a2b, emissive: 0x5a3010 });
    const W = g.world; for (let i = 0, tries = 0; i < 14 && tries < 200; tries++) { const a = Math.random() * Math.PI * 2, r = 5 + Math.random() * 13, x = L.x + Math.cos(a) * r, z = L.z + Math.sin(a) * r; if (W.onRoad?.(x, z) || W.onRoad?.(x + 2, z) || W.onRoad?.(x - 2, z) || W.onRoad?.(x, z + 2) || W.onRoad?.(x, z - 2) || g.blockedAt(x, z, 1.5)) continue; i++; const y = W.heightAt?.(x, z) || 0; // yola/binaya taşma
      const b = new THREE.Mesh(new THREE.SphereGeometry(1.1 + Math.random() * 0.5, 8, 6), bush); b.position.set(x, y + 0.9, z); b.scale.y = 0.85; b.castShadow = true; grp.add(b);
      const n = new THREE.Group(); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), nutM); m.position.set((k % 2) * 0.16 - 0.08, 0.1, (k >> 1) * 0.16 - 0.08); n.add(m); } n.position.set(x + 1.3 * Math.cos(a), y, z + 1.3 * Math.sin(a)); grp.add(n); nuts.push(n); }
    let t = 45, got = 0; this.harvest = true; g.ui.toast('🌰 Ocakların dibindeki fındık kümelerini topla! (45 sn)', '');
    const tick = setInterval(() => {
      if (g.paused) return; t -= 0.1; const p = g.player;
      for (const n of nuts) if (n.visible && Math.hypot(n.position.x - p.x, n.position.z - p.z) < 1.6) { n.visible = false; got++; g.audio.pickup?.(); }
      g.ui.setObjective(`🌰 Fındık: <b>${got}/${nuts.length}</b> · ${Math.ceil(t)} sn`);
      if (t <= 0 || got >= nuts.length || g.worldName !== 'yayla') { clearInterval(tick); g.world.group.remove(grp); this.harvest = false; g.ui.setObjective('');
        const kg = got * 2, wage = Math.round(got * 6 * (g.phone?.mult || 1)); if (got) { const C = (g.story.cargo ||= {}); C.findik = (C.findik || 0) + Math.ceil(kg / 4); g.money += wage;
          g.ui.toast(`🌰 ${kg} kg fındık toplandı · yevmiye +${this.fmt(wage)} · ${Math.ceil(kg / 4)} çuval kargoya eklendi (📱 Ticaret)`, 'good');
          if (!g.story.firstHazel) { g.story.firstHazel = 1; g.remember?.('🌰 Yaylada ilk fındık hasadı'); } } else g.ui.toast('🌰 Bu sefer eli boş döndün.', ''); g.save?.({}); }
    }, 100);
  }
}
