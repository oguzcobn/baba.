// TİCARET (Chinatown Wars al-sat ekonomisinin güvenli versiyonu): her şehirde pazarlar, günlük dalgalanan fiyatlar.
// Ucuz aldığını pahalı sat. Hikâye bitince şehirler arası seyahatle uzak şehrin malını getirmek çok kârlı.
export const GOODS = {
  findik: { name: 'Fındık', icon: '🌰', base: 40 }, cay: { name: 'Rize Çayı', icon: '🍃', base: 30 }, hamsi: { name: 'Tuzlu Hamsi', icon: '🐟', base: 25 },
  bal: { name: 'Anzer Balı', icon: '🍯', base: 150 }, kemence: { name: 'El Yapımı Kemençe', icon: '🎻', base: 220 }, surup: { name: 'Akçaağaç Şurubu', icon: '🍁', base: 35 },
  istakoz: { name: 'Istakoz', icon: '🦞', base: 90 }, plak: { name: 'Vintage Plak', icon: '💿', base: 60 }, elektronik: { name: 'Elektronik', icon: '📟', base: 120 }, kahve: { name: 'Kahve Çekirdeği', icon: '☕', base: 45 },
};
export const MARKETS = {
  oakridge: [{ id: 'oak_sanayi', name: 'Sanayi Bit Pazarı', loc: 'meetup', cheap: ['plak', 'surup'], dear: ['elektronik', 'kahve'] }, { id: 'oak_meydan', name: 'Meydan Pazarı', loc: 'square', cheap: ['kahve', 'surup'], dear: ['istakoz', 'plak'] }, { id: 'oak_sahil', name: 'Sahil Balıkçısı', loc: 'lighthouse', cheap: ['istakoz'], dear: ['surup', 'elektronik'] }],
  boston: [{ id: 'bos_liman', name: 'Liman Toptancısı', loc: 'harborDrop', cheap: ['istakoz', 'elektronik'], dear: ['surup', 'kahve'] }, { id: 'bos_kampus', name: 'Kampüs Pazarı', loc: 'arrival', cheap: ['kahve', 'plak'], dear: ['elektronik', 'istakoz'] }, { id: 'bos_downtown', name: 'Downtown Butikleri', loc: 'bars', cheap: ['elektronik'], dear: ['plak', 'kahve', 'bal', 'kemence', 'findik', 'cay'] }],
  trabzon: [{ id: 'tz_faroz', name: 'Faroz Balık Pazarı', loc: 'balikPazari', cheap: ['hamsi'], dear: ['cay', 'elektronik', 'istakoz'] }, { id: 'tz_uzun', name: 'Uzun Sokak Esnafı', loc: 'uzunSokak', cheap: ['kemence', 'cay'], dear: ['hamsi', 'bal', 'surup', 'plak'] }, { id: 'tz_liman', name: 'Liman Gümrük Deposu', loc: 'liman', cheap: ['elektronik', 'findik'], dear: ['kemence', 'bal', 'kahve'] }],
  yayla: [{ id: 'yy_koy', name: 'Köy Kooperatifi', loc: 'koy', cheap: ['bal', 'findik', 'cay'], dear: ['elektronik', 'hamsi'] }],
};
const CITY = { oakridge: { name: 'Oakridge', spot: 'jackHome', fee: 300 }, boston: { name: 'Boston', spot: 'dorm', fee: 300 }, trabzon: { name: 'Trabzon', spot: 'jackHomeTz', fee: 500 } };
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; };

