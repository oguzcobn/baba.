// İLERLEME: tamamlama yüzdesi, istatistikler ve başarımlar (GTA'daki %100 kontrol listesi gibi).
const K = (g) => (g.story.tlConverted ? 35 : 1);
const S = (g) => (g.story.stats ||= {});
const racesWon = (g) => Object.keys(g.side?.done || {}).filter(k => k.startsWith('race_')).length;
const collected = (g, w) => (g.side?.collected?.[w] || []).length;
const colTotal = (g) => ['oakridge', 'boston', 'trabzon'].reduce((a, w) => a + collected(g, w), 0);
const chDone = (g) => Math.max(0, Math.min(10, (g.story.chapter || 1) - 1));

export const ACH = [
  // Hikâye
  { id: 'ch2', icon: '🌊', name: 'Oakridge\'e Veda', desc: '2. Bölümü bitir', cat: 'Hikâye', ok: g => chDone(g) >= 2 },
  { id: 'ch5', icon: '🎓', name: 'Boston Mezunu', desc: '5. Bölümü bitir', cat: 'Hikâye', ok: g => chDone(g) >= 5 },
  { id: 'ch10', icon: '🏡', name: 'Eve Dönüş', desc: 'Hikâyeyi bitir', cat: 'Hikâye', ok: g => chDone(g) >= 10 },
  { id: 'peace', icon: '🕊', name: 'Arabulucu', desc: 'Trabzon\'da barış yolunu seç', cat: 'Hikâye', ok: g => g.story.choices?.tzPath === 'arabulucu' && chDone(g) >= 8 },
  { id: 'leader', icon: '👑', name: 'Lider', desc: 'Trabzon\'da lider yolunu seç', cat: 'Hikâye', ok: g => g.story.choices?.tzPath === 'lider' && chDone(g) >= 8 },
  // Sürüş
  { id: 'km1', icon: '🚗', name: 'İlk Direksiyon', desc: '1 km araç sür', cat: 'Sürüş', ok: g => (S(g).dist || 0) >= 1000 },
  { id: 'km50', icon: '🛣', name: 'Yolların Kralı', desc: '50 km araç sür', cat: 'Sürüş', ok: g => (S(g).dist || 0) >= 50000, prog: g => [Math.floor((S(g).dist || 0) / 100) / 10, 50] },
  { id: 'walk10', icon: '👟', name: 'Maratoncu', desc: '10 km yürü/koş', cat: 'Sürüş', ok: g => (S(g).walk || 0) >= 10000, prog: g => [Math.floor((S(g).walk || 0) / 100) / 10, 10] },
  { id: 'steal', icon: '🔑', name: 'Anahtarsız', desc: 'Bir araç çal', cat: 'Sürüş', ok: g => (S(g).stolen || 0) >= 1 },
  { id: 'steal25', icon: '🗝', name: 'Usta Hırsız', desc: '25 araç çal', cat: 'Sürüş', ok: g => (S(g).stolen || 0) >= 25, prog: g => [S(g).stolen || 0, 25] },
  { id: 'drift1', icon: '💨', name: 'Kayarak', desc: 'Tek seferde 1.000 drift puanı', cat: 'Sürüş', ok: g => (g.story.bestDrift || 0) >= 1000 },
  { id: 'drift10', icon: '🌪', name: 'Drift Kralı', desc: 'Tek seferde 10.000 drift puanı', cat: 'Sürüş', ok: g => (g.story.bestDrift || 0) >= 10000, prog: g => [g.story.bestDrift || 0, 10000] },
  { id: 'nitro', icon: '🔥', name: 'Ateş Topu', desc: 'Nitroyla 30 sn bas', cat: 'Sürüş', ok: g => (S(g).nitroT || 0) >= 30, prog: g => [Math.round(S(g).nitroT || 0), 30] },
  { id: 'race1', icon: '🏁', name: 'İlk Zafer', desc: 'Bir sokak yarışı kazan', cat: 'Sürüş', ok: g => racesWon(g) >= 1 },
  { id: 'raceAll', icon: '🏆', name: 'Sokakların Efsanesi', desc: 'Tüm 10 yarışı kazan', cat: 'Sürüş', ok: g => racesWon(g) >= 10, prog: g => [racesWon(g), 10] },
  // Polis
  { id: 'td1', icon: '🚓', name: 'Polis Avcısı', desc: 'İlk takedown', cat: 'Polis', ok: g => (g.story.takedowns || 0) >= 1 },
  { id: 'td10', icon: '💥', name: 'Kaos Ustası', desc: '10 takedown', cat: 'Polis', ok: g => (g.story.takedowns || 0) >= 10, prog: g => [g.story.takedowns || 0, 10] },
  { id: 'esc', icon: '👁', name: 'Gölge', desc: 'Polisi atlat', cat: 'Polis', ok: g => (g.story.escapes || 0) >= 1 },
  { id: 'star5', icon: '⭐', name: 'En Çok Aranan', desc: '5 yıldıza ulaş', cat: 'Polis', ok: g => (S(g).maxStars || 0) >= 5 },
  { id: 'busted', icon: '🔗', name: 'Kelepçe', desc: 'Tutuklan (olur böyle şeyler)', cat: 'Polis', ok: g => (S(g).busted || 0) >= 1 },
  // Şehir hayatı
  { id: 'ev5', icon: '🦸', name: 'İyi Kalpli', desc: '5 rastgele olaya yardım et', cat: 'Şehir', ok: g => (g.story.eventsDone || 0) >= 5, prog: g => [g.story.eventsDone || 0, 5] },
  { id: 'ev20', icon: '🏅', name: 'Mahallenin Kahramanı', desc: '20 rastgele olaya yardım et', cat: 'Şehir', ok: g => (g.story.eventsDone || 0) >= 20, prog: g => [g.story.eventsDone || 0, 20] },
  { id: 'taxi', icon: '🚕', name: 'Taksi Şoförü', desc: 'Taksi işinde seviye 3', cat: 'Şehir', ok: g => (g.side?.levels.taxi || 0) >= 2 },
  { id: 'para', icon: '🚑', name: 'Hayat Kurtaran', desc: 'Paramedik işinde seviye 3', cat: 'Şehir', ok: g => (g.side?.levels.para || 0) >= 2 },
  { id: 'col_oak', icon: '🐚', name: 'Kabuk Avcısı', desc: 'Oakridge\'deki 20 deniz kabuğu', cat: 'Şehir', ok: g => collected(g, 'oakridge') >= 20, prog: g => [collected(g, 'oakridge'), 20] },
  { id: 'col_bos', icon: '🎨', name: 'Duvar Sanatçısı', desc: 'Boston\'daki 20 grafiti', cat: 'Şehir', ok: g => collected(g, 'boston') >= 20, prog: g => [collected(g, 'boston'), 20] },
  { id: 'col_tz', icon: '🌰', name: 'Fındık Toplayıcı', desc: 'Trabzon\'daki 20 fındık kesesi', cat: 'Şehir', ok: g => collected(g, 'trabzon') >= 20, prog: g => [collected(g, 'trabzon'), 20] },
  // Ekonomi
  { id: 'car1', icon: '🏷', name: 'İlk Arabam', desc: 'Oto Galeri\'den araba al', cat: 'Ekonomi', ok: g => (g.story.everOwned || []).length >= 1 },
  { id: 'car5', icon: '🅖', name: 'Galerici', desc: '5 farklı model sahibi ol', cat: 'Ekonomi', ok: g => new Set(g.story.everOwned || []).size >= 5, prog: g => [new Set(g.story.everOwned || []).size, 5] },
  { id: 'tune', icon: '🔧', name: 'Tamirci Çırağı', desc: 'İlk tuning', cat: 'Ekonomi', ok: g => (g.story.tuned || 0) >= 1 },
  { id: 'tuneMax', icon: '⚙', name: 'Son Model', desc: 'Bir aracın motorunu ve lastiğini 3. seviyeye çıkar', cat: 'Ekonomi', ok: g => (g.story.garage || []).some(c => c.mods?.eng >= 3 && c.mods?.tire >= 3) || (g.playerCar?.mods?.eng >= 3 && g.playerCar?.mods?.tire >= 3) },
  { id: 'trade1', icon: '📦', name: 'Tüccar', desc: 'Ticaretten ilk kâr', cat: 'Ekonomi', ok: g => (g.story.tradeProfit || 0) > 0 },
  { id: 'trade50', icon: '💼', name: 'Karadeniz Tüccarı', desc: 'Ticaretten toplam 20.000$ (₺700.000) kâr', cat: 'Ekonomi', ok: g => (g.story.tradeProfit || 0) >= 20000 * K(g), prog: g => [Math.round(g.story.tradeProfit || 0), 20000 * K(g)] },
  { id: 'rich', icon: '💰', name: 'Zengin', desc: 'Aynı anda 100.000$ (₺3,5 milyon) biriktir', cat: 'Ekonomi', ok: g => g.money >= 100000 * K(g) },
  // Trabzon
  { id: 'pray', icon: '🕌', name: 'Huzur', desc: 'Bir camide namaz kıl', cat: 'Trabzon', ok: g => (g.story.prayed || 0) >= 1 },
  { id: 'pray10', icon: '📿', name: 'Cemaatin Tanıdık Yüzü', desc: '10 kez namaz kıl', cat: 'Trabzon', ok: g => (g.story.prayed || 0) >= 10, prog: g => [g.story.prayed || 0, 10] },
  { id: 'match', icon: '⚽', name: 'Bordo-Mavi Kalp', desc: 'Papara Park\'ta maç izle', cat: 'Trabzon', ok: g => (g.tz?.matches.seen || 0) >= 1 },
  { id: 'match5', icon: '🎫', name: 'Kombine Sahibi', desc: '5 maç izle', cat: 'Trabzon', ok: g => (g.tz?.matches.seen || 0) >= 5, prog: g => [g.tz?.matches.seen || 0, 5] },
  { id: 'horon', icon: '🎻', name: 'Horoncu', desc: 'Düğünde horonda %70+ ritim', cat: 'Trabzon', ok: g => (g.story.choices?.horon || 0) >= 70 },
  { id: 'turf', icon: '🗺', name: 'Mahallenin Sahibi', desc: 'Bir bölgeyi ele geçir', cat: 'Trabzon', ok: g => Object.values(g.tz?.owner || {}).includes('jack') },
  { id: 'hamsi', icon: '🐟', name: 'Hamsici', desc: 'Hamsi teslimatında seviye 3', cat: 'Trabzon', ok: g => (g.tz?.lvl.hamsi || 0) >= 3 },
  // Genel
  { id: 'hours3', icon: '⏳', name: 'Bir Tur Daha', desc: '3 saat oyna', cat: 'Genel', ok: g => (S(g).time || 0) >= 10800, prog: g => [Math.round((S(g).time || 0) / 60), 180] },
  { id: 'hosp', icon: '🏥', name: 'Geçmiş Olsun', desc: 'Hastanede uyan', cat: 'Genel', ok: g => (S(g).deaths || 0) >= 1 },
];

