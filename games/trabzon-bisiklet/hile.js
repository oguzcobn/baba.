'use strict';
/* ==== Admin / Hile Paneli (F9 / ~ / HUD düğmesi) ====
   Araç çağırma, silah & cephane, oyuncu güçleri (ölümsüzlük, sınırsız enerji, süper hız, para, aranma) ve dünya kontrolleri. */
const HILE = {
 acik: false,
 sekme: 'arac',
 renk: '#7a1632',
 seq: 0,
 araclar: [],
 sMermi: false,
 herYer: false,
 olumsuz: false,
 enerji: false,
 hiz: false,
 bekleSilah: -1,
 _oyuncuVur: null,
 _yasak: null,
 _el: null,
 _btn: null,
 _t: 0,

 RENKLER: [
  { ad: 'Beyaz', hex: '#f4f4f2' },
  { ad: 'Siyah', hex: '#1d1f22' },
  { ad: 'Bordo', hex: '#7a1632' },
  { ad: 'Mavi', hex: '#1f4a78' },
  { ad: 'Sarı', hex: '#f2c21a' },
  { ad: 'Kırmızı', hex: '#b5232a' },
  { ad: 'Gri', hex: '#8d9398' }
 ],

 ARACLAR: [
  { tip: 'sedan', ad: 'Sedan', alt: '4 kapı otomobil' },
  { tip: 'hatch', ad: 'Hatchback', alt: 'Atik şehir aracı' },
  { tip: 'suv', ad: 'SUV / Arazi', alt: '4x4 yüksek şasi' },
  { tip: 'ticari', ad: 'Hafif Ticari', alt: 'Geniş panelvan' },
  { tip: 'klasik', ad: 'Klasik Sedan', alt: 'Krom çıtalı eski model' },
  { tip: 'spor', ad: 'Spor Kupe', alt: 'Alçak, arkadan itişli' },
  { tip: 'elektro', ad: 'Elektrikli', alt: 'Sessiz, cam tavanlı' },
  { tip: 'pikap', ad: 'Pikap', alt: 'Açık kasalı' },
  { tip: 'steysin', ad: 'Steysın', alt: 'Uzun bagajlı aile aracı' },
  { tip: 'luks', ad: 'Lüks Sedan', alt: 'Ahşap ve deri kabin' },
  { tip: 'arazi', ad: 'Arazi Aracı', alt: 'Yüksek şasi, vinçli' },
  { tip: 'mini', ad: 'Mini', alt: 'Küçük şehir aracı' },
  { tip: 'sedan', ad: 'Sarı Taksi', alt: 'Taksi tabelalı', taksi: 1, sabitRenk: '#f2c21a' },
  { tip: 'minibus', ad: 'Dolmuş', alt: 'Trabzon minibüsü', sabitRenk: '#f4f4f2' },
  { tip: 'scooter', ad: 'Scooter', alt: 'Hızlı motosiklet' },
  { tip: 'otobus', ad: 'Belediye Otobüsü', alt: '12 m şehir otobüsü', sabitRenk: '#eef0ee' }
 ],

 YERLER: [
  { id: 'meydan', ad: 'Atatürk Alanı' },
  { id: 'uzun', ad: 'Uzun Sokak' },
  { id: 'kpz', ad: 'Kadınlar Pazarı' },
  { id: 'ganita', ad: 'Ganita Sahil' },
  { id: 'boztepe', ad: 'Boztepe' },
  { id: 'ayasofya', ad: 'Ayasofya Sahil' },
  { id: 'stat', ad: 'Papara Park' },
  { id: 'sera', ad: 'Sera Gölü' },
  { id: 'macka', ad: 'Maçka' },
  { id: 'sumela', ad: 'Sümela' }
 ],

 kur() {
  if (this._el) return;
  const st = document.createElement('style');
  st.id = 'hile-css';
  st.textContent = `
#adm{position:absolute;right:calc(152px + env(safe-area-inset-right));top:calc(14px + env(safe-area-inset-top));width:42px;height:42px;border-radius:50%!important;background:rgba(16,16,20,.42)!important;border:1px solid rgba(255,255,255,.22);color:#fff8ee;display:flex;align-items:center;justify-content:center;padding:0;min-width:0!important;cursor:pointer;transition:transform .12s,background .15s,border-color .15s;z-index:2;pointer-events:auto}
#adm svg{width:20px;height:20px;display:block}
#adm:hover{background:rgba(122,22,50,.85)!important;border-color:rgba(255,211,74,.65)}
#adm:active{transform:scale(.93)}
#adm.aktif{background:rgba(122,22,50,.92)!important;border-color:#ffd34a;color:#ffd34a}
#hile{position:fixed;inset:0;z-index:42;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(8,10,14,.62);font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#fff8ee;pointer-events:auto}
#hile.off{display:none!important}
#hile .hk{width:min(94vw,560px);max-height:min(88vh,660px);display:flex;flex-direction:column;background:rgba(14,18,24,.96);border:1px solid rgba(255,255,255,.18);border-radius:16px;box-shadow:0 20px 56px rgba(0,0,0,.62);overflow:hidden}
#hile .hh{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px 12px;border-bottom:1px solid rgba(255,255,255,.10);background:linear-gradient(135deg,rgba(122,22,50,.48),rgba(20,30,44,.52))}
#hile .hht{display:flex;align-items:center;gap:9px;min-width:0}
#hile .hh h2{margin:0;font-size:16px;font-weight:700;letter-spacing:.01em;color:#fff8ee;white-space:nowrap}
#hile .hkey{font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;background:rgba(255,211,74,.16);color:#ffd34a;border:1px solid rgba(255,211,74,.38)}
#hile .hx{width:34px;height:34px;min-width:34px;border-radius:9px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:#fff8ee;font-size:20px;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
#hile .hx:hover{background:rgba(255,255,255,.16)}
#hile .hst{display:flex;flex-wrap:wrap;gap:8px 14px;padding:8px 16px;font-size:12px;color:rgba(255,248,238,.78);background:rgba(255,255,255,.03);border-bottom:1px solid rgba(255,255,255,.08);font-variant-numeric:tabular-nums}
#hile .hst b{color:#fff8ee;font-weight:600}
#hile .htabs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:10px 14px 8px;border-bottom:1px solid rgba(255,255,255,.08)}
#hile .htabs button{height:36px;border-radius:9px;border:1px solid rgba(255,255,255,.10);background:rgba(255,255,255,.04);color:rgba(255,248,238,.76);font-size:13px;font-weight:600;cursor:pointer;padding:0 6px;transition:background .12s,color .12s,border-color .12s}
#hile .htabs button:hover{background:rgba(255,255,255,.10);color:#fff}
#hile .htabs button.on{background:#7a1632;border-color:#c64266;color:#fff}
#hile .hb{padding:14px 16px 16px;overflow-y:auto;touch-action:pan-y;display:flex;flex-direction:column;gap:14px}
#hile .hsec{display:flex;flex-direction:column;gap:8px}
#hile .hlbl{font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#8fd0ee;margin:0}
#hile .hrenk{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
#hile .hsw{width:28px;height:28px;border-radius:50%;border:2px solid rgba(255,255,255,.26);cursor:pointer;padding:0;min-width:0;transition:transform .12s,border-color .12s,box-shadow .12s}
#hile .hsw:hover{transform:scale(1.08)}
#hile .hsw.on{border-color:#ffd34a;box-shadow:0 0 0 2px rgba(255,211,74,.38);transform:scale(1.1)}
#hile .hgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#hile .hgrid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#hile .hbtn{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:2px;min-height:48px;padding:9px 12px;border-radius:11px;border:1px solid rgba(255,255,255,.13);background:rgba(255,255,255,.06);color:#fff8ee;text-align:left;cursor:pointer;transition:background .12s,border-color .12s,transform .1s}
#hile .hbtn:hover{background:rgba(95,169,207,.20);border-color:rgba(143,208,238,.55)}
#hile .hbtn:active{transform:scale(.98)}
#hile .hbtn strong{font-size:13.5px;font-weight:650;line-height:1.2}
#hile .hbtn small{font-size:11.5px;color:rgba(255,248,238,.66);line-height:1.2}
#hile .hbtn.ana{background:linear-gradient(135deg,#7a1632,#9e2246);border-color:rgba(255,211,74,.45);align-items:center;text-align:center}
#hile .hbtn.ana:hover{background:linear-gradient(135deg,#931c3d,#b82a52);border-color:#ffd34a}
#hile .hbtn.teh{border-color:rgba(226,80,58,.42);background:rgba(226,80,58,.12)}
#hile .hbtn.teh:hover{background:rgba(226,80,58,.24);border-color:rgba(226,80,58,.75)}
#hile .hbtn.secili{background:rgba(95,169,207,.26);border-color:#8fd0ee}
#hile .htog{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;padding:9px 12px;border-radius:11px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#fff8ee;cursor:pointer;text-align:left;width:100%;transition:background .12s,border-color .12s}
#hile .htog:hover{background:rgba(255,255,255,.10)}
#hile .htog.on{background:rgba(122,22,50,.36);border-color:rgba(255,211,74,.55)}
#hile .htog .htl{display:flex;flex-direction:column;gap:2px}
#hile .htog strong{font-size:13.5px;font-weight:650}
#hile .htog small{font-size:11.5px;color:rgba(255,248,238,.66)}
#hile .hsw2{flex:0 0 auto;width:42px;height:24px;border-radius:999px;background:rgba(255,255,255,.18);position:relative;transition:background .16s}
#hile .hsw2::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .16s}
#hile .htog.on .hsw2{background:#ffd34a}
#hile .htog.on .hsw2::after{transform:translateX(18px);background:#1a1014}
@media(max-width:520px){
 #adm{right:calc(150px + env(safe-area-inset-right));width:40px;height:40px}
 #hile .hgrid3{grid-template-columns:repeat(2,minmax(0,1fr))}
 #hile .htabs button{font-size:12px}
}
`;
  document.head.appendChild(st);

  // HUD kısayol düğmesi (#men'in solunda)
  const hud = $('hud');
  if (hud && !$('adm')) {
   const b = document.createElement('button');
   b.id = 'adm';
   b.setAttribute('aria-label', 'Admin Paneli');
   b.setAttribute('aria-expanded', 'false');
   b.title = 'Admin / Hile Paneli (F9)';
   b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l7 4v6c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6l7-4z"/><path d="M12 8v8M8 12h8"/></svg>';
   b.addEventListener('click', e => { e.stopPropagation(); this.ac(); });
   hud.insertBefore(b, $('men') || null);
   this._btn = b;
  }

  // Menü içindeki düğme
  const tHile = $('tHile');
  if (tHile) {
   tHile.addEventListener('click', () => {
    $('hud')?.classList.remove('menu');
    $('men')?.setAttribute('aria-expanded', 'false');
    this.ac(true);
   });
  }

  // Panel kabuğu
  const wrap = document.createElement('div');
  wrap.id = 'hile';
  wrap.className = 'off';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-label', 'Admin ve Hile Paneli');
  wrap.inert = true;
  wrap.innerHTML = '<div class="hk"><div class="hh"><div class="hht"><h2>Admin / Hile Paneli</h2><span class="hkey">F9</span></div><button class="hx" type="button" aria-label="Kapat">×</button></div><div class="hst" id="hSt"></div><div class="htabs" id="hTabs"><button type="button" data-tab="arac">Araçlar</button><button type="button" data-tab="silah">Silahlar</button><button type="button" data-tab="oyuncu">Oyuncu</button><button type="button" data-tab="dunya">Dünya</button></div><div class="hb" id="hBody"></div></div>';
  wrap.addEventListener('click', e => { if (e.target === wrap) this.ac(false); });
  wrap.querySelector('.hx').addEventListener('click', () => this.ac(false));
  wrap.querySelector('#hTabs').addEventListener('click', e => {
   const btn = e.target.closest('button[data-tab]');
   if (!btn) return;
   this.sekme = btn.dataset.tab;
   this.ciz();
  });
  document.body.appendChild(wrap);
  this._el = wrap;
  this.ciz();
 },

 ac(durum) {
  if (!this._el) this.kur();
  const yeni = typeof durum === 'boolean' ? durum : !this.acik;
  if (yeni && S.mode === 'intro') return;
  this.acik = yeni;
  this._el.classList.toggle('off', !yeni);
  this._el.inert = !yeni;
  if (this._btn) this._btn.setAttribute('aria-expanded', String(yeni));
  if (yeni) {
   $('hud')?.classList.remove('menu');
   $('men')?.setAttribute('aria-expanded', 'false');
   if (!$('map').classList.contains('off')) openMap(false);
   for (const k in key) key[k] = 0;
   if (typeof SLH !== 'undefined') { SLH.ates = 0; SLH.nis = 0; }
   if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (_) {}
   }
   this.ciz();
  }
  this.ikonYenile();
 },

 ikonYenile() {
  if (!this._btn) return;
  const acikHile = this.acik || this.sMermi || this.herYer || this.olumsuz || this.enerji || this.hiz;
  this._btn.classList.toggle('aktif', acikHile);
 },

 durumYaz() {
  const st = $('hSt');
  if (!st) return;
  const can = typeof SLH !== 'undefined' ? Math.round(SLH.can) : 100;
  const tl = typeof CZD !== 'undefined' ? CZD.tl.toLocaleString('tr-TR') : '0';
  const ar = typeof VIRA !== 'undefined' ? VIRA.aranma : 0;
  const en = typeof VIRA !== 'undefined' ? Math.round(VIRA.enerji) : 100;
  st.innerHTML = `<span>Can: <b>%${can}</b></span><span>Enerji: <b>%${en}</b></span><span>Para: <b>${tl} TL</b></span><span>Aranma: <b>${ar}/3</b></span>`;
 },

 ciz() {
  if (!this._el) return;
  this.durumYaz();
  this.ikonYenile();
  this._el.querySelectorAll('#hTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === this.sekme));
  const body = $('hBody');
  body.innerHTML = '';

  if (this.sekme === 'arac') this.cizArac(body);
  else if (this.sekme === 'silah') this.cizSilah(body);
  else if (this.sekme === 'oyuncu') this.cizOyuncu(body);
  else this.cizDunya(body);
 },

 bolum(body, baslik) {
  const s = document.createElement('div');
  s.className = 'hsec';
  const l = document.createElement('p');
  l.className = 'hlbl';
  l.textContent = baslik;
  s.appendChild(l);
  body.appendChild(s);
  return s;
 },

 dugme(parent, baslik, alt, fn, cls = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'hbtn' + (cls ? ' ' + cls : '');
  b.innerHTML = `<strong>${baslik}</strong>` + (alt ? `<small>${alt}</small>` : '');
  b.addEventListener('click', fn);
  parent.appendChild(b);
  return b;
 },

 anahtar(parent, baslik, alt, acik, fn) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'htog' + (acik ? ' on' : '');
  b.setAttribute('aria-pressed', String(!!acik));
  b.innerHTML = `<span class="htl"><strong>${baslik}</strong><small>${alt}</small></span><span class="hsw2" aria-hidden="true"></span>`;
  b.addEventListener('click', () => { fn(); this.ciz(); });
  parent.appendChild(b);
  return b;
 },

 cizArac(body) {
  const rs = this.bolum(body, 'Araç Rengi');
  const row = document.createElement('div');
  row.className = 'hrenk';
  for (const r of this.RENKLER) {
   const s = document.createElement('button');
   s.type = 'button';
   s.className = 'hsw' + (this.renk === r.hex ? ' on' : '');
   s.style.background = r.hex;
   s.title = r.ad;
   s.setAttribute('aria-label', r.ad);
   s.addEventListener('click', () => { this.renk = r.hex; this.ciz(); });
   row.appendChild(s);
  }
  rs.appendChild(row);

  const as = this.bolum(body, 'Yanıma Araç Çağır');
  const g = document.createElement('div');
  g.className = 'hgrid';
  for (const a of this.ARACLAR) {
   this.dugme(g, a.ad, a.alt, () => this.aracCagir(a));
  }
  as.appendChild(g);

  const is = this.bolum(body, 'Hızlı Araç İşlemleri');
  const g2 = document.createElement('div');
  g2.className = 'hgrid';
  this.dugme(g2, 'Aracı Tamir Et', 'Hasar ve lastikleri sıfırla', () => this.aracTamir());
  this.dugme(g2, 'Yakıtı Doldur', 'Depoyu %100 yap', () => this.aracYakit());
  this.dugme(g2, 'Aracı Düzelt', 'Ters dönen aracı ayağa kaldır', () => this.aracDuzelt());
  this.dugme(g2, `Çağrılanları Temizle (${this.araclar.length})`, 'Hileyle çağrılan araçları sil', () => this.aracTemizle(), 'teh');
  is.appendChild(g2);
 },

 cizSilah(body) {
  const s1 = this.bolum(body, 'Cephanelik');
  this.dugme(s1, 'Tüm Silahları Al & Doldur', 'Altıpatlar, Kollu Tüfek ve Çifte tam mühimmatla açılır', () => this.tumSilah(), 'ana');

  const g = document.createElement('div');
  g.className = 'hgrid3';
  const adlar = [
   [0, 'Altıpatlar', '6 mermi · Tuş 1'],
   [1, 'Kollu Tüfek', '10 mermi · Tuş 2'],
   [2, 'Çifte', '2 fişek · Tuş 3']
  ];
  for (const [k, ad, alt] of adlar) {
   const elde = typeof SLH !== 'undefined' && SLH.el === k;
   this.dugme(g, ad, alt, () => this.silahAl(k), elde ? 'secili' : '');
  }
  s1.appendChild(g);
  this.dugme(s1, 'Mermi Doldur', 'Tüm silahların şarjör ve yedek fişeklerini tamamla', () => this.mermiDoldur());

  const s2 = this.bolum(body, 'Silah Hileleri');
  this.anahtar(s2, 'Sınırsız Mermi', 'Şarjör ve yedek fişek hiç tükenmez', this.sMermi, () => {
   this.sMermi = !this.sMermi;
   if (this.sMermi && typeof SLH !== 'undefined' && SLH.var) this.mermiDoldur(true);
  });
  this.anahtar(s2, 'Her Yerde Silah Serbest', 'Okul ve ibadet yeri yasağını kaldırır', this.herYer, () => {
   this.herYerSet(!this.herYer);
  });
 },

 cizOyuncu(body) {
  const s1 = this.bolum(body, 'Karakter Güçleri');
  this.anahtar(s1, 'Ölümsüzlük (God Mode)', 'Hasar almazsın, can hep %100 kalır', this.olumsuz, () => {
   this.olumsuzSet(!this.olumsuz);
  });
  this.anahtar(s1, 'Sınırsız Enerji & Tokluk', 'Yorulmaz, acıkmazsın; odak doludur', this.enerji, () => {
   this.enerji = !this.enerji;
   if (this.enerji) this.canDoldur(true);
  });
  this.anahtar(s1, 'Süper Hız', 'Yürüyüş, bisiklet ve araçlarda yüksek hız', this.hiz, () => {
   this.hiz = !this.hiz;
  });

  const s2 = this.bolum(body, 'Anlık İşlemler');
  const g = document.createElement('div');
  g.className = 'hgrid';
  this.dugme(g, 'Can & Enerji Doldur', 'Sağlık, enerji ve tokluk %100', () => this.canDoldur());
  this.dugme(g, '+10.000 TL Ekle', 'Cüzdana nakit para ekler', () => {
   if (typeof CZD !== 'undefined') CZD.ekle(10000);
   this.durumYaz();
   toast('+10.000 TL eklendi', 'Yeni bakiye: ' + (typeof CZD !== 'undefined' ? CZD.tl.toLocaleString('tr-TR') : '10.000') + ' TL');
  });
  this.dugme(g, 'Aranmayı Sıfırla', 'Polis takibini ve çatışmayı bitirir', () => this.aranmaSifirla());
  this.dugme(g, S.mode === 'fly' ? 'Uçuşu Bitir' : 'Uçuş Modu', 'Serbest kamera ile uç / yere in', () => {
   this.ac(false);
   fly();
  });
  s2.appendChild(g);
 },

 cizDunya(body) {
  const s1 = this.bolum(body, 'Hava ve Zaman');
  const g1 = document.createElement('div');
  g1.className = 'hgrid3';
  const havalar = ['Gündüz', 'Gün batımı', 'Gece', 'Yağmur', 'Alacakaranlık', 'Bulutlu'];
  havalar.forEach((ad, i) => {
   this.dugme(g1, ad, '', () => {
    setSky(i, 0, 2.5);
    this.ciz();
    toast('Hava değişiyor', ad + ' görünümüne geçiliyor.');
   }, skyI === i ? 'secili' : '');
  });
  s1.appendChild(g1);

  const sEv = this.bolum(body, 'Canlı Şehir & Acil Olaylar');
  const gEv = document.createElement('div');
  gEv.className = 'hgrid';
  this.dugme(gEv, 'Yakında Kaza Başlat', 'Trafik kazası + Polis + 112 Ambulans & Sedye', () => {
   if (typeof CSEHIR !== 'undefined') {
    this.ac(false);
    CSEHIR.kazaBaslat(true);
   }
  }, 'ana');
  this.dugme(gEv, '112 Ambulans Çağır', 'Yaralı kurtarma ekibi olay yerine gelir', () => {
   if (typeof CSEHIR !== 'undefined') {
    this.ac(false);
    CSEHIR.ambulansCagir();
   }
  });
  this.dugme(gEv, 'Olayı Temizle', 'Aktif kaza ve ekipleri sahneden kaldır', () => {
   if (typeof CSEHIR !== 'undefined') CSEHIR.kazaTemizle(true);
  }, 'teh');
  this.dugme(gEv, 'Canlı Kalabalığı Yenile', 'Alışverişçi, koşucu ve balıkçıları yaklaştır', () => {
   if (typeof CSEHIR !== 'undefined') CSEHIR.yenile();
   this.ac(false);
  });
  sEv.appendChild(gEv);

  const s2 = this.bolum(body, 'Hızlı Işınlanma');
  const g2 = document.createElement('div');
  g2.className = 'hgrid';
  for (const y of this.YERLER) {
   this.dugme(g2, y.ad, 'Hemen git', () => this.isinlan(y));
  }
  s2.appendChild(g2);
 },

 /* ---- Araç fonksiyonları ---- */
 yerBul(L_, W_) {
  const bx = S.mode === 'fly' ? S.fx : S.x;
  const bz = S.mode === 'fly' ? S.fz : S.z;
  const bh = S.h;
  const by = ground(bx, bz);
  const dists = L_ > 8 ? [7.6, 9.6, 12.2] : [4.6, 6.0, 7.6];
  const acilar = [0.55, -0.55, 0, 1.35, -1.35, 2.3, -2.3, Math.PI];

  for (const d of dists) {
   for (const da of acilar) {
    const a = bh + da;
    const x = bx + Math.sin(a) * d;
    const z = bz - Math.cos(a) * d;
    const h = bh + (Math.abs(da) > 0.9 ? Math.PI * 0.5 * Math.sign(da) : 0);
    if (!OYN.gecer(x, z)) continue;
    const gy = ground(x, z, by + 2);
    if (Math.abs(gy - by) > 3.5) continue;
    const sh = Math.sin(h), ch = Math.cos(h);
    let dolu = false;
    for (const k of [-0.42, 0, 0.42]) {
     const px = x + sh * k * L_;
     const pz = z - ch * k * L_;
     if (hit(px, pz, Math.max(0.55, W_ * 0.85), ground(px, pz, gy + 1) + 0.55) || VHC.dolu(px, pz, 0.45, null)) {
      dolu = true;
      break;
     }
    }
    if (!dolu) return [x, z, h];
   }
  }
  const yk = VHC.yerBul(bx, bz, { W: W_, L: L_ }, 70);
  if (yk) return yk;
  const d0 = L_ > 8 ? 7.8 : 4.8;
  return [bx + Math.sin(bh) * d0, bz - Math.cos(bh) * d0, bh];
 },

 aracCagir(a) {
  if (S.mode === 'fly') {
   toast('Önce yere in', 'Araç çağırmak için uçuş modundan çık.');
   return;
  }
  const tip = a.tip;
  const T = VPH.TIP[tip];
  if (!T) return;
  const L_ = ARC[tip]?.L ?? T.L ?? 4.5;
  const W_ = ARC[tip]?.W ?? T.W ?? 0.95;
  const [x, z, h] = this.yerBul(L_, W_);
  const renk = a.sabitRenk || this.renk;
  const v = new Arac({
   id: 'hile_' + (++this.seq),
   tip,
   x,
   z,
   h,
   renk,
   ad: a.ad,
   erisim: 'kendi',
   taksi: a.taksi ? 1 : 0,
   hep: 1,
   kazali: 1,
   hile: 1
  });
  v.yakit = T.depo;
  v.hasar = 0;
  VHC.ekle(v);
  VHC.modele(v);
  VHC.ciz(v, 0);
  v.kutu(1);
  if (!VHC.yk.includes(v)) VHC.yk.push(v);
  this.araclar.push(v);
  ETK.yenile();
  this.ac(false);
  toast(a.ad + ' çağrıldı', 'Yanında hazır. Yaklaşıp E tuşuyla binebilirsin.');
 },

 hedefArac() {
  if (VHC.ak) return VHC.ak;
  let en = null, mn = 28;
  for (const v of VHC.A) {
   if (v.tekne) continue;
   const d = Math.hypot(v.x - S.x, v.z - S.z);
   if (d < mn) { mn = d; en = v; }
  }
  return en;
 },

 aracTamir() {
  const v = this.hedefArac();
  if (!v) return toast('Araç bulunamadı', 'İçinde veya 25 m yakınında araç olmalı.');
  VHC.onar(v);
  toast('Araç tamir edildi', v.ad + ' sıfır hasar durumunda.');
 },

 aracYakit() {
  const v = this.hedefArac();
  if (!v) return toast('Araç bulunamadı', 'İçinde veya 25 m yakınında araç olmalı.');
  v.yakit = v.T.depo;
  toast('Depo doldu', v.ad + ' yakıtı %100.');
 },

 aracDuzelt() {
  const v = this.hedefArac();
  if (!v) return toast('Araç bulunamadı', 'İçinde veya 25 m yakınında araç olmalı.');
  const p = v.p;
  p.u = p.w = p.r = p.vy = p.vp = p.vr = 0;
  p.pit = p.rol = 0;
  if (p.yat !== undefined) p.yat = 0;
  p.y = ground(v.x, v.z, p.y + 2) + 0.18;
  p.kur = 0;
  if (v.M) VHC.ciz(v, 0);
  toast('Araç düzeltildi', v.ad + ' yola oturtuldu.');
 },

 aracTemizle() {
  let silinen = 0;
  const kalan = [];
  for (const v of this.araclar) {
   if (v === VHC.ak) { kalan.push(v); continue; }
   v.kutu(0);
   for (const id of v.eId || []) ETK.sil(id);
   if (v.M) {
    scene.remove(v.M.G);
    if (!v.T.oto) {
     v.M.G.traverse(o => {
      if (o.isMesh) {
       o.geometry?.dispose?.();
       if (o.material && !ICM.includes?.(o.material)) {
        for (const m of [].concat(o.material)) m.dispose?.();
       }
       o.customDepthMaterial?.dispose?.();
      }
     });
     v.M.ic?.tx?.dispose?.();
    }
    v.M = null;
   }
   const ia = VHC.A.indexOf(v);
   if (ia >= 0) VHC.A.splice(ia, 1);
   const iy = VHC.yk.indexOf(v);
   if (iy >= 0) VHC.yk.splice(iy, 1);
   VHC.B.delete(v.id);
   silinen++;
  }
  this.araclar = kalan;
  ETK.yenile();
  this.ciz();
  toast('Temizlendi', silinen ? `${silinen} çağrılan araç kaldırıldı.` : 'Kaldırılacak boşta araç yok.');
 },

 /* ---- Silah fonksiyonları ---- */
 silahAc_(ids) {
  if (typeof MGZ !== 'undefined') {
   MGZ.d.slh = MGZ.d.slh || {};
   for (const k of ids) MGZ.d.slh[k] = 1;
   MGZ.kaydet?.();
  }
  SLH.yukle();
  SLH.var = 1;
  SLH.M = [[6, 99], [10, 99], [2, 60]];
  $('hud')?.classList.add('silahli');
  SLH.hud(1);
 },

 tumSilah() {
  this.silahAc_([0, 1, 2]);
  this.ciz();
  toast('Tüm silahlar sende', '1 Altıpatlar · 2 Kollu tüfek · 3 Çifte tam cephaneyle hazır.');
 },

 silahAl(k) {
  this.silahAc_([k]);
  this.ac(false);
  if (VHC.ak) {
   toast(SLH.T[k].ad + ' açıldı', 'Araçtan inince ' + (k + 1) + ' tuşuyla çekebilirsin.');
   return;
  }
  if (!OYN.yaya()) {
   this.bekleSilah = k;
   OYN.in();
   toast(SLH.T[k].ad + ' hazırlanıyor', 'Bisikletten inilince kuşanılacak.');
   return;
  }
  if (SLH.el !== k) SLH.cek(k);
 },

 mermiDoldur(sessiz) {
  if (typeof SLH === 'undefined') return;
  SLH.M = [[6, 99], [10, 99], [2, 60]];
  SLH.hud?.(1);
  if (!sessiz) toast('Mermiler doldu', 'Bütün silahların şarjör ve yedek fişekleri tam.');
 },

 herYerSet(ac) {
  this.herYer = ac;
  if (!this._yasak && typeof SLH !== 'undefined') this._yasak = SLH.yasak;
  if (typeof SLH !== 'undefined') {
   SLH.yasak = ac ? () => null : this._yasak;
  }
 },

 /* ---- Oyuncu fonksiyonları ---- */
 olumsuzSet(ac) {
  this.olumsuz = ac;
  if (!this._oyuncuVur && typeof SLH !== 'undefined') this._oyuncuVur = SLH.oyuncuVur;
  if (typeof SLH !== 'undefined') {
   SLH.oyuncuVur = ac ? () => {} : this._oyuncuVur;
   if (ac) { SLH.can = 100; SLH.vg = 0; SLH.hud?.(1); }
  }
 },

 canDoldur(sessiz) {
  if (typeof SLH !== 'undefined') { SLH.can = 100; SLH.vg = 0; SLH.od = 1; SLH.hud?.(1); }
  if (typeof VIRA !== 'undefined') { VIRA.enerji = 100; VIRA.tokluk = 100; }
  this.durumYaz();
  if (!sessiz) toast('Sağlık ve enerji doldu', 'Can, enerji ve tokluk %100.');
 },

 aranmaSifirla() {
  if (typeof VIRA !== 'undefined') VIRA.aranma = 0;
  if (typeof SEMT !== 'undefined') SEMT.silPolis?.();
  if (typeof SLH !== 'undefined') {
   SLH.kv = null;
   for (const e of (SLH.D || []).slice()) SLH.kaldir(e);
  }
  if (typeof VHC !== 'undefined' && VHC.CAL) VHC.CAL.t = 0;
  if (typeof CZD !== 'undefined') CZD.kaydet?.();
  this.durumYaz();
  toast('Aranma sıfırlandı', 'Polis takibi ve çatışma sona erdi.');
 },

 /* ---- Dünya fonksiyonları ---- */
 isinlan(y) {
  const l = LM.find(q => q.id === y.id) || LM.find(q => q.n.toLowerCase().includes(y.ad.toLowerCase()));
  if (!l) return toast('Konum bulunamadı', y.ad + ' haritada yer almıyor.');
  this.ac(false);
  go(l);
 },

 /* ---- Her kare güncelleme ---- */
 tik(dt) {
  if (this.bekleSilah >= 0) {
   if (OYN.yaya() && OYN.yerde() && !VHC.ak) {
    const k = this.bekleSilah;
    this.bekleSilah = -1;
    if (SLH.el !== k) SLH.cek(k);
   } else if (VHC.ak || S.mode !== 'ride') {
    this.bekleSilah = -1;
   }
  }

  if (this.olumsuz && typeof SLH !== 'undefined') {
   if (SLH.can < 100) { SLH.can = 100; SLH.hud?.(1); }
   SLH.vg = 0;
  }

  if (this.enerji) {
   if (typeof VIRA !== 'undefined') { VIRA.enerji = 100; VIRA.tokluk = 100; }
   if (typeof SLH !== 'undefined') SLH.od = 1;
  }

  if (this.sMermi && typeof SLH !== 'undefined' && SLH.var) {
   for (let i = 0; i < SLH.T.length; i++) {
    const cap = SLH.T[i].cap;
    if (SLH.M[i][0] < cap || SLH.M[i][1] < 99) {
     SLH.M[i][0] = cap;
     SLH.M[i][1] = 99;
     if (SLH.el === i) SLH.hud?.(1);
    }
   }
  }

  if (this.hiz && S.mode === 'ride' && !this.acik) {
   if (VHC.ak && !VHC.ak.tekne && OYN.d === 'ARACTA') {
    const v = VHC.ak;
    if (key.up && v.motor) {
     const mx = v.iki ? 38 : v.T.oto ? 36 : 64;
     v.p.u = Math.min(mx, v.p.u + dt * (v.T.oto ? 9 : 16));
    }
   } else if (OYN.d === 'BISIKLET' && !VHC.ak) {
    if (key.up) S.v = Math.min(34, S.v + dt * 15);
   } else if (OYN.yaya() && !VHC.ak && OYN.v > 0.45 && OYN.yerde()) {
    const nx = S.x + OYN.vx * dt * 1.65;
    const nz = S.z + OYN.vz * dt * 1.65;
    if (!hit(nx, nz, 0.34, S.y + 0.55) && OYN.gecer(nx, nz)) {
     S.x = nx;
     S.z = nz;
     S.y = ground(nx, nz, S.y + 1);
    }
   }
  }

  if (this.acik && (this._t += dt) > 0.4) {
   this._t = 0;
   this.durumYaz();
  }
 }
};
