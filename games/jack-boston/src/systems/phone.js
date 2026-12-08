// TELEFON (GTA V tarzı) + GARAJ + OTO GALERİ + TAKSİ + GPS
// [T] telefonu aç/kapat. Uygulamalar: Rehber, Taksi, Garajım, Oto Galeri, Yarışlar, GPS, Görev.
import { axes } from '../physics/collide.js?v=78';

import { VEHICLES } from '../config/vehicles.js?v=78';
export const SHOP = [
  { kind: 'scooter', price: 1500, desc: 'Şehirde vızır vızır, az yakar' }, { kind: 'motor', price: 7000, desc: 'Hızlı, çevik — dikkat, düşebilirsin!' },
  { kind: 'compact', price: 2500, desc: 'Minicik, park derdi yok' }, { kind: 'hatch', price: 3000, desc: 'Ekonomik, çevik' }, { kind: 'classic', price: 3500, desc: 'Krom tamponlu klasik' }, { kind: 'sedan', price: 4500, desc: 'Güvenilir aile arabası' },
  { kind: 'wagon', price: 5000, desc: 'Geniş bagaj, port bagaj' }, { kind: 'pickup', price: 6500, desc: 'Arazi ve yük' }, { kind: 'minivan', price: 7000, desc: 'Geniş aile aracı' }, { kind: 'van', price: 8000, desc: 'Minibüs — kalabalık ekip' }, { kind: 'jeep', price: 9500, desc: 'Yayla yollarına hazır 4x4' },
  { kind: 'coupe', price: 9000, desc: 'Hızlı ve şık' }, { kind: 'suv', price: 11000, desc: 'Sağlam, yüksek' }, { kind: 'convertible', price: 14000, desc: 'Üstü açık, rüzgâr saçta' }, { kind: 'muscle', price: 16000, desc: 'V8 kükremesi' }, { kind: 'hotrod', price: 22000, desc: 'Krom egzozlu canavar' }, { kind: 'limo', price: 35000, desc: 'Patron gibi gez' }, { kind: 'sports', price: 28000, desc: 'Pistlerin kralı' },
];
// registry araçları (yalnız kendi döneminden itibaren satışta — fromCh)
for (const [id, V] of Object.entries(VEHICLES)) SHOP.push({ kind: id, price: V.price, desc: `${V.hp} PS · ${V.drive} · 0–100 ≈${V.ref0100} sn`, fromCh: V.fromCh });
const COLORS = ['#8e2f2f', '#27355B', '#d9d4c7', '#1f1f22', '#2f5a4a', '#c9a646', '#6e1a2e', '#4aa3d9', '#b86a3a', '#7a4a6b'];
// Rehber: bölüme göre kişiler ve sohbetler
const CONTACTS = [
  { id: 'marcus', name: 'Marcus', icon: '🔧', from: 1, to: 99, lines: [['Marcus', 'Jack! Garajda yeni bir karbüratör buldum, gel bir ara bakalım.'], ['Marcus', 'Arabanın sesi kötü geliyorsa bana getir, bedava bakarım. Eh… neredeyse bedava.'], ['Marcus', 'Seni özledim kardeşim. Oakridge sensiz sessiz.']] },
  { id: 'sam', name: 'Sam', icon: '🎸', from: 1, to: 2, lines: [['Sam', 'Bu akşam sahilde ateş yakıyoruz, gel!'], ['Sam', 'Yeni bir şarkı yazdım, adı "Paslı Sedan". Sence tutar mı?']] },
  { id: 'mom', name: 'Annem', icon: '❤', from: 1, to: 99, lines: [['Annem', 'Yemek yedin mi oğlum? Sesin yorgun geliyor.'], ['Annem', 'Arada bir ara beni, olur mu? Seninle gurur duyuyorum.'], ['Annem', 'Hava soğukmuş oralarda, kalın giyin.']] },
  { id: 'leo', name: 'Leo', icon: '🎉', from: 3, to: 5, lines: [['Leo', 'Kardeşim! Bu cuma yurtta parti var, kaçırma!'], ['Leo', 'Sınav mı? Hangi sınav? Ah… o sınav. Ders notlarını atar mısın?'], ['Leo', 'Bostonlu kızlar Oakridge\'li çocukları sever, demiştim!']] },
  { id: 'elena', name: 'Elena', icon: '🏛', from: 5, to: 99, lines: [['Elena', 'Şu an bir çizimin ortasındayım ama sesini duymak güzel.'], ['Elena', 'Akşam yemeği bende. Sen sadece tatlıyı getir, tamam mı?'], ['Elena', 'Bugün eski bir yayla evinin çatısını çizdim. Sana göstermek için sabırsızlanıyorum.']] },
  { id: 'hasan', name: 'Hasan Amca', icon: '☕', from: 6, to: 99, lines: [['Hasan Amca', 'Ula uşağum, çay demledum, nerdesun?'], ['Hasan Amca', 'Hamsi bol bu hafta, gel sana tava yapayum!'], ['Hasan Amca', 'Telefonda konuşmayı sevmem, gel yüz yüze konuşalum.']], bonus: 'hp' },
  { id: 'kemal', name: 'Kemal Reis', icon: '⚓', from: 7, to: 99, lines: [['Kemal Reis', 'Sabah beşte limandayuk, gelursen bir kasa da sana var.'], ['Kemal Reis', 'Deniz bugün dalgalı, tekneyi çıkarmadık. Bir çay içelum.']] },
  { id: 'yusuf', name: 'Yusuf', icon: '⚽', from: 7, to: 99, lines: [['Yusuf', 'Abi! Antrenmanda iki gol attum! Hoca beni fark etti galiba!'], ['Yusuf', 'Pazar maç var, bilet ayarladum, gelirsun değil mi?']] },
  { id: 'zeynep', name: 'Zeynep', icon: '🐟', from: 7, to: 99, lines: [['Zeynep', 'Tezgâh bugün çok iyi sattı! Haraç da yok artık, sağ ol Jack.'], ['Zeynep', 'Yusuf yine antrenmana gitti, babam kızıyor ama ben gurur duyuyorum.']] },
];
export const TUNE = [
  { id: 'eng', name: 'Motor', icon: '⚙', prices: [2000, 4500, 8000], desc: 'Hızlanma +%14, son hız +%6 / seviye' },
  { id: 'tire', name: 'Lastik & Süspansiyon', icon: '🛞', prices: [1000, 2200, 4000], desc: 'Yol tutuşu +%10 / seviye' },
  { id: 'brk', name: 'Fren', icon: '🛑', prices: [1200, 2500], desc: 'Fren gücü +%20 / seviye' },
  { id: 'armor', name: 'Zırh', icon: '🛡', prices: [3000, 6000], desc: 'Çarpma hasarı −%18 / seviye' },
  { id: 'nitro', name: 'Nitro Kiti', icon: '🔥', prices: [5000], desc: 'Shift / NİTRO ile güç patlaması' },
];
const QUICK_NAME = (k) => ({ motor: 'Motosiklet', scooter: 'Scooter', sedan: 'Sedan', hatch: 'Hatch', coupe: 'Coupe', pickup: 'Pikap', suv: 'SUV', muscle: 'Muscle', sports: 'Spor', wagon: 'Wagon', classic: 'Klasik Sedan', van: 'Minibüs', truck: 'Kamyonet', bus: 'Otobüs', taxi: 'Taksi' })[k] || k;

