/* =====================================================================
   BABA. — MENAJERLİK KARİYERİ (#career) · Draft'tan tamamen bağımsız mod
   Kayıt: localStorage 'baba_career_save' + IndexedDB 'doksan' (doksan/core/save-manager.js; draft kaydına dokunmaz)
   Lig kuralları, fikstür, play-off, yükselme/düşme: doksan/simulation/league-engine.js
   Sekmeler: Kulüp Merkezi · Kadro & Taktik · Transfer Pazarı · Lig & Fikstür · Kulüp & Tesis
   Mekanikler: kondisyon, sakatlık, kart cezası, moral, genç gelişimi/yaşlanma, sponsorluk,
               tesis yatırımları, scout & altyapı, karar kartları, canlı metin maçı + müdahale, 2D özet
   Bağımlılıklar: DRAFT_CLUBS (draft-data.js) · ClubID (club-id.js, ops.) · Match2D (match2d.js, ops.)
   ===================================================================== */
const Career = (() => {
  'use strict';
  const DK = DOKSAN, CF = DK.config, LE = DK.league, PL = DK.player, ME = DK.match, RND = () => DK.random.next(); // rastgelelik tek kaynaktan (testte tohumlanır)
  const VER = 1, WEEKS = 34, MAXSQ = 30, MINSQ = 16;
  const T = (tr, en) => (typeof I18N !== 'undefined' && I18N.lang === 'en') ? en : tr;
  // Türkçe ek uyumu: Salah'ın, Onuachu'nun, Fabinho'nun, Muçi'de, Şimşir'den
  const trs = (name, k) => { const s = String(name || ''), low = s.toLocaleLowerCase('tr-TR'), yV = /[^aeıioöuü]y$/.test(low), vs = low.match(/[aeıioöuü]/g), v = yV ? 'i' : vs ? vs[vs.length - 1] : 'e', last = low.slice(-1), endV = yV || /[aeıioöuü]/.test(last), hard = /[fstkçşhpćčš]/.test(last);
    const v4 = 'aı'.includes(v) ? 'ı' : 'ei'.includes(v) ? 'i' : 'ou'.includes(v) ? 'u' : 'ü', v2 = 'aıou'.includes(v) ? 'a' : 'e';
    return s + '’' + (k === 'gen' ? (endV ? 'n' : '') + v4 + 'n' : (hard ? 't' : 'd') + v2 + (k === 'abl' ? 'n' : '')); };
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rnd = n => Math.floor(RND() * n), pick = a => a[rnd(a.length)], clamp = (x, a, b) => Math.max(a, Math.min(b, x)), chance = p => RND() < p;
  const poisson = l => { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= RND(); } while (p > L); return k - 1; };
  const wpick = (arr, f) => { const w = arr.map(f), t = w.reduce((a, b) => a + b, 0); if (!t) return arr[0]; let r = RND() * t; for (let i = 0; i < arr.length; i++) { r -= w[i]; if (r <= 0) return arr[i]; } return arr[0]; };
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 60;
  const M = n => (Math.round(n * 10) / 10).toLocaleString(T('tr-TR', 'en-GB'), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' M€';
  const uid = () => RND().toString(36).slice(2, 9);

  /* ---------------- futbol verisi ---------------- */
  const POS = ['KL', 'ST', 'BK', 'OS', 'KN', 'FV'];
  const PZ = p => T({ KL: 'KL', ST: 'STP', BK: 'BEK', OS: 'OS', KN: 'KNT', FV: 'FV' }[p], { KL: 'GK', ST: 'CB', BK: 'FB', OS: 'CM', KN: 'W', FV: 'ST' }[p]);
  const ZONE = { KL: 'G', ST: 'D', BK: 'D', OS: 'M', KN: 'A', FV: 'A' }, NEAR = { ST: ['BK', 'OS'], BK: ['ST', 'KN'], OS: ['ST', 'KN', 'FV'], KN: ['BK', 'OS', 'FV'], FV: ['KN', 'OS'], KL: [] };
  // x: 0 sol – 100 sağ, y: 0 rakip kale – 100 kendi kale (Match2D ile aynı çerçeve)
  const FORMATIONS = {
    '4-3-3': [['KL', 50, 94], ['BK', 12, 74], ['ST', 37, 80], ['ST', 63, 80], ['BK', 88, 74], ['OS', 28, 54], ['OS', 50, 60], ['OS', 72, 54], ['KN', 14, 24], ['FV', 50, 14], ['KN', 86, 24]],
    '4-4-2': [['KL', 50, 94], ['BK', 12, 74], ['ST', 37, 80], ['ST', 63, 80], ['BK', 88, 74], ['KN', 12, 46], ['OS', 38, 54], ['OS', 62, 54], ['KN', 88, 46], ['FV', 36, 16], ['FV', 64, 16]],
    '4-2-3-1': [['KL', 50, 94], ['BK', 12, 74], ['ST', 37, 80], ['ST', 63, 80], ['BK', 88, 74], ['OS', 38, 62], ['OS', 62, 62], ['KN', 14, 34], ['OS', 50, 38], ['KN', 86, 34], ['FV', 50, 14]],
    '3-5-2': [['KL', 50, 94], ['ST', 28, 80], ['ST', 50, 83], ['ST', 72, 80], ['BK', 8, 52], ['OS', 32, 56], ['OS', 50, 64], ['OS', 68, 56], ['BK', 92, 52], ['FV', 36, 16], ['FV', 64, 16]],
    '4-1-4-1': [['KL', 50, 94], ['BK', 12, 74], ['ST', 37, 80], ['ST', 63, 80], ['BK', 88, 74], ['OS', 50, 66], ['KN', 12, 40], ['OS', 36, 46], ['OS', 64, 46], ['KN', 88, 40], ['FV', 50, 14]],
    '5-3-2': [['KL', 50, 94], ['BK', 8, 66], ['ST', 30, 80], ['ST', 50, 83], ['ST', 70, 80], ['BK', 92, 66], ['OS', 30, 52], ['OS', 50, 58], ['OS', 70, 52], ['FV', 36, 16], ['FV', 64, 16]],
    '4-3-1-2': [['KL', 50, 94], ['BK', 12, 74], ['ST', 37, 80], ['ST', 63, 80], ['BK', 88, 74], ['OS', 28, 56], ['OS', 50, 64], ['OS', 72, 56], ['OS', 50, 36], ['FV', 36, 16], ['FV', 64, 16]],
    '3-4-3': [['KL', 50, 94], ['ST', 28, 80], ['ST', 50, 83], ['ST', 72, 80], ['BK', 10, 54], ['OS', 38, 58], ['OS', 62, 58], ['BK', 90, 54], ['KN', 16, 24], ['FV', 50, 14], ['KN', 84, 24]],
    '3-4-2-1': [['KL', 50, 94], ['ST', 28, 80], ['ST', 50, 83], ['ST', 72, 80], ['BK', 10, 54], ['OS', 38, 60], ['OS', 62, 60], ['BK', 90, 54], ['OS', 34, 34], ['OS', 66, 34], ['FV', 50, 14]],
    '5-4-1': [['KL', 50, 94], ['BK', 8, 68], ['ST', 30, 80], ['ST', 50, 83], ['ST', 70, 80], ['BK', 92, 68], ['KN', 14, 44], ['OS', 38, 54], ['OS', 62, 54], ['KN', 86, 44], ['FV', 50, 14]]
  };
  /* Özel diziliş: S.cf = { on, s:[[mevki,x,y]×11] }. S.formation hep hazır bir ad olarak kalır; eski sürümler kaydı sorunsuz açar. */
  const shape = () => S.cf && S.cf.on && S.cf.s && S.cf.s.length === 11 ? S.cf.s : FORMATIONS[S.formation] || FORMATIONS['4-3-3'];
  const zonePos = (x, y) => { const wide = x < 24 || x > 76; return y >= 70 ? (wide ? 'BK' : 'ST') : wide ? (y >= 50 ? 'BK' : 'KN') : y >= 30 ? 'OS' : 'FV'; }; // sahadaki bölge → mevki
  function shapeError(s) { // kurallı bir on bir: null ya da açıklama
    const ok = Array.isArray(s) && s.length === 11 && s.every(q => Array.isArray(q) && POS.includes(q[0]) && q[1] >= 0 && q[1] <= 100 && q[2] >= 0 && q[2] <= 100); if (!ok) return T('Diziliş verisi bozuk', 'Invalid shape');
    const n = k => s.filter(q => k.includes(q[0])).length; if (n(['KL']) !== 1 || s[0][0] !== 'KL') return T('Bir kaleci olmalı', 'One goalkeeper is required');
    if (n(['ST', 'BK']) < 3) return T('Geride en az 3 savunmacı kalmalı', 'Keep at least 3 defenders'); if (n(['ST']) < 1) return T('En az 1 stoper gerekli', 'At least 1 centre-back is required'); if (n(['OS']) < 1) return T('Orta sahada en az 1 oyuncu kalmalı', 'Keep at least 1 midfielder'); if (n(['KN', 'FV']) < 1) return T('İleride en az 1 oyuncu kalmalı', 'Keep at least 1 attacker');
    for (let i = 0; i < 11; i++) for (let j = i + 1; j < 11; j++) if (Math.hypot((s[i][1] - s[j][1]) * .76, s[i][2] - s[j][2]) < 10) return T('İki oyuncu üst üste geldi', 'Two players overlap'); return null;
  }
  const shapeName = () => { if (!(S.cf && S.cf.on)) return S.formation; const n = f => S.cf.s.filter(f).length, d = n(q => q[0] === 'ST' || q[0] === 'BK'), a = n(q => q[0] === 'FV' || (q[0] === 'KN' && q[2] < 40)); return `${T('Özel', 'Custom')} ${d}-${10 - d - a}-${a}`; };
  const DUTIES = () => ({ sav: T('Savun', 'Defend'), des: T('Destekle', 'Support'), huc: T('Hücum et', 'Attack') });
  const roleOf = i => S.roles[i] || null, dutyOf = i => (S.duty && S.duty[i]) || 'des';
  // rol + görevin sahadaki karşılığı; metin motorun kullandığı değerlerden üretilir
  function jobText(pos, role, duty) {
    const j = DK.match.job(pos, role, duty), o = []; if (pos === 'KL') { o.push(j.sw ? T('Ara paslara erken çıkar, uzaktan şuta açık kalır', 'Sweeps up through balls, exposed to long shots') : T('Kalesinde kalır', 'Stays on his line')); return o; }
    const m = Math.round(Math.abs(j.dx) * .85); if (m > 1) o.push(j.dx > 0 ? T(`Hücumda ${m} m öne çıkar; top kaybında geç döner`, `Pushes ${m} m higher; late to recover`) : T(`${m} m geride kalır; savunmayı sıkılaştırır`, `Sits ${m} m deeper; tightens the defence`)); if (j.dy > 1) o.push(T('İçe kat eder', 'Cuts inside')); if (j.dy < -1) o.push(T('Çizgide kalır', 'Hugs the line'));
    const c = (v, a, b) => { if (v >= 1.08) o.push(a); else if (v <= .92) o.push(b); }; c(j.sh, T('Daha çok şut', 'Shoots more'), T('Daha az şut', 'Shoots less')); if (pos === 'BK' || pos === 'KN') c(j.cr, T('Daha çok orta', 'Crosses more'), T('Daha az orta', 'Crosses less'));
    if (j.th > .05) o.push(T('Ara pas arar', 'Looks for through balls')); if (j.rv > .05) o.push(T('Topu çok ister', 'Wants the ball')); if (j.tg) o.push(T('Uzun topların hedefi', 'Target for long balls')); if (j.gd > .1) o.push(T('Daha çok top kesme', 'Wins the ball more')); if (!o.length) o.push(T('Dizilişteki yerini korur', 'Keeps his position')); return o;
  }
  const ROLES = () => ({
    KL: [['klasik', T('Klasik kaleci', 'Goalkeeper'), 0, 1], ['libero', T('Libero kaleci', 'Sweeper keeper'), .4, .6]],
    ST: [['klasik', T('Klasik stoper', 'Centre-back'), 0, 1], ['topcu', T('Top oynayan stoper', 'Ball-playing CB'), .5, .5]],
    BK: [['savunma', T('Savunma beki', 'Defensive full-back'), 0, 1], ['hucum', T('Hücum beki', 'Attacking full-back'), .8, .2]],
    OS: [['onlibero', T('Ön libero', 'Holding midfielder'), 0, 1], ['b2b', 'Box-to-box', .5, .5], ['kurucu', T('Oyun kurucu', 'Playmaker'), 1, 0]],
    KN: [['klasik', T('Klasik kanat', 'Winger'), .8, .2], ['ice', T('İçe kat eden', 'Inside forward'), 1, 0], ['savunan', T('Savunan kanat', 'Defensive winger'), .3, .7]],
    FV: [['bitirici', T('Bitirici', 'Poacher'), 1, 0], ['hedef', T('Hedef santrfor', 'Target man'), .8, .2], ['sahte9', T('Sahte 9', 'False nine'), .6, .4]]
  });
  const MENT = () => ({ savunma: [T('Otobüsü çek', 'Park the bus'), -4, 4], temkinli: [T('Temkinli', 'Cautious'), -2, 2], dengeli: [T('Dengeli', 'Balanced'), 0, 0], hucum: [T('Hücuma kalk', 'Attack'), 3, -3], tumhucum: [T('Topyekûn hücum', 'All-out attack'), 5, -5] });
  const PLANS = () => (typeof Match2D !== 'undefined' && Match2D.STYLES ? Match2D.STYLES() : { dengeli: T('Dengeli', 'Balanced'), kisa: T('Kısa pasla çık', 'Play out short'), kanat: T('Kanatlardan orta', 'Cross from wide'), arapas: T('Ara pas & derin koşu', 'Through balls'), uzun: T('Uzun top & pivot', 'Long ball to target'), kontra: T('Kontra atak', 'Counter-attack') });
  const traitsOf = p => p.traits || (typeof Traits !== 'undefined' ? Traits.of(p.name, p.pos, p.r) : []);
  DK.traitsOf = traitsOf;
  // plan × kadro özellikleri → gol beklentisi çarpanları (plan kadroya uyuyorsa işe yarar)
  // takım talimatları: [etiket, hücum, savunma, dakika başı ek yorgunluk]
  const TI = () => ({
    press: [T('Pres', 'Pressing'), { dusuk: [T('Düşük', 'Low'), -.6, .6, -.04], orta: [T('Orta', 'Mid'), 0, 0, 0], yuksek: [T('Yüksek', 'High'), .9, .3, .07] }],
    line: [T('Savunma hattı', 'Defensive line'), { derin: [T('Derin', 'Deep'), -.8, 1, 0], orta: [T('Orta', 'Mid'), 0, 0, 0], yuksek: [T('Yüksek', 'High'), 1, -.8, .02] }],
    width: [T('Genişlik', 'Width'), { dar: [T('Dar', 'Narrow'), -.4, .6, 0], normal: [T('Normal', 'Normal'), 0, 0, 0], genis: [T('Geniş', 'Wide'), .6, -.3, .01] }],
    mark: [T('Markaj', 'Marking'), { alan: [T('Alan savunması', 'Zonal'), 0, 0, 0], adam: [T('Adam adama', 'Man-to-man'), 0, 0, .03] }],
    tempo: [T('Tempo', 'Tempo'), { yavas: [T('Sabırlı', 'Patient'), -.5, .5, -.03], normal: [T('Normal', 'Normal'), 0, 0, 0], hizli: [T('Hızlı', 'Fast'), .8, -.4, .04] }]
  });
  const TI_DEF = { press: 'orta', line: 'orta', width: 'normal', tempo: 'normal', mark: 'alan' };
  // hazır taktikler: hücum planı + talimatlar tek dokunuşla
  const PRESETS = () => ({ sahip: [T('Topa sahip ol', 'Possession'), 'kisa', 'orta', 'yuksek', 'genis', 'yavas'], direkt: [T('Direkt oyun', 'Direct'), 'uzun', 'orta', 'orta', 'normal', 'hizli'], gegen: ['Gegenpressing', 'arapas', 'yuksek', 'yuksek', 'dar', 'hizli'], gecis: [T('Hızlı geçiş', 'Fast transition'), 'kontra', 'orta', 'derin', 'normal', 'hizli'], derin: [T('Derin savunma', 'Low block'), 'kontra', 'dusuk', 'derin', 'dar', 'yavas'], kanat: [T('Kanat oyunu', 'Wing play'), 'kanat', 'orta', 'orta', 'genis', 'normal'], merkez: [T('Merkezi hücum', 'Central attack'), 'arapas', 'orta', 'yuksek', 'dar', 'normal'] });
  const presetOn = q => (S.style || 'dengeli') === q[1] && S.ti.press === q[2] && S.ti.line === q[3] && S.ti.width === q[4] && S.ti.tempo === q[5];
  // talimat × hücum planı uyumu: doğru kombinasyonlar ödüllendirilir, çelişkili olanlar cezalandırılır
  function tiFit(ti, style) {
    const r = { att: 0, def: 0, notes: [] }, add = (a, d, good, txt) => { r.att += a; r.def += d; r.notes.push([good, txt]); };
    if (style === 'kontra' && ti.line === 'derin') add(.8, 0, 1, T('Derin hat + kontra: arkada boş alan bırakan rakibi cezalandırırsın.', 'Deep line + counter: you punish teams who leave space.'));
    if (style === 'kontra' && ti.line === 'yuksek') add(-.8, 0, 0, T('Kontra planı yüksek hatla çelişiyor: koşacak alan kalmaz.', 'Counter plan clashes with a high line: no space to run into.'));
    if (style === 'kisa' && ti.tempo === 'yavas') add(.6, .2, 1, T('Sabırlı tempo kısa pas oyununu besliyor.', 'Patient tempo feeds the short-passing game.'));
    if (style === 'kisa' && ti.tempo === 'hizli') add(-.3, 0, 0, T('Kısa pasta hızlı tempo top kayıplarını artırır.', 'Fast tempo in a short game costs possession.'));
    if (style === 'kanat' && ti.width === 'genis') add(.8, 0, 1, T('Geniş oyun kanat ortalarını güçlendiriyor.', 'Width powers the crossing game.'));
    if (style === 'kanat' && ti.width === 'dar') add(-.8, 0, 0, T('Dar oyunla kanat planı işlemez.', 'A narrow shape kills the wing plan.'));
    if (style === 'arapas' && ti.tempo === 'hizli') add(.5, 0, 1, T('Hızlı tempo ara paslara zaman kazandırıyor.', 'High tempo times the through balls.'));
    if (ti.press === 'yuksek' && ti.line === 'yuksek') add(.2, .5, 1, T('Yüksek pres + yüksek hat: takım kompakt.', 'High press + high line: a compact block.'));
    if (ti.press === 'yuksek' && ti.line === 'derin') add(0, -.9, 0, T('Önde pres, arkada derin hat: hatlar arası boşluk açılır!', 'Pressing high with a deep line opens gaps between the lines!'));
    if (ti.press === 'dusuk' && ti.line === 'yuksek') add(0, -.7, 0, T('Pres yokken yüksek hat: arkaya atılan toplar tehlikeli.', 'High line without pressure: balls in behind will hurt.'));
    return r;
  }
  function tiAD(ti, style) { const D = TI(); let a = 0, d = 0; Object.keys(TI_DEF).forEach(k => { const v = D[k][1][ti[k]]; if (v) { a += v[1]; d += v[2]; } }); const f = tiFit(ti, style); return { att: a + f.att, def: d + f.def }; }
  const tiFat = ti => Object.keys(TI_DEF).reduce((n, k) => n + ((TI()[k][1][ti[k]] || [])[3] || 0), 0);
  function planMod(style, xiIds, oppStronger) {
    const xi = xiIds.map(id => P(id)).filter(Boolean), cnt = (t, pos) => xi.filter(p => (!pos || pos.includes(p.pos)) && traitsOf(p).includes(t)).length;
    const aer = cnt('AERIAL_THREAT', ['FV', 'ST', 'OS']), aerFV = cnt('AERIAL_THREAT', ['FV']), pm = cnt('PLAYMAKER'), spd = cnt('SPEED_DRIBBLER', ['FV', 'KN']), fin = cnt('FINESSE_SHOT');
    const m = { dengeli: [1, 1], kisa: [1 + .02 * pm, .9], kanat: [.95 + .07 * aer + .03 * spd, 1], arapas: [.94 + .06 * (pm + spd), 1.05], uzun: [.9 + .09 * aerFV + .03 * aer, 1], kontra: [oppStronger ? 1.1 : .94, .9] }[style] || [1, 1];
    if (style === 'kanat' || style === 'dengeli') m[0] += .02 * fin;
    return { me: clamp(m[0], .85, 1.25), op: clamp(m[1], .85, 1.15) };
  }
  // gol şekilleri: plana göre olasılık
  const GOALS = () => ({ long: T('ceza sahası dışından müthiş bir şutla', 'with a stunning strike from outside the box'), cross: T('kanattan gelen ortada kafayla', 'with a header from a cross'), through: T('ara pasla kaleciyle karşı karşıya kalıp soğukkanlı bir vuruşla', 'one-on-one after a through ball, coolly'), corner: T('kornerden gelen topta', 'from a corner'), pen: T('penaltıdan', 'from the penalty spot'), rebound: T('dönen topu tamamlayarak', 'by tucking in the rebound'), fk: T('frikikten kavisli bir vuruşla', 'with a curling free kick'), cutin: T('içeri kat edip uzak köşeye plase vuruşla', 'cutting inside and curling into the far corner'), cutback: T('çizgiden geri çıkan topa vurarak', 'from a cutback'), target: T('pivotun indirdiği topa ilk vuruşla', 'first time from the target man’s lay-off') });
  let clubList = null; // kulüp verisi sabittir; her maçta yeniden üretilmez
  const clubs = () => clubList || (clubList = typeof CAREER_2026_EXPANSION !== 'undefined' ? CAREER_2026_EXPANSION.getAllCareerClubs() : (typeof DRAFT_CLUBS !== 'undefined' ? DRAFT_CLUBS : []));
  // Illustrative, unlicensed club universes with generated fictional squads.
  const EURO_LEAGUES = {"en":{"name":"Premier League","flag":"🏴","clubs":["Arsenal","Aston Villa","Bournemouth","Brentford","Brighton","Burnley","Chelsea","Crystal Palace","Everton","Fulham","Leeds United","Liverpool","Manchester City","Manchester United","Newcastle United","Nottingham Forest","Sunderland","Tottenham","West Ham","Wolves"]},"es":{"name":"LaLiga","flag":"🇪🇸","clubs":["Real Madrid","Barcelona","Atlético Madrid","Athletic Club","Real Sociedad","Villarreal","Real Betis","Sevilla","Valencia","Celta Vigo","Osasuna","Getafe","Rayo Vallecano","Mallorca","Espanyol","Girona","Alavés","Elche","Levante","Real Oviedo"]},"it":{"name":"Serie A","flag":"🇮🇹","clubs":["Inter","AC Milan","Juventus","Napoli","Roma","Lazio","Atalanta","Fiorentina","Bologna","Torino","Genoa","Udinese","Sassuolo","Parma","Cagliari","Lecce","Verona","Pisa","Cremonese","Como"]},"de":{"name":"Bundesliga","flag":"🇩🇪","clubs":["Bayern München","Borussia Dortmund","Bayer Leverkusen","RB Leipzig","Eintracht Frankfurt","VfB Stuttgart","Wolfsburg","Freiburg","Mainz 05","Werder Bremen","Borussia Mönchengladbach","Augsburg","Union Berlin","Hoffenheim","Heidenheim","Hamburger SV","Köln","St. Pauli"]},"fr":{"name":"Ligue 1","flag":"🇫🇷","clubs":["Paris Saint-Germain","Marseille","Monaco","Lyon","Lille","Nice","Lens","Rennes","Strasbourg","Toulouse","Nantes","Brest","Auxerre","Angers","Le Havre","Metz","Lorient","Paris FC"]}};
  const FIRST = ['Alex','Lucas','Marco','Daniel','Leo','Noah','Oscar','Gabriel','Victor','Elias','Julian','Mateo','Adrian','Felix','Hugo','Rafael','Luca','Theo','Max','Nico'];
  const LAST = ['Silva','Martin','Garcia','Müller','Rossi','Costa','Fernandez','Moreau','Andersson','Kovacs','Santos','Lopez','Dubois','Novak','Schmidt','Ricci','Williams','Meyer','Alvarez','Pereira'];
  function euroClubs(key) {
    const league=EURO_LEAGUES[key]; if(!league) return [];
    return league.clubs.map((name,i)=>{
      const seed=hash(key+':'+name), strength=clamp(68+seed%15+(i<5?4:0),65,89);
      const pos=['KL','KL','ST','ST','ST','ST','BK','BK','BK','BK','OS','OS','OS','OS','OS','OS','KN','KN','KN','KN','FV','FV','FV'];
      const players=pos.map((p,j)=>{const n=seed+j*47;return [FIRST[n%FIRST.length]+' '+LAST[(n*7+j*11)%LAST.length],p,clamp(strength-8+n%15,59,92),'FC27'];});
      return {league:key,id:key+'-'+i,name,short:name.split(' ').map(x=>x[0]).join('').slice(0,3).toUpperCase(),c1:['#192f52','#8a2c46','#136b63','#6e4e9b','#bc782a'][i%5],c2:'#f2f2e9',players};
    });
  }
  let setupLeague='tr';
  const european = Object.fromEntries(Object.keys(EURO_LEAGUES).map(k=>[k,euroClubs(k)]));
  const byId = new Map(Object.values(european).flat().map(c=>[c.id,c]));
  const CLUB = id => { if (!byId.has(id)) { const c = clubs().find(x => x.id === id); if (!c) return undefined; byId.set(id, c); } return byId.get(id); };
  const careerClubs=()=>european[setupLeague] || clubs();
  const activeWeeks=()=>S?.fix?.length || WEEKS;
  const NAT = n => (typeof DRAFT_NAT !== 'undefined' && DRAFT_NAT[n]) || 'TR';

  /* ---------------- gerçek doğum tarihleri ---------------- */
  const birthDate = name => (typeof CAREER_PLAYER_BIRTHDATES !== 'undefined' && CAREER_PLAYER_BIRTHDATES[name]) || (typeof CAREER_2026_EXPANSION !== 'undefined' && CAREER_2026_EXPANSION.EXTRA_DOB[name]) || null;
  // Each career season is anchored to 16 November; do not use the real-world clock
  // or replaying a saved season would silently change players' ages.
  function realAge(dob, seasonYear) {
    const [y, m, d] = dob.split('-').map(Number);
    const year = Number.isFinite(seasonYear) ? seasonYear : 2026;
    return year - y - ((m > 11 || (m === 11 && d > 16)) ? 1 : 0);
  }
  const currentAge = name => {
    const dob = birthDate(name);
    return dob ? realAge(dob, S && S.year ? S.year : 2026) : null;
  };
  const syncAge = p => {
    if (!p || p.youth) return false;
    const dob = birthDate(p.name);
    if (!dob) return false;
    const age = realAge(dob, S && S.year ? S.year : 2026);
    if (p.age === age && p.dob === dob) return false;
    p.age = age;
    p.dob = dob;
    return true;
  };
  /* ---------------- oyuncu modeli ---------------- */
  function mkPlayer(name, pos, r, extra) {
    const h = hash(name), exact = (extra && extra.youth) ? null : currentAge(name);
    const age = exact === null ? ((extra && extra.age) ?? (19 + h % 16)) : exact;
    const pot = (extra && extra.pot) || clamp(Math.round(r + (age < 24 ? (24 - age) * 1.6 + h % 5 : age < 28 ? h % 3 : 0)), r, 93);
    const p = Object.assign({ id: uid(), name, pos, r, pot, age, nat: NAT(name), cond: 100, inj: 0, sus: 0, yc: 0, morale: 70, g: 0, a: 0, apps: 0, sg: 0, sa: 0, prog: 0 }, extra || {});
    syncAge(p);
    return p;
  }
  const value = p => { const ag = p.age <= 21 ? 1.5 : p.age <= 24 ? 1.25 : p.age >= 34 ? .45 : p.age >= 31 ? .7 : 1; return Math.max(.1, Math.round(.08 * Math.pow(1.25, p.r - 60) * ag * (p.pot - p.r > 6 ? 1.2 : 1) * 10) / 10); };
  const baseWage = p => .002 + value(p) * .0065; // M€/hafta
  const wage = p => p.wage != null ? p.wage : baseWage(p); // pazarlıkla belirlenen maaş varsa o geçerlidir
  // genç yetenek bedeli potansiyelle birlikte artar: 90+ POT bir oyuncu artık bedavaya gelmez
  const scoutFee = p => Math.max(.2, Math.round((value(p) * .6 + Math.pow(Math.max(0, p.pot - 72), 2) * .0125) * 10) / 10);
  const hex2 = h => { h = String(h || '#888').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const cdist = (a, b) => { const x = hex2(a), y = hex2(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  /* ---------------- forma ve ikon yardımcıları ---------------- */
  const UI = typeof CareerUI !== 'undefined' ? CareerUI : null;
  const ic = (n, cls) => UI ? UI.ic(n, cls) : '';
  const ICZ = h => UI ? UI.iconize(h) : h;
  const KIT = (t, away) => typeof ClubID !== 'undefined' && ClubID.kitOf ? ClubID.kitOf(t, away ? 'away' : 'home') : { type: 'solid-trim', c1: (t && t.c1) || '#888', c2: (t && t.c2) || '#fff' };
  const jersey = (t, o) => typeof ClubID !== 'undefined' && ClubID.renderJerseySVG ? ClubID.renderJerseySVG(KIT(t, o && o.away), o) : '';
  // forma numaraları: kadro içinde benzersiz, mevkiye uygun (kaleci 1/12/23…, santrfor 9/10/19…)
  const NUMP = { KL: [1, 12, 23, 25, 31, 34], BK: [2, 3, 22, 13, 27, 77], ST: [4, 5, 6, 15, 24, 14], OS: [8, 6, 10, 16, 20, 18, 14, 21], KN: [7, 11, 17, 19, 21, 27], FV: [9, 10, 19, 18, 29, 99] };
  function assignNums() {
    const used = new Set();
    S.squad.forEach(p => { if (Number.isInteger(p.num) && p.num > 0 && p.num < 100 && !used.has(p.num)) used.add(p.num); else p.num = null; });
    S.squad.slice().sort((a, b) => b.r - a.r).forEach(p => { if (p.num) return; let n = (NUMP[p.pos] || []).find(x => !used.has(x)); if (!n) { n = 30; while (used.has(n)) n++; } p.num = n; used.add(n); });
  }
  const fit = (p, slotPos) => p.pos === slotPos ? 0 : ZONE[p.pos] === ZONE[slotPos] ? -3 : (NEAR[slotPos] || []).includes(p.pos) ? -7 : -14;
  const avail = p => !p.inj && !p.sus && !p.lent;

  /* ---------------- isim üretici (scout / altyapı) ---------------- */
  const REG = () => ({
    tr: { n: T('Türkiye', 'Turkey'), cost: 1, f: ['Emir', 'Kerem', 'Yusuf', 'Arda', 'Efe', 'Mert', 'Kaan', 'Burak', 'Eren', 'Doruk', 'Çınar', 'Ege', 'Alp', 'Batu', 'Onur'], l: ['Yıldız', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Aydın', 'Arslan', 'Koç', 'Kurt', 'Öztürk', 'Erdem', 'Aksoy', 'Polat', 'Karadeniz', 'Uzun'] },
    br: { n: T('Brezilya', 'Brazil'), cost: 2.5, f: ['Gabriel', 'Lucas', 'Matheus', 'Vinícius', 'Rafael', 'Thiago', 'Bruno', 'Caio', 'Endrick', 'Wesley', 'Igor', 'Davi'], l: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Lima', 'Pereira', 'Costa', 'Ferreira', 'Rocha', 'Almeida', 'Barbosa', 'Moura'] },
    nl: { n: T('Hollanda', 'Netherlands'), cost: 2, f: ['Daan', 'Sem', 'Milan', 'Jesse', 'Luuk', 'Thijs', 'Bram', 'Jens', 'Noah', 'Ruben', 'Stijn', 'Xavi'], l: ['de Vries', 'Jansen', 'van Dijk', 'Bakker', 'Visser', 'Smit', 'de Boer', 'Mulder', 'Bos', 'Vos', 'Peters', 'Hendriks'] },
    af: { n: T('Batı Afrika', 'West Africa'), cost: 1.5, f: ['Moussa', 'Ibrahim', 'Kwame', 'Sadio', 'Yaw', 'Amadou', 'Kofi', 'Bakary', 'Samuel', 'Issa', 'Ismaila'], l: ['Diallo', 'Traoré', 'Mensah', 'Koné', 'Owusu', 'Camara', 'Sarr', 'Asante', 'Touré', 'Ndiaye', 'Boateng'] }
  });
  const NATOF = { tr: 'TR', br: 'BR', nl: 'NL', af: 'SN' };
  function regen(region, opts) {
    const R = REG()[region] || REG().tr, pos = (opts && opts.pos) || wpick(POS, p => ({ KL: .7, ST: 1.4, BK: 1.3, OS: 1.8, KN: 1.4, FV: 1.2 })[p]);
    const lvl = (S && S.fac && S.fac.scout) || 0; // üst seviye yetenek nadirdir; scout ağı geliştikçe ihtimal artar
    const age = (opts && opts.age) || 16 + rnd(4), r = (opts && opts.r) || 58 + rnd(11), pot = (opts && opts.pot) || clamp(r + 8 + rnd(12) + (chance(.1 + lvl * .03) ? 3 + rnd(8) : 0), r + 6, 91);
    return mkPlayer(pick(R.f) + ' ' + pick(R.l), pos, r, { age, pot, nat: NATOF[region] || 'TR', youth: true });
  }

  /* ---------------- altyapı akademisi ---------------- */
  const ACAD_MAX = 8;
  function prospect(age) { const lvl = (S && S.fac) ? S.fac.train : 0, r = 45 + rnd(10) + Math.min(3, lvl), sc = (S && S.fac && S.fac.scout) || 0;
    return Object.assign(regen(chance(.75) ? 'tr' : pick(['br', 'nl', 'af']), { age: age || 15 + rnd(3), r, pot: clamp(r + 14 + rnd(16) + (chance(.1 + sc * .03) ? 6 + rnd(8) : 0), r + 10, 93) }), { acad: true, since: S ? S.season : 1 }); }
  const AC = id => (S.academy || []).find(p => p.id === id);
  // gözlemci ağı ne kadar iyiyse potansiyel aralığı o kadar dar görünür (seviye 4+: tam değer)
  function potRange(p) { const lvl = (S.fac && S.fac.scout) || 0, w = Math.max(0, 8 - lvl * 2), off = w ? hash(p.name) % (w + 1) : 0, lo = Math.max(p.r, p.pot - off); return w ? [lo, Math.min(95, lo + w)] : [p.pot, p.pot]; }
  const stars = v => { const n = clamp(Math.round((v - 58) / 7 * 2) / 2, .5, 5); return '★'.repeat(Math.floor(n)) + (n % 1 ? '⯪' : '') + '☆'.repeat(5 - Math.ceil(n)); };
  function academyWeek() {
    const boost = 1 + S.fac.train * .15;
    (S.academy || []).forEach(p => { if (p.r >= p.pot) return; p.prog = (p.prog || 0) + (.09 + (p.pot - p.r) * .004) * boost * (.75 + PL.hidden(p).pro * .023); if (p.prog >= 1) { p.prog -= 1; p.r++; } });
    if (S.academy && S.academy.length && chance(.18)) { const p = pick(S.academy); news(T(`🌱 U19: ${p.name} hafta sonu maçında parladı.`, `🌱 U19: ${p.name} starred for the youth side at the weekend.`)); p.prog = (p.prog || 0) + .3; }
  }
  function promote(id) {
    const p = AC(id); if (!p) return;
    if (S.squad.length >= MAXSQ) return toast(T(`Kadro dolu (en çok ${MAXSQ})`, `Squad full (max ${MAXSQ})`));
    S.academy = S.academy.filter(x => x !== p); delete p.acad; p.youth = true; p.morale = 78; S.squad.push(p); assignNums(); cleanBench();
    news(T(`🌱 ${p.name} A takıma yükseldi (${PZ(p.pos)}, ${p.r}).`, `🌱 ${p.name} promoted to the first team (${PZ(p.pos)}, ${p.r}).`), 'good'); save();
  }

  /* ---------------- durum ---------------- */
  let S = null, host = null, tab = 'center', fxWeek = null, selSlot = null, editShape = false, shownTab = null, mFilter = { pos: '', max: 0, q: '' };
  // tarayıcıdaki kayıt yöneticisi (ilk açılışta kurulur)
  let SM_ = null; const SM = () => SM_ || (SM_ = DK.saves.create({ storage: localStorage, indexedDB: (() => { try { return typeof indexedDB !== 'undefined' ? indexedDB : null; } catch (e) { return null; } })() }));
  let recovery = null, slotList = [], saveWarned = false;
  const syncAttrs = () => { for (const l of [S.squad, S.academy, S.scouted]) (l || []).forEach(p => { if (POS.includes(p.pos)) PL.sync(p); }); }; // özellikler her zaman oyuncunun gücüyle uyumlu
  const save = () => { if (!S) return true; syncAttrs(); const ok = SM().save(S); if (!ok && !saveWarned) { saveWarned = true; toast(T('Telefonun depolama alanı dolu: kariyer yalnız ikinci kopyaya yazılıyor. Kulüp & Tesis → Kayıtlar’dan dışa aktar.', 'Storage is full: the career is only being written to the second copy. Export it from Club → Saves.')); } return ok; };
  function syncSavedAges() {
    if (!S) return;
    (S.squad || []).forEach(syncAge);
    (S.scouted || []).forEach(syncAge);
    for (const players of Object.values(S.added || {})) {
      if (Array.isArray(players)) players.forEach(syncAge);
    }
  }
  const me = () => S.teams.find(t => t.me);
  const BENCH = 9;
  const TRAIN = () => ({
    hucum: [T('Hücum Organizasyonu', 'Attacking Play'), 'target', T('Bu haftaki maçta hücum +1,2 · taktik uyumu +4', 'Attack +1.2 this week · familiarity +4')],
    savunma: [T('Savunma Yerleşimi', 'Defensive Shape'), 'shield', T('Bu haftaki maçta savunma +1,2 · taktik uyumu +4', 'Defence +1.2 this week · familiarity +4')],
    top: [T('Topa Sahip Olma', 'Possession'), 'ball', T('Pas isabeti artar · hücum/savunma +0,4 · taktik uyumu +6', 'Better passing · attack/defence +0.4 · familiarity +6')],
    fizik: [T('Fizik / Kondisyon', 'Fitness'), 'train', T('Maçta %15 daha az yorulma, sakatlık riski düşer · hafta içi toparlanma −6', '15% less match fatigue, lower injury risk · recovery −6')],
    dinlen: [T('Dinlenme', 'Rest'), 'calm', T('Kondisyon +10 · moral +2 · taktik uyumu −2', 'Fitness +10 · morale +2 · familiarity −2')]
  });
  const famKey = () => S.formation + (S.cf && S.cf.on ? '*' : '') + '|' + (S.style || 'dengeli');
  const famNow = () => clamp(S.famKey && S.famKey !== famKey() ? S.fam - 18 : S.fam, 15, 100); // diziliş / plan değişince uyum düşer
  const scoutSlots = () => Math.min(4, 1 + ((S.fac && S.fac.scout) || 0));
  function lgAdd(name, club, g, a) { if (!name || !S.lg) return; const r = S.lg[name] || (S.lg[name] = { g: 0, a: 0, c: club }); r.g += g; r.a += a; r.c = club; }
  // maç günü kadrosu: ilk 11 + en çok 9 yedek
  function autoBench() {
    const xi = new Set(S.xi), pool = S.squad.filter(p => avail(p) && !xi.has(p.id)).sort((a, b) => b.r - a.r), out = [];
    const gk = pool.find(p => p.pos === 'KL'); if (gk) out.push(gk);
    ['ST', 'BK', 'OS', 'KN', 'FV'].forEach(pos => { const p = pool.find(x => x.pos === pos && !out.includes(x)); if (p) out.push(p); });
    pool.forEach(p => { if (out.length < BENCH && !out.includes(p)) out.push(p); });
    S.bench = out.slice(0, BENCH).map(p => p.id);
  }
  function cleanBench() {
    const xi = new Set(S.xi); S.bench = (S.bench || []).filter((id, i, a) => P(id) && !xi.has(id) && a.indexOf(id) === i).slice(0, BENCH);
    if (!S.benchManual && S.bench.filter(id => avail(P(id))).length < Math.min(BENCH, S.squad.filter(p => avail(p) && !xi.has(p.id)).length)) autoBench();
  }
  // eksik alanları tamamlar; her açılışta çalışır, tamamlanmış kayıtta hiçbir şeyi değiştirmez. Lig dönüşümleri için bkz. STEPS
  function migrate() {
    if (!S) return;
    S.bench = S.bench || []; S.training = TRAIN()[S.training] ? S.training : 'top'; S.focus = (S.focus || []).filter(id => P(id)); if (S.fam == null) S.fam = 55;
    S.fac = Object.assign({ train: 0, med: 0, stadium: 0, scout: 0 }, S.fac || {});
    if (!S.scouts) S.scouts = S.scout ? [S.scout] : []; S.scout = null; S.scouted = S.scouted || []; S.cold = S.cold || {};
    if (!S.lg) { S.lg = {}; S.squad.forEach(p => { if (p.sg || p.sa) S.lg[p.name] = { g: p.sg || 0, a: p.sa || 0, c: me().id }; }); }
    if (!S.myLeague) S.myLeague = 'TUR_SL';
    if (!Array.isArray(S.academy)) S.academy = Array.from({ length: 4 }, () => Object.assign(prospect(), { since: 0 }));
    if (S.cf && shapeError(S.cf.s)) S.cf = null; if (!S.duty || typeof S.duty !== 'object') S.duty = {}; if (!S.roles) S.roles = {};
    S.ti = Object.assign({}, TI_DEF, S.ti || {}); Object.keys(TI_DEF).forEach(k => { if (!TI()[k][1][S.ti[k]]) S.ti[k] = TI_DEF[k]; });
    if (new Set(S.xi.filter(Boolean)).size < S.xi.filter(Boolean).length) autoFixXI(); // eski kayıtta kalmış çift yazım
    assignNums(); cleanBench();
  }
  const P = id => S.squad.find(p => p.id === id);
  const news = (txt, kind) => { S.news.unshift({ t: txt, k: kind || '', w: S.week, s: S.season }); S.news = S.news.slice(0, 40); };

  function clubXI(c) {
    const taken = new Set(S ? S.removed : []), live = S && S.uni && S.uni.squads[c.id];
    const pool = live ? live.map(p => ({ name: p[0], pos: p[1], r: p[2] })).sort((a, b) => b.r - a.r) : c.players.filter(p => p[3] === 'FC27' && !taken.has(p[0])).map(p => ({ name: p[0], pos: p[1], r: p[2] }))
      .concat((S && S.added[c.id]) || []).sort((a, b) => b.r - a.r);
    const need = { KL: 1, ST: 2, BK: 2, OS: 3, KN: 2, FV: 1 }, xi = [], used = new Set(); // used: mevkisi dışında oynatılan oyuncu ikinci kez seçilmesin
    for (const [pos, n] of Object.entries(need)) pool.filter(p => p.pos === pos && !used.has(p.name)).slice(0, n).forEach(p => { xi.push(p); used.add(p.name); });
    for (const [pos, n] of Object.entries(need)) { let have = xi.filter(p => p.pos === pos).length; while (have < n) { const f = pool.find(p => !used.has(p.name)); if (!f) break; used.add(f.name); xi.push(Object.assign({}, f, { pos, r: f.r - 4 })); have++; } }
    return xi;
  }
  function adFrom(list) { // list: [{slot, r}]
    const by = k => list.filter(x => x.slot === k).map(x => x.r);
    let att = .45 * avg([...by('FV'), ...by('KN')]) + .35 * avg(by('OS')) + .2 * avg(by('BK'));
    let def = .35 * avg(by('KL')) + .45 * avg([...by('ST'), ...by('BK')]) + .2 * avg(by('OS'));
    const top3 = a => a.sort((x, y) => y - x).slice(0, 3), sa = top3([...by('FV'), ...by('KN'), ...by('OS')]), sd = top3([...by('KL'), ...by('ST'), ...by('BK'), ...by('OS')]);
    return { att: att + Math.max(0, avg(sa) - att) * .35, def: def + Math.max(0, avg(sd) - def) * .25 };
  }
  const oppAD = t => { const c = CLUB(t.id); if (!c) return { att: 70, def: 70 }; const ad = adFrom(clubXI(c).map(p => ({ slot: p.pos, r: p.r }))), u = S && S.uni && S.uni.clubs[c.id]; if (u) { const f = DK.universe.PHIL[u.ph], q = (u.co.q - 3) * .2; ad.att += f[0] + q; ad.def += f[1] + q; } return ad; }; // rakibin oyun anlayışı ve teknik direktörü
  const eff = (p, slotPos) => (p.r + fit(p, slotPos)) * (.91 + .09 * p.cond / 100) + clamp((p.morale - 65) / 15, -2, 2) + (p.day || 0) * .4 + 1.5; // +1.5: rakiplerle aynı tam kondisyon tabanı
  function myAD(xiIds, ment, extra, F = shape()) {
    const list = F.map(([pos], i) => { const p = P(xiIds[i]); return p ? { slot: pos, r: eff(p, pos), p } : { slot: pos, r: 45 }; });
    const ad = adFrom(list);
    // rol ve görev toplam puana eklenmez: maç motorunda oyuncunun davranışını değiştirir
    const m = MENT()[ment || S.ment] || MENT().dengeli;
    const fam = (famNow() - 50) / 50 * 1.2, tr = S.training; // taktik uyumu ve haftalık antrenman
    const ti = tiAD(S.ti || TI_DEF, S.style || 'dengeli');
    return { att: ti.att + ad.att + m[1] - (extra || 0) + fam + (tr === 'hucum' ? 1.2 : tr === 'top' ? .4 : 0), def: ad.def + m[2] - (extra || 0) + ti.def + fam + (tr === 'savunma' ? 1.2 : tr === 'top' ? .4 : 0) };
  }
  /* ---- maç motoru takımları (doksan/simulation/match-engine.js) ---- */
  // mentalite, rol, talimat, antrenman ve uyumun hücum/savunmaya kattığı puan (kadro gücü hariç)
  function myEdge(xiIds, ment, F = shape()) {
    const ad = adFrom(F.map(([pos], i) => { const p = P(xiIds[i]); return p ? { slot: pos, r: eff(p, pos) } : { slot: pos, r: 45 }; })), full = myAD(xiIds, ment, 0, F);
    return { att: full.att - ad.att, def: full.def - ad.def };
  }
  const minePlayer = (p, pos, slot, i) => ({ role: roleOf(i), duty: dutyOf(i), id: p.id, ref: p, name: p.name, pos, slot, r: p.r, at: PL.sync(p).at, cond: p.cond, day: p.day || 0, morale: p.morale, fit: fit(p, pos) * .55 });
  const rivalPlayer = (q, big) => { const p = PL.sync({ name: q.name, pos: q.pos, r: q.r, age: 26, pot: q.r }); p.id = q.name; p.cond = 97; p.morale = 70; p.day = PL.day(p, { big, rng: RND }); return p; };
  const DIV = 12.5, pts = f => DIV * Math.log(Math.max(.05, f)); // eski güç formülündeki çarpanların özellik puanı karşılığı
  function rivalTeam(id, big) {
    const c = CLUB(id) || { id, name: id, players: [] }, xi = clubXI(c), names = new Set(xi.map(p => p.name)), rows = (S.uni && S.uni.squads[id]) || [], u = S.uni && S.uni.clubs[id], f = u ? ME && DK.universe.PHIL[u.ph] : [0, 0], q = u ? (u.co.q - 3) * .2 : 0;
    const bench = rows.filter(x => !names.has(x[0])).map(x => ({ name: x[0], pos: x[1], r: x[2] })).sort((a, b) => b.r - a.r), gk = bench.find(x => x.pos === 'KL');
    const ti = DK.match.plan(u ? u.ph : 'dengeli', 0);
    return { name: c.name, style: u ? u.ph : 'dengeli', ti, press: DK.match.pressOf(ti), line: 0, A: f[0] + q, B: f[1] + q, players: xi.map(x => rivalPlayer(x, big)), bench: (gk ? [gk] : []).concat(bench.filter(x => x.pos !== 'KL').slice(0, 8)).map(x => rivalPlayer(x, big)) };
  }
  const STAND = ['KL', 'ST', 'ST', 'BK', 'BK', 'OS', 'OS', 'OS', 'KN', 'KN', 'FV'];
  const plainTeam = (name, ovr) => ({ name, style: 'dengeli', press: .3, A: 0, B: 0, players: STAND.map((pos, i) => rivalPlayer({ name: name + ' ' + i, pos, r: ovr })) }); // kadrosu bilinmeyen Avrupa kulübü
  function myTeamNow() { const F = shape(), e = myEdge(S.xi, S.ment); return { name: me().name, style: S.style || 'dengeli', ti: S.ti, press: S.ti && S.ti.press === 'yuksek' ? .7 : S.ti && S.ti.press === 'dusuk' ? .15 : .3, A: e.att, B: e.def, players: F.map(([pos, x, y], i) => { const p = P(S.xi[i]); return p && minePlayer(p, pos, [x, y], i); }).filter(Boolean), bench: [] }; }
  const engTeam = id => id === me().id ? myTeamNow() : rivalTeam(id, true);
  const rating = () => { const ad = myAD(S.xi, 'dengeli'); return Math.round((ad.att + ad.def) / 2); };
  const capFor = d => d > 10 ? .85 : d > 6 ? 1.15 : d > 3 ? 1.6 : 3.6;
  function lambdas(hAD, aAD) {
    let lh = 1.25 * Math.exp((hAD.att - aAD.def) / 12.5) * 1.1, la = 1.25 * Math.exp((aAD.att - hAD.def) / 12.5) * .92;
    return [Math.max(.12, Math.min(lh, capFor(aAD.def - hAD.att))), Math.max(.12, Math.min(la, capFor(hAD.def - aAD.att)))];
  }

  /* ---------------- kariyer kurulumu ---------------- */
  function freshTable() { const t = {}; S.teams.forEach(x => t[x.id] = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }); return t; }
  function autoXI() {
    const F = shape(), used = new Set(), xi = [];
    // önce kaleci ve doğal mevkiler, sonra boşlar
    F.forEach(([pos], i) => { const best = S.squad.filter(p => avail(p) && !used.has(p.id) && p.pos === pos).sort((a, b) => eff(b, pos) - eff(a, pos))[0]; if (best) { xi[i] = best.id; used.add(best.id); } });
    F.forEach(([pos], i) => { if (xi[i]) return; const best = S.squad.filter(p => avail(p) && !used.has(p.id) && (pos !== 'KL' ? p.pos !== 'KL' : true)).sort((a, b) => eff(b, pos) - eff(a, pos))[0]; if (best) { xi[i] = best.id; used.add(best.id); } });
    S.xi = F.map((_, i) => xi[i] || null);
  }
  function starterSquad() {
    const want = { KL: 2, ST: 4, BK: 4, OS: 6, KN: 4, FV: 3 }, pool = careerClubs().flatMap(c => c.players.filter(p => p[3] === 'FC27' && p[2] >= 66 && p[2] <= 75).map(p => ({ c: c.id, name: p[0], pos: p[1], r: p[2] }))), out = [];
    for (const [pos, n] of Object.entries(want)) pool.filter(p => p.pos === pos).sort(() => RND() - .5).slice(0, n).forEach(p => out.push(p));
    return out;
  }
  function create(kind, clubId) {
    const cid = (typeof ClubID !== 'undefined' && ClubID.get()) || null;
    S = { v: VER, schema: CF.SCHEMA, sid: SM().newId(), created: Date.now(), kind, league:setupLeague, season: 1, year: 2026, week: 0, budget: 20, formation: '4-3-3', roles: {}, duty: {}, ment: 'dengeli', ti: Object.assign({}, TI_DEF), academy: [], squad: [], xi: [], removed: [], added: {}, results: [], news: [], pending: null,
      sponsor: null, offers: null, fac: { train: 0, med: 0, stadium: 0, scout: 0 }, pop: 40, scout: null, scouts: [], scouted: [], history: [], fin: null, ticketDisc: 0, matchLog: null, bench: [], training: 'top', focus: [], fam: 55, lg: {}, cold: {} };
    let mine;
    if (kind === 'club') {
      const c = CLUB(clubId); mine = { id: c.id, name: c.name, short: c.short, c1: c.c1, c2: c.c2, kit: 'duz', me: true };
      S.squad = c.players.filter(p => p[3] === 'FC27').map(p => mkPlayer(p[0], p[1], p[2]));
      const st = avg(S.squad.map(p => p.r)); S.budget = Math.round(clamp((st - 68) * 3.2, 8, 45)); S.pop = clamp(Math.round((st - 62) * 3.2), 25, 85);
      S.replaced = null;
    } else {
      mine = { id: 'me', name: (cid && cid.name) || T('Kariyer FK', 'Career FC'), short: cid ? (cid.short || ClubID.autoShort(cid.name)) : 'KFK', c1: cid ? cid.c1 : '#ff4d00', c2: cid ? cid.c2 : '#111111', kit: cid ? cid.kit : 'duz', me: true, identity: true };
      if (kind === 'draft') {
        let ds = null; try { ds = JSON.parse(localStorage.getItem('draft_state')); } catch (e) {}
        const src = ds ? Object.values(ds.picks || {}).concat(ds.bench || [], ds.reserves || []).filter(Boolean) : [];
        const seen = new Set(); src.forEach(p => { if (!seen.has(p.name)) { seen.add(p.name); S.squad.push(mkPlayer(p.name, p.pos, p.r)); } });
        S.removed = [...seen]; S.budget = 12;
        const need = { KL: 2, ST: 4, BK: 4, OS: 5, KN: 3, FV: 2 };
        for (const [pos, n] of Object.entries(need)) { let have = S.squad.filter(p => p.pos === pos).length; while (have++ < n) S.squad.push(regen('tr', { pos, r: 60 + rnd(7), age: 18 + rnd(3) })); }
      } else {
        starterSquad().forEach(p => { S.squad.push(mkPlayer(p.name, p.pos, p.r)); S.removed.push(p.name); });
        S.budget = 25;
      }
      // en zayıf kulübün yerini al
      const weakest = careerClubs().filter(c=>european[setupLeague] || (c.league||"TUR_SL")==="TUR_SL").map(c => ({ c, s: avg(clubXI(c).map(p => p.r)) })).sort((a, b) => a.s - b.s)[0];
      S.replaced = weakest ? weakest.c.id : null;
    }
    const myLg = european[setupLeague] ? setupLeague : kind === 'club' ? ((CLUB(clubId) && CLUB(clubId).league) || 'TUR_SL') : 'TUR_SL';
    S.myLeague = myLg;
    S.myUefa = kind === 'club' ? ((CLUB(clubId) && CLUB(clubId).uefa) || null) : null;
    S.teams = [mine]; S.world = freshWorld(mine.id); setupSeason(); startUniverse();
    S.rev = 1; ecoInit(); sellTickets();
    autoXI(); assignNums(); autoBench(); S.famKey = famKey(); S.offers = sponsorOffers(); S.academy = Array.from({ length: 4 }, () => Object.assign(prospect(), { since: 0 }));
    news(kind === 'club' ? T(`${mine.name} yönetimi seni teknik direktör olarak açıkladı. Hedef: üst sıralar!`, `${mine.name} have appointed you as manager. The target: the top of the table!`)
      : T(`${mine.name} kuruldu ve ${S.replaced ? CLUB(S.replaced).name + ' yerine ' : ''}${LG_LABEL()[S.myLeague]} ligine katıldı.`, `${mine.name} has been founded and joins ${LG_LABEL()[S.myLeague]}${S.replaced ? ' in place of ' + CLUB(S.replaced).name : ''}.`), 'big');
    save();
  }

  /* ---------------- ekonomi: sponsor, tesis, gelir-gider ---------------- */
  function sponsorOffers() {
    ecoInit(); const k = FN.sponsorK(ecoCtx()), nm = ['Liman Lojistik', 'Karadeniz Enerji', 'Mavi Bank', 'Atlas Sigorta', 'Zirve Telekom', 'Nova Gıda', 'Pera Otomotiv', 'Kuzey Yapı'].sort(() => RND() - .5);
    return [
      { id: 'sabit', name: nm[0], up: Math.round(9 * k * 10) / 10, win: 0, title: 0, desc: T('Garanti nakit, prim yok', 'Guaranteed cash, no bonuses') },
      { id: 'prim', name: nm[1], up: Math.round(3 * k * 10) / 10, win: Math.round(.42 * k * 100) / 100, title: Math.round(10 * k), desc: T('Düşük ön ödeme, galibiyet ve şampiyonluk primi yüksek', 'Low upfront, big win and title bonuses') },
      { id: 'denge', name: nm[2], up: Math.round(6 * k * 10) / 10, win: Math.round(.2 * k * 100) / 100, title: Math.round(4 * k), desc: T('Dengeli teklif', 'Balanced deal') }
    ];
  }
  const FAC = () => ({ train: [T('Antrenman sahası', 'Training ground'), 'train', T('Genç oyuncular daha hızlı gelişir', 'Young players develop faster'), 4], med: [T('Tıp merkezi', 'Medical centre'), 'med', T('Sakatlıklar kısalır, kondisyon hızlı dolar', 'Shorter injuries, faster recovery'), 3], stadium: [T('Stadyum kapasitesi', 'Stadium capacity'), 'stadium', T('+7.000 koltuk, daha fazla bilet geliri', '+7,000 seats, more ticket income'), 6], scout: [T('Scout ağı', 'Scouting network'), 'scope', T('Her seviye aynı anda +1 bölgeye gözlemci (en çok 4) ve daha iyi raporlar', 'Each level: +1 simultaneous scouting region (max 4) and better reports'), 3] });
  const facCost = k => FAC()[k][3] * (S.fac[k] + 1);
  const capacity = () => Math.round(8000 + S.pop * 250 + S.fac.stadium * 7000);
  // kulüp büyüklüğü: büyük kulüplerin gelirleri maaş yüküyle orantılıdır
  /* ---- ekonomi (doksan/simulation/finance-engine.js) ---- */
  const FN = DK.finance, wagesNow = () => S.squad.reduce((a, p) => a + (p.lent ? 0 : wage(p)), 0);
  const ecoCtx = o => Object.assign({ tier: CF.league(S.myLeague).tier, k: (S.eco && S.eco.k) || 1, pop: S.pop, cap: capacity(), weeks: activeWeeks(), fac: S.fac, wages: wagesNow(), home: false, won: false, bye: false }, o);
  function ecoInit() { // yeni kariyer ya da v0.7 öncesi kayıt: kasadaki paraya dokunulmaz, yalnız gelir ölçeği kadroya göre bir kez ayarlanır
    if (!S.eco) S.eco = { k: FN.calibrate(ecoCtx(), S.teams.length), sold: 0 }; if (!S.dues) S.dues = []; if (!S.books) S.books = []; if (!S.led || S.led.s !== S.season) S.led = { s: S.season, open: S.budget, in: {}, out: {} };
  }
  function book(k, cat, amt) { if (!amt) return; ecoInit(); S.budget += k === 'in' ? amt : -amt; S.led[k][cat] = Math.round(((S.led[k][cat] || 0) + amt) * 1e4) / 1e4; }
  function sellTickets() { ecoInit(); if (S.eco.sold === S.season) return; S.eco.sold = S.season; const v = FN.seasonTickets(ecoCtx()); book('in', 'kombine', v); news(T(`🎟️ Kombine satışından ${M(v)} gelir.`, `🎟️ Season tickets brought in ${M(v)}.`)); }
  const debtNow = () => S.loan ? S.loan.left : 0, embargo = () => debtNow() > FN.limit(ecoCtx());
  function weekMoney(o) {
    ecoInit(); const f = FN.week(ecoCtx(Object.assign({ sold: S.eco.sold === S.season, disc: S.ticketDisc > 0, sponsorWin: S.sponsor && S.sponsor.win }, o)));
    S.dues = S.dues.filter(d => { f.out.taksit = (f.out.taksit || 0) + d.w; return --d.left > 0; });
    if (S.loan) { const w = Math.min(S.loan.w, S.loan.left); f.out.geri = w; S.loan.left = Math.round((S.loan.left - w) * 1e4) / 1e4; if (S.loan.left <= .005) { S.loan = null; news(T('🏦 Kulüp kredisinin son taksiti ödendi.', '🏦 The final loan instalment has been paid.'), 'good'); } }
    Object.entries(f.in).forEach(([k, v]) => book('in', k, v)); Object.entries(f.out).forEach(([k, v]) => book('out', k, v)); S.fin = { in: f.in, out: f.out };
    if (S.budget < 0) { const lim = FN.limit(ecoCtx()), need = Math.ceil((-S.budget + lim * .12) * 10) / 10;
      if (debtNow() > lim * 1.6) { book('in', 'kasa', need); if (S.board) S.board.conf = clamp(S.board.conf - 10, 0, 100); news(T(`🏛️ Bankalar kredi vermedi. Başkan kasaya ${M(need)} koydu; yönetimin güveni sarsıldı. Maaş yükünü düşürmelisin.`, `🏛️ The banks said no. The owner put in ${M(need)}; the board's trust has suffered. Cut the wage bill.`), 'warn'); }
      else { S.loan = FN.borrow(S.loan, need); book('in', 'kredi', need); news(T(`🏦 Kasa eksiye düştü: kulüp ${M(need)} kredi aldı (haftalık ödeme ${M(S.loan.w)}).`, `🏦 The club ran out of cash and borrowed ${M(need)} (weekly repayment ${M(S.loan.w)}).`), 'warn'); } }
  }
  function closeBooks() { // sezon sonu: vergi ve bilanço
    ecoInit(); const L = S.led, P = Object.assign({}, L.in), Q = Object.assign({}, L.out); delete P.kredi; delete P.kasa; delete Q.geri; const t = FN.tax(FN.sum(P) - FN.sum(Q)); if (t > .01) { book('out', 'vergi', t); }
    S.books.unshift({ y: S.year, i: Math.round(FN.sum(L.in) * 10) / 10, o: Math.round(FN.sum(L.out) * 10) / 10, c: Math.round(S.budget * 10) / 10 }); S.books = S.books.slice(0, 8);
  }

  /* ---------------- maç motoru ---------------- */
  const SCW = { FV: 3, KN: 2.2, OS: 1.3, ST: .35, BK: .45, KL: 0 }, ASW = { FV: 1.6, KN: 3.4, OS: 3, ST: .35, BK: 1.6, KL: .05 };
  function quickMatch(hId, aId) {
    const hAD = hId === me().id ? myAD(S.xi) : oppAD(S.teams.find(t => t.id === hId)), aAD = aId === me().id ? myAD(S.xi) : oppAD(S.teams.find(t => t.id === aId));
    const [lh, la] = lambdas(hAD, aAD); let gh = poisson(lh), ga = poisson(la);
    while (Math.abs(gh - ga) > 4 && chance(.65)) { if (gh > ga) gh--; else ga--; }
    // lig geneli gol ve asist krallığı için diğer maçların golcüleri de kaydedilir
    [[hId, gh], [aId, ga]].forEach(([id, n]) => { const c = CLUB(id); if (!c || !n || id === me().id) return; const xi = clubXI(c), out = xi.filter(x => x.pos !== 'KL'); if (!out.length) return;
      for (let i = 0; i < n; i++) { const s = wpick(out, x => (SCW[x.pos] || .2) * Math.pow(1.06, x.r - 70)); lgAdd(s.name, id, 1, 0); if (chance(.75)) { const a = wpick(xi.filter(x => x !== s), x => ASW[x.pos] || .2); if (a) lgAdd(a.name, id, 0, 1); } } });
    return { h: hId, a: aId, gh, ga, lh, la };
  }
  function record(r) {
    const H = S.table[r.h], A = S.table[r.a];
    H.p++; A.p++; H.gf += r.gh; H.ga += r.ga; A.gf += r.ga; A.ga += r.gh;
    if (r.gh > r.ga) { H.w++; A.l++; H.pts += 3; H.form.push('G'); A.form.push('M'); } else if (r.gh < r.ga) { A.w++; H.l++; A.pts += 3; A.form.push('G'); H.form.push('M'); } else { H.d++; A.d++; H.pts++; A.pts++; H.form.push('B'); A.form.push('B'); }
    H.form = H.form.slice(-5); A.form = A.form.slice(-5);
  }
  const sorted = () => S.teams.slice().sort((a, b) => LE.compare(Object.assign({ id: a.id }, S.table[a.id]), Object.assign({ id: b.id }, S.table[b.id])));
  const myFixture = w => { const f = (S.fix[w] || []).find(([h, a]) => h === me().id || a === me().id); return f ? { h: f[0], a: f[1], home: f[0] === me().id, opp: S.teams.find(t => t.id === (f[0] === me().id ? f[1] : f[0])) } : null; };

  // Canlı maç: dakika dakika metin simülasyonu, durdur / taktik / oyuncu değişikliği
  // tribün sesi: WebAudio ile üretilen uğultu (baskıyla yükselir), gol kükremesi ve hakem düdüğü; dosya indirmez, kapatılabilir
  const Crowd = (() => {
    let ac = null, base = null, filt = null;
    const on = () => { try { return localStorage.getItem('baba_career_sound') !== '0'; } catch (e) { return true; } };
    function noise(sec) { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = last * 3.2 + w * .08; } return b; }
    function start() {
      if (ac || !on()) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { ac = new AC(); const src = ac.createBufferSource(); src.buffer = noise(3); src.loop = true; filt = ac.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = 520; filt.Q.value = .6; base = ac.createGain(); base.gain.value = 0;
        src.connect(filt).connect(base).connect(ac.destination); src.start(); base.gain.setTargetAtTime(.05, ac.currentTime, 1.2); } catch (e) { ac = null; }
    }
    function level(v) { if (!ac) return; const t = ac.currentTime; base.gain.setTargetAtTime(.035 + clamp(v, 0, 1) * .06, t, 1.5); filt.frequency.setTargetAtTime(460 + v * 260, t, 1.5); }
    function roar(big) { if (!ac) return; const t = ac.currentTime, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = noise(4); f.type = 'bandpass'; f.frequency.value = big ? 900 : 650; f.Q.value = .5;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(big ? .42 : .16, t + .25); g.gain.exponentialRampToValueAtTime(.001, t + (big ? 3.8 : 2.2)); src.connect(f).connect(g).connect(ac.destination); src.start(t); src.stop(t + 4); }
    function whistle(n) { if (!ac) return; for (let k = 0; k < (n || 1); k++) { const t = ac.currentTime + k * .55, o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(), dur = k === n - 1 && n > 1 ? .9 : .35;
      o.frequency.value = 2900; lfo.frequency.value = 32; lg.gain.value = 140; lfo.connect(lg).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .02); g.gain.setValueAtTime(.07, t + dur - .05); g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g).connect(ac.destination); o.start(t); lfo.start(t); o.stop(t + dur); lfo.stop(t + dur); } }
    function stop() { if (ac) { try { ac.close(); } catch (e) {} } ac = null; }
    function toggle() { const v = !on(); try { localStorage.setItem('baba_career_sound', v ? '1' : '0'); } catch (e) {} if (v) start(); else stop(); return v; }
    return { start, level, roar, whistle, stop, toggle, on, pause: p => { if (ac) { try { p ? ac.suspend() : ac.resume(); } catch (e) {} } } };
  })();
  const REFS = ['Cüneyt Çakır', 'Halil Umut Meler', 'Arda Kardeşler', 'Ali Şansalan', 'Zorbay Küçük', 'Atilla Karaoğlan', 'Mete Kalkavan', 'Volkan Bayarslan', 'Yasin Kol', 'Kadir Sağlam'];
  // Capture the league before kick-off. No simulation RNG or writes to the save.
  function seasonScript(s, home, away, order, derby) {
    const season = s.year + '/' + String(s.year + 1).slice(-2);
    const names = new Map(order.map(t => [t.id,t.name]));
    const games = (s.results || []).slice(0,s.week).flat().filter(r =>
      r && Number.isInteger(r.gh) && Number.isInteger(r.ga));
    const row = t => s.table[t.id] || {};
    const h = row(home), a = row(away), H = home.name, A = away.name;
    const seed = hash([s.year,s.week,home.id,away.id].join('/'));
    const script = [];
    if (h.p && a.p) {
      script.push(T(`Bu maça ${H} ${h.pts}, ${A} ise ${a.pts} puanla çıktı.`,
        `${H} came into this match on ${h.pts} points, ${A} on ${a.pts}.`));
    } else {
      script.push(T(`${season} sezonu, ${s.week+1}. hafta. ${H} bugün ${A} ile karşılaşıyor.`,
        `${season}, week ${s.week+1}. ${H} host ${A} today.`));
    }
    function stories(team, atHome) {
      const r=row(team), n=team.name, id=team.id, lines=[];
      const rank=order.findIndex(t=>t.id===id)+1;
      const played=games.filter(g=>g.h===id || g.a===id);
      const gf=g=>g.h===id ? g.gh : g.ga, ga=g=>g.h===id ? g.ga : g.gh;
      if (!r.p) {
        lines.push(atHome
          ? T(`${n} sezonun ilk lig maçına kendi sahasında çıkıyor.`,`${n} open their league season at home.`)
          : T(`${n} için lig maratonu deplasmanda başlıyor.`,`${n} start their league campaign away from home.`));
      } else {
        if (rank) lines.push(T(`${n} haftaya ${rank}. sırada girdi. ${r.p} maçta ${r.w} galibiyeti var.`,
          `${n} started the round in position ${rank} with ${r.w} wins from ${r.p} games.`));
        const recent=(r.form || []).slice(-5);
        if (recent.length>=2) {
          const wins=recent.filter(v=>v==='G').length, pts=wins*3+recent.filter(v=>v==='B').length;
          if (!recent.includes('M')) lines.push(T(`${n} son ${recent.length} lig maçında yenilmedi. Bu seride ${pts} puan topladı.`,
            `${n} are unbeaten in their last ${recent.length} league games, picking up ${pts} points.`));
          else lines.push(T(`${n} son ${recent.length} lig maçından ${pts} puan çıkardı.`,
            `${n} took ${pts} points from their last ${recent.length} league outings.`));
        }
        if (r.p>=2) lines.push(T(`${n} bu sezon ligde ${r.gf} gol attı, kalesinde ${r.ga} gol gördü.`,
          `${n} have scored ${r.gf} and conceded ${r.ga} in the league this season.`));
        if (r.p>=3 && order.every(t=>row(t).p===r.p)) {
          if (r.gf>0 && order.every(t=>row(t).gf<=r.gf)) lines.push(T(
            `${n} tam ${r.gf} gol attı. Bu sezon ligde bu sayıyı aşan takım yok.`,
            `${n} have scored ${r.gf}. Nobody in the league has more this season.`));
          if (order.every(t=>row(t).ga>=r.ga)) lines.push(T(
            `${n} savunmasına dikkat. Ligde ${r.ga} gol yediler, daha az gol yiyen yok.`,
            `${n} have conceded ${r.ga} goals. No side has conceded fewer in the league.`));
        }
        if (played.length===r.p) {
          const venue=played.filter(g=>atHome ? g.h===id : g.a===id);
          const last=played[played.length-1], rival=names.get(last.h===id ? last.a : last.h);
          if (rival) lines.push(T(`${n} son lig maçında ${rival} ile karşılaştı. ${gf(last)===ga(last)?'Maç '+gf(last)+'–'+ga(last)+' bitti.':gf(last)>ga(last)?gf(last)+'–'+ga(last)+' kazandı.':gf(last)+'–'+ga(last)+' kaybetti.'}`,
            `Last time out in the league it finished ${n} ${gf(last)}–${ga(last)} ${rival}.`));
          if (venue.length>=2) {
            const points=venue.reduce((sum,g)=>sum+(gf(g)>ga(g)?3:gf(g)===ga(g)?1:0),0);
            lines.push(T(`${n} bu sezon ${atHome?'iç sahada':'deplasmanda'} oynadığı ${venue.length} lig maçında ${points} puan aldı.`,
              `${n} have taken ${points} points from ${venue.length} ${atHome?'home':'away'} league games.`));
          }
          const shutouts=played.filter(g=>ga(g)===0).length;
          if (shutouts && r.p>=3) lines.push(T(`${n} bu sezon ${shutouts} lig maçında rakiplerine gol izni vermedi.`,
            `${n} have kept ${shutouts} clean sheets in the league this season.`));
        }
      }
      if (lines.length>1) lines.push(...lines.splice(0,(seed+(atHome?0:1))%lines.length));
      const next=(s.fix||[]).slice(s.week+1).flat().find(pair=>Array.isArray(pair)&&pair.includes(id));
      const rival=next && names.get(next[0]===id?next[1]:next[0]);
      if (rival) lines.push(T(`${n} bir sonraki lig maçında ${rival} ile ${next[0]===id?'kendi sahasında':'deplasmanda'} karşılaşacak.`,
        `${n} face ${rival} ${next[0]===id?'at home':'away'} in their next league game.`));
      return lines;
    }
    const hosts=stories(home,true), visitors=stories(away,false);
    const prior=games.find(g=>g.h===away.id && g.a===home.id);
    for(let i=0;i<Math.max(hosts.length,visitors.length);i++) {
      if(hosts[i]) script.push(hosts[i]);
      if(visitors[i]) script.push(visitors[i]);
      if(i===0 && prior) script.push(T(`İlk maçın sonucunu hatırlayalım. ${A} ${prior.gh}–${prior.ga} ${H}.`,
        `The reverse fixture this season finished ${A} ${prior.gh}–${prior.ga} ${H}.`));
      if(i===0 && !prior && h.p && a.p && h.pts===a.pts) script.push(T(`İki takım da haftaya aynı puanla başladı. ${derby?'Derbide':'Bugün'} kazanan rakibinin önüne geçecek.`,
        'Both clubs started level on points. A win puts either side ahead of the other.'));
    }
    return script;
  }

  // Historical records, independent of the simulated season.
  // TFF honours and scorers https://www.tff.org/Default.aspx?pageID=545
  // Cup finals https://www.tff.org/Default.aspx?pageID=411
  // TFF promotion reports: ftxtID 41282, 43855, 50679, 31385.
  // UEFA https://www.uefa.com/uefaeuropaleague/news/016e-0e6a3091ff2c-b6d02ad6a643-1000--1999-2000-galatasaray-the-pride-of-turkey/
  const clubArchive = {
    ts:[
      ['Trabzonspor ilk lig şampiyonluğunu 1975/76 sezonunda kazandı. Bir yıl sonra yine zirvedeydi.', 'Trabzonspor won their first league title in 1975/76 and retained it a year later.'],
      ['2004/05 sezonunda Fatih Tekke, Trabzonspor formasıyla 31 gol atarak gol kralı oldu.', 'Fatih Tekke topped the scoring charts with 31 goals for Trabzonspor in 2004/05.'],
      ['Trabzonspor 2021/22 sezonunda Süper Lig şampiyonluğuna ulaştı.', 'Trabzonspor lifted the Süper Lig trophy in 2021/22.'],
      ['2011/12 sezonunu hatırlayalım. Trabzonspor’dan Burak Yılmaz 33 golle ligin gol kralıydı.', 'Burak Yılmaz led the league with 33 goals for Trabzonspor in 2011/12.']],
    gs:[
      ['Galatasaray 2000’de Arsenal’i penaltılarla geçerek UEFA Kupası’nı kazandı.', 'Galatasaray beat Arsenal on penalties to lift the UEFA Cup in 2000.'],
      ['Galatasaray formasıyla Mauro Icardi, 2023/24 sezonunda 25 golle gol kralı oldu.', 'Mauro Icardi finished top scorer with 25 goals for Galatasaray in 2023/24.'],
      ['Galatasaray 2025 Türkiye Kupası finalinde Trabzonspor’u 3–0 yendi.', 'Galatasaray beat Trabzonspor 3–0 in the 2025 Turkish Cup final.']],
    fb:[
      ['1959’da oynanan ilk Millî Lig sezonunu Fenerbahçe şampiyon tamamladı.', 'Fenerbahçe won the inaugural Millî Lig season in 1959.'],
      ['2010/11 sezonunda Fenerbahçe’den Alex, 28 golle gol kralı oldu.', 'Alex scored 28 for Fenerbahçe to lead the league in 2010/11.'],
      ['2023 Türkiye Kupası finalinde Fenerbahçe, Başakşehir’i 2–0 mağlup etti.', 'Fenerbahçe defeated Başakşehir 2–0 in the 2023 Turkish Cup final.']],
    bjk:[
      ['Beşiktaş 1989/90’dan 1991/92’ye kadar üç sezon üst üste ligi zirvede bitirdi.', 'Beşiktaş won three straight league titles from 1989/90 to 1991/92.'],
      ['Mario Gomez, 2015/16 sezonunda Beşiktaş formasıyla 26 gol attı ve gol kralı oldu.', 'Mario Gomez was the league’s leading scorer with 26 goals for Beşiktaş in 2015/16.'],
      ['Beşiktaş 2024 Türkiye Kupası finalinde Trabzonspor’u 3–2 yendi.', 'Beşiktaş beat Trabzonspor 3–2 in the 2024 Turkish Cup final.']],
    ibfk:[['Başakşehir ilk Süper Lig şampiyonluğunu 2019/20 sezonunda kazandı.', 'Başakşehir won their first Süper Lig title in 2019/20.']],
    goz:[['Göztepe 1969 ve 1970’te iki yıl üst üste Türkiye Kupası’nı İzmir’e götürdü.', 'Göztepe brought the Turkish Cup back to İzmir in both 1969 and 1970.']],
    sam:[['Samsunspor’un golcüsü Serkan Aykut, 1999/2000 sezonunda 30 golle gol kralı oldu.', 'Serkan Aykut topped the league with 30 goals for Samsunspor in 1999/2000.']],
    kas:[['Kasımpaşa’dan Umut Bozok 2021/22 sezonunda 20 golle gol kralı oldu.', 'Umut Bozok scored 20 goals for Kasımpaşa to lead the league in 2021/22.']],
    kon:[['Konyaspor 2017’de Başakşehir’i penaltılarla geçip Türkiye Kupası’nı kaldırdı.', 'Konyaspor won the 2017 Turkish Cup on penalties against Başakşehir.']],
    ala:[['Alanyaspor 2020 Türkiye Kupası finalinde Trabzonspor ile karşılaştı.', 'Alanyaspor faced Trabzonspor in the 2020 Turkish Cup final.']],
    riz:[['Çaykur Rizespor 2023’te Samsunspor’un ardından Süper Lig’e yükseldi.', 'Çaykur Rizespor followed Samsunspor into the Süper Lig in 2023.']],
    gfk:[['Gaziantep FK, Gazişehir Gaziantep adıyla 2019’da Hatayspor ile play-off finaline kaldı.', 'Gaziantep FK reached the 2019 promotion final against Hatayspor as Gazişehir Gaziantep.']],
    eyu:[['Eyüpspor 2024’te ligin bitimine beş hafta kala Süper Lig’e yükselmeyi garantiledi.', 'Eyüpspor secured promotion to the Süper Lig with five games to spare in 2024.']],
    koc:[['Kocaelispor 1997’de Trabzonspor’u iki maç sonunda geçip Türkiye Kupası’nı kazandı.', 'Kocaelispor beat Trabzonspor over two legs to win the Turkish Cup in 1997.']],
    gen:[['Gençlerbirliği 2001 Türkiye Kupası finalinde Fenerbahçe’yi penaltılarla yendi.', 'Gençlerbirliği defeated Fenerbahçe on penalties in the 2001 Turkish Cup final.']],
    ers:[['Erzurumspor 2025/26 sezonunda ilk ikiye girerek doğrudan Süper Lig’e çıktı.', 'Erzurumspor went up automatically with a top-two finish in 2025/26.']],
    amed:[['Amedspor 2025/26 sezonunda ilk ikiye girip play-off oynamadan Süper Lig’e çıktı.', 'Amedspor secured automatic promotion to the Süper Lig in 2025/26.']],
    corum:[['Çorum FK 2026’da play-off yoluyla Süper Lig’e yükseldi.', 'Çorum FK earned promotion to the Süper Lig through the 2026 play-offs.']],
    brs:[['Bursaspor 2009/10 sezonunda Süper Lig şampiyonluğunu kazandı.', 'Bursaspor won the Süper Lig in 2009/10.']],
    ant:[['Antalyaspor 2021 Türkiye Kupası finalinde Beşiktaş ile karşılaştı.', 'Antalyaspor faced Beşiktaş in the 2021 Turkish Cup final.']],
    siv:[['Sivasspor 2022 Türkiye Kupası finalinde Kayserispor’u uzatmada 3–2 yendi.', 'Sivasspor beat Kayserispor 3–2 after extra time in the 2022 Turkish Cup final.']],
    kay:[['Kayserispor 2008 Türkiye Kupası finalinde penaltılarda Gençlerbirliği’ni 11–10 geçti.', 'Kayserispor edged Gençlerbirliği 11–10 on penalties in the 2008 Turkish Cup final.']],
    esk:[['Eskişehirspor 1971’de ilk maçı kaybetmesine rağmen Bursaspor’u geçerek Türkiye Kupası’nı kazandı.', 'Eskişehirspor overcame a first-leg loss to beat Bursaspor in the 1971 Turkish Cup final.']],
    ank:[['Ankaragücü 1981 Türkiye Kupası finalinde Boluspor’u iki maç sonunda geçti.', 'Ankaragücü beat Boluspor over two legs in the 1981 Turkish Cup final.']],
    sak:[['Sakaryaspor 1988’de Samsunspor’u geçerek Türkiye Kupası’nı kazandı.', 'Sakaryaspor won the Turkish Cup against Samsunspor in 1988.']]
  };

  function broadcastScript(s,home,away,order,derby,lineups,labels) {
    const base=seasonScript(s,home,away,order,derby);
    const card=(kind,txt)=>({kind,txt});
    const positions={
      KL:T('kaleci','goalkeeper'), ST:T('stoper','centre-back'), BK:T('bek','full-back'),
      OS:T('orta saha oyuncusu','midfielder'), KN:T('kanat oyuncusu','winger'), FV:T('forvet','forward')
    };
    function profile(team,xi,visitor) {
      const id=team.id, n=team.name;
      const rows=s.uni?.squads?.[id] || [];
      const squad=team.me ? (s.squad||[]) : [];
      const players=xi.filter(p=>p && p.name).map(p=>{
        const row=rows.find(r=>r[0]===p.name), own=squad.find(q=>q.name===p.name);
        const age=own?.age ?? row?.[3];
        const entry=s.lg?.[p.name];
        const totals=entry?.c===id ? entry : null;
        return {name:p.name,role:positions[p.pos],num:p.num,age,
          g:totals?.g||0,a:totals?.a||0,apps:own?.apps, rating:p.r||0};
      });
      const seed=hash(id+'-'+s.year)+s.week;
      const stories=[];
      const threats=players.filter(p=>p.g+p.a>0).sort((p,q)=>(q.g+q.a)-(p.g+p.a));
      const star=threats.length ? threats[seed%Math.min(3,threats.length)] : null;
      if(star){
        const {name,g,a}=star;
        const line=g && a ? T(`${n} adına dikkat çeken isim ${name}. Bu maça ligde ${g} gol, ${a} asistle geldi.`,
          `Watch ${name} for ${n}. ${g} league goals and ${a} assists before kick-off.`)
          : g ? T(`${n} hücumunda gözler ${name} üzerinde. Bu maçtan önce ligde ${g} golü vardı.`,
          `Keep an eye on ${name} for ${n}, with ${g} league goals before this match.`)
          : T(`${n} forması giyen ${name}, maç öncesinde ligde ${a} asist yapmıştı.`,
          `${name} came into this match with ${a} league assists for ${n}.`);
        stories.push(card('player',line));
      }
      const starters=players.filter(p=>p!==star && p.role).sort((p,q)=>q.rating-p.rating);
      if(starters.length){
        const p=starters[seed%Math.min(5,starters.length)];
        const age=Number.isInteger(p.age)&&p.age>=14&&p.age<=55;
        const shirt=Number.isInteger(p.num)&&p.num>0;
        const options=[T(
          `${n} maça ${age?p.age+' yaşındaki ':''}${p.role} ${p.name} ile başladı.${shirt?' Forma numarası '+p.num+'.':''}`,
          `${n} started with ${age?p.age+'-year-old ':''}${p.role} ${p.name}${shirt?', number '+p.num:''}.`)];
        if(shirt) options.push(T(
          `${n} formasıyla bugün ${p.num} numarayı ${p.name} taşıyor.${age?' '+p.age+' yaşındaki '+p.role+' ilk on birde.':''}`,
          `${p.name} wears number ${p.num} for ${n}. The ${age?p.age+'-year-old ':''}${p.role} started today.`));
        if(age) options.push(T(
          `${n} kadrosuna bakalım… ${p.name}, ${p.age} yaşında. Bugün ilk on birde görev aldı.`,
          `A name on the ${n} team sheet today is ${p.name}. The ${p.age}-year-old made the starting eleven.`));
        stories.push(card('player',options[(s.week+Number(visitor))%options.length]));
      }
      const regular=players.filter(p=>p.apps>=5 && p.apps===s.table[id]?.p && p!==star).sort((a,b)=>b.rating-a.rating)[0];
      if (regular) stories.push(card('player',T(
        `${n} bu maçtan önce ligde ${regular.apps} kez sahaya çıktı. ${regular.name} hepsinde süre aldı.`,
        `${regular.name} appeared in all ${regular.apps} of ${n}’s league matches before today.`)));
      const past=[];
      const book=Object.hasOwn(clubArchive,id) ? clubArchive[id] : null;
      if(book) past.push(card('archive',T(...book[seed%book.length])));
      const prior=team.me ? (s.history||[]).filter(r=>r.year<s.year).map(r=>[r.year,r.league,r.rank])
        : (s.uni?.clubs?.[id]?.h||[]).filter(r=>Array.isArray(r)&&r[0]<s.year);
      const seasons=prior.filter(([year,league,rank])=>Number.isInteger(year)&&labels[league]&&Number.isInteger(rank)&&rank>0);
      if(seasons.length) {
        const [year,league,rank]=seasons[seed%seasons.length];
        past.push(card('career',T(`${n} ${year}/${year+1} sezonunda ${labels[league]} sıralamasında ${rank}. oldu.`,
          `${n} finished the ${year}/${year+1} season in position ${rank} in ${labels[league]}.`)));
      } else if(team.me && id==='me' && s.season===1) {
        past.push(card('career',T(`${n} için tarihi bir sezon. Kulüp bu yıl kuruldu ve ilk lig sezonunu oynuyor.`,
          `${n} were founded this year and are playing their first league season.`)));
      } else if(!book || book.length===1) {
        const completed=(s.results||[]).slice(0,s.week).flat().filter(g=>g&&(g.h===id||g.a===id)&&Number.isInteger(g.gh)&&Number.isInteger(g.ga));
        const diff=g=>g.h===id ? g.gh-g.ga : g.ga-g.gh;
        const win=completed.find(g=>diff(g)>0);
        const game=win && seed%3 ? win : completed[0];
        if(game) {
          const opponent=order.find(t=>t.id===(game.h===id?game.a:game.h));
          const score=game.h===id ? game.gh+'–'+game.ga : game.ga+'–'+game.gh;
          if(opponent && completed.length===s.table[id]?.p)past.push(card('career',game===win?
            T(`${n} bu sezon ligdeki ilk galibiyetini ${opponent.name} karşısında ${score} aldı.`,
              `${n} earned their first league win this season by beating ${opponent.name} ${score}.`):
            T(`${n} bu sezonun ilk lig maçında ${opponent.name} ile karşılaştı.`,
              `${n} opened this league season against ${opponent.name}.`)));
        }
      }
      if(past.length>1 && seed%2)past.reverse();
      if (past.length>1 && book?.length===1) past.pop();
      return {stories,past};
    }
    const h=profile(home,lineups.home.xi,false), a=profile(away,lineups.away.xi,true);
    const script=[base[0],h.stories[0],a.stories[0],h.past[0],a.past[0],base[1],base[2],
      h.stories[1],a.stories[1],...base.slice(3,5),h.past[1],a.past[1],h.stories[2],a.stories[2],...base.slice(5)];
    return script.filter(Boolean);
  }

  function matchCommentator(lines, bulletin) {
    const bar=document.createElement('div');
    bar.className='dk-spiker';
    bar.setAttribute('aria-live','polite');
    bar.setAttribute('aria-atomic','true');
    const tag=document.createElement('b'), copy=document.createElement('span');
    bar.append(tag,copy);
    let clock=0, next=0, hold=0, index=0, priority=0, history=false;
    function show(label,txt,kind,ms) {
      tag.textContent=label; copy.textContent=txt; bar.dataset.kind=kind;
      hold=clock+ms;
    }
    function advance(ms) {
      clock+=ms;
      if(clock<hold) return;
      priority=0; history=false;
      if(index<lines.length && clock>=next) {
        const item=lines[index++], kind=item.kind||'season', txt=item.txt||item;
        const label=kind==='player'?T('OYUNCU','PLAYER'):kind==='archive'?T('ARŞİV','ARCHIVE'):kind==='career'?T('KARİYER','CAREER'):T('SPİKER','LIVE');
        history=true;
        show(label,txt,kind,Math.max(3800,txt.length*51));
        next=hold+(index===1?0:index<5?1600:4800);
      } else if(clock-hold>900 && (index>=lines.length || next-clock>2200)) {
        show(T('SPİKER','LIVE'),bulletin(),'play',3100);
      }
    }
    function say(min,txt,cls) {
      if(!txt || (txt===copy.textContent && clock<hold)) return;
      const weight=cls==='goal'||cls==='conc'||cls==='red'?3:cls==='miss'||txt.includes('🟨')?2:1;
      if(weight===1 && index<lines.length && clock>=next) return;
      if(clock<hold && (priority>weight || (weight===1 && (history || priority===1)))) return;
      if(history && hold-clock>2000) { index--; next=clock+3000; }
      history=false; priority=weight;
      show(min+'′',txt,weight===3?'key':'play',weight===3?3400:weight===2?2200:1550);
    }
    advance(0);
    return {bar,say,advance};
  }

  function liveMatch(onEnd, quick) {
    const fx = myFixture(S.week); if (!fx) { playBye(); return; }
    // diziliş ve görevler maça kopyalanır: maç içi değişiklik yalnız bu maçta geçerlidir
    let F = shape().map(q => q.slice()), Fname = shapeName(); const jobs = { r: Object.assign({}, S.roles), d: Object.assign({}, S.duty) }, roleOf = i => jobs.r[i] || null, dutyOf = i => jobs.d[i] || 'des';
    const bigGame = S.week >= activeWeeks() - 4;
    S.squad.forEach(p => { PL.sync(p); p.day = PL.day(p, { big: bigGame, rng: RND }); }); // günün performansı: yalnız bu maç
    const st = { min: 0, gm: 0, go: 0, dGm: 0, dGo: 0, ment: S.ment, style: S.style || 'dengeli', reds: [], xi: S.xi.slice(), played: new Set(S.xi.filter(Boolean)), subs: 0, red: 0, oppRed: 0, ev: [], lines: [], paused: false, speed: 1, done: false, cards: {}, injured: [], ga: {},
      boosts: [], shoutAt: -99, shoutN: 0, pressUntil: -1, ht: false, htOpen: false, htDone: false, talk: null, pre: null, momH: [], inMin: {}, outMin: {}, opCards: {}, opReds: {},
      stats: { me: { shots: 0, on: 0, xg: 0, corners: 0, fouls: 0, pass: 0, passOk: 0, poss: 0, off: 0 }, op: { shots: 0, on: 0, xg: 0, corners: 0, fouls: 0, pass: 0, passOk: 0, poss: 0, off: 0 } } };
    S.xi.forEach(id => { if (id) st.inMin[id] = 0; });
    if (!S.bench || !S.bench.length) autoBench();
    const benchNow = () => (S.bench || []).map(id => P(id)).filter(p => p && avail(p) && !st.xi.includes(p.id) && !st.played.has(p.id));
    const homeT = fx.home ? me() : fx.opp, awayT = fx.home ? fx.opp : me();
    // skor her yerde "Ev – Deplasman" sırasıyla yazılır
    const scoreTxt = (gm, go) => `${homeT.name} ${fx.home ? gm : go}–${fx.home ? go : gm} ${awayT.name}`;
    const wk = hash('wx' + S.season + '-' + S.week), night = wk % 2 === 0, rainy = wk % 5 === 0;
    const opp = fx.opp, oSt = (S.uni && S.uni.clubs[opp.id] || {}).ph || 'dengeli', oAD = oppAD(opp), oXI = clubXI(CLUB(opp.id) || { players: [] }), oNum = (() => { const used = new Set(), m = new Map(); oXI.forEach(p => { let n = Number.isInteger(p.num) && !used.has(p.num) ? p.num : (NUMP[p.pos] || []).find(x => !used.has(x)); if (!n) { n = 30; while (used.has(n)) n++; } used.add(n); m.set(p, n); }); return m; })();
    // Big home fixtures trigger crowd flares and supporters' chants.
    const tableOrder = sorted(), myRank = tableOrder.findIndex(t => t.id === me().id) + 1,
      opRank = tableOrder.findIndex(t => t.id === opp.id) + 1;
    const BIG = ['gs', 'fb', 'bjk', 'ts'], ids = [me().id, opp.id];
    const isDerby = ids.every(i => BIG.includes(i)) || (ids.includes('ts') && (ids.includes('riz') || ids.includes('sam')));
    const topClash = myRank > 0 && opRank > 0 && myRank <= 6 && opRank <= 6 && S.week > 3;
    const importantHome = isDerby || topClash;
    let m2 = null, speaker = null;
    const meH = fx.home ? 'h' : 'a', opH = fx.home ? 'a' : 'h';
    const tv = c => { if (m2 && !quick) m2.push(c); };
    const meName = me().name, line = (txt, cls) => { st.lines.unshift({ m: st.min, txt, cls }); if (!quick && speaker && !m2 && cls) speaker.say(st.min,txt,cls); if (!quick) { if (cls === 'goal') Crowd.roar(fx.home); else if (cls === 'conc') Crowd.roar(!fx.home); } if (!quick) { if (cls === 'goal' || cls === 'conc' || cls === 'red') renderLive(); else drawLines(); } };
    /* motor takımları: benim takımım her dakika ekrandaki kadro, taktik ve komutlardan yeniden kurulur */
    const EP = new Map(), mineT = { name: me().name, mine: true, players: [], bench: [] }, opT = rivalTeam(opp.id, bigGame), mm = m => m > 90 ? '90+' + (m - 90) : m;
    if (!opT.players.length) opT.players = plainTeam(opp.name, 66).players;
    const opQ = (S.uni && S.uni.clubs[opp.id] && S.uni.clubs[opp.id].co.q) || 3; opT.ti = ME.plan(opT.style, avg(oXI.map(p => p.r)) - rating()); opT.press = ME.pressOf(opT.ti);
    const syncMine = () => {
      const oldPl = mineT.players; mineT.players = st.xi.map((id, i) => { const p = P(id); if (!p) return null; let q = EP.get(id); if (!q || q.pos !== F[i][0]) { const s = q && q.s; q = minePlayer(p, F[i][0], [F[i][1], F[i][2]], i); if (s) q.s = s; EP.set(id, q); } q.cond = p.cond; q.morale = p.morale; q.slot = [F[i][1], F[i][2]]; q.role = roleOf(i); q.duty = dutyOf(i); q.yc = st.cards[id] || 0; q.off = false; return q; }).filter(Boolean);
      const e = myEdge(st.xi, st.ment, F), pm = planMod(st.style, st.xi, opT.A + avg(oXI.map(p => p.r)) > rating() + 2), D = st.gm - st.go; let a = e.att + pts(pm.me), b = e.def - pts(pm.op);
      st.boosts.forEach(x => { if (st.min <= x.until) { a += pts(x.me); b -= pts(x.op); } }); if (D >= 4) a -= 7;
      mineT.A = a; mineT.B = b; mineT.style = st.style; mineT.ti = S.ti; mineT.press = st.pressUntil >= st.min ? .85 : S.ti && S.ti.press === 'yuksek' ? .7 : S.ti && S.ti.press === 'dusuk' ? .15 : st.ment === 'hucum' || st.ment === 'tumhucum' ? .45 : .3; mineT.line = st.ment === 'tumhucum' ? 5 : st.ment === 'hucum' ? 2.5 : 0;
      return oldPl;
    };
    syncMine();
    const G = ME.start({ home: fx.home ? mineT : opT, away: fx.home ? opT : mineT, rng: RND });
    st.stats = { me: mineT.s, op: opT.s }; let lastTo = 90, prevS = null;
    let ov = null;
    const minuteTick = () => {
      if (st.done) return;
      st.min++;
      const m = st.min, SM = st.stats.me, SO = st.stats.op;
      syncMine(); G.setTeam(mineT);
      if (m >= 55 && !st.oppFrozen) { const x = ME.manage(G, opT, st.go - st.gm, m, RND);
        if (x.mode === 'hucum' || x.mode === 'yuklen') line(`📋 ${mm(m)}' ${T(`${opp.name} riske giriyor: savunma çizgisi öne çıktı.`, `${opp.name} take risks and push up.`)}`); if (x.mode === 'koru' || x.mode === 'kapan') line(`📋 ${mm(m)}' ${T(`${opp.name} skoru korumak için geri çekildi.`, `${opp.name} drop back to protect the lead.`)}`);
        x.subs.forEach(([o, n]) => { const num = 30 + (st.opSubs = (st.opSubs || 0) + 1); if (m2) m2.sub(opH, o.name, n.name, null, num, n.cond); line(`🔁 ${mm(m)}' ${opp.name}: ${o.name} ⟶ ${n.name}`); }); }
      if (!st.oppFrozen) { const x = ME.react(opT, mineT, m, opQ, RND); if (x) { const D = TI(), why = { line: T('yüksek hattına', 'your high line'), press: T('yüksek presine', 'your high press'), narrow: T('dar oyununa', 'your narrow shape'), wide: T('geniş oyununa', 'your wide play'), deep: T('derin savunmana', 'your deep block') }[x.why]; line(`🧠 ${mm(m)}' ${T(`${opp.name} ${why} karşı önlem aldı: ${D[x.key][0]} → ${D[x.key][1][x.to][0]}`, `${opp.name} react to ${why}: ${D[x.key][0]} → ${D[x.key][1][x.to][0]}`)}`); if (m2) m2.setTactic(opH, opT.ti); } }
      const evs = G.minute(); G.tire(opT, .27 + (opT.ti.press === 'yuksek' ? .06 : opT.ti.press === 'dusuk' ? -.03 : 0));
      if (m === 90) { lastTo = 90 + G.added(); line(`⏱ 90' ${T(`En az ${lastTo - 90} dakika eklenecek.`, `At least ${lastTo - 90} added minutes.`)}`, 'ht'); }
      // baskı grafiği: o dakikadaki top sahipliği ve üretilen gol beklentisi
      { const c = [SM.poss, SO.poss, SM.xg, SO.xg], d = prevS ? c.map((v, i) => v - prevS[i]) : c; prevS = c; const t = d[0] + d[1] || 1; st.mw = (st.mw || 0) * .6 + clamp((d[0] - d[1]) / t * .45 + (d[2] - d[3]) * 2.2, -1, 1) * .55; if (m <= 90) st.momH[m - 1] = Math.round(clamp(st.mw * 1.25, -1, 1) * 100) / 100; }
      if (!quick) Crowd.level(clamp(.5 + (fx.home ? 1 : -1) * st.mw * .5 + (importantHome ? .2 : 0), 0, 1));
      if (m2 && !quick) { m2.setPress(meH, st.ment === 'hucum' || st.ment === 'tumhucum' || S.ti.press === 'yuksek' || st.pressUntil >= m); m2.setPress(opH, opT.ti.press === 'yuksek' || opT.mode === 'hucum' || opT.mode === 'yuklen'); if (m % 3 === 0) m2.setCond(meH, Object.fromEntries(st.xi.map(id => P(id)).filter(Boolean).map(p => [p.name, p.cond]))); }
      let pf = null;
      for (const e of evs) {
        const mine = e.t === meH;
        if (e.k === 'foul') { pf = e; if (e.card) cardFor(!mine, e, m); }
        else if (e.k === 'offside') { SM && RND() < .3 && chanceLine(mine, e.p, 'offside', null, m); }
        else if (e.k === 'shot') { if (e.out === 'goal') goalLine(mine, e, pf, m); else if (e.how === 'pen' || e.out === 'post' || e.xg > (e.out === 'save' ? .13 : .2)) chanceLine(mine, e.p, e.out, e, m); }
      }
      // kondisyon ve sakatlık
      st.xi.forEach(id => { const p = P(id); if (!p) return; p.cond = clamp(p.cond - (.22 + (p.age > 30 ? .05 : 0) + (st.ment === 'tumhucum' || st.ment === 'hucum' ? .03 : 0) + (st.pressUntil >= m ? .07 : 0) + tiFat(S.ti || TI_DEF)) * PL.stamina(p) * (S.training === 'fizik' ? .85 : 1), 0, 100);
        const risk = .00012 * (p.cond < 55 ? 3.2 : p.cond < 70 ? 1.8 : 1) * (1 - S.fac.med * .08) * (S.training === 'fizik' ? .8 : 1) * PL.injuryRisk(p);
        if (RND() < risk) { p.inj = Math.max(1, Math.round((1 + rnd(5)) * (1 - S.fac.med * .12))); p.wear = (p.wear || 0) + p.inj; p.ih = (p.ih || []).concat([[S.year, p.inj]]).slice(-8); st.injured.push(p.id); line(`🚑 ${m}' ${p.name} ${T(`sakatlandı (${p.inj} hafta)!`, `is injured (${p.inj} wk)!`)}${st.subs < 5 ? ' ' + T('Oyuncu değişikliği yap.', 'Make a substitution.') : ''}`, 'inj'); if (quick || st.subs >= 5) autoSubFor(p.id); else { st.paused = true; if (!quick) { renderLive(); openSubs(p.id); } } } });
      if (m === 45) { line(`⏸ 45' ${T('İlk yarı sona erdi', 'Half-time')}: ${scoreTxt(st.gm, st.go)}`, 'ht'); if (!quick && !st.htDone) { st.ht = true; st.paused = true; } } // devre arası: maç otomatik durur
      if (m === 61 && /trabzonspor/i.test(homeT.name)) line(`${m}' ${T('Tribünler ayakta, telefon ışıkları yandı: “BİZE HER YER TRABZON!”', 'The whole ground is on its feet with phone lights: “BİZE HER YER TRABZON!”')}`, 'ht');
      if (quick && m >= 58 && m % 8 === 2) assistantSubs();
      if (m >= lastTo) { end(); return; }
      if (!quick) renderLive();
    };
    // motor olayları → anlatım, 2D/3D pozisyon ve kayıt. Sahada, metinde ve istatistikte aynı olay görünür.
    function goalLine(mine, e, pf, m) {
      const how = e.how, sN = e.p.name, aN = e.as ? e.as.name : null; if (mine) st.gm++; else st.go++;
      if (mine) { e.p.ref.g++; e.p.ref.sg++; if (e.as) { e.as.ref.a++; e.as.ref.sa++; } } const cid = mine ? me().id : opp.id; lgAdd(sN, cid, 1, 0); if (aN) lgAdd(aN, cid, 0, 1);
      const ev = { t: mine ? 'me' : 'op', sc: sN, as: aN, min: m, how, xg: Math.round(e.xg * 100) / 100 }; if (mine) ev.style = st.style; st.ev.push(ev);
      const gm = st.gm, go = st.go, tn = mine ? me().name : opp.name; let clip = null;
      const show = () => {
        const real = (clip && clip.actualHow) || how;
        if (real === 'pen') line(`${mm(m)}' ${T(`${tn} lehine penaltı!`, `Penalty to ${tn}!`)}${pf && pf.pen ? ' ' + T(`Faulü yapan: ${pf.by.name}.`, `Foul by ${pf.by.name}.`) : ''}`);
        else if (real === 'fk') line(`${mm(m)}' ${T(`${tn} lehine tehlikeli bölgede serbest vuruş.`, `Free kick to ${tn} in a dangerous area.`)}`);
        if (mine) st.dGm++; else st.dGo++;
        line(mine ? `⚽ ${mm(m)}' ${T('GOL!', 'GOAL!')} ${sN} ${GOALS()[real] || GOALS().through}${aN ? ' — ' + T('asist', 'assist') + ': ' + aN : ''}. ${scoreTxt(gm, go)}` : `⚽ ${mm(m)}' ${opp.name}: ${sN} ${GOALS()[real] || GOALS().through}. ${scoreTxt(gm, go)}`, mine ? 'goal' : 'conc');
      };
      if (m2 && !quick) { clip = { side: mine ? meH : opH, min: m, sc: sN, as: aN, out: 'goal', how, onShow: show }; if (mine) clip.style = st.style; tv(clip); } else show();
    }
    function chanceLine(mine, p, out, e, m) {
      const nm = p.name, S2 = mine ? st.stats.me : st.stats.op, pen = e && e.how === 'pen';
      const txt = pen ? (out === 'save' ? T(`PENALTI KAÇTI! ${trs(nm, 'gen')} vuruşunu kaleci kurtardı.`, `PENALTY SAVED! ${nm} is denied from the spot.`) : T(`PENALTI KAÇTI! ${nm} topu dışarı gönderdi.`, `PENALTY MISSED! ${nm} fails to score from the spot.`)) : { save: T(`${trs(nm, 'gen')} şutunu kaleci son anda çeldi!`, `Great save to deny ${nm}!`), miss: T(`${nm} vurdu, top az farkla auta çıktı.`, `${nm} shoots — just wide.`), post: T(`${nm} vurdu, top direkten döndü!`, `${nm} hits the post!`), block: T(`${trs(nm, 'gen')} şutunda savunma araya girdi.`, `${nm}'s shot is blocked.`), offside: T(`${nm} ofsayta takıldı.`, `${nm} is caught offside.`) }[out];
      let clip = null;
      const show = () => { const real = (clip && clip.actualOut) || out; if (real !== out && out === 'offside') S2.off = Math.max(0, S2.off - 1); line(`${mm(m)}' ${real === out ? txt : T(`${trs(nm, 'gen')} atağında savunma araya girdi.`, `${nm}'s attack is broken up.`)}`, 'ch'); };
      if (m2 && !quick) { clip = { side: mine ? meH : opH, min: m, sc: nm, out, onShow: show }; if (e) clip.how = e.how; tv(clip); } else show();
    }
    function cardFor(mineCard, e, m) {
      const p = e.by, nm = p.name, red = e.card !== 'yellow';
      if (!red) { if (mineCard) { st.cards[p.id] = (st.cards[p.id] || 0) + 1; p.ref.yc++; } else st.opCards[nm] = (st.opCards[nm] || 0) + 1; if (m2 && !quick) m2.card(mineCard ? meH : opH, nm, 'Y'); line(`🟨 ${mm(m)}' ${mineCard ? '' : opp.name + ': '}${nm} ${T('sarı kart gördü.', 'is booked.')}`); return; }
      const dogso = e.card === 'red'; st.reds.push({ t: mineCard ? 'me' : 'op', name: nm, min: m, red: true, dogso });
      const show = () => line(`🟥 ${mm(m)}' ${mineCard ? '' : opp.name + ': '}${nm} ${dogso ? T('direkt kırmızı kart gördü!', 'is shown a straight red!') : T('ikinci sarıdan kırmızı kart gördü!', 'is sent off for a second yellow!')} ${T('Takımı eksik kaldı.', 'His side are a man down.')}`, 'red');
      if (m2 && !quick) tv({ kind: 'red', side: mineCard ? opH : meH, min: m, fouler: nm, dogso, out: 'block', onShow: show }); else show();
      if (mineCard) { if (dogso) p.ref.sus = 2; sendOff(p.ref); } else { st.oppRed++; st.opReds[nm] = 1; }
    }
    // hızlı simülasyonda yardımcı antrenör de rakip gibi yorulanı değiştirir
    function assistantSubs() { if (st.subs >= 5) return; const i = st.xi.map((id, k) => [P(id), k]).filter(x => x[0] && F[x[1]][0] !== 'KL' && x[0].cond < 66).sort((a, b) => a[0].cond - b[0].cond).map(x => x[1])[0]; if (i == null) return; const pos = F[i][0], c = benchNow().filter(q => fit(q, pos) >= -3 && eff(q, pos) >= eff(P(st.xi[i]), pos) - 4).sort((a, b) => eff(b, pos) - eff(a, pos))[0]; if (c) autoSubFor(st.xi[i], c); }
    function sendOff(p) { const i = st.xi.indexOf(p.id); if (i >= 0) st.xi[i] = null; st.red++; p.sus = Math.max(p.sus, 1); st.outMin[p.id] = st.min; st.cards[p.id] = Math.max(2, st.cards[p.id] || 0); (st.sentOff = st.sentOff || {})[p.id] = 1; }
    function autoSubFor(outId, inn) {
      const i = st.xi.indexOf(outId); if (i < 0) return; const pos = F[i][0];
      const cand = inn || benchNow().sort((a, b) => eff(b, pos) - eff(a, pos))[0];
      if (cand && st.subs < 5) { if (m2) m2.sub(meH, P(outId).name, cand.name, null, cand.num, cand.cond); st.outMin[outId] = st.min; st.inMin[cand.id] = st.min; st.xi[i] = cand.id; st.played.add(cand.id); st.subs++; line(`🔁 ${st.min}' ${P(outId).name} ⟶ ${cand.name}`); } else st.xi[i] = null;
    }
    function end() {
      st.done = true; clearInterval(timer); if (!quick) { Crowd.whistle(3); setTimeout(() => Crowd.level(.15), 1500); }
      const res = fx.home ? { h: me().id, a: opp.id, gh: st.gm, ga: st.go } : { h: opp.id, a: me().id, gh: st.go, ga: st.gm };
      res.lh = Math.max(.2, fx.home ? st.stats.me.xg : st.stats.op.xg); res.la = Math.max(.2, fx.home ? st.stats.op.xg : st.stats.me.xg);
      if (m2) { m2.flush(); } st.dGm = st.gm; st.dGo = st.go;
      line(`🏁 ${T('Maç sona erdi', 'Full time')}: ${scoreTxt(st.gm, st.go)}`, 'ft');
      st.played.forEach(id => { const p = P(id); if (p) { p.apps++; } });
      if (m2) m2.end();
      S.matchLog = { lines: st.lines.slice(0, 40), ev: st.ev, res, xi: st.xi.slice(), opp: opp.id, home: fx.home, week: S.week, report: buildReport() };
      finishWeek(res, st);
      if (!quick) renderLive(); onEnd && onEnd();
    }
    // Maç sonu raporu: takım istatistikleri, her oyuncuya 1.0–10.0 maç puanı ve maçın adamı
    function buildReport() {
      const SM = st.stats.me, SO = st.stats.op, tp = SM.poss + SO.poss || 1, won = st.gm > st.go, lost = st.gm < st.go;
      const cnt = (t, name, k) => st.ev.filter(e => e.t === t && e[k] === name).length, num = q => q.s ? { sh: q.s.sh, kp: q.s.key, tk: q.s.tk, sv: q.s.sv, pa: q.s.ps ? Math.round(q.s.ok / q.s.ps * 100) : 0 } : {};
      const my = [...st.played].map(id => P(id)).filter(p => p && EP.get(p.id)).map(p => { const q = EP.get(p.id), mins = clamp((st.outMin[p.id] != null ? st.outMin[p.id] : 90) - (st.inMin[p.id] || 0), 1, 90), sent = st.sentOff && st.sentOff[p.id], yc = sent ? 0 : (st.cards[p.id] ? 1 : 0), rc = sent ? 1 : 0;
        const x = Object.assign({ name: p.name, pos: p.pos, num: p.num, g: cnt('me', p.name, 'sc'), a: cnt('me', p.name, 'as'), yc, rc, mins, sub: (st.inMin[p.id] || 0) > 0 }, num(q)); x.r = ME.rating(q, { yc, rc, won, lost, conc: st.go, mins }); p.form = (p.form || []).concat([x.r]).slice(-5); return x; });
      const op = opT.players.concat(opT.gone || []).map(q => { const yc = st.opReds[q.name] ? 0 : st.opCards[q.name] ? 1 : 0, rc = st.opReds[q.name] ? 1 : 0, sub = !oXI.some(o => o.name === q.name); return Object.assign({ name: q.name, pos: q.pos, g: cnt('op', q.name, 'sc'), a: cnt('op', q.name, 'as'), yc, rc, mins: 90, sub, r: ME.rating(q, { yc, rc, won: lost, lost: won, conc: st.gm, mins: sub ? 25 : 90 }) }, num(q)); });
      const all = my.map(x => Object.assign({ me: true }, x)).concat(op), mvp = all.slice().sort((a, b) => b.r - a.r || b.g - a.g)[0];
      const side = s => ({ shots: s.shots, on: Math.min(s.shots, s.on), xg: Math.round(s.xg * 100) / 100, corners: s.corners, fouls: s.fouls, off: s.off, pass: s.pass ? Math.round(s.passOk / s.pass * 100) : 0 });
      return { poss: Math.round(SM.poss / tp * 100), me: side(SM), op: side(SO), my: my.sort((a, b) => b.r - a.r), opp: op.sort((a, b) => b.r - a.r), mvp: mvp ? { name: mvp.name, r: mvp.r, me: !!mvp.me, g: mvp.g, a: mvp.a } : null, talk: st.talk, mom: st.momH.slice(0, 90), evs: st.ev.map(e => ({ t: e.t, min: e.min, sc: e.sc })), reds: st.reds.map(c => ({ t: c.t, min: c.min })) };
    }
    let timer = 0;
    if (quick) { while (!st.done) minuteTick(); return; }
    // ---------- arayüz ----------
    ov = document.createElement('div'); ov.className = 'cr-live-ov'; clubVars(ov, homeT, awayT); ov.style.setProperty('--mi', fx.home ? 'var(--hi)' : 'var(--ai)'); ov.style.setProperty('--me', fx.home ? 'var(--h)' : 'var(--a)'); ov.style.setProperty('--op', fx.home ? 'var(--a)' : 'var(--h)');
    ov.innerHTML = `<div class="cr-live" role="dialog" aria-modal="true" aria-label="${T('Canlı maç', 'Live match')}"><div class="cr-top"></div><div class="cr-pitch2d" hidden></div><div class="cr-dyn"></div></div>`;
    (document.fullscreenElement || document.webkitFullscreenElement || document.querySelector('#draft-section.football-fullscreen-fallback, #career-section.football-fullscreen-fallback') || document.body).appendChild(ov); document.body.classList.add('cr-live-open');
    const SHOUTS = () => ({ baski: [T('Baskıyı Artır', 'Press Harder'), 'press', 1.12, 1.05, 8], konsantre: [T('Konsantre Ol', 'Concentrate'), 'eye', 1, .88, 8], ov: [T('Öv', 'Praise'), 'thumb', 1.05, .98, 6], dikine: [T('Daha Dikine Oyna', 'Play More Direct'), 'arrowUp', 1.1, 1.04, 8] });
    const TALKS = () => ({ atesle: [T('Ateşle', 'Fire Them Up'), 'fire', T('Geride ya da berabereyken hücumu canlandırır', 'Lifts the attack when level or behind')], sakin: [T('Sakinleştir', 'Calm Them Down'), 'calm', T('Öndeyken savunmayı toparlar', 'Steadies the defence when ahead')], memnun: [T('Memnuniyetini Belirt', 'Show You Are Pleased'), 'thumb', T('İyi oynayan takımın moralini yükseltir', 'Boosts morale after a good half')], uyari: [T('Uyarı Ver', 'Give a Warning'), 'warn', T('Kötü oynayan takımı silkeler, morali düşürebilir', 'Shakes up a poor side; may hurt morale')] });
    function drawLines() { const box = ov && ov.querySelector('.cr-feed'); if (box) box.innerHTML = ICZ(st.lines.slice(0, 30).map(l => `<p class="${l.cls || ''}">${esc(l.txt)}</p>`).join('')); }
    // Saha kenarı komutu: kısa süreli tempo / moral etkisi, komutlar arasında 6 dakika bekleme
    function doShout(k) {
      const sh = SHOUTS()[k]; if (!sh || st.done) return;
      const wait = 6 - (st.min - st.shoutAt); if (wait > 0) return toast(T(`Oyuncular önceki komutu uyguluyor (${wait} dk)`, `The players are still acting on your last shout (${wait} min)`));
      st.shoutAt = st.min; st.shoutN++; let me2 = sh[2], op2 = sh[3], extra = '';
      const d = st.gm - st.go, tired = 1 - Math.min(.5, Math.max(0, st.shoutN - 4) * .12); // çok sık bağırmak etkisini azaltır
      if (k === 'ov') { if (d <= -2) { me2 = .99; extra = T(' — skor bu kadar kötüyken övgü ters tepti.', ' — praise at this scoreline backfires.'); } st.xi.forEach(id => { const p = P(id); if (p) p.morale = clamp(p.morale + (d <= -2 ? -1 : 2), 20, 99); }); }
      if (k === 'baski') st.pressUntil = st.min + sh[4];
      st.boosts.push({ k, me: 1 + (me2 - 1) * tired, op: op2 < 1 ? 1 - (1 - op2) * tired : op2, until: st.min + sh[4] });
      if (m2) { m2.shout(meH, sh[0]); if (k === 'baski') m2.setPress(meH, true); }
      line(`📣 ${st.min}' ${T('Kenar komutu', 'Touchline shout')}: ${sh[0]}${extra}`); renderLive();
    }
    function applyTalk(k) {
      if (!k) return; const d = st.gm - st.go, name = TALKS()[k][0]; let me2 = 1, op2 = 1, mor = 0, msg = '';
      if (k === 'atesle') { if (d <= 0) { me2 = 1.14; op2 = 1.03; mor = 2; msg = T('Oyuncular sahaya hırsla dönüyor.', 'The players come out fired up.'); } else { me2 = 1.04; op2 = 1.07; msg = T('Öndeyken fazla gaz verdin; takım dengesini biraz kaybetti.', 'Too much fire while ahead — the side loses some balance.'); } }
      if (k === 'sakin') { if (d > 0) { me2 = .97; op2 = .86; mor = 1; msg = T('Takım skoru korumak için sakin ve organize.', 'Calm and organised to protect the lead.'); } else { me2 = .95; msg = T('Geride değilken bile fazla sakin kaldılar; tempo düştü.', 'A little too calm — the tempo drops.'); } }
      if (k === 'memnun') { if (d > 0) { me2 = 1.05; mor = 4; msg = T('Oyuncular övgüyle rahatladı, moral yükseldi.', 'The praise lifts the dressing room.'); } else if (d === 0) { mor = 1; msg = T('Oyuncular performanslarından emin.', 'The players feel reassured.'); } else { me2 = .97; mor = -3; msg = T('Gerideyken gelen övgü soyunma odasını şaşırttı.', 'Praise while losing confuses the players.'); } }
      if (k === 'uyari') { if (d < 0) { me2 = 1.1; op2 = .96; mor = -1; msg = T('Sert uyarı işe yaradı, takım toparlandı.', 'The warning hits home.'); } else { me2 = 1.02; mor = -3; msg = T('Kötü oynamayan takıma sert çıkmak morali bozdu.', 'A harsh word after a decent half hurts morale.'); } }
      st.talk = k; st.boosts.push({ k: 'talk', me: me2, op: op2, until: 70 });
      st.xi.forEach(id => { const p = P(id); if (p) p.morale = clamp(p.morale + mor, 20, 99); });
      line(`🎤 ${T('Devre arası konuşması', 'Half-time team talk')}: ${name} — ${msg}`, 'ht');
    }
    let shownScore='0:0';
    function renderLive() {
      if (!ov) return;
      const share = clamp(Math.round(50 + (st.mw || 0) * 45), 10, 90), SH = SHOUTS(), cool = Math.max(0, 6 - (st.min - st.shoutAt));
      ov.querySelector('.cr-top').innerHTML = ICZ(`<div class="cr-match-kicker"><span>DOKSAN. / ${T('MAÇ MERKEZİ', 'MATCH CENTRE')}</span><span class="cr-live-status">${st.done ? T('MAÇ BİTTİ', 'FULL TIME') : st.htOpen ? T('DEVRE ARASI', 'HALF-TIME') : '● ' + T('CANLI MAÇ', 'LIVE MATCH')}</span></div><header class="cr-score"><span><i class="cr-score-kit">${jersey(homeT, { size: 26 })}</i>${esc(homeT.name)}</span><b>${fx.home ? st.dGm : st.dGo} – ${fx.home ? st.dGo : st.dGm}</b><span>${esc(awayT.name)}<i class="cr-score-kit">${jersey(awayT, { size: 26, away: cdist(KIT(homeT).c1, KIT(awayT).c1) < 110 })}</i></span><em>${st.done ? T('MS', 'FT') : mm(st.min) + "'"}</em></header>
        <div class="cr-prog"><i style="width:${Math.min(100, st.min / 90 * 100)}%"></i></div>
        <div class="cr-mom"><span>${T('Baskı', 'Momentum')}</span><div><i style="width:${share}%"></i></div><small>${share}% – ${100 - share}%</small></div>`);
      const score=st.dGm+':'+st.dGo;
      if (st.done) shownScore = score;
      if(score!==shownScore){
        shownScore=score;
        const live=ov.querySelector('.cr-live');
        live.dataset.goal=T('GOL!','GOAL!');
        live.classList.remove('dk-goal');void live.offsetWidth;live.classList.add('dk-goal');
      }
      if (m2) m2.setMomentum(fx.home ? share : 100 - share);
      const dyn = ov.querySelector('.cr-dyn');
      // Düğmeler her dakika yeniden çizilmez: yalnızca durumları değişince kurulur (aksi halde dokunuşlar kaçar)
      const sig = [Fname, st.done, st.done && !!(m2 && m2.busy()), !!m2, typeof Match3D !== 'undefined' && Match3D.pref.get(), st.paused, st.speed, st.subs, st.ment, st.style, JSON.stringify(S.ti), Crowd.on(), cool > 0, Object.keys(SH).map(k => st.boosts.some(b => b.k === k && st.min <= b.until) ? 1 : 0).join(''), typeof I18N !== 'undefined' ? I18N.lang : ''].join('|');
      if (sig === st.sig && dyn.firstChild) { const c = dyn.querySelector('.cr-cool'); if (c) c.textContent = cool ? `(${cool} ${T('dk sonra', 'min')})` : ''; drawLines(); return; }
      st.sig = sig;
      if (st.done) {
        const playing = !!(m2 && m2.busy());
        dyn.innerHTML = ICZ(`<div class="cr-live-bar">${playing ? `<span class="cr-wait">${T('Son pozisyon oynanıyor…', 'Final passage of play…')}</span>` : ''}${typeof Match2D !== 'undefined' && st.ev.length ? `<button class="pill ghost" data-l="hl">📺 ${T('Maç özetini izle', 'Watch highlights')}</button>` : ''}<button class="pill" data-l="close">${T('Kulüp Merkezi’ne dön', 'Back to Club Centre')} ▶</button></div><div class="cr-rep-wrap">${reportHTML(S.matchLog)}</div><details class="cr-rep-feed"><summary>${T('Maç anlatımı', 'Match commentary')}</summary><div class="cr-feed" aria-live="polite"></div></details>`);
      } else {
        dyn.innerHTML = ICZ(`<div class="cr-feed" aria-live="polite"></div>
          <div class="cr-live-bar">${typeof Match2D !== 'undefined' ? `<button class="pill ghost ${m2 ? 'on' : ''}" data-l="tv">📺 ${m2 ? T('Saha açık', 'Pitch on') : T('Maçı izle', 'Watch match')}</button>${m2 && typeof Match3D !== 'undefined' && Match3D.supported ? `<button class="pill ghost" data-l="v3" aria-pressed="${Match3D.pref.get()}">${Match3D.pref.get() ? '🎥 3D' : '🗺 2D'}</button>` : ''}` : ''}<button class="pill ghost" data-l="pause">${st.paused ? '▶ ' + T('Devam et', 'Resume') : '⏸ ' + T('Durdur', 'Pause')}</button><button class="pill ghost" data-l="spd">⏩ ${st.speed}x</button><button class="pill ghost" data-l="sub">🔁 ${T('Oyuncu değiştir', 'Substitute')} (${5 - st.subs})</button><button class="pill ghost" data-l="skip">⏭ ${T('Sona atla', 'Skip to end')}</button><button class="pill ghost" data-l="snd" aria-pressed="${Crowd.on()}" aria-label="${T('Tribün sesi', 'Crowd sound')}">${Crowd.on() ? '🔊' : '🔇'}</button></div>
          <p class="cr-plan-lbl">📣 ${T('Kenar komutları', 'Touchline shouts')} <small class="cr-cool">${cool ? `(${cool} ${T('dk sonra', 'min')})` : ''}</small></p><div class="cr-ment cr-shouts">${Object.entries(SH).map(([k, v]) => `<button data-sh="${k}" class="${st.boosts.some(b => b.k === k && st.min <= b.until) ? 'on' : ''}" ${cool ? 'aria-disabled="true"' : ''}>${ic(v[1])}<span>${v[0]}</span></button>`).join('')}</div>
          <button type="button" class="cr-shapebtn" data-l="shape"><span>🧩 ${T('Diziliş ve görevler', 'Shape and duties')}</span><b>${esc(Fname)}</b></button><p class="cr-plan-lbl">${ic('shield')} ${T('Mentalite', 'Mentality')}</p><div class="cr-ment" aria-label="${T('Mentalite', 'Mentality')}">${Object.entries(MENT()).map(([k, v]) => `<button data-m="${k}" class="${st.ment === k ? 'on' : ''}">${v[0]}</button>`).join('')}</div>
          <p class="cr-plan-lbl">📋 ${T('Hücum planı', 'Attacking plan')}</p><div class="cr-ment cr-plan">${Object.entries(PLANS()).map(([k, v]) => `<button data-pl="${k}" class="${st.style === k ? 'on' : ''}">${v}</button>`).join('')}</div>
          <p class="cr-plan-lbl">🧠 ${T('Talimatlar', 'Instructions')}</p>${['press', 'line', 'width', 'tempo', 'mark'].map(k => `<div class="cr-ment cr-lti" aria-label="${TI()[k][0]}"><small>${TI()[k][0]}</small>${Object.entries(TI()[k][1]).map(([v, o]) => `<button data-lti="${k}:${v}" class="${S.ti[k] === v ? 'on' : ''}">${o[0]}</button>`).join('')}</div>`).join('')}`);
      }
      drawLines(); ov.classList.toggle('fin', !!st.done);
      { const m = ov.querySelector('.mvp-art'); if (m && !m.dataset.on) { m.dataset.on = 1; heroArt(m, homeT, awayT, [{ name: m.dataset.mvp, label: surn(m.dataset.mvp), pos: (S.matchLog.report.mvp || {}).pos || 'OS', num: +m.dataset.num || [...oNum].filter(([p]) => p.name === m.dataset.mvp).map(([, n]) => n)[0] || 10, side: m.dataset.side, turn: .32 }], 560, 520, { y: 1.3, h: 1.12 }); } }
      ov.querySelectorAll('.cr-dyn [data-m]').forEach(b => b.onclick = () => setMent(b.dataset.m));
      ov.querySelectorAll('.cr-dyn [data-pl]').forEach(b => b.onclick = () => setPlan(b.dataset.pl));
      ov.querySelectorAll('.cr-dyn [data-lti]').forEach(b => b.onclick = () => { const [k, v] = b.dataset.lti.split(':'); if (S.ti[k] === v) return; S.ti[k] = v; if (m2) { m2.setTactic(meH, S.ti); m2.setPress(meH, st.ment === 'hucum' || st.ment === 'tumhucum' || S.ti.press === 'yuksek' || st.pressUntil >= st.min); } line(`🧠 ${st.min}' ${TI()[k][0]}: ${TI()[k][1][v][0]}`); renderLive(); });
      ov.querySelectorAll('[data-sh]').forEach(b => b.onclick = () => doShout(b.dataset.sh));
      const on = (k, f) => { const b = ov.querySelector(`[data-l=${k}]`); if (b) b.onclick = f; };
      on('pause', () => { st.paused = !st.paused; if (m2) m2.pause(st.paused); Crowd.pause(st.paused); renderLive(); });
      on('spd', () => { st.speed = st.speed === 1 ? 2 : st.speed === 2 ? 4 : 1; restart(); renderLive(); });
      on('sub', () => openSubs()); on('shape', openShape);
      on('tv', () => { if (m2) { stopTV(); S.tv = false; } else { S.tv = true; startTV(); } save(); renderLive(); });
      on('v3', () => { const v = !Match3D.pref.get(); Match3D.pref.set(v); if (m2) m2.set3D(v); renderLive(); });
      on('snd', () => { Crowd.toggle(); renderLive(); });
      on('skip', () => { stopTV(); st.paused = false; st.ht = false; clearInterval(timer); while (!st.done) { const was = quick; quick = true; minuteTick(); quick = was; } dockSpeaker(); renderLive(); });
      on('close', close);
      on('hl', () => watch2D());
    }
    // taktik değişiklikleri hem metin motoruna hem 2D sahaya anında yansır
    function setMent(k) { st.ment = k; S.ment = k; if (m2) m2.setPress(meH, k === 'hucum' || k === 'tumhucum' || S.ti.press === 'yuksek' || st.pressUntil >= st.min); line(`📋 ${st.min}' ${T('Taktik değişti', 'Tactical change')}: ${MENT()[st.ment][0]}`); renderLive(); }
    function setPlan(k) { st.style = k; S.style = k; if (m2) m2.setStyle(meH, k); const pm = planMod(st.style, st.xi); line(`📋 ${st.min}' ${T('Hücum planı', 'Attacking plan')}: ${PLANS()[st.style]}${pm.me >= 1.06 ? T(' — kadroya çok uygun!', ' — a great fit for this squad!') : pm.me < .97 ? T(' — kadro bu plana pek uygun değil.', ' — the squad doesn’t really suit this plan.') : ''}`); renderLive(); }
    // Oyuncu değişikliği: yalnızca 9 kişilik maç günü yedek kulübesi listelenir; modal ortada açılır ve ✕ ile kapanır
    // maç içi diziliş: sahadaki oyuncular yeni mevkilere en az uyumsuzlukla dağıtılır; eksik oyunculu takımda ileri uçtan boş kalır
    function setLiveShape(name, slots) {
      const old = st.xi.map((id, i) => ({ id, pos: F[i][0], r: jobs.r[i], d: jobs.d[i] })).filter(q => q.id && P(q.id)), N = slots.map(q => q.slice()), xi = Array(11).fill(null), pr = { KL: 0, ST: 1, BK: 2, OS: 3, KN: 4, FV: 5 };
      const order = N.map((q, i) => i).sort((a, b) => pr[N[a][0]] - pr[N[b][0]] || a - b).slice(0, old.length); jobs.r = {}; jobs.d = {};
      const cost = (q, i) => (q.pos === 'KL' ? N[i][0] === 'KL' ? -999 : 999 : 0) - eff(P(q.id), N[i][0]), put = order.map((i, k) => old[k]); // başlangıç dağıtımı, sonra ikili takaslarla en iyisi
      for (let go = true, g = 0; go && g < 30; g++) { go = false; for (let a = 0; a < order.length; a++) for (let b = a + 1; b < order.length; b++) if (cost(put[a], order[b]) + cost(put[b], order[a]) < cost(put[a], order[a]) + cost(put[b], order[b]) - 1e-6) { const t = put[a]; put[a] = put[b]; put[b] = t; go = true; } }
      order.forEach((i, k) => { const q = put[k]; xi[i] = q.id; if (q.pos === N[i][0]) { if (q.r) jobs.r[i] = q.r; if (q.d) jobs.d[i] = q.d; } });
      F = N; Fname = name; st.xi = xi; showShape(); line(`📋 ${mm(st.min)}' ${T('Yeni diziliş', 'New shape')}: ${name}`);
    }
    const showShape = () => { if (m2) m2.reshape(meH, st.xi.map((id, i) => { const p = P(id); if (!p) return null; const [x, y] = DK.match.jobSlot(F[i][0], roleOf(i), dutyOf(i), F[i][1], F[i][2]); return { name: p.name, x, y }; }).filter(Boolean)); };
    function openShape() {
      st.paused = true; if (m2) m2.pause(true); const R = ROLES();
      const md = UI.modal('', { mount: ov.parentNode, cls: 'crm-subs crm-shape', label: T('Diziliş ve görevler', 'Shape and duties'), onClose: () => { if (!st.htOpen) { st.paused = false; if (m2) m2.pause(false); } renderLive(); } });
      const draw = () => {
        const L = Object.entries(FORMATIONS); if (S.cf && !shapeError(S.cf.s)) L.push([T('Özel', 'Custom'), S.cf.s]); const same = q => q.every((a, i) => a[0] === F[i][0] && a[1] === F[i][1] && a[2] === F[i][2]);
        md.set(`<h3>${T('Diziliş ve görevler', 'Shape and duties')} <small>${esc(Fname)}</small></h3><p class="crm-note">${T('Yalnız bu maç için geçerlidir.', 'Applies to this match only.')}</p>
          <div class="cr-ment cr-lshape">${L.map(([k, q], i) => `<button type="button" data-lf="${i}" aria-pressed="${same(q)}" class="${same(q) ? 'on' : ''}">${esc(k)}</button>`).join('')}</div>
          <div class="cr-ljobs">${st.xi.map((id, i) => { const p = P(id), pos = F[i][0], pen = p ? fit(p, pos) : 0; return !p ? '' : `<div><b><i class="pz">${PZ(pos)}</i>${esc(p.name)}${pen ? ` <em class="${pen < -4 ? 'bad' : ''}">${pen}</em>` : ''}</b><select data-lr="${i}" aria-label="${T('Rol', 'Role')}: ${esc(p.name)}"><option value="">${T('Dengeli', 'Balanced')}</option>${(R[pos] || []).map(([k, l]) => `<option value="${k}" ${roleOf(i) === k ? 'selected' : ''}>${l}</option>`).join('')}</select>${pos === 'KL' ? '' : `<span class="cr-seg" role="group" aria-label="${T('Görev', 'Duty')}: ${esc(p.name)}">${Object.entries(DUTIES()).map(([k, l]) => `<button type="button" data-ld="${i}:${k}" aria-pressed="${dutyOf(i) === k}" class="${dutyOf(i) === k ? 'on' : ''}">${l}</button>`).join('')}</span>`}</div>`; }).join('')}</div>
          <div class="crm-row"><button type="button" class="crm-btn" data-crm-x>${T('Kapat ve devam et', 'Close and resume')}</button></div>`);
        md.el.querySelectorAll('[data-lf]').forEach(b => b.onclick = () => { const q = L[+b.dataset.lf]; if (same(q[1])) return; setLiveShape(q[0], q[1]); draw(); });
        md.el.querySelectorAll('[data-lr]').forEach(b => b.onchange = () => { if (b.value) jobs.r[+b.dataset.lr] = b.value; else delete jobs.r[+b.dataset.lr]; showShape(); });
        md.el.querySelectorAll('[data-ld]').forEach(b => b.onclick = () => { const [i, k] = b.dataset.ld.split(':'); if (k === 'des') delete jobs.d[i]; else jobs.d[i] = k; showShape(); draw(); });
      };
      draw();
    }
    function openSubs(forced) {
      let outId = forced || null; st.paused = true; if (m2) m2.pause(true);
      const md = UI.modal('', { mount: ov.parentNode, cls: 'crm-subs', label: T('Oyuncu değişikliği', 'Substitution'), onClose: () => { if (forced && st.xi.includes(forced)) autoSubFor(forced); if (!st.htOpen) { st.paused = false; if (m2) m2.pause(false); } renderLive(); } });
      const draw = () => {
        const bench = benchNow();
        const xiRows = st.xi.map((id, i) => { const p = P(id); return p ? `<button data-o="${p.id}" class="${outId === p.id ? 'on' : ''} ${st.injured.includes(p.id) ? 'inj' : ''}"><span>${PZ(F[i][0])}</span><b>${p.num ? p.num + ' · ' : ''}${esc(p.name)}</b><em>${Math.round(p.cond)}%</em></button>` : ''; }).join('');
        md.set(`<h3>${T('Oyuncu değişikliği', 'Substitution')} <small>${5 - st.subs} ${T('hak', 'left')}</small></h3>
          <p class="crm-note">${T(`Maç kadrosu: ilk 11 + ${BENCH} yedek. Önce çıkacak oyuncuyu, sonra kulübeden girecek oyuncuyu seç.`, `Matchday squad: XI + ${BENCH} subs. Pick who comes off, then who comes on.`)}</p>
          <div class="cr-subcols"><div><p class="eyebrow">${T('Çıkacak', 'Off')}</p>${xiRows}</div><div><p class="eyebrow">${T('Yedek kulübesi', 'Bench')} (${bench.length})</p>${bench.map(p => `<button data-i="${p.id}" ${outId && st.subs < 5 ? '' : 'disabled'}><span>${PZ(p.pos)}</span><b>${p.num ? p.num + ' · ' : ''}${esc(p.name)}</b><em>${p.r}</em></button>`).join('') || `<p class="muted">${T('Kulübede kullanılabilir yedek yok', 'No substitutes available')}</p>`}</div></div>
          <div class="crm-row"><button type="button" class="crm-btn" data-crm-x>${T('Kapat ve devam et', 'Close and resume')}</button></div>`);
        md.el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { outId = b.dataset.o; draw(); });
        md.el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { if (!outId || st.subs >= 5) return; const i = st.xi.indexOf(outId), inn = P(b.dataset.i), out = P(outId); if (i < 0 || !inn) return; st.xi[i] = inn.id; st.played.add(inn.id); st.subs++; st.outMin[outId] = st.min; st.inMin[inn.id] = st.min; line(`🔁 ${st.min}' ${out.name} ⟶ ${inn.name}`); if (m2) m2.sub(meH, out.name, inn.name, null, inn.num, inn.cond); if (forced === outId) forced = null; outId = null; if (st.subs >= 5) md.close(); else draw(); });
      };
      draw();
    }
    // Devre arası: maç durur; takım konuşması, taktik ve oyuncu değişikliği yapılabilir
    function openHalftime() {
      st.htOpen = true; if (m2) m2.halftime(); let talk = null; Crowd.whistle(2);
      const hm = UI.modal('', { mount: ov.parentNode, cls: 'crm-ht', noClose: true, sticky: true, label: T('Devre arası', 'Half-time') }); if (hm.el) clubVars(hm.el, homeT, awayT);
      const draw = () => {
        const a = st.stats.me, b = st.stats.op, tp = a.poss + b.poss || 1, TK = TALKS();
        hm.set(`<p class="eyebrow">⏸ ${T('DEVRE ARASI', 'HALF-TIME')} · 45'</p><h3 class="ht-sc" aria-label="${esc(scoreTxt(st.gm, st.go))}"><span>${esc(upTR(homeT.name))}</span><b>${fx.home ? st.gm : st.go}</b><b>${fx.home ? st.go : st.gm}</b><span>${esc(upTR(awayT.name))}</span></h3>
          <div class="cr-ht-stats"><span>${T('Topla oynama', 'Possession')} <b>%${Math.round(a.poss / tp * 100)}</b></span><span>${T('Şut', 'Shots')} <b>${a.shots}–${b.shots}</b></span><span>xG <b>${a.xg.toFixed(2)}–${b.xg.toFixed(2)}</b></span><span>${T('Korner', 'Corners')} <b>${a.corners}–${b.corners}</b></span></div>
          <p class="crm-lbl">🎤 ${T('Takım konuşması', 'Team talk')}</p><div class="cr-ht-talks">${Object.entries(TK).map(([k, v]) => `<button type="button" data-talk="${k}" class="${talk === k ? 'on' : ''}">${ic(v[1])}<b>${v[0]}</b><small>${v[2]}</small></button>`).join('')}</div>
          <p class="crm-lbl">${ic('shield')} ${T('Mentalite', 'Mentality')}</p><div class="cr-ment">${Object.entries(MENT()).map(([k, v]) => `<button type="button" data-hm="${k}" class="${st.ment === k ? 'on' : ''}">${v[0]}</button>`).join('')}</div>
          <p class="crm-lbl">📋 ${T('Hücum planı', 'Attacking plan')}</p><div class="cr-ment cr-plan">${Object.entries(PLANS()).map(([k, v]) => `<button type="button" data-hp="${k}" class="${st.style === k ? 'on' : ''}">${v}</button>`).join('')}</div>
          <div class="crm-row"><button type="button" class="crm-btn ghost" data-hsub>🔁 ${T('Oyuncu değiştir', 'Substitute')} (${5 - st.subs})</button><button type="button" class="crm-btn ghost" data-hshape>🧩 ${T('Diziliş ve görev', 'Shape and duties')}</button><button type="button" class="crm-btn" data-go>▶ ${T('İkinci yarıya başla', 'Start the second half')}</button></div>`);
        hm.el.querySelectorAll('[data-talk]').forEach(x => x.onclick = () => { talk = talk === x.dataset.talk ? null : x.dataset.talk; draw(); });
        hm.el.querySelectorAll('[data-hm]').forEach(x => x.onclick = () => { setMent(x.dataset.hm); draw(); });
        hm.el.querySelectorAll('[data-hp]').forEach(x => x.onclick = () => { setPlan(x.dataset.hp); draw(); });
        hm.el.querySelector('[data-hsub]').onclick = () => openSubs(); hm.el.querySelector('[data-hshape]').onclick = openShape;
        hm.el.querySelector('[data-go]').onclick = () => { applyTalk(talk); st.ht = false; st.htOpen = false; st.htDone = true; st.paused = false; hm.close(); if (m2) { m2.pause(false); m2.resume(); } renderLive(); };
      };
      draw(); renderLive();
    }
    function sides(full) {
      const dk = k => typeof ClubID !== 'undefined' && ClubID.discKit ? ClubID.discKit(k) : 'duz';
      const hk = KIT(homeT), ak = cdist(hk.c1, KIT(awayT).c1) < 110 ? KIT(awayT, true) : KIT(awayT), mk = fx.home ? hk : ak, ok2 = fx.home ? ak : hk;
      const myXI = st.xi.map((id, i) => ({ p: P(id) || (full ? P(S.xi[i]) : null), slot: (([x, y]) => ({ x, y }))(DK.match.jobSlot(F[i][0], roleOf(i), dutyOf(i), F[i][1], F[i][2])) })).filter(x => x.p);
      const meSide = { name: meName, short: me().short, c1: mk.c1, c2: mk.c2, kit: dk(mk), logo: me().identity && typeof ClubID !== 'undefined' && ClubID.get() ? ClubID.logo(ClubID.get(), 22) : '', xi: myXI.map(x => ({ name: x.p.name, pos: x.p.pos, r: x.p.r, num: x.p.num, cond: full ? 100 : x.p.cond, traits: traitsOf(x.p) })), slots: myXI.map(x => x.slot), style: st.style, press: st.ment === 'hucum' || st.ment === 'tumhucum' || (S.ti && S.ti.press === 'yuksek') ? 'high' : '', tac: Object.assign({}, S.ti) };
      const DS = { KL: [[50, 94]], ST: [[37, 80], [63, 80]], BK: [[12, 74], [88, 74]], OS: [[28, 54], [50, 60], [72, 54]], KN: [[14, 24], [86, 24]], FV: [[50, 14]] }, used = {};
      const opSide = { name: opp.name, short: opp.short, c1: ok2.c1, c2: ok2.c2, kit: dk(ok2), xi: oXI.map(p => ({ name: p.name, pos: p.pos, r: p.r, num: oNum.get(p) })), slots: oXI.map(p => { const k = used[p.pos] = (used[p.pos] || 0) + 1; const c = (DS[p.pos] || [[50, 50]])[k - 1] || [50, 50]; return { x: c[0], y: c[1] }; }), style: oSt, press: opT.ti.press === 'yuksek' ? 'high' : '', tac: Object.assign({}, opT.ti) };
      return fx.home ? { home: meSide, away: opSide } : { home: opSide, away: meSide };
    }
    let bulletinIndex=0;
    speaker=matchCommentator(broadcastScript(S,homeT,awayT,tableOrder,isDerby,sides(),LG_LABEL()),()=>{
      const home=fx.home?st.stats.me:st.stats.op, away=fx.home?st.stats.op:st.stats.me;
      const h=homeT.name, a=awayT.name;
      if(bulletinIndex++%2 && home.shots+away.shots)
        return T(`Şutlarda son durum… ${h} ${home.shots}, ${a} ${away.shots}.`,`Shots so far — ${h} ${home.shots}, ${a} ${away.shots}.`);
      return T(`Dakika ${mm(st.min)}. ${scoreTxt(st.dGm,st.dGo)}.`,`Minute ${mm(st.min)}. ${scoreTxt(st.dGm,st.dGo)}.`);
    });
    const dockSpeaker=()=>{ if(st.done) speaker.bar.remove(); else ov.querySelector('.cr-dyn').before(speaker.bar); };
    dockSpeaker();
    const scene = { important: importantHome, derby: isDerby, night, weather: rainy ? 'rain' : 'clear' };
    // canlı 2D: metin saati olay anlarında 2D pozisyon bitene kadar bekler
    function startTV() {
      if (typeof Match2D === 'undefined' || m2 || st.done) return; const box = ov.querySelector('.cr-pitch2d'); box.hidden = false; box.innerHTML = '';
      m2 = Match2D.show(Object.assign({ live: true, mount: box, commentator: speaker, gh: 0, ga: 0, lh: 1, la: 1, ev: [] }, scene, sides()));
      if (m2) { m2.setMin(Math.max(1, st.min)); m2.setSpeed(st.speed); m2.setScore(fx.home ? st.gm : st.go, fx.home ? st.go : st.gm); }
    }
    function stopTV() { if (m2) { m2.close(); m2 = null; } dockSpeaker(); const box = ov && ov.querySelector('.cr-pitch2d'); if (box) { box.hidden = true; box.innerHTML = ''; } }
    function watch2D() {
      const sd = sides(true);
      const ev = st.ev.map(e => ({ t: (e.t === 'me') === fx.home ? 'h' : 'a', sc: e.sc, as: e.as, min: e.min, how: e.how, style: e.style }));
      const cards = st.reds.map(c => ({ t: (c.t === 'me') === fx.home ? 'h' : 'a', name: c.name, min: c.min, red: true, dogso: c.dogso }));
      const r = S.matchLog.res;
      ov.style.display = 'none';
      Match2D.show(Object.assign({ gh: r.gh, ga: r.ga, lh: r.lh, la: r.la, ev, cards }, scene, sd), () => { ov.style.display = ''; });
    }
    function close() { Crowd.stop(); stopTV(); clearInterval(timer); clearInterval(endPoll); ov.remove(); document.body.classList.remove('cr-live-open'); tab = 'center'; render(); scrollTop(); }
    let endPoll = 0;
    let speakerAt=0;
    const restart = () => { speakerAt=performance.now(); clearInterval(timer); if (m2) m2.setSpeed(st.speed); timer = setInterval(() => {
      if (st.done) return;
      if (st.ht && !st.htOpen) { if (!(m2 && m2.busy())) openHalftime(); return; } // devre arası: sahadaki pozisyon bitince açılır
      const now=performance.now();
      if(!st.paused && !st.ht) speaker.advance(Math.min(300,now-speakerAt));
      speakerAt=now;
      if (!st.paused && !(m2 && m2.busy())) { minuteTick(); if (m2) m2.setMin(st.min); }
    }, 160 / st.speed); };
    onEnd = (prev => () => { // maç bitince 2D'deki son pozisyonun bitmesi beklenir, sonra saha kapanıp rapor tam ekran gösterilir
      clearInterval(endPoll); endPoll = setInterval(() => { if (!ov.isConnected) return clearInterval(endPoll); if (!m2 || !m2.busy()) { clearInterval(endPoll); stopTV(); renderLive(); } }, 400);
      if (prev) prev();
    })(onEnd);
    const begin = () => {
      line(`🏟️ ${T('Maç başladı', 'Kick-off')}! ${homeT.name} – ${awayT.name}. ${T('Taktik', 'Tactic')}: ${MENT()[st.ment][0]} · ${PLANS()[st.style]}`);
      if (S.tv !== false && typeof Match2D !== 'undefined') startTV();
      renderLive(); restart();
    };
    renderLive();
    // maç önü: yayın tarzı kadro grafiği, hakem/hava/seyirci bilgisi ve soyunma odası konuşması
    const PRE = () => ({ baski: [T('Erken baskı', 'Fast start'), T('İlk 25 dk hücum artar, rakip de açık bulur', 'More attack for 25 min, but you leave gaps'), 1.14, 1.05, 25], odak: [T('Odaklanın', 'Stay focused'), T('İlk 30 dk savunma sağlamlaşır', 'Tighter defence for 30 min'), .97, .86, 30], rahat: [T('Keyfini çıkarın', 'Enjoy it'), T('Moral +2, ilk yarı hafif üstünlük', 'Morale +2, a slight first-half edge'), 1.05, .97, 45] });
    function prematch(done) {
      const sd = sides(), H = sd.home, A = sd.away, att = fx.home ? Math.round(capacity() * Math.min(1, .45 + S.pop / 140) * (importantHome ? 1.15 : 1)) : Math.round(14000 + hash(opp.id) % 30000), ref = REFS[hash('ref' + S.season + S.week) % REFS.length];
      const pz = { KL: 0, BK: 1, ST: 1, OS: 2, KN: 3, FV: 3 }, col = t => t.xi.map((p, i) => ({ p, i })).sort((a, b) => pz[a.p.pos] - pz[b.p.pos]).map(({ p }) => `<li><i>${p.num || oNum.get(p) || ''}</i><b>${esc(p.name)}</b><small>${PZ(p.pos)}</small></li>`).join('');
      const el = document.createElement('div'); el.className = 'cr-pre'; let pick2 = null; if (typeof Match3D !== 'undefined' && Match3D.supported && Match3D.pref.get()) Match3D.preload().catch(() => {}); // 3D saha, kadrolar gösterilirken yüklenir
      const side = (X, t, c, form, isH) => `<div class="cr-pre-t ${c}"><header style="--n:${Math.max(6, upTR(X.name).length)}"><b><span class="fn">${esc(upTR(X.name))}</span><span class="sn">${esc(upTR(X.name))}</span></b><small>${isH ? T('Ev sahibi', 'Home') : T('Deplasman', 'Away')}  ${form}</small></header><ol>${col(X)}</ol></div>`;
      const draw = () => { el.innerHTML = `<div class="cr-pre-in" role="dialog" aria-modal="true" aria-label="${T('Maç önü', 'Pre-match')}">
        <div class="pp-top"><p class="cr-pre-tag">DOKSAN.<span>${T('Hafta', 'Week')} ${S.week + 1}${isDerby ? '  ' + T('Derbi', 'Derby') : topClash ? '  ' + T('Zirve maçı', 'Top clash') : ''}</span></p><dl><div><dt>${T('Seyirci', 'Attendance')}</dt><dd>${att.toLocaleString(T('tr-TR', 'en-GB'))}</dd></div><div><dt>${T('Hakem', 'Referee')}</dt><dd>${esc(ref)}</dd></div><div><dt>${T('Hava', 'Weather')}</dt><dd>${rainy ? T('Yağmurlu', 'Rain') : night ? T('Gece maçı', 'Night game') : T('Açık', 'Clear')}</dd></div></dl></div>
        <div class="cr-pre-teams">${side(H, homeT, 'h', fx.home ? Fname : '4-3-3', true)}<div class="pp-hero" aria-hidden="true"><span>${jersey(homeT, { size: 190, num: 10 })}</span><span>${jersey(awayT, { size: 190, num: 10, away: matchKits(homeT, awayT).away })}</span></div>${side(A, awayT, 'a', fx.home ? '4-3-3' : Fname, false)}</div>
        <div class="pp-foot"><p class="cr-pre-lbl">${T('Soyunma odasında ne söyleyeceksin?', 'What will you tell them?')}</p>
        <div class="cr-pre-talks">${Object.entries(PRE()).map(([k, v]) => `<button type="button" data-pre="${k}" aria-pressed="false"><b>${v[0]}</b><small>${v[1]}</small></button>`).join('')}</div>
        <div class="cr-pre-go"><button type="button" class="cr-pre-snd" data-snd aria-pressed="${Crowd.on()}">${Crowd.on() ? T('Tribün sesi açık', 'Crowd sound on') : T('Tribün sesi kapalı', 'Crowd sound off')}</button><button type="button" class="pill big" data-kick>${T('Sahaya çık', 'Kick off')}</button></div></div></div>`;
        // seçimler ekranı yeniden çizmez: giriş hareketi bir kez oynar, 3D görüntü yerinde kalır
        const tb = el.querySelectorAll('[data-pre]'); tb.forEach(x => x.onclick = () => { pick2 = pick2 === x.dataset.pre ? null : x.dataset.pre; tb.forEach(y => { const on = y.dataset.pre === pick2; y.classList.toggle('on', on); y.setAttribute('aria-pressed', on); }); });
        el.querySelector('[data-snd]').onclick = e => { Crowd.toggle(); Crowd.stop(); const v = Crowd.on(); e.currentTarget.textContent = v ? T('Tribün sesi açık', 'Crowd sound on') : T('Tribün sesi kapalı', 'Crowd sound off'); e.currentTarget.setAttribute('aria-pressed', v); };
        el.querySelector('[data-kick]').onclick = () => { if (pick2) { const v = PRE()[pick2]; st.pre = pick2; st.boosts.push({ k: 'pre', me: v[2], op: v[3], until: v[4] }); if (pick2 === 'rahat') st.xi.forEach(id => { const p = P(id); if (p) p.morale = clamp(p.morale + 2, 0, 100); }); line(`🎤 ${T('Maç önü konuşma', 'Pre-match talk')}: ${v[0]}`); }
          Crowd.start(); Crowd.whistle(1); el.classList.add('out'); setTimeout(() => el.remove(), 320); done(); };
      };
      clubVars(el, homeT, awayT); draw(); ov.appendChild(el);
      { const star = X => X.xi.filter(p => p.pos !== 'KL').slice().sort((a, b) => b.r - a.r)[0], hp = star(H), ap = star(A), mk = (p, sd, x, turn) => ({ name: p.name, label: surn(p.name), pos: p.pos, num: p.num || oNum.get(p), side: sd, x, turn });
        if (hp && ap) heroArt(el.querySelector('.pp-hero'), homeT, awayT, [mk(hp, 'h', -.37, .3), mk(ap, 'a', .37, -.3)], 1080, 1200, { y: .98, h: 1.86 }); }
      requestAnimationFrame(() => { const k = el.querySelector('[data-kick]'); if (k) k.focus({ preventScroll: true }); });
    }
    const intro = () => { if (isDerby || topClash || S.week === activeWeeks() - 1) vsIntro(homeT, awayT, isDerby ? T('DERBİ', 'DERBY') : S.week === activeWeeks() - 1 ? T('SEZONUN SON MAÇI', 'FINAL DAY') : T('ZİRVE MAÇI', 'TOP-OF-THE-TABLE CLASH'), ov, begin); else begin(); };
    prematch(intro);
  }

  /* ---------------- maç posteri: iki kulübün forma renkleri ekranın renk alanlarına dönüşür ---------------- */
  const inkOn = c => { const n = parseInt(String(c || '#888').replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16); return ((n >> 16 & 255) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? '#10160f' : '#ffffff'; };
  function matchKits(hT, aT) { const h = KIT(hT), away = cdist(h.c1, KIT(aT).c1) < 110; return { h, a: KIT(aT, away), away }; }
  function clubVars(el, hT, aT) { const { h, a } = matchKits(hT, aT); Object.entries({ '--h': h.c1, '--h2': h.c2 || '#fff', '--hi': inkOn(h.c1), '--a': a.c1, '--a2': a.c2 || '#fff', '--ai': inkOn(a.c1) }).forEach(([k, v]) => el.style.setProperty(k, v)); }
  const upTR = t => String(t || '').toLocaleUpperCase('tr-TR');
  // arkadan 3D oyuncu görüntüsü (yüklenemezse forma çizimi yerinde kalır)
  function heroArt(box, hT, aT, list, w, h, view) {
    if (!box || typeof Match3D === 'undefined' || !Match3D.supported || !Match3D.still) return;
    const { h: hk, a: ak } = matchKits(hT, aT), dk = k => typeof ClubID !== 'undefined' && ClubID.discKit ? ClubID.discKit(k) : 'duz', sd = (t, k) => ({ name: t.name, short: t.short || t.name, c1: k.c1, c2: k.c2, kit: dk(k) });
    Match3D.preload().then(() => { if (!box.isConnected) return; const c = Match3D.still({ home: sd(hT, hk), away: sd(aT, ak), gk: { h: '#f6d32d', a: '#35d07f' } }, Object.assign(list, { view }), w, h); c.className = 'pp-art'; c.setAttribute('aria-hidden', 'true'); box.textContent = ''; box.appendChild(c); }).catch(() => {});
  }
  const surn = n => { const p = String(n || '').split(' '); return p.length > 1 && p[p.length - 1].length > 2 ? p.slice(1).join(' ') : String(n || ''); };

  /* ---------------- maç önü VS ekranı ve maç sonu raporu ---------------- */
  function vsIntro(home, away, label, mountEl, done) {
    const el = document.createElement('div'); el.className = 'cr-vsi'; clubVars(el, home, away);
    const awayAlt = cdist(KIT(home).c1, KIT(away).c1) < 110;
    el.innerHTML = `<div class="cr-vsi-in"><p class="cr-vsi-tag">${esc(label)}</p><div class="cr-vsi-row"><div class="cr-vsi-t l">${jersey(home, { size: 150, num: 10 })}<b>${esc(upTR(home.name))}</b><small>${T('Ev sahibi', 'Home')}</small></div><span class="cr-vsi-vs">VS</span><div class="cr-vsi-t r">${jersey(away, { size: 150, num: 10, away: awayAlt })}<b>${esc(upTR(away.name))}</b><small>${T('Deplasman', 'Away')}</small></div></div><p class="cr-vsi-sub">${T('Hafta', 'Week')} ${S.week + 1} · ${S.year}/${String(S.year + 1).slice(2)}</p></div>`;
    (mountEl || document.body).appendChild(el);
    let fired = false; const go = () => { if (fired) return; fired = true; el.classList.add('out'); setTimeout(() => el.remove(), 320); done && done(); };
    el.onclick = go; setTimeout(go, 2600);
  }
  // baskı grafiği: dakika dakika hangi takımın üstün olduğu (ev sahibi yukarı, deplasman aşağı), goller ve kırmızı kartlar işaretli
  function momHTML(log, hT, aT) {
    const r = log.report, mom = r && r.mom; if (!mom || mom.length < 10) return '';
    const sg = log.home ? 1 : -1, W2 = 600, H2 = 120, mid = H2 / 2, bw = W2 / 90, hc = KIT(hT).c1 || '#59e13b', acol = matchKits(hT, aT).a.c1 || '#ff6b6e';
    const sm = mom.map((v, i) => (v + (mom[i - 1] ?? v) * .6 + (mom[i + 1] ?? v) * .6) / 2.2 * sg); // yumuşatılmış; ev sahibi bakış açısı
    const bars = sm.map((v, i) => { const h = Math.abs(v) * (mid - 8); return `<rect x="${(i * bw + .4).toFixed(1)}" y="${(v > 0 ? mid - h : mid).toFixed(1)}" width="${(bw - .8).toFixed(1)}" height="${Math.max(.5, h).toFixed(1)}" fill="${v > 0 ? hc : acol}"/>`; }).join('');
    const mark = (min, home, txt, cls) => { const x = clamp((Math.min(90, min) - .5) * bw, 6, W2 - 6); const y = home ? 8 : H2 - 8; return `<g class="${cls}"><line x1="${x}" x2="${x}" y1="${home ? 8 : mid}" y2="${home ? mid : H2 - 8}"/>${cls === 'g' ? `<circle cx="${x}" cy="${y}" r="5.5"/><path d="M${x - 2.4} ${y - 1}l2.4-1.8 2.4 1.8-.9 2.8h-3z"/>` : `<rect x="${x - 3.5}" y="${y - 5}" width="7" height="10" rx="1"/>`}</g>`; };
    const marks = (r.evs || []).map(e => mark(e.min, (e.t === 'me') === log.home, '⚽', 'g')).join('') + (r.reds || []).map(c => mark(c.min, (c.t === 'me') === log.home, '🟥', 'c')).join('');
    return `<div class="cr-mom2"><p class="eyebrow">📈 ${T('Baskı grafiği', 'Attack momentum')}</p><div class="cr-mom2-leg"><span style="--c:${hc}">${esc(teamName(log.res.h))}</span><span style="--c:${acol}">${esc(teamName(log.res.a))}</span></div>
      <svg class="cr-mom2-chart" viewBox="0 0 ${W2} ${H2 + 14}" role="img" aria-label="${T('Dakika dakika baskı grafiği', 'Minute-by-minute momentum chart')}"><rect x="0" y="0" width="${W2}" height="${H2}" rx="8" class="bg"/>${bars}<line x1="0" x2="${W2}" y1="${mid}" y2="${mid}" class="axis"/><line x1="${45 * bw}" x2="${45 * bw}" y1="4" y2="${H2 - 4}" class="ht"/>${marks}
      ${[0, 15, 30, 45, 60, 75, 90].map(m => `<text class="t" x="${clamp(m * bw, 8, W2 - 10)}" y="${H2 + 12}">${m}'</text>`).join('')}</svg>
      <ul class="cr-mom2-ev">${(r.evs || []).slice().sort((a, b) => a.min - b.min).map(e => `<li class="${(e.t === 'me') === log.home ? 'h' : 'a'}"><b>${e.min > 90 ? '90+' + (e.min - 90) : e.min}'</b> ⚽ ${esc(e.sc || '')}</li>`).join('')}</ul></div>`;
  }
  function reportHTML(log) {
    const r = log && log.report; if (!r) return '';
    const res = log.res, hN = teamName(res.h), aN = teamName(res.a), Hs = log.home ? r.me : r.op, As = log.home ? r.op : r.me, ph = log.home ? r.poss : 100 - r.poss;
    const hT = S.teams.find(t => t.id === res.h) || {}, aT = S.teams.find(t => t.id === res.a) || {};
    const row = (l, a, b, wa, wb) => { const sum = (wa + wb) || 1; return `<div class="cr-rep-row"><b>${a}</b><span>${l}</span><b>${b}</b><div class="cr-rep-bar"><i style="--w:${Math.round(wa / sum * 100)}%"></i><i style="--w:${Math.round(wb / sum * 100)}%"></i></div></div>`; };
    const plist = (arr, title, team) => `<div class="cr-rep-team"><h4>${jersey(team, { size: 22 })}${esc(title)}</h4>${arr.map(p => `<div class="cr-rep-pl ${r.mvp && r.mvp.name === p.name ? 'mvp' : ''}"><span class="pz">${PZ(p.pos)}</span><b>${esc(p.name)}${p.sub ? ` <small>${T('yedek', 'sub')}</small>` : ''}${p.pa != null ? `<small class="dk-pl">${[p.sv ? p.sv + ' ' + T('kurtarış', 'saves') : '', p.sh ? p.sh + ' ' + T('şut', 'shots') : '', p.kp ? p.kp + ' ' + T('kilit pas', 'key passes') : '', p.tk ? p.tk + ' ' + T('top kazanma', 'tackles') : '', '%' + p.pa + ' ' + T('pas', 'passing')].filter(Boolean).join(' · ')}</small>` : ''}</b><em>${ic('ball').repeat(Math.min(4, p.g || 0))}${ic('assist').repeat(Math.min(3, p.a || 0))}${p.yc ? ic('yc') : ''}${p.rc ? ic('rc') : ''}${r.mvp && r.mvp.name === p.name ? ic('star') : ''}</em><strong class="${p.r >= 7.5 ? 'hi' : p.r < 6 ? 'lo' : ''}">${p.r.toFixed(1)}</strong></div>`).join('')}</div>`;
    const mvpTeam = r.mvp ? (r.mvp.me ? me() : S.teams.find(t => t.id === log.opp) || {}) : null, mvpNum = r.mvp && r.mvp.me ? ((S.squad.find(p => p.name === r.mvp.name) || {}).num || '') : '';
    const cv = matchKits(hT, aT), vars = `--h:${cv.h.c1};--h2:${cv.h.c2 || '#fff'};--hi:${inkOn(cv.h.c1)};--a:${cv.a.c1};--a2:${cv.a.c2 || '#fff'};--ai:${inkOn(cv.a.c1)}`, mvpH = r.mvp && (r.mvp.me === !!log.home);
    return `<section class="cr-rep" style="${vars}" aria-label="${T('Maç sonu raporu', 'Post-match report')}">
      <header class="cr-rep-head"><p class="eyebrow">${ic('chart')} ${T('Maç Sonu Raporu', 'Post-Match Report')} · ${T('Hafta', 'Week')} ${log.week + 1}</p><h2><span>${jersey(hT, { size: 34 })}${esc(hN)}</span><b>${res.gh} – ${res.ga}</b><span>${esc(aN)}${jersey(aT, { size: 34, away: cv.away })}</span></h2></header>
      ${r.mvp ? `<div class="cr-rep-mvp ${mvpH ? 'h' : 'a'}"><span class="mvp-art" data-mvp="${esc(r.mvp.name)}" data-side="${mvpH ? 'h' : 'a'}" data-num="${mvpNum}">${jersey(mvpTeam, { size: 84, num: mvpNum, away: !mvpH && cv.away })}</span><div><small>${ic('star')} ${T('MAÇIN ADAMI', 'MAN OF THE MATCH')}</small><b>${esc(r.mvp.name)}</b><span>${r.mvp.g ? r.mvp.g + ' ' + T('gol', 'goal') + ' · ' : ''}${r.mvp.a ? r.mvp.a + ' ' + T('asist', 'assist') + ' · ' : ''}${T('Maç puanı', 'Rating')}</span></div><strong>${r.mvp.r.toFixed(1)}</strong></div>` : ''}
      <div class="cr-rep-stats">${row(T('Topla oynama', 'Possession'), '%' + ph, '%' + (100 - ph), ph, 100 - ph)}${row(T('Toplam şut', 'Shots'), Hs.shots, As.shots, Hs.shots, As.shots)}${row(T('İsabetli şut', 'On target'), Hs.on, As.on, Hs.on, As.on)}${row(T('xG (gol beklentisi)', 'xG (expected goals)'), Hs.xg.toFixed(2), As.xg.toFixed(2), Hs.xg, As.xg)}${row(T('Korner', 'Corners'), Hs.corners, As.corners, Hs.corners, As.corners)}${row(T('Faul', 'Fouls'), Hs.fouls, As.fouls, Hs.fouls, As.fouls)}${row(T('Pas isabeti', 'Pass accuracy'), '%' + Hs.pass, '%' + As.pass, Hs.pass, As.pass)}${row(T('Ofsayt', 'Offsides'), Hs.off, As.off, Hs.off, As.off)}</div>
      ${momHTML(log, hT, aT)}
      <div class="cr-rep-cols">${plist(log.home ? r.my : r.opp, hN, hT)}${plist(log.home ? r.opp : r.my, aN, aT)}</div></section>`;
  }
  // maç sonu basın toplantısı: verilen cevap oyuncu morali ve yönetim güvenini etkiler (maç başına bir kez)
  function pressHTML(log) {
    if (!log || log.pc || log.week !== S.week - 1) return '';
    const res = log.res, gf = log.home ? res.gh : res.ga, ga = log.home ? res.ga : res.gh, k = gf > ga ? 'w' : gf === ga ? 'd' : 'l';
    const q = { w: T('Harika bir galibiyet. Bu başarıyı neye bağlıyorsunuz?', 'A great win. What was the key?'), d: T('Beraberlik adil bir sonuç muydu?', 'Was the draw a fair result?'), l: T('Bu yenilginin sorumlusu kim?', 'Who is responsible for this defeat?') }[k];
    return `<section class="cr-press"><p class="eyebrow">🎤 ${T('Basın toplantısı', 'Press conference')}</p><p class="cr-press-q">“${q}”</p><div class="cr-press-a">
      <button type="button" data-pc="praise">👏 ${T('Oyuncularımı övüyorum', 'Praise the players')}<small>${T('Moral +', 'Morale +')}</small></button>
      <button type="button" data-pc="calm">🤝 ${T('Sakin ve dengeli', 'Calm and measured')}<small>${T('Yönetim +', 'Board +')}</small></button>
      <button type="button" data-pc="demand">🔥 ${T('Daha fazlasını istiyorum', 'I demand more')}<small>${k === 'l' ? T('Tepki riski', 'Backlash risk') : T('Disiplin', 'Discipline')}</small></button></div></section>`;
  }
  function pressAnswer(log, a) {
    if (!log || log.pc) return; log.pc = a; const res = log.res, gf = log.home ? res.gh : res.ga, ga = log.home ? res.ga : res.gh, lost = gf < ga, xi = (log.xi || []).map(P).filter(Boolean);
    if (a === 'praise') { xi.forEach(p => p.morale = clamp(p.morale + 3, 0, 100)); news(T('🎤 Oyuncularını kamuoyu önünde övdün; soyunma odası mutlu.', '🎤 You praised your players publicly; the dressing room is happy.')); }
    if (a === 'calm') { if (S.board) S.board.conf = clamp(S.board.conf + 1.5, 0, 100); news(T('🎤 Sakin açıklamaların yönetimden takdir topladı.', '🎤 Your measured words were welcomed by the board.')); }
    if (a === 'demand') { xi.forEach(p => p.morale = clamp(p.morale + (lost ? -2 : 1), 0, 100)); S.fam = clamp((S.fam || 55) + 2, 0, 100); news(lost ? T('🎤 Sert sözlerin bazı oyuncuları kırdı ama takım uyanık.', '🎤 Your harsh words stung some players, but the squad is alert.') : T('🎤 “Daha fazlası” mesajın takımı motive etti.', '🎤 Your demand for more fired the squad up.')); }
    save();
  }
  function openReport(log) { if (!UI || !log || !log.report) return; const md = UI.modal(reportHTML(log) + pressHTML(log) + `<div class="crm-row"><button type="button" class="crm-btn" data-crm-x>${T('Devam', 'Continue')} ▶</button></div>`, { cls: 'crm-report', label: T('Maç sonu raporu', 'Post-match report'), onClose: () => { if (log.pc) render(); } });
    md.el.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => { pressAnswer(log, b.dataset.pc); const sec = md.el.querySelector('.cr-press'); if (sec) sec.innerHTML = `<p class="eyebrow">🎤 ${T('Basın toplantısı', 'Press conference')}</p><p class="cr-press-done">✔ ${T('Açıklaman yayımlandı. Etkisi haber akışında.', 'Your statement is out. See the news feed for the impact.')}</p>`; }); }
  const scrollTop = () => { const h = host && host.querySelector('.cr-head, .cr'); if (h && h.scrollIntoView) h.scrollIntoView({ block: 'start' }); };

  /* ---------------- haftanın kapanışı ---------------- */
  // yönetim beklentisi: kadro gücünün ligdeki sırasına göre hedef, maç maç değişen güven
  function boardTarget() { const mine = rating(), n = S.teams.length, better = S.teams.filter(t => t.id !== me().id).map(oppAD).filter(a => (a.att + a.def) / 2 > mine).length; return clamp(better + 2, 1, n - 3); }
  function boardInit() { S.board = { conf: S.board && S.board.conf != null ? clamp(S.board.conf * .5 + 30, 35, 80) : 60, target: boardTarget(), season: S.season, last: 0 }; }
  function boardAfter(gf, ga, opp) {
    if (!S.board || S.board.season !== S.season) boardInit();
    const oa = oppAD(opp), mine = rating(), gap = ((oa.att + oa.def) / 2 - mine) / 4, won = gf > ga, draw = gf === ga;
    let d = won ? 2.5 + Math.max(0, gap) : draw ? clamp(gap, -1.5, 1.5) : -3 + Math.max(0, gap) * .8; if (won && gf - ga >= 3) d += 1; if (!won && !draw && ga - gf >= 3) d -= 2;
    const before = S.board.conf; S.board.conf = clamp(before + d, 0, 100); S.board.last = S.board.conf - before;
    if (before >= 30 && S.board.conf < 30) news(T('🏛️ Yönetim sabırsızlanıyor: sonuçlar beklentinin altında.', '🏛️ The board is growing impatient: results are below expectations.'), 'warn');
    if (before < 80 && S.board.conf >= 80) news(T('🏛️ Yönetim çalışmalarından çok memnun.', '🏛️ The board is delighted with your work.'));
  }
  const boardMood = c => c >= 75 ? [T('Çok memnun', 'Delighted'), 'good'] : c >= 55 ? [T('Memnun', 'Pleased'), 'good'] : c >= 35 ? [T('Kararsız', 'Uncertain'), 'mid'] : c >= 18 ? [T('Endişeli', 'Concerned'), 'bad'] : [T('Kritik', 'Critical'), 'bad'];
  function boardCard(rank) {
    if (!S.board || S.board.season !== S.season) boardInit();
    const b = S.board, [mood, cls] = boardMood(b.conf), onTrack = rank <= b.target;
    return `<article class="cr-card cr-board ${cls}"><p class="eyebrow">🏛️ ${T('Yönetim', 'The board')}</p>
      <div class="cr-board-row"><div class="cr-board-dial" style="--v:${Math.round(b.conf)}"><b>${Math.round(b.conf)}</b><small>${T('güven', 'trust')}</small></div>
      <div><b>${mood}</b>${b.last ? ` <small class="${b.last > 0 ? 'up' : 'down'}">${b.last > 0 ? '▲' : '▼'} ${Math.abs(b.last).toFixed(1)}</small>` : ''}<p class="muted sm" style="margin:4px 0 0">${T('Sezon hedefi', 'Season target')}: <b>${T(`İlk ${b.target}`, `Top ${b.target}`)}</b> · ${S.week ? `${T('Şu an', 'Now')}: <b class="${onTrack ? 'up' : 'down'}">${rank}.</b>` : T('Sezon başlamadı', 'Season not started')}</p></div></div></article>`;
  }
  function finishWeek(myRes, st) {
    S.squad.forEach(p => { delete p.day; });
    const w = S.week, fx = S.fix[w], results = [];
    fx.forEach(([h, a]) => { const r = (myRes && ((h === myRes.h && a === myRes.a))) ? myRes : quickMatch(h, a); record(r); results.push({ h: r.h, a: r.a, gh: r.gh, ga: r.ga }); });
    S.results[w] = results;
    const mr = results.find(r => r.h === me().id || r.a === me().id) || null, bye = !mr, home = !bye && mr.h === me().id, gf = bye ? 0 : home ? mr.gh : mr.ga, ga = bye ? 0 : home ? mr.ga : mr.gh, won = gf > ga, draw = bye || gf === ga;
    if (!bye) boardAfter(gf, ga, S.teams.find(t => t.id === (home ? mr.a : mr.h)) || {});
    const playedIds = bye ? new Set() : st ? st.played : new Set(S.xi);
    // kondisyon, moral, gelişim, sakatlık/ceza sayaçları
    S.squad.forEach(p => {
      const played = playedIds.has(p.id);
      if (p.inj > 0 && !(st && st.injured.includes(p.id))) p.inj--;
      if (!bye && p.sus > 0 && !(st && st.cards && st.cards[p.id] >= 2) && !played) p.sus--;
      if (p.yc >= 5) { p.yc = 0; p.sus = Math.max(p.sus, 1); news(T(`${p.name} 5. sarı kartı nedeniyle bir maç ceza aldı.`, `${p.name} is suspended for one match after a fifth booking.`), 'warn'); }
      p.cond = clamp(p.cond + (played ? 16.5 : 30) + S.fac.med * 1.5 - (played && p.age > 30 ? 2 : 0) + (S.training === 'dinlen' ? 10 : S.training === 'fizik' ? -6 : 0), 0, 100);
      p.morale = clamp(p.morale + (bye ? 0 : (won ? 4 : draw ? 1 : -3) + (played ? 1 : -1)) + (p.morale < 55 ? 1.5 : p.morale > 85 ? -1 : 0) + (S.training === 'dinlen' ? 2 : 0), 20, 99);
      // gelişim: maç oynayan gençler + bireysel gelişim odağı + fizik antrenmanı
      const gain = PL.weekly(PL.sync(p), { train: S.fac.train, played, inj: p.inj > 0, focus: S.focus.includes(p.id), lent: !!p.lent, coach: 1 + (S.fam - 55) / 300 });
      if (gain > 0) { const up = PL.grow(p, gain, S.training); if (up > 0) news(T(`📈 ${p.name} gelişti: reyting ${p.r}.`, `📈 ${p.name} has improved: rating ${p.r}.`), 'good'); }
    });
    // finans
    weekMoney({ home, won: won && !bye, bye }); academyWeek();
    if (S.ticketDisc > 0) S.ticketDisc--;
    if (!bye) S.pop = clamp(S.pop + (won ? .7 * clamp((105 - S.pop) / 45, .15, 1) : draw ? .1 * clamp((90 - S.pop) / 30, -1, 1) : -.5), 10, 100);
    // scout
    // scout: aynı anda birden çok bölge; yeni rapor eski rapordaki imzalanmamış oyuncuları silmez
    const absW = S.season * activeWeeks() + S.week;
    S.scouts = (S.scouts || []).filter(sc => { sc.left--; if (sc.left > 0) return true; const R = REG()[sc.region]; S.scouted = S.scouted.concat(Array.from({ length: 3 }, () => Object.assign(regen(sc.region), { from: sc.region, exp: absW + 9 }))); news(T(`🔭 ${R.n} raporu geldi: 3 genç yetenek bulundu.`, `🔭 The ${R.n} scouting report is in: 3 young talents found.`), 'good'); return false; });
    S.scouted = S.scouted.filter(p => { if (p.exp == null || p.exp > absW) return true; news(T(`🔭 ${p.name} için bekleme süresi doldu; başka bir kulüple anlaştı.`, `🔭 ${p.name} got tired of waiting and signed elsewhere.`), 'warn'); return false; });
    while (S.scouted.length > 12) { const gone = S.scouted.shift(); news(T(`🔭 Rapor listesi doldu: ${gone.name} listeden çıkarıldı.`, `🔭 Report list full: ${gone.name} dropped.`), 'warn'); }
    // taktik uyumu: aynı diziliş ve planla oynadıkça ve antrenmanla artar
    S.fam = clamp(famNow() + 2 + ({ hucum: 4, savunma: 4, top: 6, fizik: 0, dinlen: -2 }[S.training] || 0), 15, 100); S.famKey = famKey();
    S.focus = (S.focus || []).filter(id => { const p = P(id); if (!p) return false; if (p.age > 23 || p.r >= p.pot) { news(T(`🎯 ${p.name} bireysel gelişim programını tamamladı.`, `🎯 ${p.name} has completed his individual programme.`)); return false; } return true; });
    if (bye) news(T(`🛌 Hafta ${w + 1}: BAY haftası. Takım dinlendi.`, `🛌 Week ${w + 1}: bye week. The squad rested.`));
    else news(`${won ? '✅' : draw ? '➖' : '❌'} ${T('Hafta', 'Week')} ${w + 1}: ${teamName(mr.h)} ${mr.gh}–${mr.ga} ${teamName(mr.a)}`, won ? 'good' : draw ? '' : 'bad');
    simOtherLeaguesAndUEFA(w);
    S.week++;
    if (S.week >= activeWeeks()) seasonEnd(); else { worldWeek(); rollEvent(); }
    autoFixXI(); cleanBench(); save();
  }
  // tek sayılı ligde maçsız hafta: diğer maçlar oynanır, takım dinlenir
  function playBye() { if (!S || S.week >= activeWeeks() || myFixture(S.week)) return false; finishWeek(null, null); return true; }
  // yardımcı antrenör: hızlı simülasyonda çok yorgun oyuncuyu aynı mevkideki dinç yedekle değiştirir
  function rotate() {
    const F = shape();
    const taken = new Set(S.xi.filter(Boolean)); // aynı yedek iki mevkiye yazılmaz; kanat oyuncusu beke çekilmez
    S.xi = S.xi.map((id, i) => { const p = P(id), pos = F[i][0]; if (!p || p.cond >= 58) return id;
      const alt = S.squad.filter(q => avail(q) && !taken.has(q.id) && q.cond >= 80 && fit(q, pos) >= -3 && eff(q, pos) >= eff(p, pos) - 2).sort((a, b) => eff(b, pos) - eff(a, pos))[0];
      if (!alt) return id; taken.add(alt.id); news(T(`🔄 Yardımcı antrenör yorgun ${p.name} yerine ${alt.name} oynattı.`, `🔄 Your assistant rested the tired ${p.name} for ${alt.name}.`)); return alt.id; });
  }
  const teamName = id => clubName(id); // lig değişse de son maçtaki rakibin adı kaybolmaz
  function autoFixXI() { // sakat / cezalı oyuncuyu ilk 11'den çıkar, boşluğu en iyi uygun oyuncuyla doldur
    const F = shape();
    const seen = new Set(), keep = S.xi.map(id => { const p = P(id); if (!p || !avail(p) || seen.has(id)) return false; seen.add(id); return true; }); // aynı oyuncu iki mevkide olamaz
    S.xi = S.xi.map((id, i) => { const p = P(id); if (keep[i]) return id; const pos = F[i][0], cand = S.squad.filter(q => avail(q) && !seen.has(q.id)).sort((a, b) => eff(b, pos) - eff(a, pos))[0]; if (cand) seen.add(cand.id); if (p && !avail(p)) news(T(`${p.name} ${p.inj ? 'sakat' : 'cezalı'} olduğu için ilk 11'den çıkarıldı${cand ? ', yerine ' + cand.name : ''}.`, `${p.name} was removed from the XI (${p.inj ? 'injured' : 'suspended'})${cand ? ', replaced by ' + cand.name : ''}.`), 'warn'); return cand ? cand.id : null; });
  }
  /* Sezon sonucu (şampiyonlar, play-off maçları, bütün liglerin yükselme/düşmesi) bir kez hesaplanır ve kayda yazılır;
     sayfa yenilense de değişmez. forced: eski sürümde zaten ilan edilmiş hareket { id, to } */
  function resolveOutcome(forced) {
    const own = S.myLeague || 'TUR_SL', order = sorted().map(t => t.id), std = Object.fromEntries(Object.entries(S.otherLeagues || {}).map(([lg, l]) => [lg, l.slice().sort(LE.compare).map(r => r.id)]));
    if (CF.league(own).system === 'TUR') std[own] = order;
    const ad = id => id === me().id ? myAD(S.xi) : oppAD({ id });
    const rates = (h, a, neutral) => { const H = ad(h), A = ad(a), x = lambdas(H, A); if (!neutral) return x; const y = lambdas(A, H); return [(x[0] + y[1]) / 2, (x[1] + y[0]) / 2]; };
    const playKO = (h, a, neutral) => ME.play({ home: engTeam(h), away: engTeam(a), neutral, knockout: true, rng: RND }); // play-off maçları da aynı motorla oynanır
    const out = LE.resolveSeason('TUR', std, { rates, play: playKO, rng: RND, forced: forced && CF.league(own).system === 'TUR' ? forced : null });
    out.champions[own] = order[0]; out.season = S.season;
    return out;
  }
  /* ---- yaşayan dünya (doksan/simulation/universe-engine.js) ---- */
  const toRow = p => [p.name, p.pos, Math.round(p.r), p.age, Math.max(Math.round(p.r), Math.round(p.pot)), birthDate(p.name) && !p.youth ? 0 : 1];
  // kulübün başlangıç kadrosu: veri tabanı + kullanıcının daha önce sattıkları − aldıkları
  function squadRows(id) { const c = CLUB(id); if (!c) return []; const gone = new Set(S.removed); return c.players.filter(p => p[3] === 'FC27' && !gone.has(p[0])).map(p => toRow(mkPlayer(p[0], p[1], p[2]))).concat((S.added[id] || []).map(p => { const a = birthDate(p.name) ? currentAge(p.name) : p.age; return [p.name, p.pos, p.r, a || p.age || 25, Math.max(p.r, p.pot || p.r), birthDate(p.name) ? 0 : 1]; })); }
  const uniLeagues = () => european[S.myLeague] ? { [S.myLeague]: S.world.leagues[S.myLeague] } : Object.fromEntries(CF.system('TUR').map(lg => [lg, S.world.leagues[lg]]));
  let UE_ = {}; const UE = () => { const f = !!european[S.myLeague]; return UE_[f] || (UE_[f] = DK.universe.create({ rng: RND, foreign: f, tier: lg => CF.league(lg).tier, year: () => S.year, age: n => currentAge(n), me: () => me().id, reserved: () => S.squad.concat(S.academy || [], S.scouted || []).map(p => p.name) })); };
  function uniRanks() { const o = {}; sorted().forEach((t, i) => { o[t.id] = i + 1; }); if (!european[S.myLeague]) Object.values(S.otherLeagues).forEach(l => l.slice().sort(LE.compare).forEach((r, i) => { o[r.id] = i + 1; })); return o; }
  function startUniverse() { const mine = me().id, lgs = Object.fromEntries(Object.entries(uniLeagues()).map(([lg, ids]) => [lg, ids.filter(id => id !== mine)])); S.uni = UE().init(lgs, squadRows); S.uni.w = S.week >= Math.floor(activeWeeks() / 2) ? S.season : 0; }
  // yabancı ligde kariyer: uzaktaki Türk ligleri kadrosuz, yalnız güç sayısıyla ilerler
  function driftRemote() { S.drift = S.drift || {}; CF.system('TUR').forEach(lg => S.world.leagues[lg].forEach(id => { S.drift[id] = Math.round(((S.drift[id] || 0) * .8 + (RND() - .5) * 5) * 10) / 10; })); }
  const uniLine = e => DK.clubCard ? DK.clubCard.line(T, e, clubName, M, PZ) : '';
  const announce = (from, n) => S.uni.log.slice(0, from).filter(e => (e.lg === S.myLeague && e.k !== 'duzeldi') || (e.k === 'tr' && e.flg === S.myLeague)).slice(0, n).reverse().forEach(e => { const t = uniLine(e); if (t) news(t); });
  function worldWeek() {
    const n = activeWeeks(), lgs = uniLeagues(), marks = [.3, .5, .72].map(x => Math.floor(n * x)), had = S.uni.log[0]; let any = false;
    if (S.week === marks[1] && S.uni.w !== S.season) { S.uni.w = S.season; UE().winter(S.uni, lgs, S.week); refreshStrength(); any = true; }
    if (marks.includes(S.week)) { const ranks = uniRanks(); Object.entries(lgs).forEach(([lg, ids]) => UE().review(S.uni, lg, ids, ranks, S.week)); any = true; }
    if (any) announce(had ? S.uni.log.indexOf(had) : S.uni.log.length, 3);
  }
  const strOf = id => { const c = CLUB(id), a = c ? avg(clubXI(c).map(p => p.r)) : 60; return Math.round(a + ((S.drift || {})[id] || 0)); };
  const refreshStrength = () => Object.values(S.otherLeagues).forEach(l => l.forEach(r => { r.str = strOf(r.id); }));
  const clubName = id => id === me().id ? me().name : (CLUB(id) || S.teams.find(t => t.id === id) || { name: id }).name;
  function seasonEnd() {
    if (S.pending && S.pending.kind === 'season' || (S.history[0] && S.history[0].season === S.season)) return false; // aynı sezon iki kez kapanmaz
    const own = S.myLeague || 'TUR_SL', tab2 = sorted(), n = tab2.length, rank = tab2.findIndex(t => t.id === me().id) + 1, champ = rank === 1, outcome = resolveOutcome();
    const mv = outcome.moves.find(m => m.id === me().id) || null, low = CF.league(own).relegate ? CF.zone(own, rank, n) === 'relegation' : rank > n - 3;
    ecoInit(); const prize = FN.prize(ecoCtx(), rank, n, champ), title = champ && S.sponsor ? S.sponsor.title : 0;
    if (S.board) { const hit = rank <= S.board.target; S.board.conf = clamp(S.board.conf + (hit ? 15 + (S.board.target - rank) * 2 : -12 - (rank - S.board.target) * 2), 0, 100); news(hit ? T(`🏛️ Yönetim hedefi (ilk ${S.board.target}) tutturduğun için seni tebrik etti.`, `🏛️ The board congratulates you on hitting the target (top ${S.board.target}).`) : T(`🏛️ Yönetim hedefin (ilk ${S.board.target}) kaçırılmasından rahatsız.`, `🏛️ The board is unhappy that the target (top ${S.board.target}) was missed.`), hit ? '' : 'warn'); }
    book('in', 'odul', prize); book('in', 'sponsor', title); closeBooks(); S.pop = clamp(S.pop + (champ ? 15 : rank <= 4 ? 6 : low ? -8 : 0), 10, 100);
    const top = S.squad.slice().sort((a, b) => b.sg - a.sg)[0];
    S.history.unshift({ season: S.season, year: S.year, rank, pts: S.table[me().id].pts, champ, top: top ? top.name + ' (' + top.sg + ')' : '-' , prize: Math.round((prize + title) * 10) / 10,
      league: own, teams: n, nextLeague: mv ? mv.to : own, move: mv ? mv.type : '', via: mv ? mv.via : '', champion: clubName(outcome.champions[own]) });
    S.pending = { kind: 'season', season: S.season, rank, champ, prize, top: top ? top.name : '-', topg: top ? top.sg : 0, nextLeague: mv ? mv.to : own, movementType: mv ? mv.type : '', via: mv ? mv.via : '', outcome };
    outcome.playoffs.forEach(po => po.matches.filter(m => m.h === me().id || m.a === me().id).forEach(m => news(`🎟️ Play-off · ${poScore(m)}`, m.w === me().id ? 'good' : 'bad')));
    news(champ ? T(`🏆 ŞAMPİYON! ${me().name} ${S.season}. sezonda ligi kazandı!`, `🏆 CHAMPIONS! ${me().name} win the league in season ${S.season}!`) : T(`Sezon ${rank}. sırada tamamlandı. Ödül: ${M(prize)}`, `Season finished in ${rank}th place. Prize money: ${M(prize)}`), champ ? 'big' : '');
    return true;
  }
  const poScore = m => `${clubName(m.h)} ${m.gh}–${m.ga} ${clubName(m.a)}${m.pens ? ` (${T('pen.', 'pens')} ${m.pens[0]}–${m.pens[1]})` : m.et ? ` (${T('uz.', 'aet')})` : ''}`;
  function newSeason() {
    const pend = S && S.pending;
    if (!pend || pend.kind !== 'season') return false;                                  // kapanmamış sezon atlanamaz
    if (pend.season != null && pend.season !== S.season) { S.pending = null; save(); return false; } // işlenmiş sezon yinelenmez
    SM().backup(S, 'season', T(`${S.season}. sezon sonu`, `End of season ${S.season}`)).catch(() => {});
    const outcome = pend.outcome || resolveOutcome({ id: me().id, to: pend.nextLeague || S.myLeague }); // eski kayıt: ilan edilen lig korunur
    const gone = []; delete S.leagueFix;
    // kiralık oyuncular sezon sonunda kulüplerine döner
    S.squad.filter(p => p.loan).forEach(p => { S.squad = S.squad.filter(x => x !== p); S.xi = S.xi.map(id => id === p.id ? null : id); S.removed = S.removed.filter(n => n !== p.name); const back = S.uni.squads[p.loan]; if (back) back.push(toRow(p)); news(T(`↩ ${p.name} kiralık süresi bitti, ${teamName(p.loan)} kulübüne döndü.`, `↩ ${p.name}'s loan has ended; he returns to ${teamName(p.loan)}.`)); });
    S.lg = {}; S.cold = {};
    S.squad.forEach(p => {
      p.hist = (p.hist || []).concat([[S.year, p.r]]).slice(-8);
      p.wear = Math.round((p.wear || 0) * 6) / 10;
      if (p.lent) { news(T(`↩ ${p.name} gelişim kiralamasından döndü (${p.r}).`, `↩ ${p.name} is back from his development loan (${p.r}).`)); p.lent = null; }
      p.age++;
      PL.season(PL.sync(p), RND); // zirve yaşını geçenlerde gerileme
      p.cond = 100; p.inj = 0; p.sus = 0; p.yc = 0; p.sg = 0; p.sa = 0; p.apps = 0; p.prog = 0; p.morale = clamp(p.morale + 5, 30, 90);
      if (p.age >= 37 || (p.age >= 35 && chance(.4))) gone.push(p);
    });
    gone.forEach(p => { S.squad = S.squad.filter(x => x !== p); news(T(`👋 ${p.name} futbolu bıraktı.`, `👋 ${p.name} has retired.`)); });
    const uBefore = uniLeagues(), ranks = uniRanks();
    applyOutcome(outcome, pend.rank);
    Object.values(uniLeagues()).flat().forEach(id => { if (id !== me().id) UE().ensure(S.uni, id, homeLeague(id) || S.myLeague, squadRows(id)); });
    UE().advance(S.uni, uBefore, ranks, uniLeagues());
    if (european[S.myLeague]) driftRemote();
    S.season++; S.year++; syncSavedAges(); S.week = 0; setupSeason();
    ecoInit(); S.eco.k = FN.relax(S.eco.k); sellTickets(); S.sponsor = null; S.offers = sponsorOffers(); S.pending = null;
    // altyapı: yaş sınırını aşan gençler A takıma çıkar ya da ayrılır; sonra seçmelerle yeni sınıf gelir
    S.academy = (S.academy || []).filter(p => { p.age++; if (p.age < 19) return true; if (S.squad.length < MAXSQ && p.r >= 58) { delete p.acad; p.youth = true; S.squad.push(p); news(T(`🌱 Yaş sınırı: ${p.name} A takıma yükseldi.`, `🌱 Age limit: ${p.name} moves up to the first team.`), 'good'); } else news(T(`👋 ${p.name} altyapıdan ayrıldı.`, `👋 ${p.name} has left the academy.`)); return false; });
    const intake = Math.min(ACAD_MAX - S.academy.length, 3 + (S.fac.train >= 3 ? 1 : 0));
    for (let i = 0; i < intake; i++) S.academy.push(prospect(15 + rnd(2)));
    if (intake > 0) news(T(`🌱 Altyapı seçmeleri: ${intake} yeni genç akademiye katıldı. Kulüp & Tesis sekmesinden incele.`, `🌱 Academy trials: ${intake} new prospects joined. See the Club tab.`), 'good');
    autoFixXI(); if (S.xi.filter(Boolean).length < 11) autoXI(); assignNums(); S.benchManual = false; cleanBench();
    { const k = S.uni.log.findIndex(e => e.y !== S.year - 1 || e.w); announce(k < 0 ? S.uni.log.length : k, 5); }
    news(T(`📅 ${S.season}. sezon başladı (${S.year}/${S.year + 1}). Sponsor tekliflerini incele!`, `📅 Season ${S.season} begins (${S.year}/${S.year + 1}). Review the sponsor offers!`), 'big');
    save();
    return true;
  }

  /* ---------------- karar kartları ---------------- */
  const EVENTS = [
    { id: 'zam', ok: () => S.squad.some(p => p.r >= 74), mk: () => { const p = S.squad.slice().sort((a, b) => b.r - a.r)[rnd(3)]; return { pid: p.id, t: T(`💰 ${p.name} maaşına zam istiyor`, `💰 ${p.name} wants a pay rise`), d: T(`Yıldız oyuncun menajeri masada. Zam kabul edilmezse oyuncu satış listesine girmek istiyor.`, `Your star's agent is at the table. If you refuse, he wants to be transfer-listed.`), ch: [[T(`Kabul et (−${M(wage(p) * 30)})`, `Accept (−${M(wage(p) * 30)})`), 'zamok'], [T('Reddet', 'Refuse'), 'zamno']] }; } },
    { id: 'teklif', ok: () => S.squad.length > MINSQ + 2, mk: () => { const p = S.squad.slice().sort((a, b) => b.r - a.r)[1 + rnd(5)]; const cid = UE().buyer(S.uni, uniLeagues(), toRow(p), value(p) * 1.3) || pick(S.teams.filter(t => !t.me)).id, c = { id: cid, name: clubName(cid) }; return { pid: p.id, club: c.id, price: Math.round(value(p) * 1.3 * 10) / 10, t: T(`📩 ${c.name}, ${p.name} için teklif yaptı`, `📩 ${c.name} have bid for ${p.name}`), d: T(`Teklif: ${M(value(p) * 1.3)} (piyasa değeri ${M(value(p))}).`, `Offer: ${M(value(p) * 1.3)} (market value ${M(value(p))}).`), ch: [[T('Sat', 'Sell'), 'bidok'], [T('Satılık değil', 'Not for sale'), 'bidno']] }; } },
    { id: 'taraftar', ok: () => true, mk: () => ({ t: T('📣 Taraftarlar bilet fiyatlarına tepkili', '📣 Fans are unhappy with ticket prices'), d: T('Taraftar grupları indirim istiyor; aksi halde maçları boykot edeceklerini söylüyorlar.', 'Supporter groups want cheaper tickets or they threaten a boycott.'), ch: [[T('5 hafta %20 indirim', '20% off for 5 weeks'), 'fanok'], [T('Fiyatlar aynı kalsın', 'Keep prices'), 'fanno']] }) },
    { id: 'genc', ok: () => S.squad.some(p => p.age <= 21), mk: () => { const p = S.squad.filter(x => x.age <= 21).sort((a, b) => b.pot - a.pot)[0]; return { pid: p.id, t: T(`🌱 ${p.name} forma şansı istiyor`, `🌱 ${p.name} wants a chance`), d: T('Genç oyuncu antrenmanlarda parlıyor ve ilk 11 şansı bekliyor.', 'The youngster is shining in training and wants a start.'), ch: [[T('İlk 11e al', 'Start him'), 'gencok'], [T('Sabırlı olmasını söyle', 'Tell him to be patient'), 'gencno']] }; } },
    { id: 'kavga', ok: () => S.squad.length > 5, mk: () => { const [a, b] = S.squad.slice().sort(() => RND() - .5); return { pids: [a.id, b.id], t: T('🥊 Soyunma odasında gerginlik', '🥊 Dressing-room row'), d: T(`${a.name} ile ${b.name} antrenmanda kavga etti.`, `${a.name} and ${b.name} clashed in training.`), ch: [[T('İkisine de para cezası', 'Fine them both'), 'kavgaceza'], [T('Barıştır', 'Make peace'), 'kavgabaris']] }; } },
    { id: 'yatirimci', ok: () => S.pop >= 30, mk: () => ({ t: T('🤝 Yerel iş insanından destek teklifi', '🤝 A local businessman offers support'), d: T('3 M€ destek vermek istiyor; karşılığında yönetimde söz hakkı ve maç günü bilet zammı istiyor.', 'He offers €3M in exchange for a say on the board and a matchday price rise.'), ch: [[T('Kabul et (+3 M€)', 'Accept (+€3M)'), 'yatok'], [T('Reddet', 'Decline'), 'yatno']] }) },
    { id: 'saglik', ok: () => S.squad.filter(p => p.inj > 0).length >= 2, mk: () => ({ t: T('🏥 Sakatlık krizi', '🏥 Injury crisis'), d: T('Sağlık ekibi yoğun bir rehabilitasyon programı öneriyor (0,6 M€).', 'The medical team proposes an intensive rehab programme (€0.6M).'), ch: [[T('Onayla', 'Approve'), 'saglikok'], [T('Gerek yok', 'No need'), 'saglikno']] }) },
    { id: 'basin', ok: () => S.week > 3, mk: () => ({ t: T('🎤 Basın toplantısı', '🎤 Press conference'), d: T('Gazeteciler sezon hedefini soruyor.', 'Journalists ask about your target for the season.'), ch: [[T('“Şampiyon olacağız!”', '“We will win the league!”'), 'basin1'], [T('“Adım adım ilerliyoruz.”', '“One game at a time.”'), 'basin2']] }) }
  ];
  function rollEvent() { if (S.pending || !chance(.24)) return; const pool = EVENTS.filter(e => e.ok()); if (!pool.length) return; const e = pick(pool); S.pending = Object.assign({ kind: 'event', id: e.id }, e.mk()); }
  function resolve(act) {
    const e = S.pending, p = e.pid && P(e.pid); let msg = '';
    if (act === 'zamok' && p) { S.budget -= wage(p) * 30; p.morale = clamp(p.morale + 15, 0, 99); msg = T(`${p.name} ile anlaşıldı, moral yükseldi.`, `Deal agreed with ${p.name}; morale is up.`); }
    if (act === 'zamno' && p) { p.morale = clamp(p.morale - 20, 0, 99); p.listed = true; msg = T(`${p.name} mutsuz ve satış listesine girmek istiyor.`, `${p.name} is unhappy and wants to leave.`); }
    if (act === 'bidok' && p) { sell(p, e.price, e.club); msg = T(`${p.name} ${M(e.price)} karşılığında satıldı.`, `${p.name} sold for ${M(e.price)}.`); }
    if (act === 'bidno' && p) { p.morale = clamp(p.morale - 8, 0, 99); msg = T('Teklif reddedildi.', 'Bid rejected.'); }
    if (act === 'fanok') { S.ticketDisc = 5; S.pop = clamp(S.pop + 5, 0, 100); msg = T('Taraftarlar memnun, popülarite arttı.', 'The fans are happy; popularity rises.'); }
    if (act === 'fanno') { S.pop = clamp(S.pop - 4, 0, 100); msg = T('Tribünlerde tepki var, popülarite düştü.', 'Protests in the stands; popularity falls.'); }
    if (act === 'gencok' && p) { p.morale = clamp(p.morale + 15, 0, 99); p.r = Math.min(p.pot, p.r + 1); const F = shape(); let i = F.findIndex(([pos]) => pos === p.pos); if (i < 0) i = F.findIndex(([pos]) => ZONE[pos] === ZONE[p.pos]); if (i >= 0 && !S.xi.includes(p.id)) S.xi[i] = p.id; msg = T(`${p.name} ilk 11'de! Motivasyonu tavan.`, `${p.name} starts! His motivation is sky-high.`); }
    if (act === 'gencno' && p) { p.morale = clamp(p.morale - 10, 0, 99); msg = T('Genç oyuncu hayal kırıklığına uğradı.', 'The youngster is disappointed.'); }
    if (act === 'kavgaceza') { e.pids.forEach(id => { const q = P(id); if (q) q.morale = clamp(q.morale - 6, 0, 99); }); S.squad.forEach(q => q.morale = clamp(q.morale + 1, 0, 99)); msg = T('Disiplin sağlandı.', 'Discipline restored.'); }
    if (act === 'kavgabaris') { e.pids.forEach(id => { const q = P(id); if (q) q.morale = clamp(q.morale + 3, 0, 99); }); msg = T('Oyuncular barıştı.', 'The players made up.'); }
    if (act === 'yatok') { S.budget += 3; S.pop = clamp(S.pop - 3, 0, 100); msg = T('3 M€ kasaya girdi.', '€3M added to the budget.'); }
    if (act === 'yatno') { S.pop = clamp(S.pop + 1, 0, 100); msg = T('Taraftarlar kararını alkışladı.', 'The fans applaud your decision.'); }
    if (act === 'saglikok') { S.budget -= .6; S.squad.forEach(q => { if (q.inj > 0) q.inj = Math.max(0, q.inj - 1); }); msg = T('Sakatlık süreleri kısaldı.', 'Injury lay-offs shortened.'); }
    if (act === 'saglikno') msg = T('Program onaylanmadı.', 'Programme rejected.');
    if (act === 'basin1') { const r = sorted().findIndex(t => t.me) + 1; S.squad.forEach(q => q.morale = clamp(q.morale + 4, 0, 99)); S.pop = clamp(S.pop + (r <= 3 ? 4 : -2), 0, 100); msg = T('İddialı açıklama manşetlerde!', 'Bold claim makes the headlines!'); }
    if (act === 'basin2') msg = T('Sakin ve dengeli bir açıklama yaptın.', 'You kept it calm and measured.');
    if (e.kind === 'event') news(e.t + ' — ' + msg);
    S.pending = null; autoFixXI(); save(); render();
  }

  /* ---------------- transfer ---------------- */
  function market() {
    const list = [];
    S.teams.filter(t => !t.me).forEach(t => { const c = CLUB(t.id); (S.uni.squads[t.id] || []).forEach(q => { const obj = { name: q[0], pos: q[1], r: q[2], age: q[3], pot: q[4], youth: !!q[5] }; list.push({ name: q[0], pos: q[1], r: q[2], club: t.id, cname: (c && c.short) || t.name, obj, age: q[3], pot: q[4], price: Math.round(value(obj) * (S.uni.clubs[t.id].debt ? .9 : 1.15) * 10) / 10 }); }); });
    return list;
  }
  function buy(x, deal) {
    deal = deal || { fee: x.price, wage: null, loan: false };
    if (S.squad.length >= MAXSQ) { toast(T(`Kadro dolu (en çok ${MAXSQ})`, `Squad full (max ${MAXSQ})`)); return null; }
    if (embargo()) { toast(T('Borç sınırı aşıldı: önce borcu azalt', 'Debt limit exceeded: reduce the debt first')); return null; }
    const ag = deal.loan ? 0 : FN.agent(deal.fee), pl = deal.inst ? FN.instalment(deal.fee) : null, now = pl ? pl.now : deal.fee;
    if (S.budget < now + ag) { toast(T('Bütçe yetersiz', 'Not enough budget')); return null; }
    if(S.watchList) S.watchList=S.watchList.filter(k=>k!==targetKey(x));
    book('out', 'transfer', now); book('out', 'menajer', ag); if (pl) S.dues.push({ n: x.name, w: pl.w, left: pl.left });
    const p = mkPlayer(x.name, x.pos, x.r, Object.assign({ morale: 75 }, x.obj ? { age: x.obj.age, pot: x.obj.pot } : {}, x.obj && x.obj.youth ? { youth: true } : {}));
    syncAge(p);
    if (deal.wage != null) p.wage = deal.wage;
    if (deal.loan) { p.loan = x.club; p.loanOrig = true; }
    const sq = S.uni.squads[x.club], at = sq ? sq.findIndex(q => q[0] === x.name && q[1] === x.pos) : -1; if (at >= 0) sq.splice(at, 1);
    if (S.uni.clubs[x.club]) S.uni.clubs[x.club].b = Math.round((S.uni.clubs[x.club].b + deal.fee) * 10) / 10;
    if (!S.removed.includes(x.name)) S.removed.push(x.name);
    S.squad.push(p); assignNums(); cleanBench();
    news(deal.loan ? T(`✍️ ${p.name} sezon sonuna kadar kiralandı (${M(deal.fee)}).`, `✍️ ${p.name} joins on loan until the end of the season (${M(deal.fee)}).`) : T(`✍️ ${p.name} ${M(deal.fee)} bedelle kadroya katıldı.`, `✍️ ${p.name} joins for ${M(deal.fee)}.`), 'good'); save();
    return p;
  }
  const KW = w => Math.round(w * 1000).toLocaleString(T('tr-TR', 'en-GB')) + T(' bin €/hf', 'k €/wk');
  // Gerçekçi pazarlık: bonservis + maaş teklifi ya da kiralama. Kulüp ve oyuncu ayrı ayrı ikna edilir.
  function openDeal(x) {
    if (!UI) return;
    const absW = S.season * activeWeeks() + S.week;
    if (S.cold[x.name] === absW) return UI.alert(T('Görüşmeler kesildi', 'Talks have broken down'), T(`${x.cname} bu hafta ${x.name} için yeniden masaya oturmuyor. Gelecek hafta tekrar dene.`, `${x.cname} will not reopen talks for ${x.name} this week. Try again next week.`), 'x');
    const tmp = mkPlayer(x.name, x.pos, x.r, x.obj ? { age: x.obj.age, pot: x.obj.pot } : null), val = value(tmp), ask = x.price, w0 = baseWage(tmp), r1 = v => Math.round(v * 10) / 10;
    const seed = hash(x.name + '|' + S.season + '|' + S.week), thr = r1(ask * (.9 + (seed % 19) / 100)); // kulübün kabul eşiği: istenen bedelin %90–108'i
    const wAsk = w0 * (1 + clamp((x.r - rating()) / 40, -.12, .35)) * (S.pop < 40 ? 1.08 : 1);
    const club = CLUB(x.club), clubAvg = club ? avg(clubXI(club).map(p => p.r)) : 70, loanFee = Math.max(.1, r1(val * .12)), loanOk = x.age <= 23 || x.r <= clubAvg - 1, minFee = r1(ask * .6), maxFee = r1(ask * 1.4);
    if (embargo()) return UI.alert(T('Transfer yasağı', 'Transfer embargo'), T(`Kulübün borcu ${M(debtNow())}, sınır ${M(FN.limit(ecoCtx()))}. Oyuncu satarak ya da borcu ödeyerek sınırın altına in.`, `The club owes ${M(debtNow())}; the limit is ${M(FN.limit(ecoCtx()))}. Sell players or repay to get below it.`), 'cash');
    let inst = false; const upfront = () => mode === 'loan' ? loanFee : r1((inst ? fee * .5 : fee) + FN.agent(fee));
    if (S.budget < Math.min(minFee * .55, loanFee)) return UI.alert(T('Bütçe Yetersiz', 'Insufficient Budget'), T(`${x.name} için en düşük bonservis teklifi ${M(minFee)}, kiralama bedeli ${M(loanFee)}. Kasada ${M(S.budget)} var.`, `The lowest bid for ${x.name} is ${M(minFee)} and a loan costs ${M(loanFee)}. You have ${M(S.budget)}.`), 'cash');
    if (S.squad.length >= MAXSQ) return UI.alert(T('Kadro dolu', 'Squad full'), T(`Kadroda en çok ${MAXSQ} oyuncu olabilir. Önce bir oyuncu sat.`, `You can have at most ${MAXSQ} players. Sell someone first.`));
    let mode = 'buy', fee = clamp(r1(Math.min(ask, S.budget / 1.05)), minFee, maxFee), wg = w0, round = 0, msg = S.budget < ask ? [T(`Bütçe Yetersiz: istenen bedel ${M(ask)}, kasada ${M(S.budget)}. Daha düşük teklif ya da kiralama deneyebilirsin.`, `Insufficient budget: asking price ${M(ask)}, you have ${M(S.budget)}. Try a lower bid or a loan.`), 'bad'] : null, counter = null;
    const md = UI.modal('', { cls: 'crm-deal', label: T('Transfer görüşmesi', 'Transfer negotiation') });
    const draw = () => {
      const cost = upfront();
      md.set(`<div class="cr-deal-head">${jersey(me(), { size: 76, num: '?' })}<div><p class="eyebrow">${T('Transfer görüşmesi', 'Transfer negotiation')} · ${esc(x.cname)}</p><h3>${esc(x.name)}</h3><p class="crm-note">${PZ(x.pos)} · ${x.age} ${T('yaş', 'yrs')} · OVR <b>${x.r}</b> · POT <b>${x.pot}</b> · ${T('Piyasa değeri', 'Value')} <b>${M(val)}</b></p></div></div>
        ${(() => { const n = Math.max(1, shape().filter(([q]) => q === x.pos).length), mine = S.squad.filter(p => p.pos === x.pos && !p.loan && !p.lent).sort((a, b) => b.r - a.r), cut = mine[n - 1];
          if (!cut) return `<p class="cr-deal-cmp up">⬆ ${T(`Dizilişte ${n} ${PZ(x.pos)} yeri var, kadronda ${mine.length} oyuncu: doğrudan ilk 11 adayı.`, `Your shape uses ${n} ${PZ(x.pos)}, you have ${mine.length}: a straight starter.`)}</p>`;
          const d = x.r - cut.r, old = mine.find(p => p.age >= 31 && p.r >= x.r - 3), heir = old && x.age <= 26 ? ' · ' + T(`${old.name} (${old.age}) için uzun vadeli halef`, `long-term heir to ${old.name} (${old.age})`) : '';
          return `<p class="cr-deal-cmp ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '⬆' : d < 0 ? '⬇' : '＝'} ${n > 1 ? T(`İlk 11'deki en zayıf ${PZ(x.pos)}`, `Weakest starting ${PZ(x.pos)}`) : T(`Kadrondaki en iyi ${PZ(x.pos)}`, `Your best ${PZ(x.pos)}`)}: <b>${esc(cut.name)}</b> (${cut.r}) · ${d > 0 ? T(`+${d} güç: ilk 11'e girer`, `+${d}: walks into the XI`) : d < 0 ? (x.pot > cut.r ? T(`şimdilik yedek, potansiyeli ${x.pot}`, `a backup for now, potential ${x.pot}`) : T('yedek seviyesi', 'backup level')) : T('eşit seviye, rotasyon', 'same level, rotation')}${heir}</p>`; })()}
        <div class="cr-deal-modes" role="tablist"><button type="button" data-mode="buy" class="${mode === 'buy' ? 'on' : ''}">${ic('pen')} ${T('Bonservis teklifi', 'Transfer bid')}</button><button type="button" data-mode="loan" class="${mode === 'loan' ? 'on' : ''}">${ic('loan')} ${T('Kiralama (sezon sonuna kadar)', 'Loan (to end of season)')}</button></div>
        ${mode === 'buy' ? `<label class="cr-deal-f"><span>${T('Bonservis teklifin', 'Your bid')} <small>${T('istenen', 'asking')}: ${M(ask)}</small></span><input type="range" data-fee min="${minFee}" max="${maxFee}" step="0.1" value="${fee}"><output>${M(fee)}</output></label>`
          : `<div class="cr-deal-f"><span>${T('Kiralama bedeli', 'Loan fee')} <small>${T('sabit', 'fixed')}</small></span><output>${M(loanFee)}</output></div>`}
        <label class="cr-deal-f"><span>${T('Haftalık maaş teklifin', 'Weekly wage offer')} <small>${T('beklenti yaklaşık', 'expects about')}: ${KW(w0)}</small></span><input type="range" data-wage min="${(w0 * .7).toFixed(4)}" max="${(w0 * 1.9).toFixed(4)}" step="${(w0 / 40).toFixed(5)}" value="${wg}"><output>${KW(wg)}</output></label>
        ${mode === 'buy' ? `<label class="dk-inst"><input type="checkbox" data-inst ${inst ? 'checked' : ''}><span><b>${T('Taksitli öde', 'Pay in instalments')}</b><small>${T('Yarısı şimdi, kalanı 34 haftada (+%6)', 'Half now, the rest over 34 weeks (+6%)')}</small></span></label>` : ''}
        <div class="cr-deal-sum"><span>${T(mode === 'loan' ? 'İlk ödeme' : 'İlk ödeme (%5 menajer dahil)', mode === 'loan' ? 'Upfront' : 'Upfront (incl. 5% agent)')} <b>${M(cost)}</b></span><span>${T('Sezonluk maaş', 'Season wages')} <b>${M(wg * activeWeeks())}</b></span><span class="${cost > S.budget ? 'bad' : ''}">${T('Kalan bütçe', 'Budget left')} <b>${M(S.budget - cost)}</b></span></div>
        ${msg ? `<p class="cr-deal-msg ${msg[1] || ''}">${esc(msg[0])}</p>` : `<p class="cr-deal-msg">${T('Teklifini ayarla ve gönder. Kulüp bedeli, oyuncu maaşı değerlendirir.', 'Set your offer and submit. The club judges the fee, the player the wage.')}</p>`}
        <div class="crm-row"><button type="button" class="crm-btn ghost" data-crm-x>${T('Vazgeç', 'Walk away')}</button>${counter ? `<button type="button" class="crm-btn alt" data-counter>${T('Karşı teklifi kabul et', 'Accept counter-offer')} · ${M(counter)}</button>` : ''}<button type="button" class="crm-btn" data-send>${T('Teklifi gönder', 'Submit offer')}</button></div>`);
      const q = s => md.el.querySelector(s);
      md.el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; counter = null; msg = null; draw(); });
      const live = () => { const c2 = upfront(), outs = md.el.querySelectorAll('.cr-deal-f output'), sum = md.el.querySelectorAll('.cr-deal-sum b'); if (mode === 'buy') outs[0].textContent = M(fee); outs[outs.length - 1].textContent = KW(wg); sum[0].textContent = M(c2); sum[1].textContent = M(wg * activeWeeks()); sum[2].textContent = M(S.budget - c2); sum[2].parentNode.className = c2 > S.budget ? 'bad' : ''; };
      if (q('[data-inst]')) q('[data-inst]').onchange = e => { inst = e.target.checked; msg = null; draw(); };
      if (q('[data-fee]')) q('[data-fee]').oninput = e => { fee = r1(+e.target.value); counter = null; live(); };
      q('[data-wage]').oninput = e => { wg = +e.target.value; live(); };
      if (q('[data-counter]')) q('[data-counter]').onclick = () => { fee = counter; counter = null; submit(true); };
      q('[data-send]').onclick = () => submit(false);
    };
    const submit = agreedFee => {
      const cost = upfront();
      if (cost > S.budget) { msg = [T(`Bütçe Yetersiz: bu teklif ${M(cost)}, kasada ${M(S.budget)} var.`, `Insufficient budget: this offer costs ${M(cost)}, you have ${M(S.budget)}.`), 'bad']; return draw(); }
      round++;
      if (mode === 'loan' && !loanOk) { msg = [T(`${x.cname} ilk 11 oyuncusunu kiralık vermeye sıcak bakmıyor. Bonservis teklifi yap.`, `${x.cname} will not loan out a key player. Make a transfer bid instead.`), 'bad']; return draw(); }
      if (mode === 'buy' && !agreedFee && fee < thr) {
        if (round >= 3) { S.cold[x.name] = absW; save(); md.close(); return UI.alert(T('Görüşmeler kesildi', 'Talks have broken down'), T(`${x.cname} tekliflerini ciddiye almadı ve masadan kalktı.`, `${x.cname} did not take your bids seriously and walked away.`), 'x'); }
        if (fee >= thr * .85) { counter = r1(Math.max(thr, fee * 1.04)); msg = [T(`${x.cname}: “Teklif yetersiz. ${M(counter)} olursa anlaşırız.”`, `${x.cname}: “Not enough. We would accept ${M(counter)}.”`), 'warn']; }
        else msg = [T(`${x.cname} teklifi reddetti: bedel çok düşük. (${3 - round} deneme hakkın kaldı)`, `${x.cname} reject the bid as far too low. (${3 - round} attempts left)`), 'bad'];
        return draw();
      }
      if (wg < wAsk * .97) { msg = [T(`Kulüple anlaşıldı ama ${x.name} haftalık en az ${KW(wAsk)} istiyor.`, `Fee agreed, but ${x.name} wants at least ${KW(wAsk)}.`), 'warn']; if (mode === 'buy') counter = null; return draw(); }
      const p = buy(x, { fee: mode === 'loan' ? loanFee : fee, wage: wg, loan: mode === 'loan', inst: mode === 'buy' && inst }); if (!p) return;
      md.close(); render(); welcome(p, mode === 'loan');
    };
    draw();
  }
  // "İmza / Hoş Geldin" kartı: oyuncu takım formasıyla kısa bir animasyonla sunulur
  function welcome(p, loan) {
    if (!UI) return;
    const md = UI.modal(`<div class="cr-sign"><p class="cr-sign-tag">${loan ? T('KİRALIK TRANSFER', 'LOAN SIGNING') : T('İMZA ATILDI', 'DEAL SIGNED')}</p><div class="cr-sign-kit">${jersey(me(), { size: 190, num: p.num })}</div><h3>${T('Hoş geldin', 'Welcome')},<br><b>${esc(p.name)}</b></h3><p class="crm-note">${PZ(p.pos)} · OVR ${p.r} · POT ${p.pot} · ${esc(me().name)}</p><svg class="cr-sign-ink" viewBox="0 0 220 40" aria-hidden="true"><path d="M6 28c14-22 22-22 26-6s8 12 16-4 12-10 16 4 10 8 18-6 14-8 20 4 12 6 22-6 16-4 22 6 14 4 24-8 16-2 22 6"/></svg><div class="crm-row"><button type="button" class="crm-btn" data-crm-x>${T('Harika!', 'Great!')}</button></div></div>`, { cls: 'crm-sign', label: T('Hoş geldin', 'Welcome') });
    setTimeout(() => md.close(), 4200);
  }
  function sell(p, price, club) {
    if (S.squad.length <= MINSQ) return toast(T(`Kadroda en az ${MINSQ} oyuncu olmalı`, `You need at least ${MINSQ} players`));
    if (p.loan) return toast(T('Kiralık oyuncu satılamaz', 'A loan player cannot be sold'));
    price = price || Math.round(value(p) * .9 * 10) / 10; club = club || UE().buyer(S.uni, uniLeagues(), toRow(p), price) || pick(S.teams.filter(t => !t.me)).id;
    book('in', 'satis', price); S.squad = S.squad.filter(q => q !== p); S.xi = S.xi.map(id => id === p.id ? null : id); S.bench = (S.bench || []).filter(id => id !== p.id); S.focus = (S.focus || []).filter(id => id !== p.id);
    if (S.uni.squads[club]) { S.uni.squads[club].push(toRow(p)); S.uni.clubs[club].b = Math.round((S.uni.clubs[club].b - price) * 10) / 10; }
    news(T(`💸 ${p.name} ${clubName(club)} kulübüne ${M(price)} bedelle satıldı.`, `💸 ${p.name} sold to ${clubName(club)} for ${M(price)}.`)); autoFixXI(); save();
  }
  const toast = m => { const d = document.createElement('div'); d.className = 'cr-toast'; d.textContent = m; (document.fullscreenElement || document.webkitFullscreenElement || document.querySelector('#draft-section.football-fullscreen-fallback, #career-section.football-fullscreen-fallback') || document.body).appendChild(d); setTimeout(() => d.remove(), 2600); };

  /* ---------------- ekranlar ---------------- */
  const logoOf = (t, px) => t.identity && typeof ClubID !== 'undefined' && ClubID.get() ? ClubID.logo(ClubID.get(), px) : `<span class="cr-crest" style="--a:${t.c1};--b:${t.c2 || '#fff'};width:${px}px;height:${px}px">${esc((t.short || t.name).slice(0, 3))}</span>`;
  const condBar = p => `<i class="cr-cond ${p.cond < 60 ? 'low' : p.cond < 80 ? 'mid' : ''}"><b style="width:${p.cond}%"></b></i>`;
  const badge = p => (p.lent ? `<span class="cr-b" title="${T('Gelişim kiralığında', 'Out on loan')}">🔁</span>` : '') + (p.inj ? `<span class="cr-b inj" title="${T('Sakat', 'Injured')}">🚑 ${p.inj}h</span>` : '') + (p.sus ? `<span class="cr-b sus" title="${T('Cezalı', 'Suspended')}">🟥 ${p.sus}</span>` : '') + (p.yc >= 4 ? `<span class="cr-b">🟨${p.yc}</span>` : '') + (p.listed ? `<span class="cr-b">💼</span>` : '') + (p.loan ? `<span class="cr-b" title="${T('Kiralık', 'On loan')}">${T('KİR', 'LOAN')}</span>` : '') + (S.focus && S.focus.includes(p.id) ? `<span class="cr-b pot" title="${T('Bireysel gelişim odağı', 'Individual focus')}">🎯</span>` : '') + (p.age <= 21 && p.pot - p.r >= 8 ? `<span class="cr-b pot">⭐ ${p.pot}</span>` : '') + (typeof Traits !== 'undefined' ? traitsOf(p).map(t => `<span class="cr-b tr" title="${esc(Traits.LABEL()[t])}">${Traits.ICON[t]}</span>`).join('') : '');

  /* Manager's desk: recommendations derived from live squad data, never cached in saves. */
  function managerDesk() {
    const active = S.xi.map(P).filter(Boolean);
    const tired = active.filter(p => p.cond < 70);
    const unavailable = active.filter(p => !avail(p));
    const avgCondition = active.length ? Math.round(avg(active.map(p => p.cond))) : 0;
    const avgMorale = S.squad.length ? Math.round(avg(S.squad.map(p => p.morale))) : 0;
    const wages = S.squad.reduce((a, p) => a + wage(p), 0);
    const readiness = Math.round(clamp((active.length / 11) * 55 + avgCondition * .3 + avgMorale * .15 - unavailable.length * 8, 0, 100));
    const suggestions = [];
    if (active.length < 11 || unavailable.length) suggestions.push({ icon: '🧩', title: T('İlk 11 kontrolü', 'Check starting XI'), desc: T(`${11 - active.length} boş yer · ${unavailable.length} cezalı/sakat oyuncu`, `${11 - active.length} empty slots · ${unavailable.length} unavailable players`), tab: 'squad' });
    if (tired.length) suggestions.push({ icon: '🩺', title: T('Rotasyon gerekli', 'Rotation recommended'), desc: T(`${tired.length} oyuncu %70 kondisyonun altında`, `${tired.length} starters below 70% fitness`), tab: 'squad' });
    if (S.squad.length < 20 && S.budget > 1) suggestions.push({ icon: '🔎', title: T('Kadro derinliği', 'Squad depth'), desc: T('Yedek alternatifleri için transfer pazarını incele', 'Explore transfer options for squad depth'), tab: 'transfer' });
    if (S.budget < wages * 12) suggestions.push({ icon: '💼', title: T('Finansal planlama', 'Financial planning'), desc: T('Bütçe 12 haftalık maaşın altında', 'Budget covers fewer than 12 weeks of wages'), tab: 'club' });
    if (!suggestions.length) suggestions.push({ icon: '✨', title: T('Maça hazırsın', 'Ready for kick-off'), desc: T('Kadron dengeli görünüyor; taktiklerini gözden geçir', 'Your squad looks balanced; review your tactics'), tab: 'squad' });
    const fmt = n => Number.isFinite(n) ? n : 0;
    return `<section class="cr-command" aria-label="${T('Menajer kontrol merkezi', 'Manager command centre')}">
      <div class="cr-command-heading"><div><p class="cr-command-kicker">MANAGER HQ / ${T('HAFTA', 'WEEK')} ${Math.min(S.week + 1, activeWeeks())}</p><h2>${T('Maç haftası brifingi', 'Matchweek briefing')}</h2><p>${T('Kararların sahaya yansır. Önce takımının durumunu kontrol et.', 'Your decisions shape results. Start with your squad readiness.')}</p></div><div class="cr-readiness" role="img" aria-label="${T('Hazırlık puanı', 'Readiness score')} ${readiness}/100" style="--readiness:${readiness}%"><strong>${readiness}</strong><small>${T('HAZIRLIK', 'READINESS')}</small></div></div>
      <div class="cr-command-metrics">
        <div><span>⚡ ${T('Kondisyon', 'Fitness')}</span><strong>${fmt(avgCondition)}<small>%</small></strong><div class="cr-meter"><i style="width:${fmt(avgCondition)}%"></i></div></div>
        <div><span>🤝 ${T('Moral', 'Morale')}</span><strong>${fmt(avgMorale)}<small>%</small></strong><div class="cr-meter"><i style="width:${fmt(avgMorale)}%"></i></div></div>
        <div><span>🧠 ${T('Taktik', 'Tactics')}</span><strong>${esc(shapeName())}</strong><small>${esc(PLANS()[S.style] || PLANS().dengeli)}</small></div>
        <div><span>💶 ${T('Maaş / hafta', 'Weekly wages')}</span><strong>${M(wages)}</strong><small>${T('Kalan bütçe', 'Available budget')}: ${M(S.budget)}</small></div>
      </div>
      <div class="cr-command-advice"><h3>${T('Teknik ekibin önerileri', 'Backroom staff advice')}</h3><div class="cr-advice-grid">${suggestions.slice(0, 3).map(a => `<button class="cr-advice" data-tab="${a.tab}"><span class="cr-advice-icon">${a.icon}</span><span><b>${a.title}</b><small>${a.desc}</small></span><span aria-hidden="true">↗</span></button>`).join('')}</div></div>
    </section>`;
  }
  function startScreen() {
    let ds = null; try { ds = JSON.parse(localStorage.getItem('draft_state')); } catch (e) {}
    const dn = ds ? Object.values(ds.picks || {}).filter(Boolean).length : 0;
    host.innerHTML = `<section id="career-section" class="cr cr-start">
      <header class="dk-cover"><div class="dk-art"></div><div class="dk-label">BABA. / ${T('FUTBOL MENAJERLİĞİ','FOOTBALL MANAGEMENT')}</div>
<h1 aria-label="DOKSAN">${DK.logo.svg()}</h1><p>${T('90 dakika. Bir ömürlük kariyer.', '90 minutes. A lifetime in football.')}</p></header>
      ${recoveryHTML()}${slotList.length || !recovery ? `<section class="dk-saves-strip"><p class="eyebrow">${T('KAYITLI KARİYERLER','SAVED CAREERS')}</p><div class="dk-slots">${slotList.slice(0, 4).map(x => `<button data-slot-open="${esc(x.sid)}"><b>${esc(x.name)}</b><small>${esc(LG_LABEL()[x.league] || '')} · ${T('Sezon','Season')} ${x.season} · ${T('Hafta','Week')} ${Math.min(x.week + 1, x.weeks)}</small></button>`).join('')}<button data-a="saves" class="alt"><b>💾 ${T('Kayıtlar', 'Saves')}</b><small>${T('yedekler, içe aktarma','backups, import')}</small></button></div></section>` : ''}
      <section class="cr-league-setup"><p class="eyebrow">FM CLASSIC · ${T('LİG SEÇİMİ','LEAGUE SELECT')}</p><h2>${T('Kariyerine nerede başlayacaksın?','Where will your career begin?')}</h2><div class="cr-league-list">${[['tr','🇹🇷',T('Türkiye','Türkiye')],...Object.entries(EURO_LEAGUES).map(([k,v])=>[k,v.flag,v.name])].map(([k,flag,name])=>`<button class="cr-league-pick ${setupLeague===k?'on':''}" data-league="${k}" aria-pressed="${setupLeague===k}"><span>${flag}</span><strong>${name}</strong><small>${k==='tr'?T('4 lig','4 leagues'):EURO_LEAGUES[k].clubs.length+' '+T('takım','clubs')}</small></button>`).join('')}</div><p class="cr-data-note">${T('Avrupa kulüpleri örnek simülasyon evrenidir; kadrolar kurgusaldır, resmi EA FC 27 verisi değildir.','European clubs are an illustrative simulation universe; squads are fictional, not official EA FC 27 data.')}</p></section>
      <div class="cr-choices">
        <article class="cr-choice"><span class="cr-ico">🏗️</span><h2>${T('Yeni Kariyer Başlat', 'Start a New Career')}</h2><p>${T('Kendi kulübünü kur: başlangıç kadrosu (23 oyuncu) ve 25 M€ bütçe. Ligin en zayıf takımının yerini alırsın.', 'Found your own club: a 23-man starting squad and a €25M budget. You replace the league’s weakest side.')}</p>
          <details class="cr-idwrap"><summary>🛡️ ${T('Kulüp kimliğini ayarla (isim, renk, forma, şehir, logo)', 'Set up your club identity (name, colours, kit, city, crest)')}</summary><div class="cr-idhost"></div></details>
          <button class="pill big" data-s="new">${T('Kulübümü kur', 'Found my club')} →</button></article>
        <article class="cr-choice"><span class="cr-ico">🏟️</span><h2>${T('Mevcut Kulübü Çalıştır', 'Manage an Existing Club')}</h2><p>${T('Seçtiğin ligden bir kulüp belirle. Transfer bütçen kulübüne bağlı.', 'Choose a club from the selected league. Your transfer budget depends on the club.')}</p>
          <select class="cr-clubsel" aria-label="${T('Kulüp seç', 'Choose a club')}">
            ${european[setupLeague] ? careerClubs().map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('') : `            <optgroup label="Süper Lig">${clubs().filter(c => (c.league || 'TUR_SL') === 'TUR_SL').map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</optgroup>
            <optgroup label="TFF 1. Lig">${clubs().filter(c => c.league === 'TUR_1L').map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</optgroup>
            <optgroup label="TFF 2. Lig Beyaz Grup">${clubs().filter(c => c.league === 'TUR_2L_BEYAZ').map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</optgroup>
            <optgroup label="TFF 2. Lig Kırmızı Grup">${clubs().filter(c => c.league === 'TUR_2L_KIRMIZI').map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</optgroup>`}
          </select><div class="cr-kitprev" aria-live="polite"></div><button class="pill big" data-s="club">${T('Göreve başla', 'Take the job')} →</button></article>
        <article class="cr-choice ${dn ? '' : 'off'}"><span class="cr-ico">📥</span><h2>${T('Son Draft Kadromu Aktar', 'Import My Last Draft Squad')}</h2><p>${dn ? T(`Draft’ta kurduğun ${dn} kişilik kadro kariyerine taşınır; eksikler altyapıdan tamamlanır. Bütçe 12 M€.`, `Your ${dn}-player Draft squad moves into the career; gaps are filled from the academy. Budget €12M.`) : T('Önce Draft modunda bir kadro kur.', 'Build a squad in Draft mode first.')}</p>
          ${dn ? `<button class="pill big" data-s="draft">${T('Kadromu aktar', 'Import squad')} →</button>` : `<a class="pill big ghost" href="#draft">${T('Draft Moduna git', 'Go to Draft mode')} →</a>`}</article>
      </div></section>`;
    const idh = host.querySelector('.cr-idhost'); if (idh && typeof ClubID !== 'undefined') ClubID.editor(idh);
    // takım seçiminde kulübün 1. ve 2. (deplasman) forması gerçek tasarımıyla gösterilir
    host.querySelectorAll('[data-league]').forEach(b=>b.onclick=()=>{setupLeague=b.dataset.league;startScreen();});
    const sel = host.querySelector('.cr-clubsel'), prev = host.querySelector('.cr-kitprev');
    const showKits = () => { const c = CLUB(sel.value); if (c && prev) prev.innerHTML = `<figure>${jersey(c, { size: 96, num: 10, title: c.name + ' — ' + T('iç saha forması', 'home kit') })}<figcaption>${T('1. forma', 'Home')}</figcaption></figure><figure>${jersey(c, { size: 96, num: 10, away: true, title: c.name + ' — ' + T('deplasman forması', 'away kit') })}<figcaption>${T('2. forma', 'Away')}</figcaption></figure><p><b>${esc(c.name)}</b><span>${c.players.filter(p => p[3] === 'FC27').length} ${T('oyuncu', 'players')}</span></p>`; };
    if (sel) { sel.onchange = showKits; showKits(); }
    host.querySelectorAll('.cr-start .cr-ico, .cr-start summary').forEach(el => { el.innerHTML = ICZ(el.innerHTML); });
    host.querySelectorAll('[data-a="saves"]').forEach(b => b.onclick = () => DK.savePanel.open(panelCtx()));
    host.querySelectorAll('[data-slot-open]').forEach(b => b.onclick = () => openSlot(b.dataset.slotOpen));
    host.querySelectorAll('[data-rec]').forEach(b => b.onclick = () => { if (b.dataset.rec === 'use' && recovery && recovery.found) { const f = recovery.found.state; recovery = null; adopt(f); if (S) save(); render(); } else if (recovery) DK.savePanel.download('doksan-okunamayan-kayit.txt', recovery.raw); });
    host.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { if (recovery && !recovery.safe) return toast(T('Okunamayan kayıt henüz güvene alınamadı; önce onu indir.', 'The unreadable save is not backed up yet; download it first.')); recovery = null; const k = b.dataset.s; if (k === 'club') create('club', host.querySelector('.cr-clubsel').value); else create(k === 'draft' ? 'draft' : 'new'); tab = 'center'; render(); window.scrollTo(0, 0); });
  }

  function render(flip) {
    if (!host) return;
    if (!S) return startScreen();
    // FLIP: diziliş değişince formalar yeni koordinatlarına yumuşakça kayar
    const before = flip ? new Map([...host.querySelectorAll('.cr-slot[data-pid]')].filter(el => el.dataset.pid).map(el => [el.dataset.pid, el.getBoundingClientRect()])) : null;
    const m = me(), rank = sorted().findIndex(t => t.me) + 1, tabs = [['center', '🏠 ' + T('Kulüp Merkezi', 'Club Centre')], ['squad', '📋 ' + T('Kadro & Taktik', 'Squad & Tactics')], ['transfer', '💱 ' + T('Transfer Pazarı', 'Transfer Market')], ['league', '🏆 ' + T('Lig & Fikstür', 'League & Fixtures')], ['club', '🏛️ ' + T('Kulüp & Tesis', 'Club & Facilities')]];
    if (m.identity && typeof ClubID !== 'undefined' && ClubID.get()) { const c = ClubID.get(); Object.assign(m, { name: c.name || m.name, short: c.short || ClubID.autoShort(c.name) || m.short, c1: c.c1, c2: c.c2, kit: c.kit }); }
    const body = tab === 'squad' ? squadTab() : tab === 'transfer' ? transferTab() : tab === 'league' ? leagueTab() : tab === 'club' ? clubTab() : centerTab();
    host.innerHTML = ICZ(`<section id="career-section" class="cr">
      <header class="cr-head">${logoOf(m, 58)}<div class="cr-id"><p class="eyebrow dk-mark"><span class="dk-sr">DOKSAN</span>${DK.logo.svg()}${esc(LG_LABEL()[S.myLeague]||'')} · ${T('Sezon', 'Season')} ${S.season} (${S.year}/${String(S.year + 1).slice(2)})</p><h1>${esc(m.name)}</h1></div>
        <div class="cr-head-kits" aria-label="${T('Formalar', 'Kits')}"><figure>${jersey(m, { size: 58, title: T('1. forma (iç saha)', 'Home kit') })}<figcaption>${T('1. forma', 'Home')}</figcaption></figure><figure>${jersey(m, { size: 58, away: true, title: T('2. forma (deplasman)', 'Away kit') })}<figcaption>${T('2. forma', 'Away')}</figcaption></figure></div>
        <div class="cr-kpis"><span class="chip">💰 <b>${M(S.budget)}</b></span><span class="chip">📅 ${T('Hafta', 'Week')} <b>${Math.min(S.week + 1, activeWeeks())}/${activeWeeks()}</b></span><span class="chip">🏆 <b>${rank}.</b></span><span class="chip">⭐ <b>${rating()}</b></span></div></header>
      <nav class="cr-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${tab === k}" class="cr-nav-tile ${tab === k ? 'on' : ''}" data-tab="${k}"><span class="cr-nav-icon" aria-hidden="true">${l.split(' ')[0]}</span><span class="cr-nav-text">${l.slice(l.indexOf(' ') + 1)}</span></button>`).join('')}</nav>
      <div class="cr-body${shownTab === tab ? ' still' : ''}">${body}</div></section>`); shownTab = tab;
    bind();
    const focus = host.querySelector('[data-dk-focus]');
    if (focus) focus.onclick=()=>{const el=host.querySelector('.cr-grid2 .cr-card.big, .cr-card.next');if(el){el.tabIndex=-1;el.focus({preventScroll:true});el.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}};

    if (before && before.size && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      host.querySelectorAll('.cr-slot[data-pid]').forEach(el => { const o = before.get(el.dataset.pid); if (!o) { el.classList.add('pop'); return; } const n = el.getBoundingClientRect(), dx = o.left - n.left, dy = o.top - n.top; if (Math.abs(dx) + Math.abs(dy) < 2) return;
        el.style.transition = 'none'; el.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; el.getBoundingClientRect(); el.style.transition = 'transform .6s cubic-bezier(.22,1,.36,1)'; el.style.transform = ''; el.addEventListener('transitionend', () => { el.style.transition = ''; }, { once: true }); });
    }
  }

  // rakip analizi: güç karşılaştırması, kilit oyuncu, olasılıklar ve önerilen yaklaşım
  function outcomeP(l1, l2) { const pf = (l, k) => { let f = 1; for (let i = 2; i <= k; i++) f *= i; return Math.exp(-l) * Math.pow(l, k) / f; }; let w = 0, d = 0; for (let a = 0; a < 9; a++) for (let b = 0; b < 9; b++) { const p = pf(l1, a) * pf(l2, b); if (a > b) w += p; else if (a === b) d += p; } return [w, d, Math.max(0, 1 - w - d)]; }
  function scoutCard(fx, mAD, opAD) {
    if (!fx || !opAD) return '';
    const c = CLUB(fx.opp.id), xi = c ? clubXI(c) : [], star = xi.filter(p => p.pos !== 'KL').sort((a, b) => b.r - a.r)[0];
    const [lh, la] = fx.home ? lambdas(mAD, opAD) : lambdas(opAD, mAD), r0 = outcomeP(lh, la), [w, d, l] = fx.home ? r0 : [r0[2], r0[1], r0[0]];
    const bar = (k, a, b) => { const pa = Math.round(clamp(50 + (a - b) * 3.5, 8, 92)); return `<div class="cr-sc-bar"><b>${Math.round(a)}</b><div><i style="width:${pa}%"></i></div><b>${Math.round(b)}</b><small>${k}</small></div>`; };
    const threat = opAD.att - mAD.def, weak = mAD.att - opAD.def, tips = [];
    if (threat > 3) tips.push(T('Rakip hücumu güçlü: hattı derin tut, presi düşür.', 'Their attack is dangerous: sit deeper, drop the press.'));
    if (weak > 3) tips.push(T('Savunmaları zayıf: tempoyu artır, yüksek pres yap.', 'Their defence is weak: raise the tempo and press high.'));
    if (threat <= 3 && weak <= 3) tips.push(T('Dengeli maç: plan uyumunu yüksek tut, detaylar kazandırır.', 'An even game: keep your plan coherent, details will decide it.'));
    if (opAD.att + opAD.def > mAD.att + mAD.def + 6) tips.push(T('Favori onlar: kontra planı ve derin hat iyi bir seçenek.', 'They are favourites: a counter plan with a deep line is a good option.'));
    const rp = S.uni.clubs[fx.opp.id] && xi.length ? DK.match.plan(S.uni.clubs[fx.opp.id].ph, avg(xi.map(p => p.r)) - rating()) : null, D = TI(), rpT = rp ? ['press', 'line', 'width', 'tempo'].filter(k => rp[k] !== TI_DEF[k]).map(k => `${D[k][0]}: ${D[k][1][rp[k]][0]}`).join(' · ') || T('Dengeli talimatlar', 'Balanced instructions') : '';
    const pc = v => Math.round(v * 100) + '%';
    return `<div class="cr-opp"><p class="eyebrow" style="margin:0 0 6px">🔍 ${T('Rakip analizi', 'Opposition report')}</p>
      ${bar(T('Hücum gücü', 'Attack'), mAD.att, opAD.att)}${bar(T('Savunma gücü', 'Defence'), mAD.def, opAD.def)}
      <div class="cr-sc-odds" role="img" aria-label="${T('Tahmin', 'Prediction')}: ${pc(w)} / ${pc(d)} / ${pc(l)}"><span style="flex:${w}" class="w">${T('G', 'W')} ${pc(w)}</span><span style="flex:${d}" class="d">${T('B', 'D')} ${pc(d)}</span><span style="flex:${l}" class="l">${T('M', 'L')} ${pc(l)}</span></div>
      ${rpT ? `<p class="cr-sc-star">🧠 ${T('Beklenen plan', 'Expected plan')}: ${rpT}</p>` : ''}${S.uni.clubs[fx.opp.id] ? (u => `<p class="cr-sc-star">🧥 ${esc(u.co.n)} · ${DK.clubCard.labels(T).ph[u.ph]} <button type="button" class="dk-clubbtn" data-club="${esc(fx.opp.id)}">${T('Kulübü incele', 'View club')}</button></p>`)(S.uni.clubs[fx.opp.id]) : ''}
      ${star ? `<p class="cr-sc-star">⭐ ${T('Kilit oyuncu', 'Key man')}: <b>${esc(star.name)}</b> <small>${PZ(star.pos)} · ${star.r}</small></p>` : ''}
      <ul class="cr-sc-tips">${tips.map(t => `<li>💡 ${t}</li>`).join('')}</ul></div>`;
  }
  function centerTab() {
    const fx = myFixture(S.week), pend = S.pending, currentStandings = sorted(), myIndex = currentStandings.findIndex(t => t.id === me().id), rank = myIndex >= 0 ? myIndex + 1 : currentStandings.findIndex(t => t.me) + 1;
    const alerts = []; const F = shape();
    S.xi.forEach((id, i) => { const p = P(id); if (!p) alerts.push(T(`${PZ(F[i][0])} mevkisi boş`, `${PZ(F[i][0])} slot is empty`)); else if (p.cond < 65) alerts.push(T(`${p.name} yorgun (%${Math.round(p.cond)}) — sakatlık riski yüksek`, `${p.name} is tired (${Math.round(p.cond)}%) — high injury risk`)); });
    let card = '';
    if (pend && pend.kind === 'season') card = `<article class="cr-card big ${pend.champ ? 'gold' : ''}"><p class="eyebrow">${T('Sezon sonu', 'End of season')}</p><h2>${pend.champ ? '🏆 ' + T('ŞAMPİYON!', 'CHAMPIONS!') : T(`${pend.rank}. sıra`, `Finished ${pend.rank}th`)}</h2><p>${T(`Ödül: ${M(pend.prize)} · Gol kralımız: ${esc(pend.top)} (${pend.topg})`, `Prize: ${M(pend.prize)} · Top scorer: ${esc(pend.top)} (${pend.topg})`)}</p><p class="muted">${T('Yeni sezonda gençler gelişir, 32 yaş üstü oyuncular düşüşe geçer, altyapıdan 2 oyuncu gelir.', 'Next season the youngsters improve, over-32s decline, and 2 academy players join.')}</p>${pend.nextLeague && pend.nextLeague !== (S.myLeague || 'TUR_SL') ? `<p class="cr-league-move" role="status">${pend.movementType === 'relegation' ? '📉 ' + T('Küme düştün:', 'Relegated to:') : '🎉 ' + (pend.via === 'playoff' ? T('Play-off ile yükseldin:', 'Promoted via the play-offs to:') : T('Yükseldin:', 'Promoted to:'))} <b>${esc(LG_LABEL()[pend.nextLeague] || pend.nextLeague)}</b></p>` : ''}${outcomeHTML(pend.outcome)}<button class="pill big" data-a="newseason">${T('Yeni sezona başla', 'Start the new season')} →</button></article>`;
    else if (!S.sponsor && S.offers) card = `<article class="cr-card big"><p class="eyebrow">${T('Sezon başı', 'Pre-season')} · ${T('Sponsorluk', 'Sponsorship')}</p><h2>${T('Forma sponsorunu seç', 'Pick your shirt sponsor')}</h2><div class="cr-offers">${S.offers.map((o, i) => `<button data-sp="${i}"><b>${esc(o.name)}</b><span>${T('Peşin', 'Upfront')}: <strong>${M(o.up)}</strong></span><span>${T('Galibiyet primi', 'Win bonus')}: ${o.win ? M(o.win) : '—'}</span><span>${T('Şampiyonluk primi', 'Title bonus')}: ${o.title ? M(o.title) : '—'}</span><small>${esc(o.desc)}</small></button>`).join('')}</div></article>`;
    else if (pend && pend.kind === 'event') card = `<article class="cr-card big event"><p class="eyebrow">${T('Karar zamanı', 'Decision time')}</p><h2>${esc(pend.t)}</h2><p>${esc(pend.d)}</p><div class="cr-row">${pend.ch.map(([l, a]) => `<button class="pill ${a.endsWith('ok') || a === 'basin1' || a === 'kavgaceza' ? '' : 'ghost'}" data-ev="${a}">${esc(l)}</button>`).join('')}</div></article>`;
    else if (!fx && S.week < activeWeeks()) card = `<article class="cr-card big"><p class="eyebrow">${T('Hafta', 'Week')} ${S.week + 1}</p><h2>${T('BAY haftası', 'Bye week')}</h2><p>${T('Bu hafta maçın yok. Diğer maçlar oynanır, takımın dinlenir.', 'No match this week. The other games go ahead while your squad rests.')}</p><button class="pill big" data-a="bye">${T('Haftayı geç', 'Continue')} →</button></article>`;
    if (S.leagueFix && S.week === 0 && !(pend && pend.kind === 'season')) card = `<article class="cr-card big"><p class="eyebrow">${T('Kayıt düzeltmesi', 'Save correction')}</p><h2>${T('Bu sezon iki lig birden yükselmişsin', 'You were promoted twice this season')}</h2><p>${T('Eski sürümdeki bir hata yüzünden kulübün şampiyonluktan sonra bir lig fazla çıktı. Doğru ligin', 'A bug in the old version moved your club up one league too many. Your correct league is')}: <b>${esc(LG_LABEL()[S.leagueFix.to])}</b>.</p><div class="cr-row wrap"><button class="pill" data-a="fixyes">${T('Doğru lige geç', 'Move to the correct league')}</button><button class="pill ghost" data-a="fixno">${T('Bu ligde kal', 'Stay in this league')}</button></div></article>` + card;
    const opAD = fx ? oppAD(fx.opp) : null, mAD = myAD(S.xi);
    const last = S.matchLog;
    const clubColor = /^#[0-9a-fA-F]{3,8}$/.test(me().c1 || '') ? me().c1 : '#59e13b';
    const featured = S.squad.filter(p => Number.isFinite(p.r)).slice().sort((a,b) => b.r - a.r).slice(0,3);
    const myForm = (S.table[me().id] && Array.isArray(S.table[me().id].form)) ? S.table[me().id].form.slice(-5) : [];
    const starters = S.xi.map(P).filter(Boolean);
    const readiness = starters.length ? Math.round(avg(starters.map(p=>p.cond))) : 0;
    const row = S.table[me().id];
    const upcoming = [0,1,2].map(offset=>myFixture(S.week+offset)).filter(f=>f && f.opp);
    const showcase = `<section class="cr-team-spotlight dk-stage" style="--team-accent:${clubColor}">
      <div class="cr-spotlight-copy">
        <div class="dk-label">${fx ? T('HAFTA','WEEK')+' '+(S.week+1)+' / '+(fx.home?T('İÇ SAHA','HOME'):T('DEPLASMAN','AWAY')) : S.week < activeWeeks() ? T('BAY HAFTASI','BYE WEEK') : T('SEZON SONU','END OF SEASON')}</div>
        <h2>${fx ? esc(fx.opp.name) : esc(me().name)}</h2>
        <div class="dk-stats">${[[T('Puan','Points'),row.pts],[T('Averaj','Goal diff.'),row.gf-row.ga],[T('Diziliş','Formation'),shapeName()],[T('11 kondisyon','XI fitness'),readiness+'%']].map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
        <div class="cr-spotlight-actions"><button class="pill" data-dk-focus>${!S.sponsor&&S.offers?T('Sponsor seç','Pick sponsor'):pend?T('Kararı incele','Review decision'):T('Maç hazırlığı','Match preview')} →</button><button class="pill ghost" data-spotlight-tab="squad">${T('Taktik','Tactics')}</button></div>
      </div>
      <div class="cr-spotlight-side"><p class="cr-spotlight-kicker">${T('ÖNE ÇIKAN OYUNCULAR','KEY PLAYERS')}</p>
        <div class="cr-spotlight-players">${featured.map((p,i)=>`<div class="cr-featured-player"><div class="cr-featured-kit" aria-hidden="true">${jersey(me(), { size: 46, num: p.num })}</div><div class="cr-featured-info"><b>${esc(p.name)}</b><small>${PZ(p.pos)} · ${p.age} ${T('yaş','yrs')}</small></div><strong>${p.r}</strong></div>`).join('')}</div>
        <div class="cr-spotlight-form"><span>${T('SON MAÇLAR','RECENT FORM')}</span><div>${myForm.length?myForm.map(x=>`<i class="${x}">${T(x,({G:'W',M:'L',B:'D'})[x]||x)}</i>`).join(''):'<small>—</small>'}</div></div>
      </div></section>`;
    return showcase + managerDesk() + (upcoming.length ? `<div class="dk-fixtures">${upcoming.map((f,i)=>`<button data-spotlight-tab="league">${jersey(f.opp,{size:38})}<span><small>${T('Hafta','Week')} ${S.week+i+1} · ${f.home?T('İç saha','Home'):T('Deplasman','Away')}</small><b>${esc(f.opp.name)}</b></span><strong>#${currentStandings.findIndex(t=>t.id===f.opp.id)+1}</strong></button>`).join('')}</div>`:'') + `<div class="cr-grid2">
      <div>${card}
        ${S.sponsor && !(pend && pend.kind === 'season') ? boardCard(rank) : ''}
        ${fx && !pend && S.sponsor ? `<article class="cr-card next"><p class="eyebrow">${T('Sıradaki maç', 'Next match')} · ${T('Hafta', 'Week')} ${S.week + 1} · ${fx.home ? T('İç saha', 'Home') : T('Deplasman', 'Away')}</p>
          <div class="cr-vs"><div>${jersey(me(), { size: 62 })}<b>${esc(me().short)}</b><small>${Math.round((mAD.att + mAD.def) / 2)}</small></div><span>vs</span><div>${jersey(fx.opp, { size: 62, away: cdist(KIT(me()).c1, KIT(fx.opp).c1) < 110 })}<b>${esc(fx.opp.short || fx.opp.name)}</b><small>${Math.round((opAD.att + opAD.def) / 2)}</small></div></div>
          <p class="muted">${esc(fx.opp.name)} · ${T('Tablo', 'Table')}: ${sorted().findIndex(t => t.id === fx.opp.id) + 1}. · ${T('Form', 'Form')}: ${S.table[fx.opp.id].form.join(' ') || '—'}</p>
          ${scoutCard(fx, mAD, opAD)}
          ${alerts.length ? `<ul class="cr-alerts">${alerts.slice(0, 4).map(a => `<li>⚠️ ${esc(a)}</li>`).join('')}</ul>` : ''}
          <div class="cr-row"><button class="pill big" data-a="live">⚽ ${T('Maça çık (canlı)', 'Play live')}</button><button class="pill ghost" data-a="quick">⏩ ${T('Haftayı simüle et', 'Simulate week')}</button><button class="pill ghost" data-tab="squad">📋 ${T('Kadroyu düzenle', 'Edit squad')}</button></div></article>` : ''}
        ${last ? `<article class="cr-card"><p class="eyebrow">${T('Son maç', 'Last match')} · ${T('Hafta', 'Week')} ${last.week + 1}</p><h3>${esc(teamName(last.res.h))} ${last.res.gh}–${last.res.ga} ${esc(teamName(last.res.a))}</h3><div class="cr-mini-feed">${last.lines.filter(l => /goal|conc|red|inj/.test(l.cls || '')).slice(0, 6).map(l => `<p class="${l.cls}">${esc(l.txt)}</p>`).join('') || `<p class="muted">${T('Golsüz ve sakin bir maç.', 'A quiet, goalless game.')}</p>`}</div>${last.report ? `<button class="pill sm ghost" data-a="report">📊 ${T('Maç raporunu aç', 'Open match report')}</button>` : ''}</article>` : ''}
      </div>
      <div>
        ${trainCard()}
        <article class="cr-card"><p class="eyebrow">${T('Kulüp özeti', 'Club summary')}</p><div class="cr-stats"><div><small>${T('Bütçe', 'Budget')}</small><b>${M(S.budget)}</b></div><div><small>${T('Takım reytingi', 'Team rating')}</small><b>${rating()}</b></div><div><small>${T('Lig sırası', 'League position')}</small><b>${rank}.</b></div><div><small>${T('Popülarite', 'Popularity')}</small><b>${Math.round(S.pop)}</b></div><div><small>${T('Kadro', 'Squad')}</small><b>${S.squad.length}</b></div><div><small>${T('Haftalık maaş', 'Weekly wages')}</small><b>${M(S.squad.reduce((a, p) => a + wage(p), 0))}</b></div></div>
          ${S.sponsor ? `<p class="muted sm">${T('Sponsor', 'Sponsor')}: <b>${esc(S.sponsor.name)}</b></p>` : ''}</article>
        <article class="cr-card"><p class="eyebrow">${T('Haberler', 'News')}</p><ul class="cr-news">${S.news.slice(0, 10).map(n => `<li class="${n.k}"><small>S${n.s} · ${T('H', 'W')}${Math.min(n.w + 1, activeWeeks())}</small>${esc(n.t)}</li>`).join('')}</ul></article>
      </div></div>`;
  }

  // Haftalık antrenman, taktik uyumu ve bireysel gelişim odağı
  function trainCard() {
    const TR = TRAIN(), fam = Math.round(famNow()), young = S.squad.filter(p => p.age <= 23 && p.r < p.pot).sort((a, b) => (S.focus.includes(b.id) - S.focus.includes(a.id)) || (b.pot - b.r) - (a.pot - a.r) || b.pot - a.pot).slice(0, 6);
    return `<article class="cr-card cr-train"><p class="eyebrow">${ic('train')} ${T('Haftalık antrenman', 'Weekly training')}</p>
      <div class="cr-train-opts" role="radiogroup" aria-label="${T('Takım antrenmanı', 'Team training')}">${Object.entries(TR).map(([k, v]) => `<button type="button" role="radio" aria-checked="${S.training === k}" data-train="${k}" class="${S.training === k ? 'on' : ''}">${ic(v[1])}<b>${v[0]}</b></button>`).join('')}</div>
      <p class="muted sm">${TR[S.training][2]}</p>
      <div class="cr-fam" title="${T('Aynı diziliş ve hücum planıyla oynadıkça artar; değiştirince düşer', 'Rises while you keep the same shape and plan; drops when you change')}"><span>${T('Taktik uyumu', 'Tactical familiarity')}</span><i><b style="width:${fam}%"></b></i><strong>%${fam}</strong></div>
      <p class="eyebrow" style="margin-top:14px">${ic('target')} ${T('Bireysel gelişim odağı', 'Individual focus')} <small>(${S.focus.length}/2)</small></p>
      ${young.length ? `<div class="cr-focus">${young.map(p => `<button type="button" data-focus="${p.id}" class="${S.focus.includes(p.id) ? 'on' : ''}" aria-pressed="${S.focus.includes(p.id)}"><span class="pz">${PZ(p.pos)}</span><b>${esc(p.name)}</b><em>${p.age} · ${p.r}→${p.pot}</em></button>`).join('')}</div><p class="muted sm">${T('Seçilen 1–2 genç oyuncu, maç oynamasa bile her hafta ek gelişim kazanır.', 'The 1–2 chosen youngsters gain extra development every week, even without playing.')}</p>` : `<p class="muted sm">${T('Kadroda gelişime açık 23 yaş altı oyuncu yok.', 'No under-23 players with room to grow.')}</p>`}</article>`;
  }

  // oyuncu kartı: altıgen radar, özellikler, yetenekler, sezon ve kariyer istatistikleri
  const flagOf = c => !c ? '' : c === 'EN' ? '🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}' : c.length === 2 ? String.fromCodePoint(...[...c.toUpperCase()].map(x => 0x1F1A5 + x.charCodeAt(0))) : '';
  function playerCard(id) {
    const p = P(id) || AC(id); if (!p || !UI) return; PL.sync(p);
    const A = PL.axes(p), tr = traitsOf(p), LB = typeof Traits !== 'undefined' && Traits.LABEL ? Traits.LABEL() : {}, IC = (typeof Traits !== 'undefined' && Traits.ICON) || {};
    const keys = [['pace', T('Hız', 'Pace')], ['shooting', T('Şut', 'Shooting')], ['passing', T('Pas', 'Passing')], ['dribbling', T('Top sürme', 'Dribbling')], ['defending', T('Savunma', 'Defending')], ['physical', T('Fizik', 'Physical')]];
    const R = 74, cx = 100, cy = 92, pt = (i, v) => { const a = -Math.PI / 2 + i * Math.PI / 3, rr = R * v / 100; return [(cx + Math.cos(a) * rr).toFixed(1), (cy + Math.sin(a) * rr).toFixed(1)]; };
    const ring = f => keys.map((_, i) => pt(i, f).join(',')).join(' ');
    const radar = A ? `<svg class="crp-radar" viewBox="0 0 200 190" role="img" aria-label="${T('Özellik grafiği', 'Attribute chart')}">${[100, 75, 50, 25].map(f => `<polygon points="${ring(f)}" class="g"/>`).join('')}${keys.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${pt(i, 100)[0]}" y2="${pt(i, 100)[1]}" class="g"/>`).join('')}
      <polygon class="v" points="${keys.map(([k], i) => pt(i, A[k]).join(',')).join(' ')}"/>${keys.map(([k, l], i) => { const [x, y] = pt(i, 122); return `<text x="${x}" y="${y}">${l} <tspan>${A[k]}</tspan></text>`; }).join('')}</svg>` : '';
    const col = v => v >= 85 ? 'e' : v >= 75 ? 'g' : v >= 65 ? 'm' : 'l', mood = p.morale >= 80 ? ['😄', T('Çok mutlu', 'Delighted')] : p.morale >= 65 ? ['🙂', T('Mutlu', 'Happy')] : p.morale >= 45 ? ['😐', T('Normal', 'Okay')] : ['😟', T('Mutsuz', 'Unhappy')];
    const st = (l, v) => `<div><b>${v}</b><small>${l}</small></div>`;
    const html = `<div class="crp" style="--tc:${KIT(me()).c1}">
      <header class="crp-head"><div class="crp-kit">${jersey(me(), { size: 86, num: p.num })}</div>
        <div class="crp-id"><small>${flagOf(p.nat)} ${esc(p.nat || '')} · ${PZ(p.pos)} · ${p.age} ${T('yaş', 'yrs')}</small><h3>${esc(p.name)}</h3>
        <div class="crp-tags">${tr.map(t => `<span>${IC[t] || '★'} ${esc(LB[t] || t)}</span>`).join('') || `<span class="muted">${T('Özel yetenek yok', 'No special traits')}</span>`}</div></div>
        <div class="crp-ovr ${col(p.r)}"><b>${p.r}</b><small>${T('GÜÇ', 'OVR')}</small>${p.pot > p.r ? `<em>▲ ${p.pot}</em>` : ''}</div></header>
      ${tacticMap(p)}<div class="crp-body">${radar}<div class="crp-attrs">${A ? keys.map(([k, l]) => `<div class="crp-at ${col(A[k])}"><span>${l}</span><i><b style="width:${A[k]}%"></b></i><em>${A[k]}</em></div>`).join('') : ''}</div></div>
      ${(() => { const h = (p.hist || []).concat([[S.year, p.r]]); if (h.length < 2) return ''; const lo = Math.min(...h.map(x => x[1])) - 2, hi = Math.max(...h.map(x => x[1]), p.pot) + 1, X = i => 8 + i * (284 / (h.length - 1)), Y = v => 54 - (v - lo) / (hi - lo || 1) * 46;
        return `<div class="crp-hist"><small>${T('Gelişim', 'Progression')}</small><svg viewBox="0 0 300 62" role="img" aria-label="${T('Sezonluk güç', 'Rating by season')}"><line x1="0" x2="300" y1="${Y(p.pot).toFixed(1)}" y2="${Y(p.pot).toFixed(1)}" class="pot"/><polyline points="${h.map((x, i) => X(i).toFixed(1) + ',' + Y(x[1]).toFixed(1)).join(' ')}"/>${h.map((x, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(x[1]).toFixed(1)}" r="3"/><text x="${X(i).toFixed(1)}" y="${(Y(x[1]) - 7).toFixed(1)}">${x[1]}</text>`).join('')}</svg></div>`; })()}
      ${DK.playerAttributes ? DK.playerAttributes.html(p, { T, esc, real: !p.youth && !!birthDate(p.name) }) : ''}
      <div class="crp-stats">${st(T('Maç', 'Apps'), p.apps || 0)}${st(T('Sezon gol', 'Goals'), p.sg || 0)}${st(T('Sezon asist', 'Assists'), p.sa || 0)}${st(T('Kariyer gol', 'Career G'), p.g || 0)}${st(T('Kariyer asist', 'Career A'), p.a || 0)}</div>
      <div class="crp-status"><div><small>${T('Kondisyon', 'Condition')}</small>${condBar(p)}<b>%${Math.round(p.cond)}</b></div><div><small>${T('Moral', 'Morale')}</small><b>${mood[0]} ${mood[1]}</b></div><div><small>${T('Değer', 'Value')}</small><b>${M(value(p))}</b></div><div><small>${T('Maaş', 'Wage')}</small><b>${M(wage(p) * 1000).replace(' M€', T(' B€', ' K€'))}/${T('hf', 'wk')}</b></div></div>
      ${p.inj ? `<p class="crp-warn">🚑 ${T(`Sakat: ${p.inj} hafta`, `Injured: ${p.inj} wk`)}</p>` : ''}${p.acad ? `<p class="crp-note">🌱 ${T('Altyapı oyuncusu', 'Academy prospect')} · POT ${potRange(p).join('–')}</p>` : ''}${p.lent ? `<p class="crp-note">🔁 ${T('Gelişim kiralığında', 'On development loan at')}: ${esc(p.lent.club)}</p>` : ''}${p.sus ? `<p class="crp-warn">🟥 ${T(`Cezalı: ${p.sus} maç`, `Suspended: ${p.sus} match`)}</p>` : ''}</div>`;
    UI.modal(html, { cls: 'crm-player', label: p.name });
  }
  // takım talimatları kartı: dört eksen, plan uyumu notları ve etkinin özeti
  function tiCard() {
    const D = TI(), ti = S.ti || TI_DEF, st = S.style || 'dengeli', f = tiFit(ti, st), ad = tiAD(ti, st), fat = tiFat(ti);
    const sg = v => (v > 0 ? '+' : '') + v.toFixed(1), cls = v => v > .05 ? 'up' : v < -.05 ? 'down' : '';
    return `<section class="cr-ti" aria-label="${T('Takım talimatları', 'Team instructions')}"><header><span class="eyebrow" style="margin:0">🧠 ${T('Takım talimatları', 'Team instructions')}</span>
      <div class="cr-ti-sum"><span class="${cls(ad.att)}">${T('Hücum', 'Attack')} <b>${sg(ad.att)}</b></span><span class="${cls(ad.def)}">${T('Savunma', 'Defence')} <b>${sg(ad.def)}</b></span><span class="${fat > .02 ? 'down' : fat < -.02 ? 'up' : ''}">${T('Yorgunluk', 'Fatigue')} <b>${fat > .02 ? T('Yüksek', 'High') : fat < -.02 ? T('Düşük', 'Low') : T('Normal', 'Normal')}</b></span></div></header>
      <div class="cr-ti-grid">${Object.keys(TI_DEF).map(k => `<div class="cr-ti-row"><small>${D[k][0]}</small><div class="cr-seg">${Object.entries(D[k][1]).map(([v, o]) => `<button type="button" data-ti="${k}:${v}" class="${ti[k] === v ? 'on' : ''}" aria-pressed="${ti[k] === v}">${o[0]}</button>`).join('')}</div></div>`).join('')}</div>
      ${f.notes.length ? `<ul class="cr-ti-notes">${f.notes.map(([g, t]) => `<li class="${g ? 'good' : 'bad'}">${g ? '✔' : '⚠'} ${t}</li>`).join('')}</ul>` : `<p class="muted sm" style="margin:6px 0 0">${T('İpucu: talimatları hücum planınla uyumlu seç; çelişkili kombinasyonlar ceza getirir.', 'Tip: match instructions to your attacking plan; contradictory combinations are penalised.')}</p>`}</section>`;
  }
  // özel diziliş: sürükle bırak (dokunma, fare) ve ok tuşları; kurala uymayan bırakışta oyuncu eski yerine döner
  function moveSlot(i, x, y) {
    x = Math.round(clamp(x, 7, 93)); y = Math.round(clamp(y, 10, 86)); const s = S.cf.s.map(q => q.slice()), old = s[i][0]; s[i] = [zonePos(x, y), x, y]; const er = shapeError(s); if (er) { toast(er); return false; }
    S.cf.s = s; if (s[i][0] !== old) delete S.roles[i]; save(); return true;
  }
  function dragSlot(b) {
    const i = +b.dataset.slot, box = b.parentElement; if (!i) { b.setAttribute('aria-disabled', 'true'); return; } const pz = b.querySelector('.pz');
    b.onpointerdown = e => { e.preventDefault(); b.focus(); const R = box.getBoundingClientRect(), q = S.cf.s[i], ox = e.clientX - q[1] / 100 * R.width, oy = e.clientY - q[2] / 100 * R.height; let x = q[1], y = q[2]; b.setPointerCapture(e.pointerId); b.classList.add('drag');
      b.onpointermove = v => { x = clamp((v.clientX - ox) / R.width * 100, 7, 93); y = clamp((v.clientY - oy) / R.height * 100, 10, 86); b.style.left = x + '%'; b.style.top = y + '%'; pz.textContent = PZ(zonePos(x, y)); };
      b.onpointerup = b.onpointercancel = v => { b.onpointermove = b.onpointerup = b.onpointercancel = null; if (v.type === 'pointerup' && (x !== q[1] || y !== q[2])) moveSlot(i, x, y); render(true); }; };
    b.onkeydown = e => { const d = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[e.key]; if (!d) return; e.preventDefault(); const q = S.cf.s[i]; moveSlot(i, q[1] + d[0], q[2] + d[1]); render(true); const n = host.querySelector(`[data-slot="${i}"]`); if (n) n.focus(); };
  }
  function squadTab() {
    const F = shape(), R = ROLES(), xiSet = new Set(S.xi), benchSet = new Set(S.bench);
    const others = S.squad.filter(p => !xiSet.has(p.id)).sort((a, b) => POS.indexOf(a.pos) - POS.indexOf(b.pos) || b.r - a.r);
    const benchPl = others.filter(p => benchSet.has(p.id)), outPl = others.filter(p => !benchSet.has(p.id));
    const sel = selSlot != null ? F[selSlot] : null;
    const rowOf = p => { const pen = sel ? fit(p, sel[0]) : 0, onB = benchSet.has(p.id); return `<div class="cr-plrow"><button class="cr-pl ${!avail(p) ? 'na' : ''} ${sel && avail(p) && pen === 0 ? 'fit' : ''}" data-pick="${p.id}" ${sel && avail(p) ? '' : sel ? 'disabled' : ''}><span class="pz">${PZ(p.pos)}</span><b><i class="cr-num">${p.num || ''}</i>${esc(p.name)}</b><span class="cr-bdg">${badge(p)}</span><em>${p.r}${sel && pen ? `<small>${pen}</small>` : ''}</em>${condBar(p)}</button><button type="button" class="cr-bt cr-info" data-card="${p.id}" title="${T('Oyuncu kartı', 'Player card')}" aria-label="${T('Oyuncu kartı', 'Player card')}: ${esc(p.name)}">ℹ</button><button type="button" class="cr-bt ${onB ? 'on' : ''}" data-bench="${p.id}" aria-pressed="${onB}" title="${onB ? T('Yedek kulübesinden çıkar', 'Remove from bench') : T('Yedek kulübesine al', 'Add to bench')}" ${!avail(p) && !onB ? 'disabled' : ''}>${ic('bench')}</button></div>`; };
    return `<div class="cr-row wrap"><div class="cr-seg">${Object.keys(FORMATIONS).map(f => `<button data-f="${f}" class="${!(S.cf && S.cf.on) && S.formation === f ? 'on' : ''}">${f}</button>`).join('')}<button data-a="cshape" class="${S.cf && S.cf.on ? 'on' : ''}">✏️ ${S.cf && S.cf.on ? shapeName() : T('Özel', 'Custom')}</button></div>
        <div class="cr-seg" aria-label="${T('Mentalite', 'Mentality')}">${Object.entries(MENT()).map(([k, v]) => `<button data-ment="${k}" class="${S.ment === k ? 'on' : ''}">${v[0]}</button>`).join('')}</div><button class="pill sm" data-a="auto">✨ ${T('Otomatik en iyi 11', 'Auto-pick best XI')}</button></div>
      <div class="cr-presets" role="group" aria-label="${T('Hazır taktikler', 'Tactic presets')}"><span class="eyebrow" style="margin:0">⚡ ${T('Hazır taktik', 'Presets')}</span><div>${Object.entries(PRESETS()).map(([k, q]) => `<button type="button" data-preset="${k}" aria-pressed="${presetOn(q)}" class="${presetOn(q) ? 'on' : ''}">${q[0]}</button>`).join('')}</div></div>
      <div class="cr-row wrap"><span class="eyebrow" style="margin:0">📋 ${T('Hücum planı', 'Attacking plan')}</span><div class="cr-seg">${Object.entries(PLANS()).map(([k, v]) => `<button data-plan="${k}" class="${(S.style || 'dengeli') === k ? 'on' : ''}">${v}</button>`).join('')}</div><small class="muted">${(() => { const pm = planMod(S.style || 'dengeli', S.xi); return pm.me >= 1.06 ? T('Kadroya çok uygun', 'Great fit for the squad') : pm.me < .97 ? T('Kadro bu plana uygun değil', 'Squad doesn’t suit it') : T('Uyum: normal', 'Fit: normal'); })()} · ${T('Taktik uyumu', 'Familiarity')} %${Math.round(famNow())}</small></div>
      ${tiCard()}
      <p class="muted sm">${T('Sahadan bir formaya dokun, sonra listeden oyuncu seç. Kulübe simgesiyle 9 kişilik maç günü yedeklerini belirle. Yorgun (%60 altı) oyuncuların sakatlanma riski yüksektir.', 'Tap a shirt on the pitch, then pick a player from the list. Use the bench icon to choose your 9 matchday subs. Tired players (under 60%) are injury-prone.')}</p>
      <div class="cr-squad">
        <div class="cr-pitchwrap">${editShape ? `<div class="cr-edit" role="status"><span>${T('Oyuncuyu sürükle; mevkisi bulunduğu bölgeye göre değişir.', 'Drag a player; his position follows the zone.')}</span><button type="button" class="pill sm" data-a="cdone">${T('Bitti', 'Done')}</button></div>` : S.cf && S.cf.on ? `<div class="cr-edit off"><button type="button" class="pill sm ghost" data-a="cshape">✏️ ${T('Dizilişi düzenle', 'Edit shape')}</button></div>` : ''}
        <div class="cr-pitch kits ${editShape ? 'editing' : ''}">${F.map(([pos, x, y], i) => { const p = P(S.xi[i]); const pen = p ? fit(p, pos) : 0;
          return `<button class="cr-slot kit ${selSlot === i ? 'sel' : ''} ${!p ? 'empty' : ''} ${pen < -4 ? 'bad' : pen < 0 ? 'meh' : ''}" style="left:${x}%;top:${pos === 'KL' ? Math.min(y, 90) : y}%" data-slot="${i}" data-pid="${p ? p.id : ''}" aria-label="${PZ(pos)}${p ? ': ' + esc(p.name) + ' #' + (p.num || '') : ''}">${p ? jersey(me(), { num: p.num, size: 56 }) : `<span class="cr-slot-ghost">${ic('shirt')}</span>`}<b>${p ? esc(p.name.split(' ').slice(-1)[0]) : '—'}</b><span class="cr-slot-meta"><i class="pz">${PZ(pos)}</i>${p ? `<em>${p.r}</em>` : ''}${dutyOf(i) !== 'des' && pos !== 'KL' ? `<u class="d-${dutyOf(i)}" title="${DUTIES()[dutyOf(i)]}">${dutyOf(i) === 'huc' ? '▲' : '▼'}</u>` : ''}</span>${p ? condBar(p) : ''}</button>`; }).join('')}</div></div>
        <div class="cr-side">
          ${sel ? (() => { const p = P(S.xi[selSlot]); const roles = R[sel[0]] || []; return `<div class="cr-card sm"><p class="eyebrow">${T('Seçili mevki', 'Selected slot')}: ${PZ(sel[0])}</p>${p ? `<h3>${p.num ? '#' + p.num + ' ' : ''}${esc(p.name)} <small>${p.r} · ${p.age} ${T('yaş', 'yrs')}</small></h3>` : ''}<label class="cr-lbl">${T('Rol', 'Role')}<select data-role="${selSlot}"><option value="">${T('Dengeli', 'Balanced')}</option>${roles.map(([k, l]) => `<option value="${k}" ${roleOf(selSlot) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${sel[0] === 'KL' ? '' : `<div class="cr-seg cr-duty" role="group" aria-label="${T('Görev', 'Duty')}">${Object.entries(DUTIES()).map(([k, l]) => `<button type="button" data-duty="${k}" aria-pressed="${dutyOf(selSlot) === k}" class="${dutyOf(selSlot) === k ? 'on' : ''}">${l}</button>`).join('')}</div>`}<ul class="cr-job">${jobText(sel[0], roleOf(selSlot), dutyOf(selSlot)).map(x => `<li>${x}</li>`).join('')}</ul>${p ? `<button class="pill sm ghost" data-a="bench">${T('İlk 11’den çıkar', 'Drop from XI')}</button>` : ''}</div>`; })() : ''}
          <div class="cr-list-head"><p class="eyebrow">${ic('bench')} ${T('Maç günü yedek kulübesi', 'Matchday bench')} <b class="${benchPl.length === BENCH ? 'full' : ''}">${benchPl.length}/${BENCH}</b></p><button class="pill sm ghost" data-a="autobench">${T('Otomatik seç', 'Auto-pick')}</button></div>
          <div class="cr-list bench">${benchPl.map(rowOf).join('') || `<p class="muted sm">${T('Kulübe boş. Aşağıdaki oyunculardan seç.', 'The bench is empty. Pick from the players below.')}</p>`}</div>
          <p class="eyebrow">${T('Kadro dışı', 'Not in the matchday squad')} (${outPl.length})</p>
          <div class="cr-list">${outPl.map(rowOf).join('') || `<p class="muted sm">—</p>`}</div>
        </div></div>`;
  }

  const targetKey = x => String(x.club)+'|'+x.name;
  const watched = x => (S.watchList || []).includes(targetKey(x));
  function tacticMap(p) {
    const slots=shape();
    const best=Math.max(...slots.map(([pos])=>fit(p,pos)));
    return `<div class="dk-map"><div class="dk-grass" aria-hidden="true">${slots.map(([pos,x,y])=>`<i style="left:${x}%;top:${y}%" class="${fit(p,pos)===best?'best':''}"></i>`).join('')}</div><div><small>${esc(shapeName())} · ${T('En uygun mevki','Best fit')}</small><strong>${[...new Set(slots.filter(([pos])=>fit(p,pos)===best).map(([pos])=>PZ(pos)))].join(' / ')}</strong><span>${best ? T('Mevki cezası','Position penalty')+' '+best : T('Doğal mevki','Natural position')}</span></div></div>`;
  }
  function compareReport(x,p) {
    const fields=[['r',T('Genel güç','Overall')],['pot',T('Potansiyel','Potential')]];
    const attrs=q=>PL.axes(q.at?q:PL.sync(Object.assign({},q)));
    const a={...attrs(x),...x}, b={...attrs(p),...p};
    if(a.pace!=null && b.pace!=null) fields.push(['pace',T('Hız','Pace')],['shooting',T('Şut','Shooting')],['passing',T('Pas','Passing')],['dribbling',T('Top sürme','Dribbling')],['defending',T('Savunma','Defending')],['physical',T('Fizik','Physical')]);
    const diff=x.r-p.r;
    return `<div class="dk-pair">${[x,p].map((q,i)=>`<div>${jersey(i?me():CLUB(x.club)||me(),{size:72,num:q.num})}<strong>${esc(q.name)}</strong><small>${PZ(q.pos)} · ${q.age} ${T('yaş','yrs')} · ${esc(i?me().name:x.cname)}</small></div>`).join('')}</div>
      ${fields.map(([key,label])=>`<div class="dk-duel"><b>${a[key]}</b><div style="--v:${clamp(a[key],0,100)}%"></div><span>${label}</span><div style="--v:${clamp(b[key],0,100)}%"></div><b>${b[key]}</b></div>`).join('')}
      <p>${T('Adayın güç farkı','Target rating difference')} <b>${diff>0?'+':''}${diff}</b> · ${T('Gelişim payı','Growth room')} <b>+${Math.max(0,x.pot-x.r)}</b></p>${tacticMap(x)}`;
  }
  function targetModal(x){
    if(!UI||!x)return;
    const options=S.squad.slice().sort((a,b)=>Number(b.pos===x.pos)-Number(a.pos===x.pos)||b.r-a.r);
    if(!options.length)return;
    const remain=S.budget-x.price;
    const modal=UI.modal(`<section class="dk-report"><small>DOKSAN. / ${T('TRANSFER DOSYASI','TRANSFER FILE')}</small>
      <label>${T('Kadromdan karşılaştır','Compare with my squad')}<select>${options.map((p,i)=>`<option value="${i}">${esc(p.name)} · ${PZ(p.pos)} · ${p.r}</option>`).join('')}</select></label>
      <div class="dk-analysis">${compareReport(x,options[0])}</div>
      <div class="dk-money"><span>${T('İstenen bedel','Asking price')}<b>${M(x.price)}</b></span><span>${T('Tahmini baz maaş','Est. base wage')}<b>${KW(baseWage(x))}</b></span><span>${remain<0?T('Bütçe açığı','Shortfall'):T('Bedel sonrası','After fee')}<b style="color:${remain<0?'#ff987e':'#baff58'}">${M(Math.abs(remain))}</b></span></div>
      <div class="crm-row"><button class="crm-btn ghost" data-watch></button><button class="crm-btn" data-talk>${T('Görüşmeye başla','Negotiate')} →</button></div></section>`,{label:x.name});
    const select=modal.body.querySelector('select'), mark=modal.body.querySelector('[data-watch]');
    select.onchange=()=>{modal.body.querySelector('.dk-analysis').innerHTML=compareReport(x,options[+select.value]);};
    function update(){mark.textContent=watched(x)?T('Listeden çıkar','Remove from list'):T('Takibe al','Shortlist');mark.setAttribute('aria-pressed',String(watched(x)));}
    update();
    mark.onclick=()=>{const k=targetKey(x);S.watchList=watched(x)?S.watchList.filter(v=>v!==k):[...(S.watchList||[]),k];save();update();render();};
    modal.body.querySelector('[data-talk]').onclick=()=>{modal.close();openDeal(x);};
  }
  function transferDesk(pool){
    const list=pool.filter(watched);
    return `<section class="dk-desk"><small>DOKSAN. / ${T('TRANSFER MERKEZİ','TRANSFER CENTRE')}</small><h2>${M(S.budget)}</h2><p>${T('Transfer bütçesi','Transfer budget')} · ${S.squad.length}/${MAXSQ} ${T('oyuncu','players')}</p></section>
      <div class="dk-list"><b>${T('Takip listesi','Shortlist')} · ${list.length}</b>${list.length?list.map(x=>`<button data-target="${esc(targetKey(x))}">${PZ(x.pos)} · ${esc(x.name)} · ${M(x.price)}</button>`).join(''):`<span>${T('Oyuncu adına dokunarak karşılaştır ve takibe al.','Select a player name to compare and shortlist.')}</span>`}</div>`;
  }
  function transferTab() {
    const pool=market();
    const order={potential:(a,b)=>b.pot-a.pot||b.r-a.r,price:(a,b)=>a.price-b.price||b.r-a.r,age:(a,b)=>a.age-b.age||b.pot-a.pot};
    const results=pool.filter(x=>(!mFilter.pos||x.pos===mFilter.pos) && (mFilter.max===-1?x.price<=S.budget:!mFilter.max||x.price<=mFilter.max) && (!mFilter.q||x.name.toLocaleLowerCase('tr-TR').includes(mFilter.q.toLocaleLowerCase('tr-TR')))).sort(order[mFilter.sort]||((a,b)=>b.r-a.r));
    const all=results.slice(0,mFilter.limit||60);
    const absW = S.season * activeWeeks() + S.week;
    return transferDesk(pool)+`<div class="cr-grid2"><div><article class="cr-card"><p class="eyebrow">${T('Oyuncu ara', 'Search players')} · ${T('Bütçe', 'Budget')}: <b>${M(S.budget)}</b></p>
        <div class="cr-filters"><input data-mf="q" placeholder="${T('İsim ara…', 'Search name…')}" value="${esc(mFilter.q)}"><select data-mf="pos"><option value="">${T('Tüm mevkiler', 'All positions')}</option>${POS.map(p => `<option value="${p}" ${mFilter.pos === p ? 'selected' : ''}>${PZ(p)}</option>`).join('')}</select>
          <select data-mf="sort" aria-label="${T('Sıralama','Sort')}">${[['rating',T('Güç','Overall')],['potential',T('Potansiyel','Potential')],['price',T('En ucuz','Lowest fee')],['age',T('En genç','Youngest')]].map(([v,l])=>`<option value="${v}" ${mFilter.sort===v?'selected':''}>${l}</option>`).join('')}</select><select data-mf="max"><option value="0">${T('Fiyat sınırı yok', 'No price limit')}</option>${[1, 3, 5, 10, 20].map(v => `<option value="${v}" ${mFilter.max === v ? 'selected' : ''}>≤ ${v} M€</option>`).join('')}<option value="-1" ${mFilter.max === -1 ? 'selected' : ''}>${T('Bütçeme uyanlar', 'Within my budget')}</option></select></div>
        <div class="cr-table-wrap"><table class="cr-table"><thead><tr><th>${T('Oyuncu', 'Player')}</th><th>${T('Mvk', 'Pos')}</th><th>${T('Yaş', 'Age')}</th><th>OVR</th><th>POT</th><th>${T('Kulüp', 'Club')}</th><th>${T('Fiyat', 'Price')}</th><th></th></tr></thead><tbody>
        ${all.map(x => `<tr class="${x.price > S.budget ? 'poor' : ''}"><td><button class="dk-name" data-target="${esc(targetKey(x))}">${watched(x)?'★ ':''}${esc(x.name)}</button></td><td>${PZ(x.pos)}</td><td>${x.age}</td><td><b>${x.r}</b></td><td>${x.pot}</td><td>${esc(x.cname)}</td><td>${M(x.price)}</td><td><button class="pill sm ${x.price > S.budget ? 'ghost' : ''}" data-buy="${esc(x.club)}|${esc(x.name)}" ${S.cold[x.name] === absW ? 'disabled' : ''}>${T('Al', 'Buy')}</button></td></tr>`).join('')}</tbody></table></div>
        <div class="dk-list">${all.length} / ${results.length} ${T('oyuncu','players')} ${all.length<results.length?`<button data-more>${T('Daha fazla göster','Show more')}</button>`:''}</div>
        <p class="muted sm">${T('“Al” bir pazarlık masası açar: bonservis ve maaş teklifi ya da sezonluk kiralama. Bütçeni aşan oyuncularda net uyarı görürsün.', '“Buy” opens negotiations: transfer fee and wage offer, or a season loan. You get a clear warning when a player is beyond your budget.')}</p></article>
        ${S.scouted.length ? `<article class="cr-card"><p class="eyebrow">🔭 ${T('Scout raporu', 'Scout report')} (${S.scouted.length})</p>${S.scouted.map((p, i) => `<div class="cr-scout"><b>${esc(p.name)}</b><span>${PZ(p.pos)} · ${p.age} ${T('yaş', 'yrs')} · OVR ${p.r} · POT <strong>${p.pot}</strong>${p.from && REG()[p.from] ? ' · ' + REG()[p.from].n : ''}${p.exp != null ? ` · <i class="cr-exp">${Math.max(1, p.exp - absW)} ${T('hafta kaldı', 'wk left')}</i>` : ''}</span><button class="pill sm ${scoutFee(p) > S.budget ? 'ghost' : ''}" data-sign="${i}">${T('İmzala', 'Sign')} (${M(scoutFee(p))})</button></div>`).join('')}<p class="muted sm">${T('İmzalanmayan gençler 9 hafta boyunca raporda kalır; yeni rapor eskisini silmez.', 'Unsigned youngsters stay on the report for 9 weeks; a new report never wipes the old one.')}</p></article>` : ''}</div>
      <div><article class="cr-card"><p class="eyebrow">${T('Kadromdan sat', 'Sell from my squad')}</p><div class="cr-sell">${S.squad.slice().sort((a, b) => b.r - a.r).map(p => `<div class="cr-sell-row"><div class="cr-sell-id"><b>${esc(p.name)}</b><small>${PZ(p.pos)} · ${p.age} ${T('yaş', 'yrs')} · OVR ${p.r}${p.loan ? ' · ' + T('kiralık', 'on loan') : ''}${p.lent ? ' · 🔁 ' + T('gelişim kiralığında', 'out on loan') : ''}${p.inj ? ' · ' + T('sakat', 'injured') : ''}</small></div><span class="cr-sell-price">${p.loan ? '—' : M(value(p) * .9)}</span>${p.age <= 21 && !p.loan ? `<button class="pill sm ${p.lent ? '' : 'ghost'}" data-lend="${p.id}" title="${p.lent ? T('Geri çağır', 'Recall') : T('Gelişim için alt lige kirala', 'Loan out to develop')}">${p.lent ? T('Geri çağır', 'Recall') : T('Kirala', 'Loan out')}</button>` : ''}<button class="pill sm ghost" data-sell="${p.id}" ${p.loan || p.lent ? 'disabled' : ''}>${T('Sat', 'Sell')}</button></div>`).join('')}</div>
        <p class="muted sm">${T('“Kirala”: 21 yaş altı oyuncu sezon sonuna kadar alt ligde düzenli oynar, daha hızlı gelişir; maaşını karşı kulüp öder.', '“Loan out”: an under-21 plays regularly in a lower league until season end and develops faster; the other club pays his wages.')}</p></article></div></div>`;
  }

  function leagueTab() {
    const w = fxWeek == null ? Math.min(S.week, activeWeeks() - 1) : fxWeek, res = S.results[w];
    const lg = Object.entries(S.lg || {}).map(([name, v]) => ({ name, g: v.g, a: v.a, t: S.teams.find(t => t.id === v.c) })).filter(x => x.t);
    const kingRow = (x, i, k) => `<li class="${x.t.me ? 'me' : ''}"><i>${i + 1}</i>${jersey(x.t, { size: 20 })}<b>${esc(x.name)}</b><small>${esc(x.t.short || x.t.name)}</small><strong>${x[k]}</strong></li>`;
    const goals = lg.filter(x => x.g).sort((a, b) => b.g - a.g || b.a - a.a).slice(0, 10), assists = lg.filter(x => x.a).sort((a, b) => b.a - a.a || b.g - a.g).slice(0, 10);
    return `<div class="cr-grid2"><div><article class="cr-card"><p class="eyebrow">${T('Puan durumu', 'League table')}</p><div class="cr-table-wrap"><table class="cr-table league"><thead><tr><th>#</th><th>${T('Takım', 'Team')}</th><th title="${T('Oynanan maç', 'Played')}">O</th><th title="${T('Galibiyet', 'Won')}">G</th><th title="${T('Beraberlik', 'Drawn')}">B</th><th title="${T('Mağlubiyet', 'Lost')}">M</th><th title="${T('Atılan gol', 'Goals for')}">${T('AG', 'GF')}</th><th title="${T('Yenilen gol', 'Goals against')}">${T('YG', 'GA')}</th><th title="${T('Averaj', 'Goal difference')}">${T('AV', 'GD')}</th><th title="${T('Puan', 'Points')}">P</th><th>${T('Form', 'Form')}</th></tr></thead><tbody>
      ${sorted().map((t, i) => { const r = S.table[t.id], gd = r.gf - r.ga; return `<tr class="${t.me ? 'me' : ''} ${ZCLS[CF.zone(S.myLeague, i + 1, S.teams.length)] || ''}"><td>${i + 1}</td><td class="tm">${jersey(t, { size: 18 })}${t.me ? esc(t.name) : `<button type="button" class="dk-clubbtn" data-club="${esc(t.id)}">${esc(t.name)}</button>`}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf}</td><td>${r.ga}</td><td>${gd > 0 ? '+' : ''}${gd}</td><td><b>${r.pts}</b></td><td class="form">${r.form.map(f => `<i class="${f}">${f}</i>`).join('')}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="muted sm">${[zoneLegend(S.myLeague), ''].filter(Boolean).map(x => x + ' · ').join('')}AG: ${T('atılan gol', 'goals for')} · YG: ${T('yenilen gol', 'goals against')}</p></article>
      <div class="cr-kings"><article class="cr-card"><p class="eyebrow">${ic('ball')} ${T('Gol krallığı', 'Top scorers')} · ${T('tüm lig', 'whole league')}</p><ol class="cr-king">${goals.map((x, i) => kingRow(x, i, 'g')).join('') || `<li class="muted">${T('Henüz gol yok', 'No goals yet')}</li>`}</ol></article>
        <article class="cr-card"><p class="eyebrow">${ic('assist')} ${T('Asist krallığı', 'Top assists')} · ${T('tüm lig', 'whole league')}</p><ol class="cr-king">${assists.map((x, i) => kingRow(x, i, 'a')).join('') || `<li class="muted">${T('Henüz asist yok', 'No assists yet')}</li>`}</ol></article></div></div>
      <div><article class="cr-card"><p class="eyebrow">${T('Fikstür', 'Fixtures')}</p><div class="cr-row"><button class="pill sm ghost" data-fw="-1" ${w <= 0 ? 'disabled' : ''} aria-label="${T('Önceki hafta', 'Previous week')}">←</button><b>${T('Hafta', 'Week')} ${w + 1}</b><button class="pill sm ghost" data-fw="1" ${w >= activeWeeks() - 1 ? 'disabled' : ''} aria-label="${T('Sonraki hafta', 'Next week')}">→</button></div>
        <ul class="cr-fix">${S.fix[w].map(([h, a], i) => { const r = res && res[i]; const mine = h === me().id || a === me().id; return `<li class="${mine ? 'me' : ''}"><span>${esc(teamName(h))}</span><b>${r ? r.gh + ' – ' + r.ga : '–'}</b><span>${esc(teamName(a))}</span></li>`; }).join('')}${LE.byeOf(S.fix[w], S.teams.map(t => t.id)).map(id => `<li class="${id === me().id ? 'me' : ''}"><span>${esc(teamName(id))}</span><b>BAY</b><span></span></li>`).join('')}</ul></article>
        <article class="cr-card"><p class="eyebrow">${T('Takımımızın golcüleri', 'Our scorers')}</p><ol class="cr-scorers">${S.squad.filter(p => p.sg || p.sa).sort((a, b) => b.sg - a.sg || b.sa - a.sa).slice(0, 8).map(p => `<li><b>${esc(p.name)}</b><span class="cr-ga"><i>${ic('ball')}${p.sg}</i><i>${ic('assist')}${p.sa}</i></span></li>`).join('') || `<li class="muted">${T('Henüz gol yok', 'No goals yet')}</li>`}</ol></article>
        ${S.uni.log.length ? `<article class="cr-card"><p class="eyebrow">${T('Futbol dünyası', 'Football world')}</p><ul class="cr-news dk-world">${S.uni.log.slice(0, 40).map(e => `<li>${esc(uniLine(e))}</li>`).join('')}</ul></article>` : ''}${uefaAndPyramidHTML()}${S.lastSeason ? `<article class="cr-card"><p class="eyebrow">${T('Geçen sezonun sonuçları', 'Last season’s results')} (${S.lastSeason.year})</p>${outcomeHTML(S.lastSeason)}</article>` : ''}${S.history.length ? `<article class="cr-card"><p class="eyebrow">${T('Geçmiş sezonlar', 'Past seasons')}</p><ul class="cr-news">${S.history.map(h => `<li>${h.champ ? '🏆' : ''} ${T('Sezon', 'Season')} ${h.season} (${h.year})${h.league ? ' · ' + esc(LG_LABEL()[h.league] || '') : ''} · ${h.rank}.${h.move === 'promotion' ? ' ▲' + (h.via === 'playoff' ? ' play-off' : '') : h.move === 'relegation' ? ' ▼' : ''} · ${h.pts} ${T('puan', 'pts')} · ${esc(h.top)}</li>`).join('')}</ul></article>` : ''}</div></div>`;
  }

  function academyCard() {
    const A = (S.academy || []).slice().sort((a, b) => b.pot - a.pot), full = S.squad.length >= MAXSQ;
    return `<article class="cr-card cr-acad"><p class="eyebrow">🌱 ${T('Altyapı akademisi', 'Youth academy')} · U19 <small>(${A.length}/${ACAD_MAX})</small></p>
      <p class="muted sm" style="margin:0 0 8px">${T('Gençler her hafta gelişir; antrenman tesisi hızlandırır, scout ağı potansiyeli netleştirir. 19 yaşında A takıma çıkmalılar.', 'Prospects develop weekly; the training ground speeds this up and the scout network sharpens potential estimates. They must move up at 19.')}</p>
      ${full ? `<p class="cr-deal-cmp down" style="margin-top:0">${T(`A takım kadrosu dolu (${MAXSQ}/${MAXSQ}). Genç yükseltmek için önce Transfer sekmesinden oyuncu sat ya da kirala.`, `First-team squad is full (${MAXSQ}/${MAXSQ}). Sell or loan out a player in the Transfer tab to promote a prospect.`)}</p>` : ''}
      ${A.length ? `<div class="cr-acad-list">${A.map(p => { const [lo, hi] = potRange(p); return `<div class="cr-acad-row ${p.since === S.season && S.week < 4 ? 'new' : ''}"><button type="button" class="cr-acad-id" data-acard="${p.id}"><span class="pz">${PZ(p.pos)}</span><b>${esc(p.name)}</b><small>${flagOf(p.nat)} ${p.age} ${T('yaş', 'yrs')}</small></button>
        <div class="cr-acad-r"><b>${p.r}</b><i class="cr-acad-prog"><b style="width:${Math.round((p.prog || 0) * 100)}%"></b></i></div>
        <div class="cr-acad-pot" title="${T('Tahmini potansiyel', 'Estimated potential')}"><span>${stars(hi)}</span><small>POT ${lo === hi ? lo : lo + '–' + hi}</small></div>
        <div class="cr-acad-act"><button type="button" class="pill sm" data-promote="${p.id}" ${full ? 'disabled' : ''}>${T('A takıma', 'Promote')}</button><button type="button" class="pill sm ghost" data-release="${p.id}" aria-label="${T('Bırak', 'Release')}: ${esc(p.name)}">✕</button></div></div>`; }).join('')}</div>` : `<p class="muted">${T('Akademide oyuncu yok. Yeni sınıf sezon başında gelir.', 'No prospects. A new class arrives next season.')}</p>`}
    </article>`;
  }
  function clubTab() {
    const Fc = FAC(), slots = scoutSlots(), busy = (S.scouts || []).map(s => s.region), free = slots - busy.length;
    return `<div class="cr-grid2"><div>
      <article class="cr-card"><p class="eyebrow">${T('Tesis yatırımları', 'Facilities')}</p><div class="cr-facs">${Object.entries(Fc).map(([k, [n, e, d]]) => `<div class="cr-fac"><span>${ic(e)}</span><div><b>${n} · ${T('Seviye', 'Level')} ${S.fac[k]}/5</b><small>${d}</small><i class="cr-lv"><b style="width:${S.fac[k] * 20}%"></b></i></div>${S.fac[k] < 5 ? `<button class="pill sm ${S.budget < facCost(k) ? 'ghost' : ''}" data-fac="${k}">${T('Geliştir', 'Upgrade')} · ${M(facCost(k))}</button>` : `<span class="chip">MAX</span>`}</div>`).join('')}</div>
        <p class="muted sm">${T('Stadyum kapasitesi', 'Stadium capacity')}: <b>${capacity().toLocaleString(T('tr-TR', 'en-GB'))}</b></p></article>
      ${academyCard()}
      <article class="cr-card"><p class="eyebrow">🔭 ${T('Scout ve altyapı', 'Scouting and academy')} · ${T('gözlemci', 'scouts')} ${busy.length}/${slots}</p>
        ${(S.scouts || []).map(s => `<p class="cr-scouting">${ic('scope')} ${T(`${REG()[s.region].n}: gözlemci çalışıyor, ${s.left} hafta kaldı.`, `${REG()[s.region].n}: scout at work, ${s.left} weeks left.`)}</p>`).join('')}
        <p class="muted sm">${free > 0 ? T('Gözlemci gönder; 3 hafta sonra 3 genç yetenek bulur. Scout ağını geliştirerek aynı anda daha fazla bölge taranır.', 'Send a scout; in 3 weeks they find 3 young talents. Upgrade the scouting network to cover more regions at once.') : T('Tüm gözlemciler görevde. Daha fazla bölge için Scout ağını geliştir.', 'All scouts are busy. Upgrade the scouting network for more regions.')}</p>
        <div class="cr-row wrap">${Object.entries(REG()).map(([k, r]) => `<button class="pill sm ghost" data-scout="${k}" ${busy.includes(k) || free <= 0 ? 'disabled' : ''}>${r.n} · ${M(r.cost)}</button>`).join('')}</div></article>
      </div><div>
      ${(ecoInit(), DK.financePanel.card(T, M, esc, { led: S.led, fin: S.fin, budget: S.budget, squadValue: S.squad.reduce((a, p) => a + (p.loan ? 0 : value(p)), 0), loan: S.loan, dues: S.dues, limit: FN.limit(ecoCtx()), expect: FN.estimate(ecoCtx(), S.teams.length).net, books: S.books }))}
      ${me().identity ? `<details class="cr-card cr-idwrap"><summary>🛡️ ${T('Kulüp kimliğini düzenle', 'Edit club identity')}</summary><div class="cr-idhost"></div></details>` : ''}
      <article class="cr-card"><p class="eyebrow">${T('Kariyer', 'Career')}</p><div class="cr-row wrap"><a class="pill sm ghost" href="#draft">⚽ ${T('Draft Moduna geç', 'Switch to Draft mode')}</a><button class="pill sm" data-a="saves">💾 ${T('Kayıtlar', 'Saves')}</button><button class="pill sm ghost" data-a="reset">🗑️ ${T('Kariyeri sil', 'Delete career')}</button></div></article>
      </div></div>`;
  }

  function bind() {
    const $ = s => host.querySelectorAll(s);
    const ask = (title, text, yes, danger) => UI ? UI.confirm(title, text, yes, null, danger) : Promise.resolve(true);
    const poor = (need, what) => UI ? UI.alert(T('Bütçe Yetersiz', 'Insufficient Budget'), T(`${what} için ${M(need)} gerekiyor; kasada ${M(S.budget)} var.`, `${what} costs ${M(need)}; you have ${M(S.budget)}.`), 'cash') : toast(T('Bütçe yetersiz', 'Not enough budget'));
    // sekme değişince sayfa en üste kayar; yapışkan sekme çubuğu başlıkları örtmez
    const go = k => { tab = k; selSlot = null; editShape = false; render(); scrollTop(); };
    $('[data-tab]').forEach(b => b.onclick = () => go(b.dataset.tab));
    $('[data-spotlight-tab]').forEach(b => b.onclick = () => go(b.dataset.spotlightTab));
    $('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'live') { if (S.xi.filter(Boolean).length < 11) return toast(T('İlk 11 eksik', 'Your XI is incomplete')); cleanBench(); liveMatch(); }
      if (a === 'quick') { if (S.xi.filter(Boolean).length < 11) autoFixXI(); rotate(); cleanBench(); liveMatch(null, true); render(); scrollTop(); openReport(S.matchLog); }
      if (a === 'report') openReport(S.matchLog);
      if (a === 'newseason') { newSeason(); render(); }
      if (a === 'bye') { playBye(); render(); scrollTop(); }
      if (a === 'fixyes') { SM().backup(S, 'manual', T('Lig düzeltmesinden önce', 'Before the league correction')).catch(() => {}); const to = S.leagueFix.to; delete S.leagueFix; relocate(to); if (S.board) S.board = null; news(T(`↩ ${me().name} doğru ligine alındı: ${LG_LABEL()[to]}.`, `↩ ${me().name} moved to the correct league: ${LG_LABEL()[to]}.`), 'big'); save(); render(); }
      if (a === 'fixno') { delete S.leagueFix; save(); render(); }
      if (a === 'saves') DK.savePanel.open(panelCtx());
      if (a === 'auto') { autoXI(); cleanBench(); save(); render(true); }
      if (a === 'autobench') { S.benchManual = false; autoBench(); save(); render(); }
      if (a === 'repay' && S.loan) { const v = Math.min(S.loan.left, Math.max(0, S.budget)); book('out', 'geri', v); S.loan.left = Math.round((S.loan.left - v) * 1e4) / 1e4; if (S.loan.left <= .005) S.loan = null; save(); render(); }
      if (a === 'borrow') { const v = Math.floor(FN.limit(ecoCtx()) * 5) / 10, L2 = FN.borrow(S.loan, v); ask(T(`${M(v)} kredi çekilsin mi?`, `Borrow ${M(v)}?`), T(`Toplam geri ödeme ${M(v * 1.1)}; haftalık ${M(L2.w)}.`, `You repay ${M(v * 1.1)} in total, ${M(L2.w)} a week.`), T('Krediyi çek', 'Take the loan')).then(ok => { if (!ok) return; S.loan = L2; book('in', 'kredi', v); save(); render(); }); }
      if (a === 'cshape') { if (!(S.cf && S.cf.on)) { const had = S.cf && S.cf.s; S.cf = { on: true, s: had || shape().map(q => q.slice()) }; if (had) { S.roles = {}; S.duty = {}; autoXI(); cleanBench(); } save(); } editShape = true; selSlot = null; render(true); }
      if (a === 'cdone') { editShape = false; render(true); }
      if (a === 'bench' && selSlot != null) { S.xi[selSlot] = null; save(); render(); }
      if (a === 'reset') ask(T('Kariyer silinsin mi?', 'Delete this career?'), T('Kariyer listeden kalkar. Son hâli Kayıtlar → Yedekler’de durur; istersen oradan geri alırsın.', 'The career leaves the list. Its last state stays under Saves → Backups, where you can restore it.'), T('Kariyeri sil', 'Delete career'), true).then(async ok => { if (!ok) return; try { await SM().remove(S); } catch (e) { if (!await ask(T('Yedek alınamadı', 'Backup failed'), T('Bu cihazda yedek tutulamıyor. Silersen kariyer geri getirilemez.', 'This device cannot keep a backup. If you delete, the career is gone for good.'), T('Yine de sil', 'Delete anyway'), true)) return; } SM().clearActive(); S = null; refreshSlots(); render(); });
    });
    $('[data-sp]').forEach(b => b.onclick = () => { const o = S.offers[+b.dataset.sp]; S.sponsor = o; book('in', 'sponsor', o.up); S.offers = null; news(T(`🤝 ${o.name} ile sponsorluk imzalandı (+${M(o.up)}).`, `🤝 Sponsorship signed with ${o.name} (+${M(o.up)}).`), 'good'); save(); render(); });
    $('[data-ev]').forEach(b => b.onclick = () => resolve(b.dataset.ev));
    $('[data-f]').forEach(b => b.onclick = () => { if (S.formation === b.dataset.f && !(S.cf && S.cf.on)) return; S.formation = b.dataset.f; if (S.cf) S.cf.on = false; editShape = false; S.roles = {}; S.duty = {}; selSlot = null; autoXI(); cleanBench(); save(); render(true); });
    $('[data-ment]').forEach(b => b.onclick = () => { S.ment = b.dataset.ment; save(); render(); });
    $('[data-plan]').forEach(b => b.onclick = () => { S.style = b.dataset.plan; save(); render(); });
    $('[data-promote]').forEach(b => b.onclick = () => { promote(b.dataset.promote); render(); });
    $('[data-release]').forEach(b => b.onclick = () => { const p = AC(b.dataset.release); if (!p) return; ask(T(`${p.name} akademiden bırakılsın mı?`, `Release ${p.name} from the academy?`), '', T('Bırak', 'Release'), true).then(ok => { if (!ok) return; S.academy = S.academy.filter(x => x !== p); news(T(`👋 ${p.name} akademiden bırakıldı.`, `👋 ${p.name} was released from the academy.`)); save(); render(); }); });
    $('[data-acard]').forEach(b => b.onclick = () => playerCard(b.dataset.acard));
    $('[data-lend]').forEach(b => b.onclick = () => { const p = P(b.dataset.lend); if (!p) return; if (p.lent) { p.lent = null; news(T(`↩ ${p.name} kiralıktan geri çağrıldı.`, `↩ ${p.name} has been recalled.`)); } else { const lower = (S.otherLeagues && Object.values(S.otherLeagues).flat().map(x => CLUB(x.id)).filter(Boolean)) || []; const c = lower.length ? pick(lower) : null; p.lent = { club: c ? c.short || c.name : T('alt lig kulübü', 'a lower-league club') }; S.xi = S.xi.map(id => id === p.id ? null : id); S.bench = (S.bench || []).filter(id => id !== p.id); autoFixXI(); news(T(`🔁 ${p.name} gelişim için ${p.lent.club} kulübüne kiralandı.`, `🔁 ${p.name} loaned to ${p.lent.club} to develop.`)); } save(); render(); });
    $('[data-card]').forEach(b => b.onclick = e => { e.stopPropagation(); playerCard(P(b.dataset.card) ? b.dataset.card : +b.dataset.card); });
    $('[data-ti]').forEach(b => b.onclick = () => { const [k, v] = b.dataset.ti.split(':'); S.ti[k] = v; save(); render(); });
    $('[data-train]').forEach(b => b.onclick = () => { S.training = b.dataset.train; save(); render(); });
    $('[data-focus]').forEach(b => b.onclick = () => { const id = b.dataset.focus; if (S.focus.includes(id)) S.focus = S.focus.filter(x => x !== id); else if (S.focus.length >= 2) return toast(T('En çok 2 oyuncuya odak atanabilir', 'You can focus on at most 2 players')); else S.focus.push(id); save(); render(); });
    $('[data-preset]').forEach(b => b.onclick = () => { const q = PRESETS()[b.dataset.preset]; S.style = q[1]; Object.assign(S.ti, { press: q[2], line: q[3], width: q[4], tempo: q[5] }); save(); render(); });
    $('[data-duty]').forEach(b => b.onclick = () => { if (selSlot == null) return; if (b.dataset.duty === 'des') delete S.duty[selSlot]; else S.duty[selSlot] = b.dataset.duty; save(); render(); });
    if (editShape && S.cf && S.cf.on) $('.cr-pitch.editing [data-slot]').forEach(dragSlot);
    else $('[data-slot]').forEach(b => b.onclick = () => { selSlot = selSlot === +b.dataset.slot ? null : +b.dataset.slot; render(); });
    $('[data-pick]').forEach(b => b.onclick = () => { if (selSlot == null) return toast(T('Önce sahadan bir mevki seç', 'Pick a slot on the pitch first')); const p = P(b.dataset.pick); if (!avail(p)) return; S.xi[selSlot] = p.id; cleanBench(); save(); selSlot = null; render(true); });
    $('[data-bench]').forEach(b => b.onclick = () => { const id = b.dataset.bench; S.benchManual = true; if (S.bench.includes(id)) S.bench = S.bench.filter(x => x !== id); else if (S.bench.length >= BENCH) return toast(T(`Yedek kulübesi dolu (${BENCH}). Önce birini çıkar.`, `The bench is full (${BENCH}). Remove someone first.`)); else S.bench.push(id); save(); render(); });
    $('[data-role]').forEach(s => s.onchange = () => { if (s.value) S.roles[+s.dataset.role] = s.value; else delete S.roles[+s.dataset.role]; save(); render(); });
    $('[data-mf]').forEach(i => { const ev = i.tagName === 'INPUT' ? 'input' : 'change'; i.addEventListener(ev, () => { mFilter.limit=60; const k = i.dataset.mf; mFilter[k] = k === 'max' ? +i.value : i.value; const pos = i.selectionStart; render(); if (k === 'q') { const n = host.querySelector('[data-mf=q]'); n.focus(); n.setSelectionRange(pos, pos); } }); });
    $('[data-more]').forEach(b=>b.onclick=()=>{mFilter.limit=(mFilter.limit||60)+60;render();});
    $('[data-target]').forEach(b=>b.onclick=()=>targetModal(market().find(x=>targetKey(x)===b.dataset.target)));
    $('[data-buy]').forEach(b => b.onclick = () => { const [club, name] = b.dataset.buy.split('|'); const x = market().find(m => m.club === club && m.name === name); if (x) openDeal(x); });
    $('[data-sell]').forEach(b => b.onclick = () => { const p = P(b.dataset.sell); if (!p) return; if (S.squad.length <= MINSQ) return toast(T(`Kadroda en az ${MINSQ} oyuncu olmalı`, `You need at least ${MINSQ} players`)); const pr = Math.round(value(p) * .9 * 10) / 10; ask(T(`${p.name} satılsın mı?`, `Sell ${p.name}?`), T(`Teklif: ${M(pr)}. Oyuncu kadrodan ayrılır.`, `Offer: ${M(pr)}. The player leaves the squad.`), T('Sat', 'Sell')).then(ok => { if (ok) { sell(p); render(); } }); });
    $('[data-sign]').forEach(b => b.onclick = () => { const i = +b.dataset.sign, p = S.scouted[i]; if (!p) return; const c = scoutFee(p); if (S.budget < c) return poor(c, p.name); if (S.squad.length >= MAXSQ) return toast(T('Kadro dolu', 'Squad full')); ask(T(`${p.name} imzalansın mı?`, `Sign ${p.name}?`), T(`${PZ(p.pos)} · ${p.age} yaş · OVR ${p.r} · POT ${p.pot} — imza bedeli ${M(c)}.`, `${PZ(p.pos)} · age ${p.age} · OVR ${p.r} · POT ${p.pot} — signing fee ${M(c)}.`), T('İmzala', 'Sign')).then(ok => { if (!ok) return; S.budget -= c; delete p.exp; delete p.from; S.squad.push(p); S.scouted.splice(S.scouted.indexOf(p), 1); assignNums(); cleanBench(); news(T(`🌟 Genç yetenek ${p.name} imzaladı (POT ${p.pot}).`, `🌟 Young talent ${p.name} signs (POT ${p.pot}).`), 'good'); save(); render(); welcome(p); }); });
    $('[data-scout]').forEach(b => b.onclick = () => { const k = b.dataset.scout, r = REG()[k]; if ((S.scouts || []).length >= scoutSlots() || S.scouts.some(s => s.region === k)) return; if (S.budget < r.cost) return poor(r.cost, T(`${r.n} gözlemcisi`, `A scout in ${r.n}`)); S.budget -= r.cost; S.scouts.push({ region: k, left: 3 }); news(T(`🔭 Gözlemci ${r.n} bölgesine gönderildi.`, `🔭 Scout sent to ${r.n}.`)); save(); render(); });
    $('[data-fac]').forEach(b => b.onclick = () => { const k = b.dataset.fac, c = facCost(k); if (S.budget < c) return poor(c, FAC()[k][0]); S.budget -= c; S.fac[k]++; news(T(`🏗️ ${FAC()[k][0]} seviye ${S.fac[k]} oldu.`, `🏗️ ${FAC()[k][0]} upgraded to level ${S.fac[k]}.`), 'good'); save(); render(); });
    $('[data-club]').forEach(b => b.onclick = () => { const id = b.dataset.club, lg = Object.keys(uniLeagues()).find(l => S.world.leagues[l].includes(id)), c = CLUB(id); if (lg && c) DK.clubCard.open({ T, esc, UI, S, M, pos: PZ, label: x => LG_LABEL()[x] || '', name: c.name, league: LG_LABEL()[lg], logo: jersey(c, { size: 54 }), income: UE().rev(lg), goal: UE().goal(S.uni, id, lg, S.world.leagues[lg].length) }, id); });
    $('[data-fw]').forEach(b => b.onclick = () => { const w = fxWeek == null ? Math.min(S.week, activeWeeks() - 1) : fxWeek; fxWeek = clamp(w + +b.dataset.fw, 0, activeWeeks() - 1); render(); });
    const idh = host.querySelector('.cr-idhost'); if (idh && typeof ClubID !== 'undefined') ClubID.editor(idh, () => { const h = host.querySelector('.cr-head'); if (h) { const m = me(), c = ClubID.get(); Object.assign(m, { name: c.name || m.name, c1: c.c1, c2: c.c2, kit: c.kit, short: c.short || ClubID.autoShort(c.name) }); h.querySelector('h1').textContent = m.name; save(); } });
  }

  /* ---------------- Çoklu Lig Piramidi & UEFA İsviçre Sistemi ---------------- */
  const LG_LABEL = () => ({
    ...Object.fromEntries(Object.entries(EURO_LEAGUES).map(([k,v])=>[k,v.name])),
    TUR_SL: T('Süper Lig', 'Süper Lig'),
    TUR_1L: T('TFF 1. Lig', 'TFF 1. Lig'),
    TUR_2L_BEYAZ: T('TFF 2. Lig Beyaz Grup', 'TFF 2. Lig White Group'),
    TUR_2L_KIRMIZI: T('TFF 2. Lig Kırmızı Grup', 'TFF 2. Lig Red Group')
  });
  const UEFA_LABEL = () => ({
    UEFA_UCL: T('UEFA Şampiyonlar Ligi', 'UEFA Champions League'),
    UEFA_UEL: T('UEFA Avrupa Ligi', 'UEFA Europa League'),
    UEFA_UECL: T('UEFA Konferans Ligi', 'UEFA Conference League')
  });

  /* Dünya: hangi kulüp hangi ligde (S.world). Her kulüp tam olarak bir yerdedir; sezon sonunda LE.applyMoves günceller. */
  const homeLeague = id => { const c = CLUB(id); return c ? c.league || 'TUR_SL' : null; };
  function freshWorld(myId) {
    const own = S.myLeague, leagues = {}, sub = ids => { const l = ids.filter(id => id !== S.replaced && id !== myId); return l; };
    CF.system('TUR').forEach(lg => { leagues[lg] = sub(clubs().filter(c => (c.league || 'TUR_SL') === lg).map(c => c.id)); });
    if (european[own]) leagues[own] = sub(european[own].map(c => c.id));
    leagues[own].push(myId);
    return { leagues, reserve: [] };
  }
  // v1 kaydından dünya: ekrandaki ligler aynen korunur, hiçbir ligde görünmeyen kulüpler yedeğe alınır (yeni sezonda döner)
  function legacyWorld() {
    const own = S.myLeague, foreign = !!european[own], leagues = {}, seen = new Set([S.replaced]), mine = me().id;
    const take = ids => ids.filter(id => id && !seen.has(id) && seen.add(id));
    leagues[own] = take(S.teams.map(t => t.id).filter(id => !foreign || id === mine || (CLUB(id) || {}).league === own));
    CF.system('TUR').forEach(lg => { if (lg !== own) leagues[lg] = take(((S.otherLeagues || {})[lg] || []).map(r => r.id)); });
    return { leagues, reserve: take(clubs().map(c => c.id)) };
  }
  function setupSeason() {
    const lg = S.myLeague, m = me(), old = new Map(S.teams.map(t => [t.id, t]));
    S.teams = S.world.leagues[lg].filter(id => id !== m.id).map(id => { const c = CLUB(id) || old.get(id); return c && { id, name: c.name, short: c.short, c1: c.c1, c2: c.c2, league: lg }; }).filter(Boolean).concat([m]);
    S.table = freshTable(); S.results = []; S.fix = LE.fixtures(S.teams.map(t => t.id), RND);
    if (S.uni) Object.values(uniLeagues()).flat().forEach(id => { if (id !== m.id) UE().ensure(S.uni, id, homeLeague(id) || lg, squadRows(id)); });
    initOtherLeaguesAndUEFA(true);
  }
  // kulübü sezon başında başka lige taşır (yalnız eski kayıt düzeltmeleri)
  function relocate(to) { const m = me(); S.world = Object.assign(S.world, LE.applyMoves('TUR', S.world, [{ id: m.id, from: S.myLeague, to }], { home: homeLeague, keep: m.id })); S.myLeague = to; S.myUefa = null; setupSeason(); }
  function applyOutcome(out, rank) {
    const own = S.myLeague || 'TUR_SL', m = me(), mv = out.moves.find(x => x.id === m.id);
    S.world = Object.assign(S.world || legacyWorld(), LE.applyMoves('TUR', S.world || legacyWorld(), out.moves, { home: homeLeague, keep: m.id }));
    if (european[own]) S.world.leagues[own] = european[own].map(c => c.id).filter(id => id !== S.replaced && id !== m.id).concat([m.id]);
    S.myUefa = CF.league(own).europe[rank - 1] || null;
    if (S.myUefa) news(T(`🌍 ${m.name} yeni sezonda ${UEFA_LABEL()[S.myUefa]} (36 takımlı İsviçre Sistemi) bileti aldı!`, `🌍 ${m.name} qualify for the ${UEFA_LABEL()[S.myUefa]} next season!`), 'big');
    if (mv) {
      if (mv.type === 'promotion') news(T(`🎉 TEBRİKLER! ${m.name} ${LG_LABEL()[mv.to]} ligine yükseldi!`, `🎉 PROMOTED! ${m.name} move up to ${LG_LABEL()[mv.to]}!`), 'big');
      else news(T(`📉 ${m.name} ${LG_LABEL()[mv.to]} ligine düştü.`, `📉 ${m.name} were relegated to ${LG_LABEL()[mv.to]}.`), 'bad');
      S.myLeague = mv.to;
    }
    S.lastSeason = { season: out.season || S.season, year: S.year, champions: out.champions, moves: out.moves, playoffs: out.playoffs };
  }
  /* Tek seferlik dönüşümler (DOKSAN.migration sırayla ve bir kez çalıştırır) */
  const STEPS = {
    2: () => {
      S.sid = S.sid || 'k' + (S.created || Date.now()).toString(36); S.myLeague = S.myLeague || 'TUR_SL';
      if (!S.otherLeagues) { const mine = new Set(S.teams.map(t => t.id)); S.world = freshWorld(me().id); Object.keys(S.world.leagues).forEach(lg => { S.world.leagues[lg] = S.world.leagues[lg].filter(id => !mine.has(id)); }); S.world.leagues[S.myLeague] = [...mine]; initOtherLeaguesAndUEFA(false); }
      S.world = legacyWorld();
      S.otherRounds = Object.fromEntries(Object.keys(S.otherLeagues).map(lg => [lg, S.week]));
      const d = DK.migration.diagnosePromotion(S), up = S.myLeague === 'TUR_1L' ? 'TUR_SL' : 'TUR_1L';
      if (d === 'missed') { relocate(up); news(T(`🏆 Eski kayıt düzeltildi: ${me().name} şampiyonluk sonrası ${LG_LABEL()[up]} ligine yükseltildi.`, `🏆 Save repaired: ${me().name} have been promoted to ${LG_LABEL()[up]} after winning the title.`), 'big'); }
      if (d === 'double') S.leagueFix = { to: 'TUR_1L' }; // kendiliğinden değiştirilmez; Kulüp Merkezi'nde sorulur
    },
    3: () => { startUniverse(); } // rakip kadrolar bugünkü hâliyle canlı dünyaya geçer; güçleri değişmez
  };
  function initOtherLeaguesAndUEFA(resetUefa) {
    if (!S) return;
    S.otherLeagues = {}; S.otherRounds = {};
    CF.system('TUR').forEach(lg => {
      if (lg === S.myLeague) return;
      S.otherLeagues[lg] = S.world.leagues[lg].map(CLUB).filter(Boolean).map(c => ({
        id: c.id, name: c.name, short: c.short,
        str: strOf(c.id),
        p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0
      }));
      S.otherRounds[lg] = 0;
    });
    if (resetUefa || S.uefaState === undefined) buildUefaSwissStage();
  }
  // diğer liglerin fikstürü kaydedilmez: aynı kariyer/sezon/lig için her zaman aynı üretilir
  const fixCache = new Map();
  function otherFixtures(lg) {
    const ids = S.otherLeagues[lg].map(r => r.id).sort(), key = [S.created, S.season, lg, ids.join()].join('|');
    if (!fixCache.has(key)) { if (fixCache.size > 12) fixCache.clear(); fixCache.set(key, LE.fixtures(ids, DK.random.create(key))); }
    return fixCache.get(key);
  }

  function buildUefaSwissStage() {
    if (typeof CAREER_2026_EXPANSION === 'undefined' || !S.myUefa) { S.uefaState = null; return; }
    const cupId = S.myUefa, isUECL = cupId === 'UEFA_UECL';
    const plan = isUECL ? [2, 6, 10, 14, 18, 22] : [2, 5, 9, 13, 17, 21, 25, 29], len = activeWeeks();
    const matchWeeks = plan[plan.length - 1] < len ? plan : plan.map((_, i) => Math.floor((i + 1) * len / (plan.length + 1))); // kısa ligde takvime sığdır
    const pool = CAREER_2026_EXPANSION.UEFA_CLUBS.filter(c => c.uefa === cupId).slice(0, 35);
    while (pool.length < 35) {
      const idx = pool.length + 1;
      pool.push({ id: `eu_${cupId}_${idx}`, name: `Avrupa FK ${idx}`, short: `EU${idx}`, country: 'EUR', uefa: cupId, coef: 30 + idx, ovr: isUECL ? 73 : cupId === 'UEFA_UEL' ? 77 : 81, c1: '#003399', c2: '#FFCC00' });
    }
    const myEntry = { id: me().id, name: me().name, short: me().short, country: 'TUR', uefa: cupId, coef: 45, ovr: rating(), c1: me().c1, c2: me().c2, me: true };
    const all36 = pool.concat([myEntry]).sort((a, b) => b.coef - a.coef);
    const opponents = pool.slice().sort(() => RND() - .5).slice(0, matchWeeks.length);
    const myMatches = opponents.map((opp, i) => ({
      week: matchWeeks[i], home: i % 2 === 0,
      opp: { id: opp.id, name: opp.name, short: opp.short, ovr: opp.ovr, c1: opp.c1, c2: opp.c2 },
      played: false, gh: null, ga: null
    }));
    const table = {};
    all36.forEach(t => { table[t.id] = { id: t.id, name: t.name, short: t.short, ovr: t.ovr, me: !!t.me, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }; });
    S.uefaState = { cupId, name: UEFA_LABEL()[cupId], matchWeeks, myMatches, table };
  }

  function simOtherLeaguesAndUEFA(weekIdx) {
    if (S.otherLeagues) {
      S.otherRounds = S.otherRounds || {};
      Object.entries(S.otherLeagues).forEach(([lg, list]) => {
        const fx = otherFixtures(lg), row = new Map(list.map(r => [r.id, r])), mine = activeWeeks(), end = weekIdx + 1 >= mine;
        const until = end ? fx.length : Math.min(fx.length, Math.floor((weekIdx + 1) * fx.length / mine)); // hafta sayısı farklı ligler aynı anda biter
        for (let w = S.otherRounds[lg] || 0; w < until; w++) fx[w].forEach(([h, a]) => {
          const H = row.get(h), A = row.get(a);
          const gh = poisson(Math.max(.3, 1.3 * Math.exp((H.str - A.str) / 14)));
          const ga = poisson(Math.max(.3, 1.1 * Math.exp((A.str - H.str) / 14)));
          H.p++; A.p++; H.gf += gh; H.ga += ga; A.gf += ga; A.ga += gh;
          if (gh > ga) { H.w++; A.l++; H.pts += 3; } else if (gh < ga) { A.w++; H.l++; A.pts += 3; } else { H.d++; A.d++; H.pts++; A.pts++; }
        });
        S.otherRounds[lg] = Math.max(S.otherRounds[lg] || 0, until);
        list.sort(LE.compare);
      });
    }
    const U = S.uefaState; if (!U) return;
    const m = U.myMatches.find(x => x.week === weekIdx && !x.played); if (!m) return;
    const myPow = rating(), opPow = m.opp.ovr;
    const mineU = myTeamNow(), oppU = plainTeam(m.opp.name, opPow), ru = m.home ? ME.play({ home: mineU, away: oppU, rng: RND }) : ME.play({ home: oppU, away: mineU, rng: RND }), gh = ru.gh, ga = ru.ga;
    m.played = true; m.gh = gh; m.ga = ga;
    const myGf = m.home ? gh : ga, myGa = m.home ? ga : gh;
    const applyRow = (r, f, a) => { if (!r) return; r.p++; r.gf += f; r.ga += a; if (f > a) { r.w++; r.pts += 3; } else if (f < a) r.l++; else { r.d++; r.pts++; } };
    applyRow(U.table[me().id], myGf, myGa); applyRow(U.table[m.opp.id], myGa, myGf);
    const others = Object.values(U.table).filter(x => x.id !== me().id && x.id !== m.opp.id).sort(() => RND() - .5);
    for (let i = 0; i + 1 < others.length; i += 2) {
      const A = others[i], B = others[i + 1];
      const g1 = poisson(clamp(1.25 * Math.exp((A.ovr - B.ovr) / 14), .3, 3.2)), g2 = poisson(clamp(1.15 * Math.exp((B.ovr - A.ovr) / 14), .3, 3.2));
      applyRow(A, g1, g2); applyRow(B, g2, g1);
    }
    const winBonus = U.cupId === 'UEFA_UCL' ? 2.1 : U.cupId === 'UEFA_UEL' ? 0.65 : 0.4;
    book('in', 'avrupa', myGf > myGa ? winBonus : myGf === myGa ? winBonus * .35 : 0);
    const uRank = Object.values(U.table).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga)).findIndex(x => x.me) + 1;
    news(`🌍 ${U.name}: ${m.home ? me().name : m.opp.name} ${gh}–${ga} ${m.home ? m.opp.name : me().name} (İsviçre Ligi Sırası: #${uRank}/36)`, myGf > myGa ? 'good' : myGf === myGa ? '' : 'bad');
  }

  const ROUND = () => ({ quarter: T('Çeyrek final', 'Quarter-final'), semi: T('Yarı final', 'Semi-final'), final: 'Final' });
  // sezon sonu özeti: bütün liglerin şampiyonları, yükselen/düşenler ve oynanan play-off maçları
  function outcomeHTML(o) {
    if (!o) return '';
    const L = LG_LABEL(), nm = id => id === me().id ? `<b>${esc(clubName(id))}</b>` : esc(clubName(id)), mvs = (from, type) => o.moves.filter(m => m.from === from && m.type === type).map(m => nm(m.id)).join(', ');
    return `<div class="dk-outcome">${Object.keys(o.champions).map(lg => `<p><b>${esc(L[lg])}</b><span>🏆 ${nm(o.champions[lg])}</span>${mvs(lg, 'promotion') ? `<span class="up">▲ ${mvs(lg, 'promotion')}</span>` : ''}${mvs(lg, 'relegation') ? `<span class="down">▼ ${mvs(lg, 'relegation')}</span>` : ''}</p>`).join('')}
      ${o.playoffs.map(po => `<details ${po.seeds.includes(me().id) ? 'open' : ''}><summary>Play-off · ${esc(po.league === 'final' ? T('TFF 2. Lig büyük final', 'TFF 2. Lig grand final') : L[po.league])}</summary><ul class="cr-fix">${po.matches.map(m => `<li class="${m.h === me().id || m.a === me().id ? 'me' : ''}"><span>${esc(clubName(m.h))}</span><b>${m.gh} – ${m.ga}${m.pens ? `<small>${T('pen', 'pens')} ${m.pens[0]}–${m.pens[1]}</small>` : m.et ? `<small>${T('uzatma', 'aet')}</small>` : `<small>${ROUND()[m.round] || ''}</small>`}</b><span>${esc(clubName(m.a))}</span></li>`).join('')}</ul></details>`).join('')}</div>`;
  }
  const ZCLS = { direct: 'cl', europe: 'cl', playoff: 'po', relegation: 'rel' };
  function zoneLegend(lg) {
    const L = CF.league(lg), out = [];
    if (L.direct) out.push(`${ic('sqb')} ${T(L.direct > 1 ? `İlk ${L.direct}: doğrudan yükselir` : 'Şampiyon: doğrudan yükselir', L.direct > 1 ? `Top ${L.direct}: promoted` : 'Champions: promoted')}`);
    if (L.europe.length) out.push(`${ic('sqb')} ${T(`İlk ${L.europe.length}: Avrupa`, `Top ${L.europe.length}: Europe`)}`);
    if (L.playoff) out.push(`<i class="dk-po"></i> ${L.playoff[0]}–${L.playoff[1]}: play-off`);
    if (L.relegate) out.push(`${ic('rc')} ${T(`Son ${L.relegate}: küme düşme hattı`, `Bottom ${L.relegate}: relegation zone`)}`);
    return out.join(' · ');
  }

  function uefaAndPyramidHTML() {
    let out = '';
    if (S.uefaState) {
      const U = S.uefaState, uRows = Object.values(U.table).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga));
      const myR = uRows.findIndex(x => x.me) + 1;
      out += `<article class="cr-card"><p class="eyebrow">🌍 ${esc(U.name)} · ${T('İsviçre Sistemi (36 Takım)', 'Swiss Stage (36 Teams)')} · #${myR}/36</p>
        <ul class="cr-fix">${U.myMatches.map(m => `<li class="me"><span>H${m.week + 1} · ${esc(m.home ? me().name : m.opp.name)}</span><b>${m.played ? m.gh + ' – ' + m.ga : 'vs'}</b><span>${esc(m.home ? m.opp.name : me().name)}</span></li>`).join('')}</ul>
        <details style="margin-top:8px"><summary style="cursor:pointer;font-weight:700;font-size:13px">${T('36 Takımlı UEFA Puan Durumunu Gör', 'View 36-Team UEFA League Table')}</summary>
        <div class="cr-table-wrap" style="max-height:260px;overflow:auto;margin-top:8px"><table class="cr-table"><thead><tr><th>#</th><th>${T('Kulüp', 'Club')}</th><th>O</th><th>AV</th><th>P</th></tr></thead><tbody>
        ${uRows.map((r, i) => `<tr class="${r.me ? 'me' : ''} ${i < 8 ? 'cl' : i >= 24 ? 'rel' : ''}"><td>${i + 1}</td><td><b>${esc(r.name)}</b></td><td>${r.p}</td><td>${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`).join('')}
        </tbody></table></div></details></article>`;
    }
    if (S.otherLeagues) {
      out += `<article class="cr-card"><p class="eyebrow">🇹🇷 ${T('Türkiye Lig Piramidi Canlı Durum', 'Turkish League Pyramid Standings')}</p>
        ${Object.entries(S.otherLeagues).map(([lg, list]) => `<details style="margin-bottom:6px"><summary style="cursor:pointer;font-weight:700;font-size:13px">${esc(LG_LABEL()[lg] || lg)} (${T('Lider', 'Leader')}: ${esc(list[0] ? list[0].name : '-')})</summary>
          <div class="cr-table-wrap" style="max-height:200px;overflow:auto;margin-top:6px"><table class="cr-table"><thead><tr><th>#</th><th>${T('Takım', 'Team')}</th><th>O</th><th>AV</th><th>P</th></tr></thead><tbody>
          ${list.map((r, i) => `<tr class="${ZCLS[CF.zone(lg, i + 1, list.length)] || ''}"><td>${i + 1}</td><td>${S.uni.clubs[r.id] ? `<button type="button" class="dk-clubbtn" data-club="${esc(r.id)}">${esc(r.name)}</button>` : esc(r.name)}</td><td>${r.p}</td><td>${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`).join('')}
          </tbody></table></div></details>`).join('')}</article>`;
    }
    return out;
  }

  /* ---------------- kayıt: açma, kurtarma, kariyerler ---------------- */
  // Kaydı belleğe alır. Eski sürüm kaydı önce aynen yedeklenir, sonra dönüştürülür; dönüşüm doğrulanmazsa asıl kayda dokunulmaz.
  function adopt(s, raw) {
    const text = raw || JSON.stringify(s), old = (s.schema || 1) < CF.SCHEMA, MG = DK.migration;
    try {
      S = s; MG.repair(S); if (!S.myLeague) S.myLeague = 'TUR_SL';
      MG.migrate(S, STEPS); syncSavedAges(); migrate();
      const bad = MG.verify(JSON.parse(text), S); if (bad) throw new Error(bad);
    } catch (e) { S = null; recovery = { why: String(e && e.message || e), raw: text, safe: false, found: null }; secure(); return false; }
    if (old) { const g = SM().guard(text, S.sid); if (g !== true) { SM().hold(); g.then(() => SM().release()); } }
    // sezon bitmiş ama sezon sonu ekranı kaybolmuşsa oyunu kilitli bırakma
    if (S.week >= activeWeeks() && !(S.pending && S.pending.kind === 'season')) { const h = S.history[0]; S.pending = null; if (h && h.season === S.season) S.pending = { kind: 'season', season: S.season, rank: h.rank, champ: h.champ, prize: h.prize, top: h.top, topg: '', nextLeague: h.nextLeague || S.myLeague, movementType: h.move || '', outcome: resolveOutcome(h.nextLeague ? { id: me().id, to: h.nextLeague } : null) }; else seasonEnd(); const mv = S.pending.outcome.moves.find(m => m.id === me().id); if (mv) { S.pending.nextLeague = mv.to; S.pending.movementType = mv.type; } }
    recovery = null; return true;
  }
  function secure() { const R = recovery; if (!R) return; SM().quarantine(R.raw, R.why).then(ok => { R.safe = ok; return SM().recover(); }).catch(() => null).then(f => { R.found = f; if (recovery === R && !S) render(); }); }
  const recoveryHTML = () => !recovery ? '' : `<section class="dk-recover" role="alert"><p class="eyebrow">${T('KAYIT OKUNAMADI','SAVE COULD NOT BE READ')}</p><h2>${T('Kariyerin silinmedi', 'Your career has not been deleted')}</h2><p>${T('Kayıt dosyası bozulmuş görünüyor; aynısı ayrı bir yerde saklandı.', 'The save looks damaged; an exact copy has been kept.')} ${recovery.found ? T('Sağlam bir kopya bulundu', 'A healthy copy was found') + `: <b>${esc((recovery.found.state.teams.find(t => t.me) || {}).name)}</b>, ${T('sezon', 'season')} ${recovery.found.state.season}, ${T('hafta', 'week')} ${recovery.found.state.week + 1} (${esc(recovery.found.from)}).` : T('Sağlam bir ikinci kopya bulunamadı.', 'No healthy second copy was found.')}</p><div class="cr-row wrap">${recovery.found ? `<button class="pill" data-rec="use">${T('Sağlam kopyadan devam et', 'Continue from the healthy copy')}</button>` : ''}<button class="pill ghost" data-rec="raw">${T('Bozuk kaydı indir', 'Download the damaged save')}</button></div></section>`;
  const refreshSlots = () => SM().slots().then(l => { const ch = JSON.stringify(l.map(x => x.sid)) !== JSON.stringify(slotList.map(x => x.sid)); slotList = l; if (!S && ch && host) render(); }).catch(() => { slotList = []; });
  async function openSlot(sid) {
    try { const s = await SM().slot(sid); if (!s) return toast(T('Bu kayıt okunamadı; Kayıtlar → Yedekler’e bak', 'This save could not be read; check Saves → Backups'));
      if (S) await SM().park(S); if (adopt(s)) SM().save(S, true); tab = 'center'; render(); window.scrollTo(0, 0); return true; } catch (e) { toast(T('Kariyer açılamadı', 'Could not open the career')); }
  }
  // kayıt penceresinin kariyerle konuştuğu tek yer
  const panelCtx = () => ({ T, esc, UI, toast, label: x => LG_LABEL()[x] || '', sm: SM(), state: () => S, openSlot,
    use: async s => { if (S) { await SM().backup(S, 'restore', T('Geri yüklemeden önce', 'Before restoring')); if (S.sid !== s.sid) await SM().park(S); } if (adopt(s)) SM().save(S, true); await SM().flush(); tab = 'center'; render(); return !!S; },
    fresh: async () => { if (S) await SM().park(S); S = null; await refreshSlots(); render(); window.scrollTo(0, 0); }, refresh: refreshSlots });
  function open(el) {
    host = el; shownTab = null; tab = 'center'; fxWeek = null; selSlot = null; S = null; recovery = null;
    const r = SM().read();
    if (r.status === 'ok') { if (adopt(r.state, r.raw)) save(); }
    else if (r.status === 'corrupt') { recovery = { why: r.why, raw: r.raw, safe: false, found: null }; secure(); }
    setupLeague = S?.league || 'tr'; render(); refreshSlots();
    DK.logo.play({ line: T('90 dakika. Bir ömürlük kariyer.', '90 minutes. A lifetime in football.'), skip: T('Geçmek için dokun', 'Tap to skip') });
    const cur = S; if (cur) SM().newer(cur).then(n => { if (n && S === cur) { adopt(n); SM().save(S, true); render(); } }).catch(() => {});
  }
  // test ve diğer modüller için küçük bir API
  return { open, state: () => S, _seed: DK.random.seed, _create: (kind, id, lg) => { setupLeague = lg || 'tr'; create(kind, id); return S; }, _newSeason: newSeason, _bye: playBye, _saves: SM, _adopt: adopt, _relocate: relocate, report: () => openReport(S && S.matchLog), _deal: openDeal, _str: id => strOf(id), _buy: buy, _sell: sell, _market: market, _sim: (n) => { for (let i = 0; i < (n || 1) && S && S.week < activeWeeks(); i++) { if (!S.sponsor && S.offers) { S.sponsor = S.offers[0]; book('in', 'sponsor', S.sponsor.up); S.offers = null; } if (S.pending && S.pending.kind === 'event') resolve(S.pending.ch[0][1]); if (!playBye()) { rotate(); liveMatch(null, true); } } } };
})();
