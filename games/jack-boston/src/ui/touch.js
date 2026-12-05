// Mobil (yatay) kontroller — GTA: Chinatown Wars düzeni
// Yaya: sol sanal çubuk + sağda VUR/ATEŞ (otomatik nişan), KOŞ, BİN, ETKİLEŞİM, SİPER, SİLAH
// Araç: solda ◀ ▶ direksiyon, sağda GAZ / FREN-GERİ / EL FRENİ / KORNA / İN
// Tüm butonlar gerçek klavye olayı üretir; böylece menüler, mini oyunlar ve ev editörü de aynı şekilde çalışır.
const key = (k, type) => dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true }));

export class TouchControls {
  constructor(game) {
    this.g = game; const T = game.input.touch; T.active = true; document.body.classList.add('touch');
    const root = document.createElement('div'); root.id = 'tc'; document.getElementById('ui').appendChild(root); this.root = root;
    root.innerHTML = `
      <div id="tc-stick"><i></i></div>
      <div class="tc-car-l"><b data-k="a" class="big">◀</b><b data-k="d" class="big">▶</b></div>
      <div class="tc-foot-r">
        <b data-k="q" class="xl red" id="tc-atk">VUR</b>
        <b data-k="shift" class="mid">KOŞ</b>
        <b data-k="f" class="mid" id="tc-f">BİN</b>
        <b data-k="e" class="mid gold" id="tc-e">E</b>
        <b data-k="c" class="sm">SİPER</b>
        <b data-k=" " class="sm" id="tc-jump">ZIPLA</b>
        <b data-k="tab" class="sm" id="tc-w">SİLAH</b>
        <b data-k="g" class="sm" id="tc-g">EKİP</b>
      </div>
      <div class="tc-car-r">
        <b data-k="w" class="xl green">GAZ</b>
        <b data-k="s" class="big">FREN</b>
        <b data-k=" " class="mid">EL FR.</b>
        <b data-k="h" class="sm">KORNA</b>
        <b data-k="n" class="sm gold" id="tc-n">NİTRO</b>
        <b data-k="f" class="sm">İN</b>
        <b data-k="j" class="sm gold" id="tc-j">İŞ</b>
      </div>
      <div class="tc-home-r"><b data-k="e" class="xl gold">E</b><b data-k="b" class="mid">DİZAYN</b><b data-k="r" class="mid">DÖNDÜR</b><b data-k="x" class="sm">SAT</b></div>
      <div class="tc-top"><b data-k="t" class="sm" id="tc-phone">📱</b><b data-k="p" class="sm" id="tc-p">📸</b><b data-k="m" class="sm">♪</b><b data-k="escape" class="sm">❚❚</b></div>`;
    // butonlar
    root.querySelectorAll('b[data-k]').forEach(b => {
      const k = b.dataset.k; const down = (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); key(k, 'keydown'); if (k === 'q') T.fire = true; };
      const up = (e) => { e.preventDefault(); b.classList.remove('on'); key(k, 'keyup'); if (k === 'q') T.fire = false; };
      b.addEventListener('touchstart', down, { passive: false }); b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false });
    });
    // sanal çubuk (yüzen: sol yarıda nereye dokunursan orada belirir)
    const st = root.querySelector('#tc-stick'), knob = st.querySelector('i'); let id = null, cx = 0, cy = 0;
    const zone = document.createElement('div'); zone.id = 'tc-zone'; root.prepend(zone);
    const move = (t) => { let dx = (t.clientX - cx) / 55, dy = (t.clientY - cy) / 55; const L = Math.hypot(dx, dy); if (L > 1) { dx /= L; dy /= L; } T.mx = dx; T.mz = dy; knob.style.transform = `translate(${dx * 45}px,${dy * 45}px)`; };
    zone.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; id = t.identifier; cx = t.clientX; cy = t.clientY; st.style.left = (cx - 70) + 'px'; st.style.top = (cy - 70) + 'px'; st.classList.add('live'); move(t); }, { passive: false });
    zone.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === id) move(t); }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) if (t.identifier === id) { id = null; T.mx = T.mz = 0; knob.style.transform = ''; st.classList.remove('live'); } };
    zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);
    // ev editörü: sahneye dokununca imleç oraya gitsin + tıkla
    game.renderer.domElement.addEventListener('touchstart', (e) => { if (!game.interiorMode) return; const t = e.changedTouches[0]; const r = game.renderer.domElement.getBoundingClientRect(); const M = game.input.mouse; M.x = t.clientX - r.left; M.y = t.clientY - r.top; M.nx = M.x / r.width * 2 - 1; M.ny = -(M.y / r.height) * 2 + 1; }, { passive: true });
  }
  frame() {
    const g = this.g; const mode = g.interiorMode ? 'home' : g.playerCar ? 'car' : 'foot';
    const hidden = g.paused || g.cutscene || g.ui.cineActive;
    if (mode !== this.mode || hidden !== this.hidden) { this.mode = mode; this.hidden = hidden; this.root.className = 'm-' + mode + (hidden ? ' hide' : ''); }
    if (mode === 'foot') {
      const W = g.WEAPONS[g.player.weapon]; const atk = this.root.querySelector('#tc-atk'); const lbl = W.melee ? 'VUR' : 'ATEŞ'; if (atk.textContent !== lbl) atk.textContent = lbl;
      const f = this.root.querySelector('#tc-f'), car = !g.lockCar && g.nearestVehicle(); f.style.opacity = car ? 1 : 0.35; f.textContent = car && car.driver ? 'ÇAL' : 'BİN';
      const e = this.root.querySelector('#tc-e'), ped = g.nearestPed(2.8); const ia = g.interact && Math.hypot(g.interact.x - g.player.x, g.interact.z - g.player.z) < (g.interact.r || 2.5);
      e.style.opacity = ia || ped ? 1 : 0.35; e.textContent = ia ? 'E ★' : ped ? 'KONUŞ' : 'E';
      this.root.querySelector('#tc-w').style.display = Object.keys(g.owned).length > 1 ? '' : 'none';
    }
    const tj = this.root.querySelector('#tc-j'); if (tj) tj.style.display = g.playerCar && (g.playerCar.kind === 'taxi' || g.playerCar.kind === 'ambulance') ? '' : 'none';
    this.root.querySelector('#tc-p').style.display = g.story?.hasSimenaPhoto ? '' : 'none'; { const nb = this.root.querySelector('#tc-n'); if (nb) nb.style.display = g.playerCar?.K?.nitro ? '' : 'none'; } { const gb = this.root.querySelector('#tc-g'); if (gb) gb.style.display = (g.tz && g.tz.active && (g.tz.crew.length || g.tz.crewIdle.length)) ? '' : 'none'; }
  }
  // Dokunmatik ateş: en yakın düşmana otomatik nişan (CTW kilitlenmesi)
  autoAim() {
    const g = this.g, p = g.player; let best = null, bd = 28;
    const fs = Math.sin(p.a), fc = Math.cos(p.a);
    for (const q of g.peds) {
      if (q.dead || q.vehicle || q.down || q.role === 'story' || q.role === 'ally') continue;
      const hostile = q.role === 'gang' || q.state === 'fight' || q.role === 'police' && g.police.stars > 0;
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d > bd) continue;
      const front = (dx * fs + dz * fc) / (d || 1); const score = d - (hostile ? 12 : 0) - front * 4;
      if (!hostile && front < 0.6) continue; if (score < bd) { bd = score; best = q; }
    }
    if (best) return { x: best.x, z: best.z, t: best };
    return { x: p.x + fs * 15, z: p.z + fc * 15 };
  }
}
