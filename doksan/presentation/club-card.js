/* DOKSAN — rakip kulüp penceresi ve dünya haberleri. Yalnız gösterir; bütün sayılar kariyer kaydındaki gerçek değerlerdir. */
(root => {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {};
  const L = T => ({
    ph: { dengeli: T('Dengeli', 'Balanced'), kisa: T('Kısa pas', 'Short passing'), kanat: T('Kanat oyunu', 'Wing play'), arapas: T('Ara pas', 'Through balls'), uzun: T('Uzun top', 'Long ball'), kontra: T('Kontra atak', 'Counter-attack') },
    ch: { temkinli: T('Temkinli', 'Cautious'), hirsli: T('Hırslı', 'Ambitious'), sabirli: T('Sabırlı', 'Patient'), genclik: T('Gençlere güvenir', 'Youth-minded'), savurgan: T('Savurgan', 'Free-spending') },
    goal: { sampiyonluk: T('Şampiyonluk', 'Win the title'), avrupa: T('Avrupa bileti', 'Reach Europe'), yukselme: T('Yükselmek', 'Promotion'), playoff: 'Play-off', orta: T('Orta sıra', 'Mid-table'), kume: T('Ligde kalmak', 'Stay up') }
  });
  function open(c, id) {
    const { T, esc, UI, S } = c, u = S.uni && S.uni.clubs[id], sq = u && S.uni.squads[id]; if (!u) return;
    const X = L(T), avg = Math.round(sq.reduce((a, p) => a + p[3], 0) / sq.length * 10) / 10, money = u.debt ? T('Borçlu, satışa açık', 'In debt, open to sales') : u.b < c.income * .15 ? T('Kasa dar', 'Tight') : u.b > c.income * .9 ? T('Zengin', 'Wealthy') : T('Dengeli', 'Stable');
    const row = (k, v) => `<div><small>${k}</small><b>${v}</b></div>`;
    UI.modal(`<div class="dk-club-head">${c.logo}<div><p class="eyebrow">${esc(c.league)}</p><h3>${esc(c.name)}</h3></div></div>
      <div class="cr-stats dk-club-grid">${row(T('Teknik direktör', 'Manager'), esc(u.co.n))}${row(T('Oyun anlayışı', 'Style'), X.ph[u.ph])}${row(T('Yönetim', 'Board'), X.ch[u.ch])}${row(T('Sezon hedefi', 'Season goal'), X.goal[c.goal])}${row(T('İtibar', 'Reputation'), u.rep + '/100')}${row(T('Mali durum', 'Finances'), money)}${row(T('Bütçe', 'Budget'), c.M(Math.max(0, u.b)))}${row(T('Altyapı', 'Academy'), u.yth + '/5')}${row(T('Yaş ortalaması', 'Average age'), avg.toLocaleString(T('tr-TR', 'en-GB')))}</div>
      <h4>${T('Kadro', 'Squad')} (${sq.length})</h4><div class="cr-table-wrap dk-club-sq"><table class="cr-table"><thead><tr><th>${T('Oyuncu', 'Player')}</th><th>${T('Mevki', 'Pos')}</th><th>${T('Yaş', 'Age')}</th><th>${T('Güç', 'OVR')}</th></tr></thead><tbody>${sq.slice().sort((a, b) => b[2] - a[2]).map(p => `<tr><td>${esc(p[0])}</td><td>${c.pos(p[1])}</td><td>${p[3]}</td><td><b>${p[2]}</b></td></tr>`).join('')}</tbody></table></div>
      ${u.h.length ? `<h4>${T('Son sezonlar', 'Recent seasons')}</h4><ul class="dk-list">${u.h.slice().reverse().map(h => `<li><span>${h[0]}/${String(h[0] + 1).slice(2)} · ${esc(c.label(h[1]))}</span><b>${h[2]}.</b></li>`).join('')}</ul>` : ''}`, { cls: 'dk-savebox', label: c.name });
  }
  // olay → tek satır metin
  function line(T, e, nm, M, pos) {
    const X = L(T), c = nm(e.id);
    if (e.k === 'tr') return `💸 ${e.n} (${pos(e.pos)}, ${e.r}): ${nm(e.from)} → ${c}, ${M(e.fee)}`;
    if (e.k === 'td') return T(`🧥 ${c}, ${e.a} ile yollarını ayırdı. Yeni teknik direktör: ${e.b} (${X.ph[e.ph]}).`, `🧥 ${c} parted with ${e.a}. New manager: ${e.b} (${X.ph[e.ph]}).`);
    if (e.k === 'kriz') return T(`📉 ${c} borca girdi; oyuncularını satışa çıkarıyor.`, `📉 ${c} are in debt and selling players.`);
    if (e.k === 'duzeldi') return T(`📈 ${c} borcunu kapattı.`, `📈 ${c} cleared their debt.`);
    if (e.k === 'genc') return T(`🌱 ${c} altyapısından ${e.n} çıktı (${pos(e.pos)}, ${e.r}).`, `🌱 ${e.n} emerges from the ${c} academy (${pos(e.pos)}, ${e.r}).`);
    return '';
  }
  D.clubCard = { open, line, labels: L };
})(typeof globalThis !== 'undefined' ? globalThis : this);