export class Progress {
  constructor(game) {
    this.g = game; game.progress = this; this.t = 0; this.lastMoney = null; this.lastPos = null;
    const g = game, ent = g.enterVehicle.bind(g); g.enterVehicle = (v, ...a) => { const stolen = v && !v.owned && !v.persistent && (v.driver || v.parked || v.ai) && !(g.mission && g.mission.active); const r = ent(v, ...a); if (stolen && g.playerCar === v) S(g).stolen = (S(g).stolen || 0) + 1; return r; };
    const die = g.onPlayerDeath.bind(g); g.onPlayerDeath = (...a) => { S(g).deaths = (S(g).deaths || 0) + 1; return die(...a); };
    const bus = g.busted.bind(g); g.busted = (...a) => { S(g).busted = (S(g).busted || 0) + 1; return bus(...a); };
  }
  ach() { return (this.g.story.ach ||= {}); }
  update(dt) {
    const g = this.g, st = S(g); if (document.querySelector('#menu')?.style.display !== 'none') return;
    st.time = (st.time || 0) + dt;
    const pp = g.playerPos(); if (this.lastPos && this.lastPos.w === g.worldName) { const d = Math.hypot(pp.x - this.lastPos.x, pp.z - this.lastPos.z); if (d < 8) { if (g.playerCar) st.dist = (st.dist || 0) + d; else st.walk = (st.walk || 0) + d; } } this.lastPos = { x: pp.x, z: pp.z, w: g.worldName };
    if (g.playerCar?.nitroOn) st.nitroT = (st.nitroT || 0) + dt; st.maxStars = Math.max(st.maxStars || 0, g.police.stars || 0);
    if (this._conv !== !!g.story.tlConverted) { this._conv = !!g.story.tlConverted; this.lastMoney = null; }
    if (this.lastMoney !== null && g.money > this.lastMoney) st.earned = (st.earned || 0) + (g.money - this.lastMoney); this.lastMoney = g.money;
    if (g.story.garage) { const eo = (g.story.everOwned ||= []); for (const c of g.story.garage) if (!eo.includes(c.kind)) eo.push(c.kind); }
    this.t -= dt; if (this.t > 0) return; this.t = 1.5;
    const A = this.ach(); for (const a of ACH) if (!A[a.id] && a.ok(g)) { A[a.id] = (g.story.dayCount || 0) + 1; this.unlock(a); break; }
  }
  unlock(a) { const g = this.g; g.audio.tone?.({ f0: 660, f1: 990, dur: 0.12, type: 'triangle', gain: 0.14 }); setTimeout(() => g.audio.tone?.({ f0: 990, f1: 1320, dur: 0.18, type: 'triangle', gain: 0.14 }), 130); const el = document.createElement('div'); el.className = 'achpop'; el.innerHTML = `<b>${a.icon}</b><div><small>BAŞARIM AÇILDI</small><span>${a.name}</span><em>${a.desc}</em></div>`; document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('show')); setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 500); }, 4200); g.save?.({}); }
  // tamamlama yüzdesi: kategori, ağırlık, oran
  parts() {
    const g = this.g, A = this.ach(), tz = g.tz?.lvl || {}; const c = (x) => Math.max(0, Math.min(1, x));
    return [
      ['📖 Hikâye', 40, c(chDone(g) / 10), `${chDone(g)}/10 bölüm`],
      ['🏁 Sokak yarışları', 10, c(racesWon(g) / 10), `${racesWon(g)}/10 kazanıldı`],
      ['🔍 Koleksiyonlar', 10, c(colTotal(g) / 60), `${colTotal(g)}/60 bulundu`],
      ['💼 Yan işler', 8, c(((Math.min(4, g.side?.levels.taxi || 0)) + Math.min(4, g.side?.levels.para || 0) + ['hamsi', 'ekmek', 'findik', 'cay'].reduce((a, k) => a + Math.min(2, tz[k] || 0), 0)) / 16), 'taksi, paramedik, Trabzon işleri'],
      ['🦸 Rastgele olaylar', 5, c((g.story.eventsDone || 0) / 15), `${g.story.eventsDone || 0}/15 olay`],
      ['🚗 Garaj & tuning', 5, c((new Set(g.story.everOwned || []).size / 5 + Math.min(1, (g.story.tuned || 0) / 6)) / 2), `${new Set(g.story.everOwned || []).size} model, ${g.story.tuned || 0} yükseltme`],
      ['📦 Ticaret', 4, c((g.story.tradeProfit || 0) / (20000 * K(g))), `${g.cur}${Math.round(g.story.tradeProfit || 0).toLocaleString('tr-TR')} kâr`],
      ['🏅 Başarımlar', 18, c(Object.keys(A).length / ACH.length), `${Object.keys(A).length}/${ACH.length}`],
    ];
  }
  percent() { return this.parts().reduce((a, [, w, r]) => a + w * r, 0); }
  statsList() {
    const g = this.g, st = S(g), h = Math.floor((st.time || 0) / 3600), m = Math.floor((st.time || 0) % 3600 / 60);
    return [['⏳ Oynama süresi', `${h} sa ${m} dk`], ['🚗 Sürülen yol', `${((st.dist || 0) / 1000).toFixed(1)} km`], ['👟 Yürünen yol', `${((st.walk || 0) / 1000).toFixed(1)} km`], ['💰 Toplam kazanç', `${g.cur}${Math.round(st.earned || 0).toLocaleString('tr-TR')}`],
      ['🔑 Çalınan araç', st.stolen || 0], ['🏁 Kazanılan yarış', racesWon(g)], ['💨 En iyi drift', (g.story.bestDrift || 0).toLocaleString('tr-TR')], ['🔥 Nitro süresi', `${Math.round(st.nitroT || 0)} sn`],
      ['🚓 Takedown', g.story.takedowns || 0], ['👁 Polisten kaçış', g.story.escapes || 0], ['⭐ En yüksek aranma', `${st.maxStars || 0} yıldız`], ['🔗 Tutuklanma', st.busted || 0], ['🏥 Hastanede uyanma', st.deaths || 0],
      ['🦸 Yardım edilen olay', g.story.eventsDone || 0], ['📦 Ticaret kârı', `${g.cur}${Math.round(g.story.tradeProfit || 0).toLocaleString('tr-TR')}`], ['🕌 Kılınan namaz', g.story.prayed || 0], ['⚽ İzlenen maç', `${g.tz?.matches.seen || 0} (${g.tz?.matches.w || 0}G ${g.tz?.matches.d || 0}B ${g.tz?.matches.l || 0}M)`], ['📦 Anı kutusu', (g.story.memories || []).length]];
  }
  html(tab = 'genel') {
    const g = this.g, pct = this.percent(), tabs = [['genel', 'Genel'], ['stat', 'İstatistik'], ['ach', 'Başarımlar']];
    let body = `<h3>İlerleme</h3><div class="pr-tabs">${tabs.map(([k, n]) => `<span class="${k === tab ? 'on' : ''}" data-a="prog" data-k="${k}">${n}</span>`).join('')}</div>`;
    if (tab === 'genel') body += `<div class="pr-ring" style="--p:${pct.toFixed(1)}"><b>%${pct.toFixed(1).replace('.', ',')}</b><small>TAMAMLANDI</small></div>${this.parts().map(([n, w, r, d]) => `<div class="pr-part"><span>${n}<small>${d}</small></span><div class="pr-bar"><i style="width:${Math.round(r * 100)}%"></i></div></div>`).join('')}`;
    else if (tab === 'stat') body += this.statsList().map(([n, v]) => `<div class="ph-stat">${n} <b>${v}</b></div>`).join('');
    else { const A = this.ach(); const cats = [...new Set(ACH.map(a => a.cat))]; body += `<p class="ph-note">${Object.keys(A).length}/${ACH.length} açıldı</p>` + cats.map(c => `<div class="pr-cat">${c}</div>` + ACH.filter(a => a.cat === c).map(a => { const p = !A[a.id] && a.prog ? a.prog(g) : null; return `<div class="ach ${A[a.id] ? 'on' : ''}"><b>${A[a.id] ? a.icon : '🔒'}</b><span>${a.name}<small>${a.desc}${p ? ` · ${Math.min(p[0], p[1]).toLocaleString('tr-TR')}/${p[1].toLocaleString('tr-TR')}` : ''}</small></span></div>`; }).join('')).join(''); }
    return body;
  }
}
