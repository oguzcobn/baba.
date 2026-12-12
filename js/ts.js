"use strict";
/* =====================================================================
   TRABZONSPOR sayfası — sıradaki maç (tarih + saat), son 5 maç, kadro, TS Club bağlantısı.
   Veri ücretsiz ve anahtarsız kaynaklardan tarayıcıda çekilir:
     · Maçlar: ESPN herkese açık skor servisi (sezonun tüm maçları) + TheSportsDB herkese açık v1 API (anahtar "123", dakikada 30 istek)
     · Kadro:  Wikipedia (Trabzonspor maddesindeki güncel kadro tablosu); olmazsa TheSportsDB (kısmi liste)
   Sonuçlar 30 dk yerelde saklanır; kaynak yanıt vermezse son kayıtlı veri "eski" notuyla gösterilir.
   ===================================================================== */
const TS = (() => {
  const API = 'https://www.thesportsdb.com/api/v1/json/123/', KEY = 'baba_ts_cache2', TTL = 30 * 60000;
  const LINKS = () => [['TS Club', 'https://trabzonspor.com.tr/'], [T('Resmî site', 'Official site'), 'https://www.trabzonspor.org.tr/']];
  const LG_EN = { 'Süper Lig': 'Süper Lig', 'UEFA Konferans Ligi': 'UEFA Conference League', 'UEFA Avrupa Ligi': 'UEFA Europa League', 'UEFA Şampiyonlar Ligi': 'UEFA Champions League', 'Türkiye Kupası': 'Turkish Cup' };
  const lg = n => I18N.lang === 'en' ? (LG_EN[n] || n) : n;
  const ERR_EN = { 'son maçlar': 'recent results', 'fikstür': 'fixtures', 'maç verisi': 'match data', 'kadro': 'squad' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TZ = 'Europe/Istanbul', isTS = n => /trabzonspor/i.test(n || '');
  const POSL = { GK: ['Kaleci', 'Goalkeepers'], DF: ['Defans', 'Defenders'], MF: ['Orta saha', 'Midfielders'], FW: ['Forvet', 'Forwards'] };
  const POS = new Proxy(POSL, { get: (o, k) => o[k] ? T(o[k][0], o[k][1]) : undefined });
  let el = null, timer = null;

  const get = async u => { const r = await fetch(u, typeof AbortSignal.timeout === "function" ? {signal:AbortSignal.timeout(12000)} : {}); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
  const when = e => {           // TheSportsDB saatleri UTC verir
    if (e && e.ts) return { d: new Date(e.ts), has: e.has !== false };
    if (!e || !e.dateEvent) return null;
    const t = (e.strTime || '').slice(0, 8), has = /^\d{2}:\d{2}/.test(t) && t !== '00:00:00';
    const d = new Date(e.dateEvent + 'T' + (has ? t : '12:00:00') + 'Z');
    return isNaN(d) ? null : { d, has };
  };
  const fmtD = (w, long) => w.d.toLocaleDateString(I18N.locale, long ? { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' });
  const fmtT = w => w.has ? w.d.toLocaleTimeString(I18N.locale, { timeZone: TZ, hour: '2-digit', minute: '2-digit' }) : null;

  /* ESPN'in herkese açık (anahtarsız) skor servisi: sezonun tüm maçları, lig + Avrupa + kupa */
  const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer/', LG = { 'tur.1': 'Süper Lig', 'uefa.europa.conf': 'UEFA Konferans Ligi', 'uefa.europa': 'UEFA Avrupa Ligi', 'uefa.champions': 'UEFA Şampiyonlar Ligi', 'tur.cup': 'Türkiye Kupası' };
  async function espn() {
    const t = await get(ESPN + 'tur.1/teams?limit=100'), list = (((t.sports || [])[0] || {}).leagues || [])[0];
    const team = ((list && list.teams) || []).map(x => x.team).find(x => x && isTS(x.displayName || x.name)); if (!team) throw new Error('espn takım');
    const calls = Object.keys(LG).flatMap(l => [[l, ''], [l, '?fixture=true']]), rs = await Promise.allSettled(calls.map(c => get(ESPN + c[0] + '/teams/' + team.id + '/schedule' + c[1])));
    const out = [];
    rs.forEach((r, i) => { if (r.status !== 'fulfilled') return; ((r.value && r.value.events) || []).forEach(e => {
      const c = (e.competitions || [])[0] || {}, cs = c.competitors || [], h = cs.find(x => x.homeAway === 'home'), a = cs.find(x => x.homeAway === 'away'), ts = Date.parse(e.date);
      if (!h || !a || isNaN(ts)) return;
      const sc = x => { const v = x.score && typeof x.score === 'object' ? (x.score.displayValue != null ? x.score.displayValue : x.score.value) : x.score; return v == null || v === '' ? null : String(v).replace(/\.0$/, ''); };
      const st = (c.status && c.status.type) || {}, done = !!st.completed, nm = x => (x.team && (x.team.displayName || x.team.name)) || '';
      out.push({ ts, has: e.timeValid !== false && c.timeValid !== false, home: nm(h), away: nm(a), hs: done ? sc(h) : null, as: done ? sc(a) : null, done, league: LG[calls[i][0]], venue: (c.venue && c.venue.fullName) || '', round: '' });
    }); });
    if (!out.length) throw new Error('espn boş');
    return out;
  }
  async function squadWiki() {
    const j = await get('https://en.wikipedia.org/w/api.php?action=parse&page=Trabzonspor&prop=wikitext&format=json&formatversion=2&origin=*');
    let w = j && j.parse && j.parse.wikitext; if (!w) throw new Error('wiki');
    const a = w.search(/==+\s*Current squad\s*==+/i); if (a < 0) throw new Error('bölüm yok');
    w = w.slice(a); const b = w.slice(10).search(/\n==+[^=\n]+==+/); if (b > 0) w = w.slice(0, b + 10);
    const out = [], re = /\{\{\s*(?:fs|football squad) player\s*\|([^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*)\}\}/gi; let m;
    while ((m = re.exec(w))) {
      const p = {}; m[1].replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\{\{[^{}]*\}\}/g, '').split('|').forEach(x => { const i = x.indexOf('='); if (i > 0) p[x.slice(0, i).trim().toLowerCase()] = x.slice(i + 1).trim(); });
      let name = (p.name || '').replace(/\{\{[^{}]*\}\}/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''?/g, '').replace(/<[^>]*>/g, '').trim();
      if (!name) continue;
      out.push({ no: (p.no || '').replace(/[^\d]/g, '').slice(0, 2), pos: (p.pos || '').toUpperCase().slice(0, 2), nat: (p.nat || '').slice(0, 30), name: name.slice(0, 60), note: /captain/i.test(p.other || '') ? 'kaptan' : /loan/i.test(p.other || '') ? 'kiralık' : '' });
    }
    if (out.length < 11) throw new Error('kadro okunamadı');
    return { list: out, src: 'Wikipedia', full: true };
  }
  async function squadDb(id) {
    const j = await get(API + 'lookup_all_players.php?id=' + id), pl = (j && j.player) || []; if (!pl.length) throw new Error('kadro yok');
    const map = p => /keeper/i.test(p) ? 'GK' : /back|defen/i.test(p) ? 'DF' : /mid/i.test(p) ? 'MF' : /forward|wing|strik/i.test(p) ? 'FW' : '';
    return { list: pl.filter(p => !/manager|coach/i.test(p.strPosition || '')).map(p => ({ no: String(p.strNumber || '').replace(/[^\d]/g, '').slice(0, 2), pos: map(p.strPosition || ''), nat: p.strNationality || '', name: p.strPlayer || '', note: '' })), src: 'TheSportsDB', full: false };
  }
  async function load() {
    const out = { at: Date.now(), errs: [] };
    try {
      const s = await get(API + 'searchteams.php?t=Trabzonspor'), t = ((s && s.teams) || []).find(x => x.strSport === 'Soccer' && /^trabzonspor$/i.test(x.strTeam)) || ((s && s.teams) || [])[0];
      if (!t) throw new Error('takım bulunamadı');
      out.team = { id: t.idTeam, stadium: t.strStadium || '', league: t.strLeague || '' };
      const [last, next] = await Promise.allSettled([get(API + 'eventslast.php?id=' + t.idTeam), get(API + 'eventsnext.php?id=' + t.idTeam)]);
      const pick = e => ({ home: e.strHomeTeam, away: e.strAwayTeam, hs: e.intHomeScore, as: e.intAwayScore, dateEvent: e.dateEvent, strTime: e.strTime, league: e.strLeague, venue: e.strVenue, round: e.intRound });
      if (last.status === 'fulfilled') out.last = ((last.value && last.value.results) || []).map(pick).slice(0, 5); else out.errs.push('son maçlar');
      if (next.status === 'fulfilled') out.next = ((next.value && next.value.events) || []).map(pick).filter(e => { const w = when(e); return w && w.d.getTime() > Date.now() - 3 * 3600e3; }).sort((a, b) => when(a).d - when(b).d); else out.errs.push('fikstür');
    } catch (e) { out.errs.push('TheSportsDB'); }
    try {         // iki kaynağı birleştir: aynı güne düşen maçta ESPN kaydı esas alınır
      const ev = await espn(), day = e => new Date(when(e).d.getTime() + 3 * 3600e3).toISOString().slice(0, 10), now = Date.now();
      const merge = (a, b) => { const m = new Map(); (b || []).filter(when).forEach(e => m.set(day(e), e)); a.forEach(e => m.set(day(e), e)); return [...m.values()]; };
      out.last = merge(ev.filter(e => e.done && e.hs != null), (out.last || []).filter(e => e.hs != null && e.hs !== '')).sort((a, b) => when(b).d - when(a).d).slice(0, 5);
      out.next = merge(ev.filter(e => !e.done && e.ts > now - 3 * 3600e3), out.next).sort((a, b) => when(a).d - when(b).d);
      out.errs = out.errs.filter(x => x !== 'son maçlar' && x !== 'fikstür');
    } catch (e) { out.errs.push('ESPN'); }
    if (!out.last && !out.next && !out.team) out.errs.push('maç verisi');
    try { out.squad = await squadWiki(); } catch (e) { try { if (out.team) out.squad = await squadDb(out.team.id); else throw e; } catch (e2) { out.errs.push('kadro'); } }
    return out;
  }

  function story(root) {
    const eras = [
      ['1967','Dört kulüp, tek forma','İdmanocağı ile İdmangücü arasındaki rekabet, Trabzon’un profesyonel liglere tek takımla katılmasını zorlaştırıyordu. Temmuz sonunda kent halkı sessiz bir yürüyüşle birleşme istedi. 2 Ağustos’ta İdmanocağı, İdmangücü, Karadenizgücü ve Martıspor bir araya geldi. Trabzonspor ilk sezonuna İkinci Lig’de başladı.'],
      ['1972–74','Öze dönüş','1971–72 sezonunun son maçında PTT’ye karşı alınan 1–0’lık yenilgi, üst lig biletini rakibe verdi. Kulüp, başka şehirlerde oynayan Trabzonlu futbolcuları geri çağırmaya yöneldi. İki sezon sonra İkinci Lig’de grubunu zirvede bitiren kadro, 1974 sonbaharında en üst ligdeydi.'],
      ['1976–84','Kupa İstanbul’dan çıkıyor','Birinci Lig’de henüz ikinci sezonuydu. Ahmet Suat Özyazıcı’nın takımı, İstanbul dışından çıkan ilk lig şampiyonu oldu. Ertesi sezon ligi ve Türkiye Kupası’nı birlikte kazandı. 1978–79’dan itibaren üç yıl üst üste şampiyon oldu. 1983–84’te bir kez daha iki kupayı aynı sezona sığdırdı.'],
      ['2010–11','İki takım, 82 puan','Trabzonspor ve Fenerbahçe ligi eşit puanla bitirdi. TFF kayıtlarında ikili averajla Fenerbahçe ilk sırada. Trabzonspor ise bu sezonu kendi tarihçesinde şampiyonluk olarak anlatıyor. Aşağıdaki lig listesi TFF tescillerini esas alıyor.'],
      ['2017','Avni Aker’den Akyazı’ya','Kulübün ellinci yılında maç gününün adresi değişti. Hüseyin Avni Aker’in çevresindeki sokaklardan kıyıdaki yeni stadyuma taşınan tribün, eski stadın anısını da yanında götürdü. Liverpool zaferinin adresi Avni Aker, 2022 kutlamalarının başlangıç noktası Akyazı oldu.'],
      ['2020–22','38 yılın ardından','2019–20 Türkiye Kupası’nı ve ardından Süper Kupa’yı kazanan takım, Abdullah Avcı yönetiminde 2021–22 lig şampiyonluğunu üç hafta kala garantiledi. Temmuzda Sivasspor’a karşı 4–0’lık galibiyetle bir Süper Kupa daha geldi.'],
      ['2025–26','Nyon’dan Antalya’ya','2025’te genç takım Salzburg’u geçerek UEFA Gençlik Ligi finalinde Barcelona’nın karşısına çıktı. Bir yıl sonra A takım Antalya’daki finali kazandı. Türkiye Kupası artık on kez Trabzon’a gelmişti.']
    ];
    const games = [
      ['20 Ekim 1976 · Avni Aker','Trabzonspor','1–0','Liverpool','Kaptanın penaltısı','İlk kez Şampiyon Kulüpler Kupası’na katılan Trabzonspor, Akranes’i geçip Liverpool ile eşleşti. Cemil Usta’nın penaltısı ilk maçı kazandırdı. İngiliz ekibi rövanşta turu geçti ve sezonu Avrupa şampiyonu bitirdi.'],
      ['6 Kasım 1991 · UEFA Kupası','Trabzonspor','4–1','Lyon','İki maçta sekiz gol','Fransa’daki ilk maç 4–3 bitmişti. Avni Aker’de dört gol daha atan Trabzonspor, iki karşılaşmayı da kazanarak toplam 8–4 ile turu geçti.'],
      ['14 Eylül 2011 · Milano','Inter','0–1','Trabzonspor','San Siro’da 76. dakika','Şampiyonlar Ligi grup aşamasındaki ilk maçında Trabzonspor, 2010 Avrupa şampiyonu Inter’e konuktu. Halil Altıntop’un direkten dönen topunu Ondřej Čelůstka tamamladı. Trabzonspor gruba üç puanla başladı.'],
      ['30 Nisan 2022 · Akyazı','Trabzonspor','2–2','Antalyaspor','Bir puan yetti','Andreas Cornelius ve Dorukhan Toköz’ün golleriyle iki kez öne geçen Trabzonspor’a şampiyonluk için beraberlik yetiyordu. Son düdükle birlikte tribünler sahaya taştı. 1984’ten beri beklenen gece gelmişti.'],
      ['25 Nisan 2025 · Nyon · U19','Trabzonspor','2–1','Salzburg','Gençlerin Avrupa finali','UEFA Gençlik Ligi yarı finalinde Salzburg’u geçen bordo-mavililer, bu turnuvada finale ulaşan ilk Türk takımı oldu. Trabzon’un kendi oyuncusunu yetiştirme geleneği bu kez Avrupa sahnesindeydi.'],
      ['22 Mayıs 2026 · Antalya','Trabzonspor','2–1','Konyaspor','Onuncu kupanın iki golü','Paul Onuachu 18. dakikada gol perdesini açtı. 79. dakikada bir kez daha fileleri buldu. Trabzonspor, Türkiye Kupası’nda çıktığı 18. finalden onuncu zaferiyle ayrıldı.']
    ];
    const culture = [
      ['01','Bordo ile mavi','Çubuklu formanın tekrarlanan şeritlerini düşün. Aynı iki renk bir balıkçı teknesinin bordasında, balkondan sarkan bayrakta veya bir atkının iki ucunda yan yana geldiğinde yazıya gerek kalmadan kulübü anlatıyor.'],
      ['02','Armanın çizgisi','Birbirine geçen T ve S harfleri, alttaki kuruluş yılı ve üstteki top, armanın farklı ölçeklerde tanınan parçaları. Kulübün tek renkli sürümlerinde de harflerin oluşturduğu kıvrım korunuyor.'],
      ['03','61. dakika','Trabzon’un plaka kodu tribünde bir saate dönüşüyor. Kronometre 61’i gösterdiğinde atkılar, bayraklar ve tezahüratlar aynı anda yükseliyor. Deplasmanda bile o dakika şehrin adını taşıyor.'],
      ['04','Horon halkası','Horonda tek kişinin adımı, yanındakinin ritmine bağlı. Kemençe eşliğinde omuz omuza kurulan halka ile tribündeki ortak hareket arasındaki yakınlığı, maç sonu kutlamalarında görmek mümkün. Kolbastı da bu kutlamaların bir başka sesi.']
    ];
    const link = (url,label) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
    const club = 'https://www.trabzonspor.org.tr/tr';
    root.innerHTML = `<div class="ts ts-book" lang="tr">
      <div class="tb-stage"><header class="tb-cover">
        <img src="img/ts-akyazi.webp" alt="Karadeniz kıyısında Akyazı ve Trabzon’u betimleyen illüstrasyon" fetchpriority="high">
        <div class="tb-bar"><span>bordo<i>mavi</i> <small>1967</small></span>
        <div><button data-go="history">Tarihçe</button><button data-go="games">Maçlar</button><button data-go="culture">Kültür</button></div>
        <button data-go="today">Maç merkezi ↘</button></div>
        <div class="tb-title"><div aria-hidden="true"><span>bir şehir</span><span>iki renk</span><span>bir sevda</span></div><h1>TRABZONSPOR.</h1></div>
        <p>Avni Aker’in sokaklarından Akyazı kıyısına, bir şehrin kendi takımıyla yazdığı hikâye.</p>
        <button class="tb-down" data-go="history" aria-label="Hikâyeyi oku"><svg viewBox="0 0 100 100" aria-hidden="true"><defs><path id="tb-ring" d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1 -76 0"/></defs><text><textPath href="#tb-ring" textLength="237">TRABZON • 1967 • TRABZON • 1967 • </textPath></text></svg>↓</button>
      </header></div>
      <section class="tb-part" id="history" tabindex="-1"><div class="tb-head"><span>2 Ağustos 1967</span><h2>Bir şehrin takımı.</h2></div>
      <div class="tb-eras">${eras.map(([year,title,copy],i)=>`<details ${i===0?'open':''}><summary><b>${year}</b>${title}</summary><p>${copy}</p></details>`).join('')}</div>
      </section>
      <section class="tb-cups tb-part"><div class="tb-head"><span>Kupa odası</span><h2>Yıllara kazınanlar.</h2></div>
      <div class="tb-stats">${[['7','Lig şampiyonluğu','1975–76 · 1976–77 · 1978–79 · 1979–80 · 1980–81 · 1983–84 · 2021–22'],['10','Türkiye Kupası','1977 · 1978 · 1984 · 1992 · 1995 · 2003 · 2004 · 2010 · 2020 · 2026'],['3','TFF Süper Kupa','2010 · 2020 · 2022'],['7','Cumhurbaşkanlığı Kupası','Ayrıca beş Başbakanlık Kupası da kulübün müzesinde.']].map(([n,t,d])=>`<article><strong>${n}</strong><h3>${t}</h3><p>${d}</p></article>`).join('')}</div></section>
      <section class="tb-part tb-games" id="games" tabindex="-1"><div class="tb-head"><span>Maç arşivi</span><h2>O gece.</h2></div>
      <div class="tb-game" aria-live="polite"></div><div class="tb-controls"><button aria-label="Önceki maç">←</button><span></span><button aria-label="Sonraki maç">→</button></div></section>
      <section class="tb-part tb-culture" id="culture" tabindex="-1"><div class="tb-head"><span>Arma ve tribün</span><h2>Bordo.<br><i>Mavi.</i></h2></div><div>${culture.map(([n,t,c])=>`<article><small>${n} / 04</small><h3>${t}</h3><p>${c}</p></article>`).join('')}</div></section>
      <section class="tb-part tb-now" id="today" tabindex="-1"><div class="tb-head"><span>Futbol A takımı</span><h2>Maç merkezi.</h2></div>
      <article><small>12 Aralık 2026 · 14. hafta sonrası</small><h3>2. sıra · 34 puan · +23 averaj</h3><p>Trabzonspor, Çorum FK’yi 3–0 yenerek lider Galatasaray’ın bir puan gerisinde haftayı tamamladı. Thomas Reis yönetimindeki takım, Konferans Ligi’nin beşinci haftasında da Jablonec’i Akyazı’da 2–0 mağlup etti. Lig programında 15. haftanın rakibi Fenerbahçe, maç 13 Aralık saat 19.00’da Kadıköy’de.</p>
      ${link(club+'/mac-merkezi/fikstur','Resmî fikstür')} ${link('https://www.tff.org/default.aspx?pageID=198','Güncel puan tablosu')}</article>
      <div class="tb-feed"></div></section>
      <footer class="tb-sources"><b>Kaynaklar ve kulüp bağlantıları</b>
      ${[...LINKS(),['Tarihçe',club+'/tarihce'],['Kurumsal kimlik','https://www.trabzonspor.org.tr/en/club/kurumsal-kimlik'],["2010–11",club+"/arsiv/zaman-tuneli/2010lar?sezon=2010-2011"],["Lig arşivi",'https://www.tff.org/Default.aspx?pageID=545'],['Kupa finali','https://www.tff.org/default.aspx?ftxtID=50640&pageID=267'],['Avrupa maçları','https://beinsports.com.tr/fotogaleri/trabzonsporun-avrupa-zaferleri/1'],['Inter maçı','https://www.uefa.com/uefachampionsleague/match/2007580--inter-vs-trabzonspor/'],['Gençlik Ligi','https://www.uefa.com/uefayouthleague/news/0298-1d9b6df07e51-2af5b58ccf71-1000--uefa-youth-league-semi-finals-trabzonspor-and-barcelona-i/']].map(([t,u])=>link(u,t)).join('')}
      <small>BABA · Bağımsız taraftar sayfası · Kapak temsili illüstrasyondur.</small></footer></div>`;
    const book=root.firstElementChild;
    book.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{
      const part=book.querySelector('#'+b.dataset.go);
      part.focus({preventScroll:true});
      part.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    });
    let index=0;
    function show(step){
      index=(index+step+games.length)%games.length;
      const [date,a,result,b,title,copy]=games[index];
      book.querySelector('.tb-game').innerHTML=`<small>${date}</small><div><span>${a}</span><strong>${result}</strong><span>${b}</span></div><h3>${title}</h3><p>${copy}</p>`;
      book.querySelector('.tb-controls span').textContent='0'+(index+1)+' / 0'+games.length;
    }
    book.querySelectorAll('.tb-controls button').forEach((b,i)=>b.onclick=()=>show(i?1:-1));
    show(0);
  }
  function draw(d, stale, busy) {
    if (!el || !el.isConnected) return;
    const nx = d && d.next && d.next[0], w = when(nx), res = (d && d.last) || [], sq = d && d.squad;
    const outcome = e => { if (e.hs == null || e.as == null || e.hs === '' || e.as === '') return ['–', '']; const h = +e.hs, a = +e.as, ts = isTS(e.home) ? h - a : a - h; return ts > 0 ? [T('G', 'W'), 'w'] : ts < 0 ? [T('M', 'L'), 'l'] : [T('B', 'D'), 'd']; };
    let cd = '';
    if (w && w.has) { const ms = w.d - Date.now(), dd = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 3600e3), mm = Math.floor(ms % 3600e3 / 60000); cd = ms > 0 ? T((dd ? dd + ' gün ' : '') + hh + ' sa ' + mm + ' dk kaldı', (dd ? dd + (dd > 1 ? ' days ' : ' day ') : '') + hh + ' hr ' + mm + ' min to go') : T('Maç başladı ya da bitti', 'Kicked off or finished'); }
    else if (w) { const dd = Math.ceil((w.d - Date.now()) / 864e5); cd = dd > 0 ? T(dd + ' gün kaldı', dd + (dd > 1 ? ' days to go' : ' day to go')) : ''; }
    const groups = ['GK', 'DF', 'MF', 'FW', ''].map(k => [k, sq ? sq.list.filter(p => (POS[p.pos] ? p.pos : '') === k) : []]).filter(g => g[1].length);
    el.innerHTML = `<div>
      ${!d ? `<p class="ts-msg" role="status">${busy ? T('Veriler yükleniyor…', 'Loading data…') : T('Veri alınamadı. İnternet bağlantını kontrol edip yeniden dene.', 'Couldn’t load the data. Check your internet connection and try again.')} <button class="ts-btn sm ghost" data-a="refresh">${T("Yenile","Refresh")}</button></p>` : `
      <section class="ts-next" aria-label="${T('Sıradaki maç', 'Next match')}"><p class="ts-eye">${T('En yakın maç', 'Next match')}</p>${nx && w ? `
        <div class="ts-vs"><b class="${isTS(nx.home) ? 'me' : ''}">${esc(nx.home)}</b><span>–</span><b class="${isTS(nx.away) ? 'me' : ''}">${esc(nx.away)}</b></div>
        <div class="ts-when"><div><small>${T('Tarih', 'Date')}</small><b>${esc(fmtD(w, true))}</b></div><div><small>${T('Saat (Türkiye)', 'Kick-off (Turkey time)')}</small><b>${fmtT(w) ? esc(fmtT(w)) : T('Henüz açıklanmadı', 'Not announced yet')}</b></div><div><small>${isTS(nx.home) ? T('İç saha', 'Home') : T('Deplasman', 'Away')}</small><b>${esc(nx.venue || (isTS(nx.home) ? (d.team && d.team.stadium) : '') || '—')}</b></div></div>
        <p class="ts-cd">${esc([lg(nx.league), +nx.round > 0 ? T(nx.round + '. hafta', 'Matchweek ' + nx.round) : '', cd].filter(Boolean).join(' · '))}</p>` : `<p class="ts-msg">${T('Kaynakta planlanmış maç görünmüyor. Güncel fikstür için resmî siteye bak.', 'No upcoming match in the source. Check the official site for the latest fixtures.')}</p>`}</section>
      <div class="ts-cols">
        <section class="ts-card" aria-label="${T('Son beş maç', 'Last five matches')}"><h2>${res.length >= 5 ? T('Son 5 maç', 'Last 5 matches') : T('Son maçlar', 'Recent matches')}</h2>${res.length ? `<div class="ts-form">${res.slice().reverse().map(e => `<i class="${outcome(e)[1]}">${outcome(e)[0]}</i>`).join('')}</div>${res.map(e => { const ww = when(e), o = outcome(e); return `<div class="ts-row"><i class="${o[1]}">${o[0]}</i><span><b>${esc(e.home)} ${e.hs != null && e.hs !== '' ? esc(e.hs) + ' – ' + esc(e.as) : 'v'} ${esc(e.away)}</b><small>${ww ? esc(fmtD(ww)) : ''}${e.league ? ' · ' + esc(lg(e.league)) : ''}</small></span></div>`; }).join('')}${res.length < 5 ? `<p class="ts-note">${T(`Kaynaklar şu an yalnızca ${res.length} sonuç verdi; tüm sonuçlar için resmî siteye bak.`, `The sources returned only ${res.length} results for now; see the official site for all of them.`)}</p>` : ''}` : `<p class="ts-msg">${T('Sonuçlar alınamadı.', 'Couldn’t load the results.')}</p>`}</section>
        <section class="ts-card" aria-label="${T('Kadro', 'Squad')}"><h2>${T('Kadro', 'Squad')} ${sq ? `<small>${sq.list.length} ${T('oyuncu', 'players')}</small>` : ''}</h2>${sq ? groups.map(g => `<h3>${POS[g[0]] || T('Diğer', 'Others')}</h3><div class="ts-squad">${g[1].map(p => `<div class="ts-p"><i>${esc(p.no || '–')}</i><span><b>${esc(p.name)}</b><small>${esc([p.nat, p.note === 'kaptan' ? T('kaptan', 'captain') : p.note === 'kiralık' ? T('kiralık', 'on loan') : p.note].filter(Boolean).join(' · '))}</small></span></div>`).join('')}</div>`).join('') + (sq.full ? '' : `<p class="ts-note">${T('Bu kaynak ücretsiz kullanımda kadronun yalnızca bir bölümünü veriyor; tam liste için resmî siteye bak.', 'On its free plan this source only provides part of the squad; see the official site for the full list.')}</p>`) : `<p class="ts-msg">${T('Kadro alınamadı. Resmî siteden bakabilirsin.', 'Couldn’t load the squad. You can check it on the official site.')}</p>`}</section>
      </div>
      <p class="ts-foot">${stale ? T('⚠ Kaynağa ulaşılamadı; son kayıtlı veri gösteriliyor. ', '⚠ Couldn’t reach the source; showing the last saved data. ') : ''}${T('Son güncelleme', 'Last updated')}: ${esc(new Date(d.at).toLocaleString(I18N.locale, { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}${d.errs && d.errs.length ? T(' · alınamayan: ', ' · unavailable: ') + esc(d.errs.map(x => I18N.lang === 'en' ? (ERR_EN[x] || x) : x).join(', ')) : ''} · ${T('Kaynak', 'Sources')}: ESPN, TheSportsDB${sq ? ', ' + esc(sq.src) : ''} ${T('(gönüllü katkılı; saatler değişebilir, kesin bilgi için resmî site)', '(community-maintained; times may change — check the official site to be sure)')} <button type="button" class="ts-btn ghost sm" data-a="refresh" ${busy ? 'disabled' : ''}>${busy ? T('Yenileniyor…', 'Refreshing…') : T('Yenile', 'Refresh')}</button></p>`}
    </div>`;
    const b = el.querySelector('[data-a=refresh]'); if (b) b.onclick = () => refresh(true);
  }
  const cached = () => { try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); return c && c.at ? c : null; } catch (e) { return null; } };
  async function refresh(force) {
    const c = cached();
    if (c && !force && Date.now() - c.at < TTL) return draw(c, false, false);
    draw(c, false, true);
    let d = null; try { d = await load(); } catch (e) {}
    const ok = d && (d.last || d.next || d.squad);
    if (ok) { if (c) ['last', 'next', 'squad', 'team'].forEach(k => { if (d[k] == null && c[k] != null) d[k] = c[k]; }); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} draw(d, false, false); }
    else draw(c, !!c, false);
  }
  function open(root) { story(root); el = root.querySelector(".tb-feed"); clearInterval(timer); refresh(false); timer = setInterval(() => { if (!el || !el.isConnected) return clearInterval(timer); const c = cached(); if (c) draw(c, false, false); }, 60000); }
  return { open };
})();