export class Phone {
  constructor(game, KINDS) {
    this.g = game; this.K = KINDS; game.phone = this; this.open = false; this.view = 'home'; this.taxi = null; this.waypoint = null;
    const el = this.el = document.createElement('div'); el.id = 'phone'; document.body.appendChild(el);
    el.addEventListener('mousedown', e => e.stopPropagation()); el.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (k === 't' && !e.repeat && this.canUse()) { this.toggle(); } else if (this.open && (k === 'backspace')) { e.preventDefault(); this.view === 'home' ? this.toggle(false) : this.show('home'); } });
  }
  get mult() { return this.g.story.tlConverted ? 35 : 1; }
  money(n) { return `${this.g.cur}${Math.round(n).toLocaleString('tr-TR')}`; }
  canUse() { const g = this.g; return !g.cutscene && !g.interiorMode && !g.paused && document.querySelector('#menu')?.style.display === 'none'; }
  toggle(v = !this.open) { this.open = v; this.el.classList.toggle('show', v); if (v) this.show('home'); this.g.audio.tone?.({ f0: v ? 880 : 660, f1: v ? 1100 : 440, dur: 0.08, type: 'sine', gain: 0.08 }); }
  storyBusy() { return !!(this.g.mission && this.g.mission.active); }
  // Kalıcı araç kayıtları: {id, kind, name, color, mods, hp, km, out, story, hist[]} — araç dışarıdayken de kayıt garajda kalır (kayıp yok)
  garage() { const G = (this.g.story.garage ||= []); if (!this._gInit) { this._gInit = 1; for (const c of G) { c.out = false; c.id ||= 'veh_' + Math.random().toString(36).slice(2, 8); c.hp ??= 100; c.km ??= 0; } } return G; }
  carName(c) { return c.name || QUICK_NAME(c.kind); }
  // ------------------------------------------------ ekranlar
  show(view, arg) {
    this.view = view; const g = this.g, h = Math.floor(g.time), m = Math.floor((g.time - h) * 60);
    const top = `<div class="ph-top"><span>${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}</span><span>📶 🔋</span></div>`;
    const back = view !== 'home' ? `<div class="ph-back" data-a="home">‹ Geri</div>` : '';
    let body = '';
    if (view === 'home') {
      const unread = this.msgs().filter(m => !m.read).length; const apps = [['msgs', '📩', 'Mesajlar' + (unread ? ` (${unread})` : '')], ['contacts', '📞', 'Rehber'], ['taxi', '🚕', 'Taksi'], ['fuel', '⛽', 'Yol Yardımı'], ['garage', '🚗', 'Garajım'], ['shop', '🏷', 'Oto Galeri'], ['races', '🏁', 'Yarışlar'], ['gps', '🗺', 'GPS'], ['mission', '🎯', g.suspendedMission ? 'Göreve Dön' : 'Görev'], ['stats', '📊', 'İlerleme'], ['trade', '📦', 'Ticaret'], ['travel', '✈', 'Seyahat']];
      body = `<div class="ph-grid">${apps.map(([a, i, n]) => `<div class="ph-app" data-a="${a}"><b>${i}</b><span>${n}</span></div>`).join('')}</div><div class="ph-hint">${this.g.touch ? '<b data-a="__close" style="padding:6px 14px">Kapat ✕</b>' : '[T] kapat · [Backspace] geri'}</div>`;
    } else if (view === 'msgs') {
      const M = this.msgs(); body = `<h3>Mesajlar</h3>${M.length ? M.slice().reverse().map((m, i) => `<div class="ph-row ${m.read ? '' : 'unread'}" data-a="msgOpen" data-k="${M.length - 1 - i}"><b>${m.icon || '💬'}</b><span>${m.from}<small>${m.text.slice(0, 60)}${m.text.length > 60 ? '…' : ''}</small></span></div>`).join('') : '<p>Mesaj yok.</p>'}`;
    } else if (view === 'msg') {
      const m = this.msgs()[arg]; if (!m) return this.show('msgs'); m.read = true;
      body = `<h3>${m.icon || '💬'} ${m.from}</h3><p class="ph-bubble">${m.text}</p>${m.act?.loc && this.g.world.L[m.act.loc] && (!m.act.world || m.act.world === this.g.worldName) ? `<div class="ph-btn" data-a="msgGps" data-k="${arg}">📍 GPS'e ekle</div>` : ''}${m.act?.type === 'chapter' && this.g.story.queuedChapter ? `<div class="ph-btn" data-a="startCh">▶ Bölüm ${this.g.story.queuedChapter}'i başlat</div>` : ''}`;
    } else if (view === 'market') { this.market = arg || this.market; body = g.trade.marketHTML(this.market);
    } else if (view === 'trade') { body = g.trade.appHTML();
    } else if (view === 'travel') { body = g.trade.travelHTML();
    } else if (view === 'contacts') {
      const ch = g.story.chapter || 1; const list = CONTACTS.filter(c => ch >= c.from && ch <= c.to);
      body = `<h3>Rehber</h3>${list.map(c => `<div class="ph-row" data-a="call" data-k="${c.id}"><b>${c.icon}</b><span>${c.name}</span><i>📞</i></div>`).join('')}`;
    } else if (view === 'fuel') {
      const car = this.g.playerCar || this.g.lastCar, ev = car?.K.spec?.ev, need = car ? Math.round((100 - (car.fuel ?? 100)) * (ev ? 1.2 : 2.4) * this.mult) : 0;
      body = `<h3>Yol Yardımı</h3>${car ? `<div class="ph-row"><b>${ev ? '🔋' : '⛽'}</b><span>${ev ? 'Batarya' : 'Yakıt'}: %${Math.round(car.fuel ?? 100)}</span></div>${(car.fuel ?? 100) < 99 ? `<div class="ph-row" data-a="refuel"><b>🚚</b><span>${ev ? 'Mobil şarj' : 'Yakıt getir'} — ${this.money(need + Math.round(40 * this.mult))}</span><i>›</i></div>` : '<p>Depo dolu.</p>'}` : '<p>Yakınında bir araç yok.</p>'}`;
    } else if (view === 'taxi') {
      body = `<h3>Taksi</h3>${this.taxi ? `<p>Taksin yolda… ${this.taxi.arrived ? '<b>Geldi!</b> Yanına git ve <b>[E]</b> bas.' : ''}</p><div class="ph-btn" data-a="taxiCancel">İptal et</div>` : this.storyBusy() ? '<p>Görev sırasında taksi çağrılamaz.</p>' : `<p>Bulunduğun yere taksi çağır. Binince gideceğin yeri seçersin.</p><div class="ph-btn" data-a="taxiCall">Taksi çağır</div>`}`;
    } else if (view === 'garage') {
      const G = this.garage(); const spot = this.garageSpot();
      body = `<h3>Garajım <small>${G.length}/8</small></h3>${G.length ? G.map((c, i) => `<div class="ph-row"><b>${c.story ? '⭐' : '🚗'}</b><span>${this.carName(c)}<small style="color:${c.color}">■</small><small> · %${Math.round(c.hp ?? 100)} · ${Math.round(c.km || 0).toLocaleString('tr-TR')} km${c.out ? ' · dışarıda' : ''}</small></span>${(c.hp ?? 100) < 99 && !c.out ? `<i class="ph-mini" data-a="repair" data-k="${i}">Tamir ${this.money(Math.round((100 - c.hp) * 18 * this.mult))}</i>` : ''}<i class="ph-mini" data-a="tunecar" data-k="${i}">Tuning</i>${c.out ? '' : `<i class="ph-mini" data-a="deliver" data-k="${i}">Getir</i>`}</div>`).join('') : '<p>Garajın boş. <b>Oto Galeri</b>\'den araba al!</p>'}
        <p class="ph-note">"Getir": Marcus'un çekici servisi aracını yakınına bırakır (${this.money(60 * this.mult)}). Garaj: ${spot ? 'haritada 🅖 ' : '—'} — aracınla garaja girip [E] ile park edebilirsin.</p>`;
    } else if (view === 'tunecar') {
      const c = this.garage()[arg]; if (!c) return this.show('garage'); c.mods ||= {}; const near = this.atGarage(); const base = this.K[c.kind];
      body = `<h3>${base.name}</h3><p class="ph-note">${near ? 'Atölyedesin — yükseltmeler anında takılır.' : '⚠ Tuning için <b>garaja</b> git (haritada G). Şimdilik sadece bakabilirsin.'} Para: <b>${this.money(g.money)}</b></p>
        ${TUNE.map(t => { const lv = c.mods[t.id] ? (t.id === 'nitro' ? 1 : c.mods[t.id]) : 0; const built = t.id === 'nitro' && base.nitro; const max = built || lv >= t.prices.length; const price = max ? 0 : t.prices[lv] * this.mult;
          return `<div class="ph-row" ${max || !near ? '' : `data-a="tunebuy" data-k="${arg}" data-c="${t.id}"`}><b>${t.icon}</b><span>${t.name} ${'●'.repeat(built ? 1 : lv)}${'○'.repeat(built ? 0 : t.prices.length - lv)}<small>${t.desc}</small></span><i>${built ? 'Fabrika' : max ? 'MAKS' : this.money(price)}</i></div>`; }).join('')}
        <p>Boya (${this.money(400 * this.mult)}):</p><div class="ph-colors">${COLORS.map(col => `<i ${near ? `data-a="paint" data-k="${arg}" data-c="${col}"` : ''} style="background:${col};${col === c.color ? 'border-color:#ffd36a' : ''}"></i>`).join('')}</div>`;
    } else if (view === 'shop') {
      body = `<h3>Oto Galeri</h3><p class="ph-note">Para: <b>${this.money(g.money)}</b> · Alınan araç garajına teslim edilir.</p>${SHOP.map((s, i) => (s.fromCh || 1) > (g.mission?.chapter?.num || g.story.queuedChapter || g.story.chapter || 1) ? '' : `<div class="ph-row" data-a="buy" data-k="${i}"><b>🏷</b><span>${this.K[s.kind]?.name || QUICK_NAME(s.kind)}<small>${s.desc}</small></span><i>${this.money(s.price * this.mult)}</i></div>`).join('')}`;
    } else if (view === 'buycolor') {
      const s = SHOP[arg]; body = `<h3>${this.K[s.kind].name}</h3><p>Renk seç:</p><div class="ph-colors">${COLORS.map(c => `<i data-a="buyc" data-k="${arg}" data-c="${c}" style="background:${c}"></i>`).join('')}</div><p class="ph-note">Fiyat: <b>${this.money(s.price * this.mult)}</b></p>`;
    } else if (view === 'races') {
      const R = g.side?.raceList?.() || []; const unlocked = (g.story.chapter || 1) >= 3;
      body = `<h3>Sokak Yarışları</h3>${!unlocked ? '<p>🔒 Yarışlar <b>2. Bölüm</b>\'den sonra açılır.</p>' : R.length ? R.map((r, i) => `<div class="ph-row" data-a="raceGo" data-k="${i}"><b>🏁</b><span>${r.name}<small>${r.desc}</small></span><i>${r.won ? '🏆' : this.money(r.prize)}</i></div>`).join('') + '<p class="ph-note">Seçince GPS başlangıç noktasını işaretler. Oraya <b>arabayla</b> git ve [E] bas.</p>' : '<p>Bu şehirde yarış yok.</p>'}`;
    } else if (view === 'gps') {
      const L = g.world.L; const pts = Object.entries(L).filter(([k, p]) => p && p.name && p.x !== undefined);
      body = `<h3>GPS</h3>${this.waypoint ? '<div class="ph-btn" data-a="gpsClear">Hedefi kaldır</div>' : ''}${pts.map(([k, p]) => `<div class="ph-row" data-a="gpsSet" data-k="${k}"><b>📍</b><span>${p.name}</span></div>`).join('')}`;
    } else if (view === 'mission') {
      const q = g.story.queuedChapter; body = `<h3>Görev</h3>${g.mission?.active ? `<p>Şu an görevdesin.</p>` : g.suspendedMission ? `<p>${g.suspendedMission.title}</p><div class="ph-btn" data-a="resumeMission">Göreve Dön</div>` : q ? `<p>Sıradaki: <b>Bölüm ${q}</b></p><p class="ph-note">Hazır olduğunda başlat. Önce yarışlara, işlere, gezmeye vakit ayırabilirsin.</p><div class="ph-btn" data-a="startCh">Bölüm ${q}'i başlat</div>` : g.story.chapter >= 11 ? '<p>Hikâye tamamlandı 🎉 Şehir senin.</p>' : '<p>Görev bekleniyor…</p>'}`;
    } else if (view === 'stats') { body = g.progress ? g.progress.html(arg || this.progTab || 'genel') : '';
    }
    this.el.innerHTML = `<div class="ph-screen">${top}${back}<div class="ph-body">${body}</div></div>`;
    this.el.querySelectorAll('[data-a]').forEach(b => b.onclick = (e) => { e.stopPropagation(); this.act(b.dataset.a, b.dataset.k, b.dataset.c); });
  }
  act(a, k, c) {
    if (a === '__close') { this.toggle(false); return; } if (a === '__back') { this.show('home'); return; }
    const g = this.g;
    if (['msgs', 'contacts', 'taxi', 'garage', 'shop', 'races', 'gps', 'mission', 'stats', 'home', 'trade', 'travel'].includes(a)) return this.show(a);
    if (a === 'msgOpen') return this.show('msg', +k);
    if (a === 'prog') { this.progTab = k; return this.show('stats', k); }
    if (a === 'tbuy' || a === 'tbuy5') { g.trade.buy(this.market, k, a === 'tbuy' ? 1 : 5); return this.show('market'); }
    if (a === 'tsell') { g.trade.sell(this.market, k); return this.show('market'); }
    if (a === 'mktGps') { const p = g.world.L[k]; if (p) this.setWaypoint(p.x, p.z, p.name); this.toggle(false); return; }
    if (a === 'travelGo') { g.trade.travel(k); return; }
    if (a === 'msgGps') { const m = this.msgs()[+k]; const p = g.world.L[m.act.loc]; this.setWaypoint(p.x, p.z, p.name); this.toggle(false); return; }
    if (a === 'call') return this.call(CONTACTS.find(x => x.id === k));
    if (a === 'refuel') { const car = g.playerCar || g.lastCar; if (!car) return; const ev = car.K.spec?.ev, p = Math.round((100 - (car.fuel ?? 100)) * (ev ? 1.2 : 2.4) * this.mult) + Math.round(40 * this.mult); if (g.money < p) { g.ui.toast('Yeterli paran yok.', 'bad'); return; } g.money -= p; car.fuel = 100; if (car.rec) car.rec.fuel = 100; g.audio.pickup(); g.ui.toast(ev ? '🔋 Batarya dolduruldu.' : '⛽ Depo dolduruldu.', 'good'); return this.show('fuel'); }
    if (a === 'taxiCall') { this.callTaxi(); return this.show('taxi'); }
    if (a === 'taxiCancel') { this.cancelTaxi(); return this.show('taxi'); }
    if (a === 'buy') return this.show('buycolor', +k);
    if (a === 'buyc') { const s = SHOP[+k], p = s.price * this.mult; if (g.money < p) { g.ui.toast('Yeterli paran yok.', 'bad'); return; } if (this.garage().length >= 8) { g.ui.toast('Garaj dolu (8/8).', 'bad'); return; } g.money -= p; this.garage().push({ kind: s.kind, color: c }); g.audio.pickup(); g.ui.toast(`🚗 ${this.K[s.kind].name} garajına teslim edildi!`, 'good'); g.save?.({}); return this.show('garage'); }
    if (a === 'deliver') { this.deliver(+k); return; }
    if (a === 'tunecar') return this.show('tunecar', +k);
    if (a === 'tunebuy') { const car = this.garage()[+k], t = TUNE.find(x => x.id === c); car.mods ||= {}; const lv = car.mods[t.id] || 0; const p = t.prices[lv] * this.mult; if (g.money < p) { g.ui.toast('Yeterli paran yok.', 'bad'); return; } g.money -= p; car.mods[t.id] = lv + 1; g.audio.pickup(); g.ui.toast(`${t.icon} ${t.name} seviye ${lv + 1} takıldı!`, 'good'); g.story.tuned = (g.story.tuned || 0) + 1; g.save?.({}); return this.show('tunecar', +k); }
    if (a === 'repair') { const c2 = this.garage()[+k], p = Math.round((100 - (c2.hp ?? 100)) * 18 * this.mult); if (g.money < p) { g.ui.toast('Yeterli paran yok.', 'bad'); return; } g.money -= p; c2.hp = 100; c2.dents = []; c2.dmg = null; g.audio.pickup(); g.ui.toast(`🔧 ${this.carName(c2)} tamir edildi.`, 'good'); return this.show('garage'); }
    if (a === 'paint') { const car = this.garage()[+k], p = 400 * this.mult; if (g.money < p) { g.ui.toast('Yeterli paran yok.', 'bad'); return; } g.money -= p; car.color = c; g.audio.pickup(); g.ui.toast('🎨 Yeni boya!', 'good'); g.save?.({}); return this.show('tunecar', +k); }
    if (a === 'gpsSet') { const p = g.world.L[k]; this.setWaypoint(p.x, p.z, p.name); this.toggle(false); return; }
    if (a === 'gpsClear') { this.setWaypoint(null); return this.show('gps'); }
    if (a === 'raceGo') { const r = g.side.raceList()[+k]; const p = g.world.L[r.loc]; if (p) this.setWaypoint(p.x, p.z, r.name); this.toggle(false); return; }
    if (a === 'resumeMission') return g.resumeSuspendedMission();
    if (a === 'startCh') { const q = g.story.queuedChapter; this.toggle(false); g.startQueued?.(q); return; }
  }
  msgs() { return (this.g.story.msgs ||= []); }
  msg(from, text, o = {}) { const M = this.msgs(); M.push({ from, text, icon: o.icon, act: o.act, read: false }); while (M.length > 30) M.shift(); const g = this.g; g.audio.tone?.({ f0: 1320, f1: 1760, dur: 0.09, type: 'sine', gain: 0.12 }); setTimeout(() => g.audio.tone?.({ f0: 1760, f1: 1320, dur: 0.09, type: 'sine', gain: 0.1 }), 120); g.ui.toast(`📩 <b>${from}</b>: ${text.slice(0, 70)}${text.length > 70 ? '…' : ''} <small>[T]</small>`); if (this.open && this.view === 'home') this.show('home'); }
  // otomatik mesajlar: iş teklifleri, yarış davetleri, pazar ipuçları
  autoMsgs(dt) {
    const g = this.g; if (this.storyBusy() || g.cutscene) return; this._amT = (this._amT ?? 70) - dt; if (this._amT > 0) return; this._amT = 110 + Math.random() * 90;
    const w = g.worldName, ch = g.story.chapter || 1, pool = [];
    if (ch >= 3) { const R = g.side?.raceList?.() || []; const r = R[(Math.random() * R.length) | 0]; if (r) pool.push(['Sokak Yarışçısı', `${r.name} — bu gece kimse beni geçemez. Cesaretin varsa gel. Ödül ${this.money(r.prize)}.`, { icon: '🏁', act: { loc: r.loc, world: w } }]); }
    if (w === 'boston' && ch >= 4) pool.push(['The Rusty Anchor', 'Bu akşam bar çok kalabalık, barmen lazım! Gelirsen bahşişler senin.', { icon: '🍺', act: { loc: 'bars', world: w } }], ['Dövüş Kulübü', 'Yeni bir rakip seni soruyor. Ringde görüşelim mi?', { icon: '🥊', act: { loc: 'fightClub', world: w } }]);
    if (w === 'trabzon') pool.push(['Kemal Reis', 'Hamsi bol uşağum, teslimat lazım. Balık pazarına gel.', { icon: '⚓', act: { loc: 'balikPazari', world: w } }], ['Yusuf', 'Abi Papara Park\'ta maç var, bilet gişesine gel!', { icon: '⚽', act: { loc: 'gise', world: w } }]);
    const tip = g.trade?.tipMessage?.(); if (tip) pool.push(tip);
    if (g.taxiJobHint !== false && w !== 'yayla') pool.push(['Taksi Durağı', 'Akşam trafiği başladı, taksiciye ihtiyaç var. Bir taksiye bin ve [J] bas.', { icon: '🚕' }]);
    if (pool.length) { const [f, t, o] = pool[(Math.random() * pool.length) | 0]; this.msg(f, t, o); }
  }
  // ------------------------------------------------ rehber
  async call(c) {
    const g = this.g; this.toggle(false); g.audio.phone(); await new Promise(r => setTimeout(r, 1300));
    const line = c.lines[(Math.random() * c.lines.length) | 0]; await g.ui.subtitle('Jack', `(telefonda) Selam ${c.name.split(' ')[0]}!`, 1.6); await g.ui.subtitle(line[0], line[1], 3.2);
    if (c.bonus === 'hp') { g.player.hp = Math.min(100, g.player.hp + 15); }
    g.story.peaceRep = (g.story.peaceRep ?? 50) + (Math.random() < 0.3 ? 1 : 0);
  }
  // ------------------------------------------------ GPS
  setWaypoint(x, z, name) { const g = this.g; if (this.waypoint) { g.removeMarker(this.waypoint.mk); this.waypoint = null; } if (x === null || x === undefined) return; this.waypoint = { x, z, mk: g.addMarker(x, z, 0xb06aff), name, world: g.worldName }; g.ui.toast(`🗺 GPS: <b>${name}</b> işaretlendi (mor)`); }
  // ------------------------------------------------ garaj
  garageSpot() { if (this._gsW === this.g.worldName && this._gs !== undefined) return this._gs; this._gsW = this.g.worldName; return (this._gs = this._garageSpot()); }
  _garageSpot() { const g = this.g, L = g.world.L; const home = L.jackHomeTz || L.dorm || L.jackHome || L.koy; if (!home) return null; if (g.worldName === 'oakridge' && L.garage) return { x: L.garage.x, z: L.garage.z, a: 0 }; let best = null, bd = 1e9; for (const s of g.world.parkSpots) { const d = Math.hypot(s.x - home.x, s.z - home.z); if (d < bd) { bd = d; best = s; } } return best; }
  nearRoadSpot(minD = 18, maxD = 70) {
    const g = this.g, pp = g.playerPos(), N = g.world.nodes; let best = null;
    for (let tries = 0; tries < 3 && !best; tries++, maxD *= 1.8) {
      for (const n of N) for (const j of n.links) { if (j < n.id) continue; const m = N[j]; const L = Math.hypot(m.x - n.x, m.z - n.z); const a = Math.atan2(m.x - n.x, m.z - n.z); const ox = Math.cos(a) * 3.4, oz = -Math.sin(a) * 3.4;
        for (let t = 10; t < L - 10; t += 8) { const x = n.x + (m.x - n.x) * t / L + ox, z = n.z + (m.z - n.z) * t / L + oz; const d = Math.hypot(x - pp.x, z - pp.z); if (d < minD || d > maxD || (best && d >= best.d)) continue; if (g.blockedAt(x, z, 2.2)) continue; best = { x, z, a, d }; } }
    }
    return best;
  }
  deliver(i) {
    const g = this.g, c = this.garage()[i]; const fee = 60 * this.mult; if (this.storyBusy()) { g.ui.toast('Görev sırasında araç çağrılamaz.', 'bad'); return; }
    if (g.money < fee) { g.ui.toast('Yeterli paran yok.', 'bad'); return; } const s = this.nearRoadSpot(); if (!s) { g.ui.toast('Yakında uygun yol yok — açık bir caddeye çık.', 'bad'); return; }
    g.money -= fee; this.toggle(false); g.audio.phone();
    setTimeout(() => { const v = g.addVehicle({ kind: c.kind, color: c.color, x: s.x, z: s.z, a: s.a, parked: true }); v.applyMods(c.mods || {}); v.persistent = true; v.owned = true; v.rec = c; v.hp = c.hp ?? 100; v.km = c.km || 0; v.fuel = c.fuel ?? 100; c.out = true; v.restoreDamage(c); if (this.delivered && g.vehicles.includes(this.delivered) && this.delivered !== g.playerCar) { this.storeVehicle(this.delivered, true); } this.delivered = v; this.setWaypoint(s.x, s.z, 'Aracın'); g.ui.toast(`🔧 Marcus: "${QUICK_NAME(c.kind)} kapının önünde, anahtar torpidoda!"`, 'good'); g.save?.({}); }, 1600);
  }
  atGarage() { const sp = this.garageSpot(); if (!sp) return false; const pp = this.g.playerPos(); return Math.hypot(pp.x - sp.x, pp.z - sp.z) < 16; }
  storeVehicle(v, silent) { const g = this.g; if (!v.rec && this.garage().length >= 8) { g.ui.toast('Garaj dolu (8/8).', 'bad'); return false; } if (v.rec && this.garage().includes(v.rec)) Object.assign(v.rec, { color: v.color, mods: v.mods || {}, hp: v.hp, km: v.km || 0, fuel: v.fuel ?? 100, out: false }); else this.garage().push({ id: 'veh_' + Math.random().toString(36).slice(2, 8), kind: v.kind, color: v.color, mods: v.mods || {}, hp: v.hp, km: v.km || 0, out: false, hist: [] }); if (v === g.playerCar) g.exitVehicle(); g.removeVehicle(v); if (this.delivered === v) this.delivered = null; if (!silent) { g.audio.door(); g.ui.toast(`🅖 ${QUICK_NAME(v.kind)} garaja kondu.`, 'good'); } g.save?.({}); return true; }
  // ------------------------------------------------ taksi
  callTaxi() {
    const g = this.g; if (this.taxi || this.storyBusy()) return; const s = this.nearRoadSpot(35, 90); if (!s) { g.ui.toast('Taksi bulunamadı — bir caddeye çık.', 'bad'); return; }
    const v = g.addVehicle({ kind: 'taxi', color: '#e8b730', x: s.x, z: s.z, a: s.a }); v.persistent = true; const d = new (g.player.constructor)(g, { x: v.x, z: v.z }); d.vehicle = v; v.driver = d; g.peds.push(d); d.persistent = true;
    this.taxi = { v, d, arrived: false, t: 0 }; g.ui.toast('🚕 Taksi yolda — bulunduğun yere geliyor.', 'good');
    v.ai = { type: 'taxicall', fn: (dt) => { const T = this.taxi; if (!T) return; const pp = g.playerPos(); const dist = Math.hypot(pp.x - v.x, pp.z - v.z); T.t += dt; if (dist < 9 || T.t > 40) { v.in.throttle = 0; v.in.brake = 1; if (!T.arrived) { T.arrived = true; g.audio.horn(); g.ui.toast('🚕 Taksi geldi! Yanına git ve <b>[E]</b> bas.', 'good'); } return; } g.pop.driveTo(v, pp.x, pp.z, Math.min(14, 6 + dist * 0.2), dt); } };
  }
  cancelTaxi() { const g = this.g, T = this.taxi; if (!T) return; this.taxi = null; T.v.ai = null; setTimeout(() => { g.removeVehicle(T.v); g.removePed?.(T.d); }, 200); }
  async rideTaxi() {
    const g = this.g, T = this.taxi; if (!T) return; const L = g.world.L; const pts = Object.entries(L).filter(([k, p]) => p && p.name && p.x !== undefined);
    const opts = pts.slice(0, 9).map(([k, p]) => p.name); if (this.waypoint) opts.unshift('📍 GPS hedefi: ' + this.waypoint.name);
    const i = await g.ui.choice('🚕 Taksici: "Nereye gidiyoruz?"', opts.concat(['Vazgeç']));
    if (i === opts.length) return; const dest = this.waypoint && i === 0 ? this.waypoint : pts[this.waypoint ? i - 1 : i][1];
    const pp = g.playerPos(); const fare = Math.round((15 + Math.hypot(dest.x - pp.x, dest.z - pp.z) * 0.12) * this.mult); if (g.money < fare) { g.ui.toast(`Ücret ${this.money(fare)} — paran yetmiyor.`, 'bad'); return; }
    await g.ui.fade(2, `🚕 Yolculuk…<br><small>${dest.name}</small>`); g.money -= fare;
    const old = this.waypoint; this.cancelTaxi(); if (g.playerCar) g.exitVehicle();
    let tx = dest.x, tz = dest.z; for (let r = 2; r < 20; r += 2) { let ok = false; for (let a = 0; a < 6.28; a += 0.8) { const x = dest.x + Math.cos(a) * r, z = dest.z + Math.sin(a) * r; if (!g.blockedAt(x, z, 0.5)) { tx = x; tz = z; ok = true; break; } } if (ok) break; }
    g.player.x = tx; g.player.z = tz; g.camT.set(tx, 0, tz); g.ui.toast(`🚕 Ücret: ${this.money(fare)} — iyi günler!`, 'good'); if (old && Math.hypot(old.x - tx, old.z - tz) < 25) this.setWaypoint(null);
  }
  // ------------------------------------------------ her kare
  update(dt) {
    const g = this.g; const I = g.input;
    if (this.waypoint && (this.waypoint.world !== g.worldName || Math.hypot(g.playerPos().x - this.waypoint.x, g.playerPos().z - this.waypoint.z) < 8)) { if (this.waypoint.world === g.worldName) g.ui.toast('🗺 Hedefe vardın.'); this.setWaypoint(null); }
    if (this.taxi) { const T = this.taxi; if (!g.vehicles.includes(T.v) || T.v.exploded) { this.taxi = null; } else if (T.arrived && !g.playerCar && Math.hypot(g.player.x - T.v.x, g.player.z - T.v.z) < 5) { g.ui.setPrompt('[E] Taksiye bin'); if (I.hit('e')) this.rideTaxi(); } }
    // garaja park
    const spot = this.garageSpot(); if (spot && !this.storyBusy()) { const v = g.playerCar; const pp = g.playerPos(); const d = Math.hypot(pp.x - spot.x, pp.z - spot.z);
      if (d < 7) { if (v && !v.isPolice && v.kind !== 'bus' && !v.isEmergency) { g.ui.setPrompt('[E] 🅖 Aracı garaja koy'); if (I.hit('e')) this.storeVehicle(v); } else if (!v) { g.ui.setPrompt('[E] 🅖 Garaj'); if (I.hit('e')) this.garageMenu(spot); } } }
    if (this.open && this.view === 'home' && Math.random() < dt) this.show('home');
    this.autoMsgs(dt); if ((g.story.chapter || 1) >= 3 && !g.story.raceMsg && !this.storyBusy()) { g.story.raceMsg = 1; this.msg('Marcus', 'Kardeşim, şehirde sokak yarışları başladı! Telefondaki 🏁 Yarışlar uygulamasından bak. Kazanırsan iyi para var. Garajın için de Oto Galeri\'ye göz at!', { icon: '🔧' }); }
    // terk edilen kendi araç: uzakta kalınca otomatik garaja döner; patlarsa kaybolur
    const dv = this.delivered; if (dv && g.vehicles.includes(dv) && dv !== g.playerCar) { if (dv.exploded) { this.delivered = null; g.ui.toast('💥 Aracın hurdaya döndü.', 'bad'); } else if (Math.hypot(dv.x - g.playerPos().x, dv.z - g.playerPos().z) > 220) { this.storeVehicle(dv, true); g.ui.toast('🅖 Aracın çekiciyle garaja götürüldü.'); } }
    if (g.playerCar?.owned) this.delivered = g.playerCar;
  }
  async garageMenu(spot) {
    const g = this.g, G = this.garage(); if (!G.length) { g.ui.toast('Garaj boş — telefondan <b>Oto Galeri</b>\'ye bak [T].'); return; }
    const i = await g.ui.choice('🅖 Garaj — hangi aracı çıkaralım?', G.map(c => this.carName(c) + ` · %${Math.round(c.hp ?? 100)}` + (c.mods && Object.keys(c.mods).length ? ' ⚙' : '') + (c.out ? ' (dışarıda)' : '')).concat(['🔧 Tuning atölyesi (telefon)', 'Vazgeç'])); if (i === G.length) { this.toggle(true); this.show('garage'); return; } if (i > G.length) return;
    if (g.blockedAt(spot.x, spot.z, 2.2)) { g.ui.toast('Garajın önü dolu.', 'bad'); return; }
    const c = G[i]; if (c.out) { g.ui.toast('Bu araç şu an dışarıda — önce garaja getir.', 'warn'); return; } if (this.delivered && g.vehicles.includes(this.delivered) && this.delivered !== g.playerCar) this.storeVehicle(this.delivered, true); const v = g.addVehicle({ kind: c.kind, color: c.color, x: spot.x, z: spot.z, a: spot.a || 0, parked: true }); v.applyMods(c.mods || {}); v.persistent = true; v.owned = true; v.rec = c; v.hp = c.hp ?? 100; v.km = c.km || 0; v.fuel = c.fuel ?? 100; c.out = true; v.restoreDamage(c); g.player.x = v.x + 2.5; g.player.z = v.z; g.enterVehicle(v); this.delivered = v; g.save?.({});
  }
  beforeWorld() { const g = this.g; const v = this.delivered; if (v && g.vehicles.includes(v) && !v.exploded) this.storeVehicle(v, true); else if (g.playerCar?.owned && !g.playerCar.exploded) this.storeVehicle(g.playerCar, true); }
  onWorld() { this.taxi = null; this.waypoint = null; this.delivered = null; }
}
