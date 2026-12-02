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
    g.staticInteracts.push({ world: 'oakridge', r: 3.5, cond: () => { this.ensureHoop(); return !g.mission?.busy && !g.playerCar && !this.busy; }, pos: () => this.hoopSpot, label: () => `[E] Basket at (10 atış${g.story.bballBest ? ' · rekor ' + g.story.bballBest : ''})`, fn: () => this.basketball() });
    g.staticInteracts.push({ world: 'boston', r: 3.2, cond: () => !g.mission?.busy && !g.playerCar && !this.busy && (g.story.chapter || 1) >= 3, pos: () => g.world.L.elenaCafe, label: () => '[E] Kafede vardiya al (5 müşteri)', fn: () => this.cafe() });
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
        const key = (e) => { if (e.code === 'Space' || e.key === 'e' || e.key === 'E') { e.preventDefault(); e.stopImmediatePropagation(); hit(); } };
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
  // Oakridge parkı: basket potası (dünya değişince yeniden kurulur), atış yeri potanın 4.5 m önü
  ensureHoop() {
    const g = this.g; if (this.hoopW === g.world) return; this.hoopW = g.world; const P = g.world.L.park; if (!P) return;
    let c = { x: P.x, z: P.z }; for (let r = 14; r < 40; r += 2) { let ok = false; for (let k = 0; k < 8; k++) { const x = P.x + Math.cos(k) * r, z = P.z + Math.sin(k) * r; if (!g.blockedAt(x, z, 3) && !g.world.onRoad?.(x, z)) { c = { x, z }; ok = true; break; } } if (ok) break; }
    const G = new THREE.Group(), y = g.world.heightAt?.(c.x, c.z) || 0, L = (col) => new THREE.MeshLambertMaterial({ color: col });
    const court = new THREE.Mesh(new THREE.PlaneGeometry(8, 9), L(0x8a5236)); court.rotation.x = -Math.PI / 2; court.position.set(0, 0.03, 2.5); court.receiveShadow = true; G.add(court);
    const line = new THREE.Mesh(new THREE.RingGeometry(3.9, 4.0, 32, 1, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xf2f2f2 })); line.rotation.x = -Math.PI / 2; line.position.set(0, 0.04, 0.6); G.add(line);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.05, 8), L(0x333a40)); pole.position.set(0, 1.52, -0.4); G.add(pole);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.05, 0.05), L(0xf4f4f4)); board.position.set(0, 3.3, 0); G.add(board);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 6, 16), new THREE.MeshLambertMaterial({ color: 0xe8541c })); rim.rotation.x = Math.PI / 2; rim.position.set(0, 3.05, 0.3); G.add(rim);
    G.position.set(c.x, y, c.z); g.world.group.add(G); this.hoopPos = { x: c.x, y: y + 3.05, z: c.z + 0.3 }; this.hoopSpot = { x: c.x, z: c.z + 4.8 };
  }
  // 10 atış: güç çubuğu salınır, yeşilde bırak → top yay çizer (gerçek zamanlı animasyon), isabet sayılır; 6 sn tepkisizlikte atış kaçar
  async basketball() {
    const g = this.g; if (this.busy) return; this.busy = true; g.paused = true; const H = this.hoopPos, p = g.player; p.x = this.hoopSpot.x; p.z = this.hoopSpot.z; p.a = Math.PI; p.sync?.();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshLambertMaterial({ color: 0xd2691e })); g.scene.add(ball);
    const el = document.createElement('div'); el.style.cssText = 'position:fixed;left:50%;bottom:14%;transform:translateX(-50%);width:min(420px,86vw);background:rgba(20,16,12,.88);border-radius:12px;padding:12px 16px;color:#eee;font:14px Trebuchet MS;z-index:60;text-align:center';
    document.body.appendChild(el); let made = 0;
    for (let shot = 1; shot <= 10; shot++) {
      const zone = shot <= 4 ? 0.22 : shot <= 8 ? 0.16 : 0.11, z0 = 0.3 + Math.random() * (0.55 - zone);
      el.innerHTML = `<div style="font:16px Georgia;color:#ffb36a">🏀 Atış ${shot}/10 · Basket: ${made}</div><div style="opacity:.8;margin:4px 0 8px">${shot <= 4 ? 'Serbest atış' : shot <= 8 ? 'Orta mesafe' : 'Üçlük'} — <b>[E] / Boşluk</b> ya da dokun</div><div id="bb" style="position:relative;height:20px;background:#2d2620;border-radius:10px;overflow:hidden;cursor:pointer"><div style="position:absolute;left:${z0 * 100}%;width:${zone * 100}%;top:0;bottom:0;background:#3fae5a"></div><div id="bn" style="position:absolute;top:-2px;bottom:-2px;width:4px;background:#fff"></div></div>`;
      const t = await new Promise((resolve) => { let v = 0, dir = 1, done = false, last = performance.now(); const sp = 1.2 + shot * 0.06;
        const tick = (now) => { if (done) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; v += dir * sp * dt; if (v > 1) { v = 1; dir = -1; } if (v < 0) { v = 0; dir = 1; } const n = el.querySelector('#bn'); if (n) n.style.left = `calc(${v * 100}% - 2px)`; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
        const fin = () => { if (done) return; done = true; removeEventListener('keydown', key, true); clearTimeout(to); resolve(v); }; const key = (e) => { if (e.code === 'Space' || e.key === 'e' || e.key === 'E') { e.preventDefault(); e.stopImmediatePropagation(); fin(); } };
        addEventListener('keydown', key, true); el.querySelector('#bb').addEventListener('pointerdown', fin); const to = setTimeout(() => { if (!done) { done = true; removeEventListener('keydown', key, true); resolve(-1); } }, 6000); });
      const ok = t >= z0 && t <= z0 + zone, miss = ok ? 0 : (t < z0 ? -1 : 1) * (0.6 + Math.random() * 0.4); if (ok) made++;
      const dist = shot <= 4 ? 4.6 : shot <= 8 ? 5.6 : 6.75, sx = H.x, sz = H.z + dist, sy = (g.world.heightAt?.(sx, sz) || 0) + 2.1;
      await new Promise((r) => { const t0 = performance.now(); const ex = H.x + miss * 0.35, ez = H.z - miss * 0.25; const fr = () => { const u = Math.min(1, (performance.now() - t0) / 900); ball.position.set(sx + (ex - sx) * u, sy + (H.y + 0.15 - sy) * u + Math.sin(u * Math.PI) * 2.2, sz + (ez - sz) * u); if (u < 1) requestAnimationFrame(fr); else { if (ok) { g.audio.pickup?.(); } else g.audio.tone?.({ f0: 220, f1: 150, dur: 0.15, gain: 0.08 }); setTimeout(r, 350); } }; requestAnimationFrame(fr); });
    }
    g.scene.remove(ball); el.remove(); g.paused = false; g.clock?.getDelta(); this.busy = false;
    const best = g.story.bballBest || 0; if (made > best) g.story.bballBest = made;
    g.ui.toast(`🏀 10 atışta ${made} basket${made > best ? ' — yeni rekor!' : ''}`, made >= 7 ? 'good' : '');
    if (made >= 8 && !g.story.bballMem) { g.story.bballMem = 1; g.remember?.(`🏀 Oakridge parkında 10 atışta ${made} basket`); }
    g.save?.({});
  }
  // Boston Kampüs Kafesi yarı zamanlı iş: sipariş 2.5 sn görünür, sonra hafızadan sırayla hazırla (1–6 tuşları ya da dokun), Ver ile teslim. Doğru → bahşiş.
  async cafe() {
    const g = this.g; if (this.busy) return; this.busy = true; g.paused = true;
    const MENU = [['☕', 'Espresso'], ['🥛', 'Latte'], ['🫖', 'Çay'], ['🍪', 'Kurabiye'], ['🧁', 'Muffin'], ['🥪', 'Sandviç']];
    const el = document.createElement('div'); el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(460px,92vw);background:rgba(28,20,14,.94);border-radius:14px;padding:16px;color:#f2e6d6;font:14px Trebuchet MS;z-index:60;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.6)';
    document.body.appendChild(el); let good = 0, tips = 0;
    for (let c = 1; c <= 5; c++) {
      const n = c <= 2 ? 2 : c <= 4 ? 3 : 4, order = Array.from({ length: n }, () => (Math.random() * MENU.length) | 0);
      el.innerHTML = `<div style="font:16px Georgia;color:#ffcf8a">☕ Müşteri ${c}/5</div><div style="margin:10px 0;font-size:34px;letter-spacing:6px">${order.map(i => MENU[i][0]).join(' ')}</div><div style="opacity:.75">Siparişi aklında tut…</div>`;
      await new Promise(r => setTimeout(r, 1300 + n * 450));
      const pickd = []; const res = await new Promise((resolve) => {
        const draw = () => { el.innerHTML = `<div style="font:16px Georgia;color:#ffcf8a">☕ Müşteri ${c}/5 — ${n} ürün</div><div style="min-height:44px;margin:8px 0;font-size:30px;letter-spacing:5px">${pickd.map(i => MENU[i][0]).join(' ') || '<span style="font-size:14px;opacity:.6">sırayla seç</span>'}</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${MENU.map((m, i) => `<button data-i="${i}" style="padding:8px 4px;border-radius:8px;border:0;background:#4a3524;color:#f2e6d6;font:14px Trebuchet MS;cursor:pointer">${i + 1}. ${m[0]} ${m[1]}</button>`).join('')}</div><div style="margin-top:8px;display:flex;gap:6px;justify-content:center"><button data-x="undo" style="padding:7px 12px;border-radius:8px;border:0;background:#6b4a30;color:#fff">⌫ Geri</button><button data-x="serve" style="padding:7px 16px;border-radius:8px;border:0;background:#3fae5a;color:#fff">Ver (Enter)</button></div>`;
          el.querySelectorAll('button[data-i]').forEach(b => b.onclick = () => add(+b.dataset.i)); el.querySelector('[data-x=undo]').onclick = () => { pickd.pop(); draw(); }; el.querySelector('[data-x=serve]').onclick = fin; };
        const add = (i) => { if (pickd.length < 6) { pickd.push(i); g.audio.tone?.({ f0: 900, f1: 1000, dur: 0.04, gain: 0.05 }); draw(); } };
        let done = false; const fin = () => { if (done) return; done = true; removeEventListener('keydown', key, true); clearTimeout(to); resolve(pickd.length === order.length && pickd.every((v, k) => v === order[k])); };
        const key = (e) => { const d = +e.key; if (d >= 1 && d <= 6) { e.preventDefault(); e.stopImmediatePropagation(); add(d - 1); } else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); fin(); } else if (e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); pickd.pop(); draw(); } };
        addEventListener('keydown', key, true); draw(); const to = setTimeout(fin, 20000); // süre dolunca teslim edilir (kilit yok)
      });
      if (res) { good++; const tp = 2 + n; tips += tp; el.innerHTML = `<div style="font-size:30px">😊</div><div style="color:#7ee08a">Teşekkürler! Bahşiş +${this.fmt(tp)}</div>`; g.audio.pickup?.(); }
      else el.innerHTML = `<div style="font-size:30px">😕</div><div style="color:#e8846a">Sipariş buydu: ${order.map(i => MENU[i][0]).join(' ')}</div>`;
      await new Promise(r => setTimeout(r, 1100));
    }
    el.remove(); g.paused = false; g.clock?.getDelta(); this.busy = false;
    const wage = 30 + tips; g.money += wage; g.setTime?.((g.time + 2) % 24);
    g.ui.toast(`☕ Vardiya bitti: ${good}/5 doğru sipariş · kazanç +${this.fmt(wage)} (bahşiş ${this.fmt(tips)})`, good >= 3 ? 'good' : '');
    if (!g.story.cafeShift) { g.story.cafeShift = 1; g.remember?.('☕ Kampüs Kafesi\'nde ilk vardiya — önlük, kahve kokusu, ilk bahşiş'); }
    g.save?.({});
  }
}