export class Trade {
  constructor(game) {
    this.g = game; game.trade = this; this.lastDay = null;
    for (const [w, list] of Object.entries(MARKETS)) for (const M of list) game.staticInteracts.push({ world: w, r: 5, cond: () => !game.playerCar || game.playerCar.speed < 2, pos: () => game.world.L[M.loc], label: () => `[E] 📦 ${M.name} — al/sat`, fn: () => this.openMarket(M) });
  }
  get mult() { return this.g.story.tlConverted ? 35 : 1; }
  markets(w) { return MARKETS[w] || []; }
  cargo() { return (this.g.story.cargo ||= {}); }
  load() { return Object.values(this.cargo()).reduce((a, b) => a + b, 0); }
  cap() { const g = this.g, big = (k) => ['van', 'truck', 'pickup', 'suv', 'wagon'].includes(k); return 12 + ((g.playerCar && big(g.playerCar.kind)) || (g.story.garage || []).some(c => big(c.kind)) ? 28 : g.playerCar ? 10 : 0); }
  day() { return this.g.story.dayCount || 0; }
  price(M, id) { const G = GOODS[id]; let f = M.cheap.includes(id) ? 0.55 + hash(M.id + id) * 0.2 : M.dear.includes(id) ? 1.4 + hash(M.id + id) * 0.4 : 0.9 + hash(M.id + id) * 0.25; f *= 0.87 + hash(M.id + id + this.day()) * 0.26; return Math.max(1, Math.round(G.base * f * this.mult)); }
  sellPrice(M, id) { return Math.round(this.price(M, id) * 0.9); }
  update() { const g = this.g; const d = g.ui.day; if (this.lastDay === null) this.lastDay = d; else if (d !== this.lastDay) { this.lastDay = d; g.story.dayCount = (g.story.dayCount || 0) + 1; } }
  tipMessage() {
    const list = MARKETS[this.g.worldName]; if (!list) return null; const M = list[(Math.random() * list.length) | 0]; const id = M.dear[(Math.random() * M.dear.length) | 0]; const G = GOODS[id];
    return ['Pazar Haberleri', `${M.name}'nda ${G.icon} ${G.name} kapış kapış gidiyor! Bugün ${this.g.cur}${this.price(M, id).toLocaleString('tr-TR')}'den alıcı var.`, { icon: '📦', act: { loc: M.loc, world: this.g.worldName } }];
  }
  openMarket(M) { const ph = this.g.phone; if (!ph) return; ph.toggle(true); ph.show('market', M); }
  // telefon ekranları için HTML
  marketHTML(M) {
    const g = this.g, C = this.cargo(), ids = Object.keys(GOODS);
    return `<h3>📦 ${M.name}</h3><p class="ph-note">Para <b>${g.cur}${g.money.toLocaleString('tr-TR')}</b> · Yük <b>${this.load()}/${this.cap()}</b>${this.cap() < 30 ? ' (büyük araç = daha çok yük)' : ''}</p>
      ${ids.map(id => { const G = GOODS[id], p = this.price(M, id), sp = this.sellPrice(M, id), have = C[id] || 0, tag = M.cheap.includes(id) ? '<em class="cheap">ucuz</em>' : M.dear.includes(id) ? '<em class="dear">talep</em>' : '';
        return `<div class="ph-row trade"><b>${G.icon}</b><span>${G.name} ${tag}<small>Al ${g.cur}${p.toLocaleString('tr-TR')} · Sat ${g.cur}${sp.toLocaleString('tr-TR')}${have ? ` · Elinde <b>${have}</b>` : ''}</small></span><i class="ph-mini" data-a="tbuy" data-k="${id}">Al</i><i class="ph-mini" data-a="tbuy5" data-k="${id}">+5</i>${have ? `<i class="ph-mini sell" data-a="tsell" data-k="${id}">Sat</i>` : ''}</div>`; }).join('')}`;
  }
  buy(M, id, n) { const g = this.g, p = this.price(M, id); n = Math.min(n, this.cap() - this.load(), Math.floor(g.money / p)); if (n <= 0) { g.ui.toast(this.load() >= this.cap() ? 'Yük dolu!' : 'Yeterli paran yok.', 'bad'); return; } g.money -= p * n; const C = this.cargo(); C[id] = (C[id] || 0) + n; (g.story.tradeLog ||= {})[id] = ((g.story.tradeLog[id] || 0) * (C[id] - n) + p * n) / C[id]; g.audio.pickup(); g.save?.({}); }
  sell(M, id) { const g = this.g, C = this.cargo(), n = C[id] || 0; if (!n) return; const sp = this.sellPrice(M, id), avg = g.story.tradeLog?.[id] || sp; const earn = sp * n, profit = Math.round((sp - avg) * n); g.money += earn; delete C[id]; g.story.tradeProfit = (g.story.tradeProfit || 0) + Math.max(0, profit); g.audio.pickup(); g.ui.toast(`📦 ${n} ${GOODS[id].name} satıldı: +${g.cur}${earn.toLocaleString('tr-TR')} ${profit >= 0 ? `<span style="color:#7bd389">(kâr ${g.cur}${profit.toLocaleString('tr-TR')})</span>` : `<span style="color:#ff8a7a">(zarar ${g.cur}${(-profit).toLocaleString('tr-TR')})</span>`}`, profit >= 0 ? 'good' : 'bad'); g.save?.({}); }
  appHTML() {
    const g = this.g, C = this.cargo(), list = MARKETS[g.worldName] || [];
    return `<h3>📦 Ticaret</h3><p class="ph-note">Ucuz al, talep olan pazarda sat. Fiyatlar her gün değişir. Yük: <b>${this.load()}/${this.cap()}</b> · Toplam kâr: <b>${g.cur}${(g.story.tradeProfit || 0).toLocaleString('tr-TR')}</b></p>
      ${Object.keys(C).length ? `<p><b>Elindeki mallar:</b> ${Object.entries(C).map(([id, n]) => `${GOODS[id].icon} ${n}`).join(' · ')}</p>` : ''}
      ${list.map(M => `<div class="ph-row" data-a="mktGps" data-k="${M.loc}"><b>🏪</b><span>${M.name}<small>Ucuz: ${M.cheap.map(i => GOODS[i].icon).join(' ')} · Talep: ${M.dear.map(i => GOODS[i].icon).join(' ')}</small></span><i>📍</i></div>`).join('') || '<p>Burada pazar yok.</p>'}
      <p class="ph-note">İpucu: Hikâye bitince ✈ Seyahat ile şehirler arası mal taşı — Trabzon balı Boston'da, Boston elektroniği Trabzon'da çok para eder.</p>`;
  }
  travelHTML() {
    const g = this.g; const done = (g.story.chapter || 1) >= 11;
    if (!done) return `<h3>✈ Seyahat</h3><p>🔒 Şehirler arası seyahat <b>hikâye bitince</b> açılır.</p><p class="ph-note">Şimdilik hikâye seni şehirden şehre götürüyor.</p>`;
    return `<h3>✈ Seyahat</h3><p class="ph-note">Yükün seninle gelir (${this.load()}/${this.cap()}). Kendi araçların garajda kalır ve gittiğin şehirde de garajında olur.</p>${Object.entries(CITY).map(([w, c]) => `<div class="ph-row" ${w === g.worldName ? '' : `data-a="travelGo" data-k="${w}"`}><b>${w === 'trabzon' ? '🇹🇷' : '🇺🇸'}</b><span>${c.name}${w === g.worldName ? '<small>Buradasın</small>' : ''}</span><i>${w === g.worldName ? '' : g.cur + (c.fee * this.mult).toLocaleString('tr-TR')}</i></div>`).join('')}`;
  }
  async travel(w) {
    const g = this.g, c = CITY[w], fee = c.fee * this.mult; if (g.money < fee) { g.ui.toast('Bilet için paran yetmiyor.', 'bad'); return; } if (g.mission?.active) return;
    g.phone.toggle(false); g.money -= fee; await g.ui.fade(2.6, `✈ ${c.name}<br><small>Yolculuk…</small>`); g.loadWorld(w); const p = g.world.L[c.spot] || g.world.L.jackHome; g.player.x = p.x + 2; g.player.z = p.z + 2; g.camT.set(g.player.x, 0, g.player.z); g.setTime(10); g.timeScale = 0.02; g.save?.({}); g.ui.toast(`${c.name}'e hoş geldin!`, 'good');
  }
}
