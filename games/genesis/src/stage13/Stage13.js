import { onay } from '../Onay.js';
import {plan} from './plan14.js';
// GENESIS-13 · Olay hafızası, tahmin ve isteğe bağlı otonom hedef seçimi (canlı uygulama bağlantısı)
import { copySamples } from './sharing.js';
import {
  EventStore, Predictor, EpisodeLog, ACTIONS, ACTION_TR, ACTOR_OF, OUTCOME_TR, CAP, SHARE_RADIUS,
  distBand, energyBand, rank, gate, controlledComparison,
} from './core.js';

const SETTINGS = 'genesis.stage13.settings', OPEN = 'genesis.stage13.open';
const $ = (id) => document.getElementById(id);
const pct = (p) => (p == null ? '—' : '%' + Math.round(p * 100));
const f1 = (v) => (v == null ? '—' : Number(v).toFixed(1).replace('.', ','));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MOVE_CMD = /^(dur|durdur|bekle|devam( et)?|keşfet|keşfi başlat|etrafı keşfet|topa yaklaş|topa git|topu bul|yanına gel|takip et|birlikte keşfet|gen-02 bekle|paylaş|bilgi paylaş)$/;
const TIMEOUT = { explore_together: 45, reunite: 30, recharge: 180, wait: 4 };

