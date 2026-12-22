/* DOKSAN — finans kartı: gelir tablosu, nakit, borç, taksit ve geçmiş sezonlar. Yalnız HTML üretir. */
(root => {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {}, F = () => D.finance;
  const L = T => ({
    in: { bilet: T('Maç bileti', 'Match tickets'), kombine: T('Kombine', 'Season tickets'), loca: T('VIP loca', 'VIP boxes'), magaza: T('Mağaza', 'Club shop'), forma: T('Forma satışı', 'Shirt sales'), sponsor: T('Sponsorluk', 'Sponsorship'), yayin: T('Yayın geliri', 'TV income'), avrupa: T('Avrupa kupası', 'European cup'), odul: T('Lig ödülü', 'League prize'), satis: T('Oyuncu satışı', 'Player sales'), kredi: T('Kredi', 'Loan'), kasa: T('Başkan desteği', 'Owner support') },
    out: { maas: T('Futbolcu maaşları', 'Player wages'), prim: T('Galibiyet primi', 'Win bonuses'), ekip: T('Teknik ekip', 'Staff'), tesis: T('Tesis bakımı', 'Facility upkeep'), stad: T('Stadyum gideri', 'Matchday costs'), seyahat: T('Seyahat', 'Travel'), altyapi: T('Altyapı', 'Academy'), transfer: T('Transfer', 'Transfers'), menajer: T('Menajer komisyonu', 'Agent fees'), taksit: T('Transfer taksiti', 'Instalments'), geri: T('Kredi ödemesi', 'Loan repayment'), vergi: T('Vergi', 'Tax') }
  });
  // o: { led, fin, budget, squadValue, loan, dues, limit, expect, books }
  function card(T, M, esc, o) {
    const K = v => Math.abs(v) >= 1 ? M(v) : Math.round(v * 1000) + T(' bin €', 'k €'); // küçük kalemler bin € ile okunur
    const lb = L(T), led = o.led, wk = o.fin && o.fin.in ? o.fin : { in: {}, out: {} }, S = F().sum, I = S(led.in), O = S(led.out), other = o.budget - led.open - I + O;
    const rows = k => Object.keys(lb[k]).filter(x => led[k][x] || wk[k][x]).map(x => `<tr><td>${lb[k][x]}</td><td>${wk[k][x] ? K(wk[k][x]) : '—'}</td><td>${K(led[k][x] || 0)}</td></tr>`).join('');
    const sg = v => (v >= 0 ? '+' : '−') + K(Math.abs(v)), due = o.dues.reduce((a, d) => a + d.w * d.left, 0), debt = o.loan ? o.loan.left : 0, net = o.budget - led.open;
    return `<article class="cr-card dk-fin"><p class="eyebrow">${T('Finans', 'Finances')} · ${T(`Sezon ${led.s}`, `Season ${led.s}`)}</p>
      <div class="dk-fin-top"><div><small>${T('Kasa', 'Cash')}</small><b>${M(o.budget)}</b></div><div><small>${T('Bu sezon', 'This season')}</small><b class="${net >= 0 ? 'up' : 'down'}">${sg(net)}</b></div><div><small>${T('Borç', 'Debt')}</small><b class="${debt ? 'down' : ''}">${K(debt)}</b></div><div><small>${T('Kadro değeri', 'Squad value')}</small><b>${M(o.squadValue)}</b></div></div>
      <p class="dk-fin-note ${o.expect < 0 ? 'bad' : 'ok'}">${o.expect < 0 ? T(`Bu maaş yüküyle transfersiz bir sezon yaklaşık ${K(-o.expect)} zarar yazar.`, `At this wage bill a season without transfers loses about ${K(-o.expect)}.`) : T(`Bu maaş yüküyle transfersiz bir sezon yaklaşık ${K(o.expect)} artı bırakır.`, `At this wage bill a season without transfers makes about ${K(o.expect)}.`)}</p>
      <table class="cr-table"><thead><tr><th>${T('Gelir', 'Income')}</th><th>${T('Son hafta', 'Last week')}</th><th>${T('Sezon', 'Season')}</th></tr></thead><tbody>${rows('in')}<tr class="tot"><td>${T('Toplam gelir', 'Total income')}</td><td>${K(S(wk.in))}</td><td>${K(I)}</td></tr></tbody>
      <thead><tr><th>${T('Gider', 'Expenses')}</th><th></th><th></th></tr></thead><tbody>${rows('out')}${Math.abs(other) >= .05 ? `<tr><td>${T('Tesis yatırımı, scout ve olaylar', 'Facilities, scouting, events')}</td><td>—</td><td>${sg(other)}</td></tr>` : ''}<tr class="tot"><td>${T('Toplam gider', 'Total expenses')}</td><td>${K(S(wk.out))}</td><td>${K(O)}</td></tr></tbody></table>
      ${o.dues.length ? `<p class="muted sm">${T('Kalan transfer taksitleri', 'Outstanding instalments')}: <b>${M(due)}</b> · ${o.dues.map(d => `${esc(d.n)} (${d.left} ${T('hf', 'wk')})`).join(', ')}</p>` : ''}
      ${debt ? `<p class="muted sm">${T('Haftalık kredi ödemesi', 'Weekly loan repayment')}: <b>${K(o.loan.w)}</b>${debt > o.limit ? ` · <b class="down">${T('Borç sınırı aşıldı: transfer yasağı', 'Debt limit exceeded: transfer embargo')}</b>` : ''}</p>` : ''}
      <div class="cr-row wrap">${debt ? `<button type="button" class="pill sm" data-a="repay" ${o.budget < .1 ? 'disabled' : ''}>${T('Borcu öde', 'Repay debt')} · ${M(Math.min(debt, Math.max(0, o.budget)))}</button>` : ''}${debt < o.limit * .5 ? `<button type="button" class="pill sm ghost" data-a="borrow">${T('Kredi çek', 'Take a loan')} · ${M(Math.floor(o.limit * 5) / 10)}</button>` : ''}</div>
      ${o.books.length ? `<details><summary>${T('Geçmiş sezonlar', 'Past seasons')}</summary><table class="cr-table"><thead><tr><th>${T('Yıl', 'Year')}</th><th>${T('Gelir', 'Income')}</th><th>${T('Gider', 'Expenses')}</th><th>${T('Kasa', 'Cash')}</th></tr></thead><tbody>${o.books.map(b => `<tr><td>${b.y}</td><td>${M(b.i)}</td><td>${M(b.o)}</td><td>${M(b.c)}</td></tr>`).join('')}</tbody></table></details>` : ''}
      <p class="muted sm">${T('Popülarite bilet, forma ve sponsor gelirini artırır; lig düşünce gelir de küçülür. Sezon kârının %20’si vergidir.', 'Popularity lifts tickets, shirts and sponsorship; income shrinks after relegation. 20% of season profit is taxed.')}</p></article>`;
  }
  D.financePanel = { card };
})(typeof globalThis !== 'undefined' ? globalThis : this);
