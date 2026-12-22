/* DOKSAN — kayıt denetimi ve tek yönlü, bir kez çalışan dönüşümler.
   Kural: her dönüşüm S.schema numarasıyla işaretlenir; işaretli kayıtta bir daha çalışmaz.
   S.v (=1) değişmez: yayındaki eski sürüm de bu kayıtları açabilir. */
(root => {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {}, cfg = D.config;
  const arr = Array.isArray, obj = x => !!x && typeof x === 'object' && !arr(x);

  // Kayıt açılabilir mi? '' = evet, aksi hâlde neden
  function problem(s) {
    if (!obj(s)) return 'nesne değil';
    if (s.v !== 1) return 'bilinmeyen kayıt sürümü: ' + String(s.v).slice(0, 12);
    if ((s.schema || 1) > cfg.SCHEMA) return 'daha yeni sürümün kaydı';
    if (!arr(s.squad) || !s.squad.length || !s.squad.every(p => obj(p) && p.id && p.name)) return 'kadro okunamıyor';
    if (!arr(s.teams) || s.teams.length < 2 || !s.teams.every(t => obj(t) && t.id && t.name)) return 'takım listesi okunamıyor';
    if (s.teams.filter(t => t.me).length !== 1) return 'yönetilen kulüp bulunamıyor';
    if (!arr(s.fix) || !s.fix.length || !s.fix.every(arr)) return 'fikstür okunamıyor';
    if (!obj(s.table)) return 'puan tablosu okunamıyor';
    if (!Number.isInteger(s.week) || s.week < 0 || !Number.isInteger(s.season) || s.season < 1 || !Number.isFinite(s.budget)) return 'sezon bilgisi okunamıyor';
    return '';
  }
  // Oyunu kilitlemeyen eksikleri tamamlar; yapılan onarımları döndürür
  function repair(s) {
    const done = [];
    const row = () => ({ p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] });
    s.teams.forEach(t => { if (!obj(s.table[t.id])) { s.table[t.id] = row(); done.push('tablo satırı: ' + t.id); } else if (!arr(s.table[t.id].form)) { s.table[t.id].form = []; done.push('form: ' + t.id); } });
    for (const k of ['results', 'news', 'history', 'xi', 'removed']) if (!arr(s[k])) { s[k] = []; done.push(k); }
    for (const k of ['added', 'roles']) if (!obj(s[k])) { s[k] = {}; done.push(k); }
    const seen = new Set(); s.squad.forEach(p => { if (seen.has(p.id)) { p.id = p.id + '-' + seen.size; done.push('oyuncu kimliği: ' + p.name); } seen.add(p.id); });
    return done;
  }

  const sameSeason = (n, s) => n && (n.s === s.season || n.s === s.season - 1);
  // Yeni sezon başında, geçen sezonun yükselmesi ilan edilmiş mi?
  const promoNews = s => (s.news || []).filter(n => sameSeason(n, s) && /ligine yükseldi!|PROMOTED!/.test(n.t || ''));
  const repairNews = s => (s.news || []).filter(n => sameSeason(n, s) && /^🏆 (Eski kayıt düzeltildi|Save repaired)/.test(n.t || ''));
  /* Eski iki hata için teşhis (yalnız sezon başında, hiçbir maç oynanmadan):
     'missed'  : şampiyon olmuş ama lig atlatılmamış  → bir kez yükselt
     'double'  : hem yükselmiş hem de açılışta ikinci kez yükseltilmiş → karar kullanıcının */
  function diagnosePromotion(s) {
    const prev = (s.history || [])[0], L = cfg.league(s.myLeague);
    if (s.week !== 0 || (s.pending && s.pending.kind === 'season') || !prev || prev.season !== s.season - 1 || prev.rank !== 1) return null;
    if (promoNews(s).length && repairNews(s).length && L.system === 'TUR' && L.tier === 1) return 'double';
    if (L.system === 'TUR' && L.tier > 1 && !promoNews(s).length && !repairNews(s).length && !prev.nextLeague) return 'missed';
    return null;
  }

  // Dönüşüm sırasında kaybolmaması gerekenler
  const essence = s => JSON.stringify([s.created, s.kind, s.season, s.year, s.week, s.budget, s.pop, s.squad.map(p => [p.name, p.pos, p.r, p.pot, p.g, p.a]), (s.history || []).map(h => [h.season, h.rank, h.pts, h.champ]), s.fac, (s.academy || []).map(p => p.id), (s.teams.find(t => t.me) || {}).id]);
  function verify(before, after) {
    const bad = problem(after); if (bad) return bad;
    return essence(before) === essence(after) ? '' : 'dönüşüm sonrası kadro/bütçe/geçmiş farklı';
  }

  /* steps: { 2: (s, ctx) => … } — ctx kulüp verisi ve kurulum işlevlerini kariyerden alır */
  function migrate(s, steps) {
    const ran = [];
    for (let v = (s.schema || 1) + 1; v <= cfg.SCHEMA; v++) { if (steps[v]) steps[v](s); s.schema = v; ran.push(v); }
    return ran;
  }
  D.migration = { problem, repair, diagnosePromotion, essence, verify, migrate };
  if (typeof module !== 'undefined') module.exports = D.migration;
})(typeof globalThis !== 'undefined' ? globalThis : this);