export class Stage13 {
  constructor(app) {
    this.app = app; this.sim = 0; this.tickAcc = 0;
    this.store = new EventStore(); this.pred = new Predictor();
    this.logs = { 'GEN-01': new EpisodeLog(this.store, this.pred), 'GEN-02': new EpisodeLog(this.store, this.pred) };
    this.meta = { 'GEN-01': null, 'GEN-02': null };    // açık bölümün izleme verisi
    this.settings = { auto: false, llm: false, filter: 'all' };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(SETTINGS) || '{}')); } catch { /* yok */ }
    this.settings.auto = false;                          // otonom mod her açılışta kapalı başlar (açık rıza)
    this.manualUntil = -1; this.cool = {}; this.nextDecision = 0; this.lastDecision = null; this.lastShareSim = -1e9; this.rechargeArmed = true;
    this.prev = { survey: false, mode: app.pair.mode, recharging: false };
    this.ready = false; this.answer = 'Henüz soru sorulmadı.'; this.controlled = null;
    this._wrapPair(); this._hookManual(); this._buildPanel();
    this.init();
  }
  async init() {
    await this.store.open();
    this.pred.fit(this.store.events);
    try { // önceki oturumda açık kalan bölümler: sonuç gözlenmedi → "bilinmiyor"
      const open = JSON.parse(localStorage.getItem(OPEN) || '[]');
      if (Array.isArray(open)) for (const o of open) this.logs[o?.actor]?.recoverUnknown(o);
      localStorage.removeItem(OPEN);
    } catch { /* yok */ }
    const api = this.llmApi();   // yalnız özellik algılama; model indirmesi tetiklenmez
    if (api) { try { this.llmAvail = String(api.availability ? await api.availability() : (await api.capabilities?.())?.available); } catch { this.llmAvail = 'unavailable'; } }
    this.ready = true; window.addEventListener('pagehide', () => this._saveOpen()); this.render(true);
  }
  _saveSettings() { try { localStorage.setItem(SETTINGS, JSON.stringify({ llm: this.settings.llm, filter: this.settings.filter })); } catch { /* yok */ } }
  _saveOpen() { try { const o = Object.values(this.logs).map((l) => l.pending()).filter(Boolean); if (o.length) localStorage.setItem(OPEN, JSON.stringify(o)); else localStorage.removeItem(OPEN); } catch { /* yok */ } }

  /* ---------------- Gözlem ---------------- */
  observe() {
    const a = this.app, p = a.robot.position, pair = a.pair, v = a.visor, now = performance.now();
    const [m0, m1] = pair.eyes.map((e) => e.memory);
    const unshared = copySamples(m0, m1.map((x) => ({ ...x }))).length + copySamples(m1, m0.map((x) => ({ ...x }))).length;
    let unseen = 0, tot = 0; const visits = a.motorLearning.map?.visits || new Map();
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
      const x = p.x + dx, z = p.z + dz; if (Math.abs(x) > 13 || Math.abs(z) > 13) continue;
      tot++; if (!visits.has(Math.floor(x + 14) + 28 * Math.floor(z + 14))) unseen++;
    }
    // Görüş yalnız etkin vizörün robotu için ve tazeyse kaydedilir; diğer robotun görüşü çıkarılmaz.
    const ageMs = Math.max(0, now - ((v.next || 0) - 160)), viewer = pair.which ? 'GEN-02' : 'GEN-01';
    return {
      d: pair.d, energy: a.sensors.energy, newArea: tot ? unseen / tot : 0, unshared, mode: pair.mode, charging: a.sensors.isCharging || a.env.phase === 'recharging',
      vision: { robot: viewer, objects: v.seen?.length || 0, ageMs, stale: !!(v.frozen || v.failed || ageMs > 1000) },
      distToCharger: Math.hypot(p.x - a.garden.chargerPos.x, p.z - a.garden.chargerPos.z),
    };
  }
  gateState(o = this.observe()) {
    const a = this.app;
    return {
      paused: a.paused, manual: a.motor.mode === 'manual' || this.sim < this.manualUntil, ballActive: !!(a.env.activeTrial || a.env.trainingActive), stopped: false,
      energy: o.energy, charging: o.charging, d: o.d, unshared: o.unshared, autoShare: $('auto11').checked, newArea: o.newArea, distToCharger: o.distToCharger,
      sinceShare: this.sim - this.lastShareSim, rechargeArmed: this.rechargeArmed,
    };
  }

  /* ---------------- Bölüm başlat / bitir ---------------- */
  _begin(action, origin, extra = {}) {
    const actor = ACTOR_OF[action], o = this.observe();
    const ep = this.logs[actor].begin({ action, actor, simTime: this.sim, start: o, origin, score: extra.score ?? null });
    this.meta[actor] = { id: ep.id, action, origin, t0: this.sim, ticks: 0, together: 0, map0: this.app.motorLearning.map?.visits.size || 0, owned: origin === 'otonom', ...extra };
    this._saveOpen(); this.render(true); return ep;
  }
  _end(actor, outcome, reason, actual = null) {
    const m = this.meta[actor]; if (!m) return null;
    const ev = this.logs[actor].end(m.id, outcome, reason, this.sim, { dEnd: this.app.pair.d, energyEnd: this.app.sensors.energy, ...actual });
    this.meta[actor] = null; this._saveOpen();
    if (ev && m.owned && outcome !== 'completed' && ev.action !== 'wait') this.cool[ev.action] = this.sim + 20; // tekrar döngüsünü engelle
    this.nextDecision = this.sim + 2; this.render(true); return ev;
  }

  /* ---------------- Paylaşım sarmalayıcısı: her çağrı bir kez atfedilir ---------------- */
  _wrapPair() {
    const pair = this.app.pair, orig = pair.exchange.bind(pair), origCmd = pair.command.bind(pair);
    pair.command = (q) => { this._fromCmd = true; try { return origCmd(q); } finally { this._fromCmd = false; } };
    pair.exchange = () => {
      const origin = this._self ? 'otonom' : this._fromCmd ? 'kullanıcı' : 'otomatik';
      if (!this.ready) return orig();
      const before = pair.eyes.map(e => e.memory.length), d = pair.d;
      // Avoid logging a no-op poll. A share can overlap a reunion.
      if (origin === 'otomatik' && (d > SHARE_RADIUS || !this.observe().unshared)) return orig();
      const log = new EpisodeLog(this.store,this.pred);
      const ep = log.begin({action:'share',actor:'GEN-02',simTime:this.sim,start:this.observe(),origin});
      const msg = orig();
      const moved = pair.eyes.reduce((n,e,i)=>n+e.memory.length-before[i],0);
      this.lastShareSim = this.sim;
      log.end(ep.id,moved?'completed':'failed',moved?moved+' örnek aktarıldı':d>SHARE_RADIUS?'Mesafe 2,4 m üstündeydi':'Aktarılacak yeni örnek yoktu',this.sim,{shared:moved,dEnd:pair.d,energyEnd:this.app.sensors.energy});
      this.render(true);
      return msg;
    };
  }

  /* ---------------- Elle komut önceliği ---------------- */
  _hookManual() {
    const panelIds = new Set(['mem13']);
    document.addEventListener('click', (e) => {
      if (!e.isTrusted) return;                                   // programatik tıklamalar (seçicinin kendi eylemleri) sayılmaz
      const b = e.target.closest?.('button,select,input'); if (!b) return;
      if (b.closest('#mem13') || panelIds.has(b.id)) return;
      if (b.matches('[data-say]') || b.closest('#form10') || b.id === 'clear10') return; // sohbet komutları command() içinde ele alınır
      if (['go8', 'charger-btn', 'mode-manual-btn', 'mode-auto-btn', 'test-btn', 'train-btn', 'fast-btn', 'reset-btn', 'legacy-btn', 'pause-btn', 'door-btn', 'mp-test'].includes(b.id)) this.manualOverride('Elle düğme: ' + (b.textContent || b.id).trim().slice(0, 30));
    }, true);
    window.addEventListener('keydown', (e) => { if (e.isTrusted && this.app.motor.mode === 'manual' && /^(w|a|s|d|arrow)/i.test(e.key)) this.manualOverride('Klavye ile sürüş'); }, true);
  }
  manualOverride(why) {
    this.manualUntil = this.sim + 20;
    for (const actor of ['GEN-01', 'GEN-02']) { const m = this.meta[actor]; if (m?.owned) { m.owned = false; m.overridden = why; } }
    this.status = 'Elle komut önceliği · 20 sn: ' + why; this.render();
  }

  /* ---------------- Ana döngü ---------------- */
  update(dt) {
    this.sim += dt; this.tickAcc += dt; if (this.tickAcc < 0.25) return; this.tickAcc = 0;
    if (!this.ready) return;
    this._track();
    if (this.settings.auto) this._decide();
    this.render();
  }
  /** Gerçek durum geçişlerini izler; her bölümün sonucu yalnız bir kez atfedilir. */
  _track() {
    const a = this.app, ml = a.motorLearning, pair = a.pair;
    const survey = !!ml.test?.survey, mode = pair.mode, recharging = a.env.phase === 'recharging';
    // --- GEN-01: birlikte keşif (keşif turu başlarken GEN-02 takipteyse) ---
    if (survey && !this.prev.survey && mode === 'follow') this._begin('explore_together', this.pendingOwn === 'explore_together' ? 'otonom' : 'kullanıcı');
    const g1 = this.meta['GEN-01'];
    if (g1?.action === 'explore_together') {
      g1.ticks++; if (pair.d <= SHARE_RADIUS) g1.together++;
      if (!survey) {
        const end = ml.lastEnd || {}, newCells = (ml.map?.visits.size || 0) - g1.map0, together = g1.ticks ? g1.together / g1.ticks : 0;
        if (end.reason === 'timeout') this._end('GEN-01', newCells >= 3 && together >= 0.5 ? 'completed' : 'failed', newCells >= 3 && together >= 0.5 ? `${newCells} yeni hücre, birlikte %${Math.round(together * 100)}` : newCells < 3 ? `Yalnız ${newCells} yeni hücre` : `GEN-02 geride kaldı (birlikte %${Math.round(together * 100)})`, { newCells, together });
        // Eylemin kendi enerji tüketimi yüzünden bitmesi dış kesinti değildir: başarısız sayılır ve öğrenmeye girer.
        else if (end.reason === 'energy') this._end('GEN-01', 'failed', 'Keşif sırasında enerji %18,5 altına indi', { newCells, together });
        else this._end('GEN-01', 'interrupted', g1.overridden || 'Keşif durduruldu', { newCells, together });
      } else if (g1.owned && this.sim - g1.t0 > TIMEOUT.explore_together) { g1.overridden = 'Zaman aşımı'; ml.stopTest(false); }
    }
    // --- GEN-01: şarj ---
    if (recharging && !this.prev.recharging && !this.meta['GEN-01']) this._begin('recharge', this.pendingOwn === 'recharge' ? 'otonom' : a.sensors.energy < 18 && a.motor.mode === 'autonomous' ? 'otomatik' : 'kullanıcı');
    const g1r = this.meta['GEN-01'];
    if (g1r?.action === 'recharge') {
      if (!recharging) {
        if (a.sensors.energy >= 94) { this.rechargeArmed = false; this._end('GEN-01', 'completed', 'Şarj %' + Math.round(a.sensors.energy)); }
        else this._end('GEN-01', 'interrupted', g1r.overridden || 'Şarj yarıda bırakıldı');
      } else if (this.sim - g1r.t0 > TIMEOUT.recharge) this._end('GEN-01', 'failed', 'İstasyona ulaşılamadı (süre)');
    }
    if (a.sensors.energy < 60) this.rechargeArmed = true;
    // --- GEN-01: bekleme (yalnız otonom seçimde) ---
    const g1w = this.meta['GEN-01'];
    if (g1w?.action === 'wait' && this.sim - g1w.t0 >= TIMEOUT.wait) this._end('GEN-01', 'completed', 'Bekleme süresi doldu');
    // --- GEN-02: buluşma ---
    if (mode === 'meet' && this.prev.mode !== 'meet') this._begin('reunite', this.pendingOwn === 'reunite' ? 'otonom' : 'kullanıcı');
    const g2 = this.meta['GEN-02'];
    if (g2?.action === 'reunite') {
      if (mode !== 'meet') {
        if (g2.overridden) this._end('GEN-02','interrupted',g2.overridden);
        else if (mode === 'wait' && pair.d < 1.95) this._end('GEN-02', 'completed', 'Buluştuk (' + f1(pair.d) + ' m)');
        else this._end('GEN-02', 'interrupted', g2.overridden || 'Buluşma komutu değişti');
      } else if (this.sim - g2.t0 > TIMEOUT.reunite) {
        if (g2.owned) { pair.mode = 'wait'; pair.motor.setWaypoint(null); pair.event = 'Buluşma süresi doldu.'; }
        this._end('GEN-02', 'failed', 'Süre doldu (' + f1(pair.d) + ' m kaldı)');
      }
    }
    this.prev = { survey, mode: pair.mode, recharging };
    this.pendingOwn = null;
  }

  /* ---------------- Otonom seçici (tek sahip) ---------------- */
  _decide() {
    if (this.sim < this.nextDecision) return;
    const a = this.app, ml = a.motorLearning;
    // Kullanıcının başlattığı bir eylem sürüyorsa araya girilmez.
    if (Object.values(this.meta).some((m) => m && !m.owned && m.action !== 'share')) { this.current = 'Kullanıcı eylemi sürüyor; bekliyorum'; return; }
    if (Object.values(this.meta).some((m) => m?.owned)) return;
    if (ml.test && !ml.test.survey) { this.current = 'Canlı motor testi sürüyor'; return; }
    const o = this.observe(), s = this.gateState(o);
    const ch = plan(this.pred, s, this.cool, this.sim, !!this.multi);
    if (!ch.action) { this.current = 'Beklemede: ' + ch.blocked; this.nextDecision = this.sim + 1; return; }
    const action = ch.action;
    const top = ch.ranking.find((r) => r.action === action);
    this.lastDecision = { plan: ch, multi:!!this.multi, at: this.sim, wall: Date.now(), action, forced: ch.forced || null, ranking: ch.ranking.slice(0, 5), ctx: { distBand: distBand(o.d), energyBand: energyBand(o.energy) }, o };
    this._execute(action, top?.score ?? null);
  }
  _execute(action, score) {
    const a = this.app, ml = a.motorLearning, pair = a.pair;
    this.pendingOwn = action; this.nextDecision = this.sim + 2;
    const own = () => { const m = this.meta[ACTOR_OF[action]]; if (m && m.action === action) m.owned = true; };
    if (action === 'explore_together') {
      pair.command('takip et');
      if (!ml.test?.survey) { $('go8').click(); }
      if (ml.test?.survey) { this.prev.survey = false; this.prev.mode = 'follow'; this.pendingOwn = 'explore_together'; this._track(); own(); }
      else { this.cool.explore_together = this.sim + 20; this.current = 'Keşif başlatılamadı (' + (ml.status8 || 'koşul') + ')'; }
    } else if (action === 'reunite') {
      pair.command('yanına gel'); this.prev.mode = 'x'; this.pendingOwn = 'reunite'; this._track(); own();
    } else if (action === 'share') {
      this._self = true; try { pair.exchange(); } finally { this._self = false; }
    } else if (action === 'recharge') {
      $('charger-btn').click(); this.prev.recharging = false; this.pendingOwn = 'recharge'; this._track(); own();
    } else {
      this._begin('wait', 'otonom', { score }); this.meta['GEN-01'].owned = true;
    }
    this.current = ACTION_TR[action] + (this.lastDecision?.forced ? ' · ' + this.lastDecision.forced : '');
  }
  startAuto() {
    if (!this.ready) return 'Olay hafızası henüz açılıyor.';
    this.settings.auto = true; this.nextDecision = this.sim; this.manualUntil = -1; this.current = 'Otonom mod açık';
    this.render(true); return 'Otonom hedef seçimi açık. Elle komut, duraklatma, top atışı, düşük enerji ve “Dur” her zaman önceliklidir.';
  }
  stopAuto(why = 'Otonom mod durduruldu') {
    this.settings.auto = false; this.current = 'Kapalı';
    const ml = this.app.motorLearning, pair = this.app.pair;
    for (const actor of ['GEN-01', 'GEN-02']) {
      const m = this.meta[actor]; if (!m?.owned) continue;
      m.overridden = why; m.owned = false;
      if (m.action === 'explore_together') {
        if(ml.test?.survey) ml.stopTest(false);
        if(pair.mode==='follow'){pair.mode='wait';pair.motor.setWaypoint(null);pair.event='Otonom takip durduruldu.'}
        this._end(actor,'interrupted',why);
      }
      if (m.action === 'reunite') { pair.mode = 'wait'; pair.motor.setWaypoint(null); this._end(actor,'interrupted',why); }
      if (m.action === 'recharge' && this.app.sensors.energy>=18) { this.app.env.phase='idle';this.app.motor.setWaypoint(null);this._end(actor,'interrupted',why); }
      if (m.action === 'wait') this._end('GEN-01', 'interrupted', why);
    }
    this.render(true); return 'Otonom hedef seçimi kapalı.';
  }

  /* ---------------- Türkçe sorular (deterministik, gerçek kayıtlara dayalı) ---------------- */
  command(q) {
    if (/^(hangi konuda zorlanıyorsun|eğitim hedefin ne|kendini değerlendir)$/.test(q)) {const m=this.app.motorLearning;return this.say(m.coach.report(!!m.map.training));}
    if (/^(uzun süreli hafızanda ne var|ne unuttun|hangi deneyimleri hatırlıyorsun)$/.test(q)) return this.say(this.app.motorLearning.memory19.report());
    if (/^(hangi açı daha iyi|hangi açıyı denedin|deney sonucu ne)$/.test(q)) return this.say(this.app.motorLearning.lab.report());
    if (/^(keşiften ne öğrendin|hangi hataları yaptın|deneyimleri anlat)$/.test(q)) return this.say(this.app.motorLearning.replay.report());
    if (/^(ne tahmin ediyorsun|tahminin ne|dünya modeli)$/.test(q)) {const m=this.app.motorLearning;return this.say((m.test?.survey?m.map.forecastText()+" ":"Dünya modelini açıp keşfi başlatabilirsin. ")+m.world.report());}
    if (/^(neden oraya gidiyorsun|neyi merak ediyorsun|merak puanın ne)$/.test(q)) {const m=this.app.motorLearning;return this.say((m.test?.survey?"":m.map.curious?"Son tur · ":"Keşif haritasından merak modunu seçip keşfi başlatabilirsin. ")+(m.test?.survey||m.map.curious?m.map.explain(!m.test?.survey):""));}
    if (/^(planın ne|ne yapacaksınız|kim ne yapacak|başka ne yapabilirsin|alternatif plan)$/.test(q)) {
      const ch=this.settings.auto && this.lastDecision?.plan || plan(this.pred,this.gateState(),this.cool,this.sim,!!this.multi);
      return this.say(ch.blocked || (this.settings.auto && this.lastDecision?'Son karar · ':'Önizleme · ')+(q.startsWith('kim')?ch.role:/başka|alternatif/.test(q)?ch.option:ch.text));
    }
    if (/^(ne hatırlıyorsun|olay hafızası)$/.test(q)) return this.say(this.qRemember());
    if (/^(neden bunu seçtin|neden)$/.test(q)) return this.say(this.qWhy());
    if (/^(sıradaki hedefin ne|sıradaki hedef|hedefin ne)$/.test(q)) return this.say(this.qNext());
    if (/^otonom mod(u)? başlat$/.test(q)) return this.say(this.startAuto());
    if (/^otonom mod(u)? durdur$/.test(q)) return this.say(this.stopAuto());
    if (MOVE_CMD.test(q)) { // elle komut her zaman önceliklidir
      if (/^(dur|durdur)$/.test(q) && this.settings.auto) this.stopAuto('“Dur” komutu');
      else if (!/^devam/.test(q)) this.manualOverride('Komut: ' + q);
    }
    return undefined;
  }
  say(text) { this.app.speak21?.(text); this.answer = text; this._paraphrase(text); this.render(true); return text; }
  qRemember() {
    const ev = this.store.events; if (!ev.length) return 'Henüz kayıtlı olay yok. Bir eylem tamamlandığında burada görünür.';
    const by = (a) => ev.filter((e) => e.actor === a).length, parts = [];
    for (const act of ACTIONS) {
      const r = ev.filter((e) => e.action === act); if (!r.length) continue;
      if (act === 'wait') { parts.push(`${ACTION_TR[act]}: ${r.length} kayıt (başarı ölçütü yok)`); continue; }
      const done = r.filter((e) => e.success === true).length, fail = r.filter((e) => e.success === false).length, other = r.length - done - fail;
      parts.push(`${ACTION_TR[act]}: ${r.length} kayıt (${done} başarılı, ${fail} başarısız${other ? ', ' + other + ' yarıda/bilinmiyor' : ''})`);
    }
    const last = ev.slice(-3).reverse().map((e) => `#${e.id} ${ACTION_TR[e.action]} → ${OUTCOME_TR[e.outcome]}`).join('; ');
    return `GEN-01 için ${by('GEN-01')}, GEN-02 için ${by('GEN-02')} olay hatırlıyorum (${this.store.mode === 'indexeddb' ? 'IndexedDB' : 'yalnız bu oturum'}). ${parts.join('. ')}. Son kayıtlar: ${last}. Bunlar gözlenmiş ilişkilerdir, neden-sonuç kanıtı değildir.`;
  }
  qWhy() {
    const d = this.lastDecision;
    if (!d) return 'Henüz otonom bir seçim yapmadım. “Otonom modu başlat” ile açabilirsin.';
    const chosen=d.ranking.find(r=>r.action===d.action);
    const evidence=chosen?.raw ? ' Bu tahminde '+chosen.raw+' kayıt kullanıldı.' : ' Bu seçim için yeterli geçmiş kayıt yok.';
    return d.plan.text+(d.multi?"\nPuanlar başarı tahmini, süre ve olası sonraki adımlara dayanıyor.":"\nTek adım için başarı, maliyet ve süreyi değerlendirdim.")+evidence+" Her adım sonunda planı yeniliyorum.";
  }
  qNext() {
    const open = Object.values(this.meta).filter(Boolean);
    if (open.length) return 'Şu an: ' + open.map((m) => `${ACTION_TR[m.action]} (${m.owned ? 'otonom' : m.origin}, ${f1(this.sim - m.t0)} sn)`).join(', ') + '.';
    const s = this.gateState(), g = gate(s);
    if (g.blocked) return 'Şu an hedef seçemem: ' + g.blocked + '.';
    const ch=plan(this.pred,s,this.cool,this.sim,!!this.multi);
    return ch.blocked || (this.settings.auto?'Sıradaki plan · ':'Önizleme · ')+ch.text;
  }

  /* ---------------- İsteğe bağlı cihaz içi dil modeli (yalnız yeniden ifade) ---------------- */
  llmApi() { return globalThis.LanguageModel || globalThis.ai?.languageModel || null; }
  _llmReady() { return this.llmAvail === 'available' || this.llmAvail === 'readily'; }
  async _paraphrase(text) {
    this.para = null; if (!this.settings.llm) return;
    const api = this.llmApi(); if (!api) { this.para = 'Bu tarayıcıda cihaz içi dil modeli yok; deterministik yanıt gösteriliyor.'; this.render(true); return; }
    try {
      if (!this._llmReady()) { this.para = 'Cihaz içi model bu cihazda hazır değil; deterministik yanıt gösteriliyor.'; this.render(true); return; }
      const s = await api.create();
      const out = await s.prompt('Aşağıdaki Türkçe metni anlamını, sayıları ve kayıt numaralarını değiştirmeden daha sade Türkçe ile yeniden yaz. Yeni bilgi ekleme:\n\n' + text);
      s.destroy?.();
      this.para = 'Yeniden ifade (cihaz içi model, yalnız gösterim): ' + String(out).slice(0, 800); // asla komut olarak yorumlanmaz
    } catch (e) { this.para = 'Cihaz içi model hatası; deterministik yanıt geçerli.'; }
    this.render(true);
  }

  /* ---------------- Panel ---------------- */
  _buildPanel() {
    const d = document.createElement('details'); d.id = 'mem13'; d.open = true;
    d.innerHTML = `<summary>Ortak plan ve hafıza · Aşama 14</summary>
<div id="store13"></div>
<label><input type="checkbox" id="multi14"> Üç adımlı planı kullan (deneysel)</label>
<div class="note13">Kapalıyken Aşama 13 tek adım seçer. Değişiklik bir sonraki kararda uygulanır.</div>
<div class="row13"><button id="autoOn13" class="primary">Otonom modu başlat</button><button id="autoOff13">Otonom modu durdur</button></div>
<div class="row13"><button data-q13="Planın ne?">Planın ne?</button><button data-q13="Kim ne yapacak?">Kim ne yapacak?</button></div>
<div id="plan14" style="white-space:pre-line;padding:10px;border-left:3px solid #3ccdb2;line-height:1.6;background:#389e9014"></div>
<p class="note13">Puanlar tahminidir. Sonraki adımlar ilk adımın başarısına bağlıdır. Her sonuçtan sonra plan yenilenir.</p>
<div id="goal13"></div><div id="fc13"></div><div id="err13"></div>
<details><summary>Seçimin dayanağı</summary><table><thead><tr><th>Eylem</th><th>Tahmin</th><th>Kayıt</th><th>Aralık</th><th>Düzey</th><th>Puan</th></tr></thead><tbody id="rank13"></tbody></table>
<p class="note13">Tahminler geçmiş kayıtlardan çıkan ilişkilerdir (düzleştirilmiş sayım, veri azsa geniş bağlama geri çekilme). Nedensel karşılaştırma yalnız aşağıdaki kontrollü deneyden gelir.</p></details>
<div class="row13"><button data-q13="Ne hatırlıyorsun?">Ne hatırlıyorsun?</button><button data-q13="Neden bunu seçtin?">Neden bunu seçtin?</button><button data-q13="Sıradaki hedefin ne?">Sıradaki hedefin ne?</button></div>
<div id="ans13" aria-live="polite"></div><div id="para13"></div>
<label class="note13"><input type="checkbox" id="llm13"> Yanıtları cihaz içi dil modeliyle yeniden ifade et (isteğe bağlı, yalnız gösterim)</label><div id="llmst13" class="note13"></div>
<div class="row13"><label>Robot <select id="flt13"><option value="all">Tümü</option><option value="GEN-01">GEN-01</option><option value="GEN-02">GEN-02</option></select></label></div>
<ol id="list13"></ol>
<details><summary>Kontrollü deney (simülasyon)</summary><p class="note13">Aynı tohum, aynı başlangıç koşulu; tek fark: uzaktayken önce “Yeniden buluş” mu, “Bekle” mi? Ardından “Birlikte keşfet” ölçülür. Soyut 2B simülasyondur, canlı 3B değildir.</p><button id="ctl13">Kontrollü deneyi çalıştır (60 tohum)</button><div id="ctlres13">Kontrollü kanıt yok.</div></details>
<div class="row13"><button id="exp13">JSON indir</button><button id="imp13">JSON yükle</button><input type="file" id="file13" accept="application/json,.json" hidden><button id="rst13">Olay hafızasını sıfırla</button></div>`;
    $('learn12').before(d);
    $('autoOn13').onclick = () => this.say(this.startAuto());
    $('autoOff13').onclick = () => this.say(this.stopAuto());
    d.querySelectorAll('[data-q13]').forEach((b) => (b.onclick = () => this.command(b.dataset.q13.toLocaleLowerCase('tr').replace(/[?]/g, ''))));
    $('multi14').onchange=()=>{this.multi=$('multi14').checked;this.render(true);};
    $('llm13').checked = !!this.settings.llm;
    $('llm13').onchange = () => { this.settings.llm = $('llm13').checked; this._saveSettings(); this.render(true); };
    $('flt13').value = this.settings.filter; $('flt13').onchange = () => { this.settings.filter = $('flt13').value; this._saveSettings(); this.render(true); };
    $('ctl13').onclick = () => { this.controlled = controlledComparison(Array.from({ length: 60 }, (_, i) => 70000 + i)); this.render(true); };
    $('exp13').onclick = () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(this.store.exportData())], { type: 'application/json' }));
      a.download = 'GENESIS-13-olaylar.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    $('imp13').onclick = () => $('file13').click();
    $('file13').onchange = async (e) => {
      const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
      try { const r = this.store.importData(JSON.parse(await f.text())); this.pred.fit(this.store.events); this.status = `${r.added} olay yüklendi, ${r.skipped} geçersiz/yinelenen atlandı.`; }
      catch (err) { this.status = 'Yükleme hatası: ' + err.message; }
      this.render(true);
    };
    $('rst13').onclick = async () => {
      if (!(await onay('Yalnızca olay hafızası silinsin mi? (Takip hafızası, etiketler, beyin ve harita korunur.)'))) return;
      this.stopAuto('Sıfırlama'); for (const a of ['GEN-01', 'GEN-02']) { this.logs[a].open = null; this.meta[a] = null; }
      await this.store.reset(); this.pred.reset(); this.cool={}; this.lastDecision = null; this.controlled = null;
      try { localStorage.removeItem(OPEN); localStorage.removeItem(SETTINGS); } catch { /* yok */ }
      this.status = 'olay hafızası sıfırlandı.'; this.render(true);
    };
  }
  render(force = false) {
    const now = performance.now(); if (!force && now - (this._r || 0) < 400) return; this._r = now;
    if (!$('mem13')) return;
    const S = this.store;
    $('store13').textContent = (S.mode === 'indexeddb' ? 'IndexedDB' : 'Geçici bellek (bu oturum)') + ` · GEN-01 ${S.count('GEN-01')}/${CAP} · GEN-02 ${S.count('GEN-02')}/${CAP}` + (S.error && S.mode !== 'indexeddb' ? ' · ' + S.error : '') + (this.status ? ' · ' + this.status : '');
    $('plan14').textContent = this.lastDecision?.plan ? 'Son karar · '+this.lastDecision.plan.text : 'Planın ne? düğmesiyle hareket başlatmadan bir plan görebilirsin.';
    $('goal13').textContent = 'Otonom mod: ' + (this.settings.auto ? 'açık' : 'kapalı') + ' · Güncel hedef: ' + (Object.values(this.meta).filter(Boolean).map((m) => ACTION_TR[m.action] + (m.owned ? ' (otonom)' : ' (' + m.origin + ')')).join(', ') || this.current || 'yok');
    const last = S.events.slice().reverse().find((e) => e.predicted && e.success !== null);
    $('fc13').textContent = last ? `Son tahmin ↔ sonuç: ${ACTION_TR[last.action]} · tahmin ${pct(last.predicted.p)} (${last.predicted.raw ?? 0} kayıt, ${last.predicted.level}) → ${last.success ? 'başarılı' : 'başarısız'} (#${last.id})` : 'Son tahmin ↔ sonuç: henüz çözülmüş tahmin yok.';
    const er = this.pred.errorStats();
    $('err13').textContent = er.n ? `Tahmin hatası (son ${er.n}): Brier ${er.brier.toFixed(3).replace('.', ',')} · ortalama mutlak ${er.mae.toFixed(2).replace('.', ',')}${er.drift ? ' · ⚠ Sapma: son sonuçlar tahminlerden belirgin ayrışıyor' : ''}` : 'Tahmin hatası: henüz ölçüm yok.';
    const rk = this.lastDecision?.ranking || (this.ready ? plan(this.pred,this.gateState(),this.cool,this.sim,!!this.multi).ranking : []);
    $('rank13').innerHTML = rk.map((r) => r.feasible ? r.action === 'wait' ? `<tr><td>${ACTION_TR[r.action]}</td><td colspan="4">sabit düşük değer (öğrenilmez)</td><td>${f1(r.score)}</td></tr>` : `<tr><td>${ACTION_TR[r.action]}</td><td>${pct(r.p)}</td><td>${r.raw}</td><td>${pct(r.lo)}–${pct(r.hi)}</td><td>${r.level}</td><td>${f1(r.score)}</td></tr>` : `<tr class="off13"><td>${ACTION_TR[r.action]}</td><td colspan="5">uygun değil: ${esc(r.why)}</td></tr>`).join('');
    $('ans13').textContent = this.answer;
    $('para13').textContent = this.para || '';
    const api = this.llmApi();
    $('llmst13').textContent = !api ? 'Bu tarayıcıda cihaz içi dil modeli bulunamadı; her zaman deterministik Türkçe yanıt kullanılır.' : this._llmReady() ? 'Cihaz içi model hazır. Açarsan metin yalnız bu cihazda yeniden ifade edilir; eylem tetiklemez.' : 'Cihaz içi model API’si var ama model hazır değil (' + (this.llmAvail || 'bilinmiyor') + '); deterministik yanıt kullanılır, indirme başlatılmaz.';
    const flt = this.settings.filter, rows = (flt === 'all' ? S.events : S.events.filter((e) => e.actor === flt)).slice(-10).reverse();
    $('list13').innerHTML = rows.map((e) => `<li><b>${e.actor}</b> ${ACTION_TR[e.action]} · <span class="o13-${e.outcome}">${OUTCOME_TR[e.outcome]}</span> · ${f1(e.duration)} sn${e.predicted ? ' · tahmin ' + pct(e.predicted.p) : ''} · ${esc(e.origin)} · ${esc(e.reason)} <small>#${esc(e.id)}</small></li>`).join('') || '<li>Kayıt yok.</li>';
    const c = this.controlled;
    $('ctlres13').textContent = !c ? 'Kontrollü kanıt yok.' : c.n ? `Simülasyon, ${c.n} eşli tohum: önce buluşunca birlikte keşif başarısı ${pct(c.pA)}, beklerken ${pct(c.pB)}; fark ${f1(c.diff * 100)} puan (%95 GA ${c.ci ? f1(c.ci[0] * 100) + ' … ' + f1(c.ci[1] * 100) : '—'}). Bu fark yalnız simülasyondaki müdahale için geçerlidir.` : 'Koşulu sağlayan tohum yok; kontrollü kanıt yok.';
  }
}
