// Anı Motoru + Karar Kaydı: anılar tekil (görev tekrarında çoğalmaz), bölüm/yaş/yer bilgisiyle saklanır; kararlar kalıcı kayıt.
// Uyumluluk: G.story.memories (metin dizisi) korunur — ev rafı ve final montajı onu okur. Ek bilgi G.story.memMeta'da.
export const AGE = { 1: 16, 2: 16, 3: 18, 4: 20, 5: 22, 6: 24, 7: 25, 8: 26, 9: 28, 10: 30 };
const CITY = { oakridge: 'Oakridge', boston: 'Boston', away: 'Philadelphia', camp: 'Ulusal Park', trabzon: 'Trabzon', yayla: 'Yayla' };

export function installMemory(G) {
  const ch = () => G.mission?.chapter?.num || G.story.queuedChapter || G.story.chapter || 1;
  G.remember = (text, o = {}) => {
    const S = G.story; S.memories ||= []; S.memMeta ||= {};
    if (S.memories.includes(text)) return false;
    S.memories.push(text); const c = o.ch || ch();
    S.memMeta[text] = { ch: c, age: AGE[c] || 16, where: o.where || CITY[G.worldName] || '', at: Date.now() };
    G.ui?.toast?.(`📦 Yeni anı: <b>${text}</b>`, 'good'); return true;
  };
  const NOTES = {
  oakridgeNightRace: { accepted: 'Jeanine\'le fenerdeyken Marcus\'un yarış davetini kabul ettin. Marcus bunu unutmayacak.', declined: 'Yarış yerine Jeanine\'in yanında kaldın. Marcus bunu unutmayacak.' },
  bostonPath: { vince: 'Vince\'in teklifini kabul ettin — geceleri paket taşıyacaksın.', clean: 'Vince\'e hayır dedin. Leo şaşırdı ama saygı duydu.' },
  vinceFate: { executed: 'Vince\'in hesabını kendin kapattın. O gece seni hep takip edecek.', police: 'Vince\'i polise teslim ettin. Adalet yavaş ama temiz.' },
  tzFriday: { pray: 'Hasan Amca\'yla ilk Cuma namazına katıldın.', wait: 'Cuma vakti avludaki çay ocağında Hasan Amca\'yı bekledin.' },
  tzHarac: { talk: 'Balık pazarındaki haraççılarla konuşarak anlaştın.', fight: 'Haraççılara yumrukla cevap verdin.' },
  tzPath: { arabulucu: 'Trabzon\'da mahalleler arasında arabulucu olmayı seçtin.', lider: 'Mahallenin lideri olmayı seçtin.' },
  tzFinal: { police: 'Selim ve Dursun\'u polise teslim ettin.', mercy: 'Selim ve Dursun\'a bir şans daha verdin.', peace: 'Faroz ile Erdoğdu\'yu barıştırdın.' },
};
// Önemli kararlar: tek bir kayıt + oyuncuya "bu hatırlanacak" geri bildirimi
  G.decide = (id, value, note = '') => {
    const S = G.story; S.decisions ||= {}; const c = ch();
    note = note || NOTES[id]?.[value] || ''; S.decisions[id] = { v: value, ch: c, age: AGE[c] || 16, note };
    (S.choices ||= {})[id] = value; // hikâye mantığı choices okur
    G.ui?.toast?.(`✦ <i>${note || 'Bu karar hatırlanacak.'}</i>`, '');
  };
}

// Anı Kutusu ekranı: bölüm sırasına göre, yaşla birlikte; kararlar altta
export function memoryBoxHTML(G) {
  const S = G.story, M = S.memMeta || {}, list = (S.memories || []).map(t => ({ t, ...(M[t] || { ch: 0 }) })).sort((a, b) => a.ch - b.ch);
  const D = Object.entries(S.decisions || {});
  const card = (m) => `<div class="mcard"><div class="mt">${m.t}</div><div class="mm">${m.ch ? `Bölüm ${m.ch} · ${m.age} yaş${m.where ? ' · ' + m.where : ''}` : 'Eski anı'}</div></div>`;
  return `<h2>ANI KUTUSU</h2><div class="mbox">${list.length ? list.map(card).join('') : '<p style="opacity:.7">Henüz bir anı yok. Hikâye ilerledikçe kutu dolacak.</p>'}</div>`
    + (D.length ? `<div class="qlab" style="margin-top:10px">KARARLARIN</div><div class="mbox">${D.map(([k, d]) => `<div class="mcard"><div class="mt">${d.note || k}</div><div class="mm">Bölüm ${d.ch} · ${d.age} yaş</div></div>`).join('')}</div>` : '')
    + `<button id="mbBack">Geri</button>`;
}

// Hayat Çizgisi: yalnız ulaşılan bölümler (spoiler yok); her durakta yaş, şehir, o dönemin anıları ve kararları
const CH = { 1: ['Oakridge', 'Paslı sedan, ilk aşk'], 2: ['Oakridge', 'Simena ile bir yaz'], 3: ['Boston', 'Üniversite ve Vince'], 4: ['Amerika', 'Deplasmanlar, kamp, hesaplaşma'], 5: ['Boston', 'Elena'], 6: ['Trabzon', 'Yağmurlu şehir'], 7: ['Trabzon', 'Hamsi ve haraç'], 8: ['Trabzon', 'Bordo-mavi'], 9: ['Trabzon', 'Yayla'], 10: ['Trabzon', 'Eve dönüş'] };
export function timelineHTML(G) {
  const S = G.story, M = S.memMeta || {}, D = Object.values(S.decisions || {});
  const cur = Math.max(G.mission?.chapter?.num || 0, S.queuedChapter || 0, S.chapter || 1, ...(S.chaptersDone || []).map(n => n + 1).filter(n => n <= 10));
  let h = '<h2>HAYAT ÇİZGİSİ</h2><div class="tline">';
  for (let c = 1; c <= Math.min(10, cur); c++) {
    const mem = (S.memories || []).filter(t => M[t]?.ch === c), dec = D.filter(d => d.ch === c), done = (S.chaptersDone || []).includes(c);
    h += `<div class="tstop${done ? '' : ' now'}"><div class="tage">${AGE[c]}</div><div class="tbody"><b>Bölüm ${c} · ${CH[c][0]}</b> — ${CH[c][1]}${done ? '' : ' <i>(şu an)</i>'}`
      + mem.map(t => `<div class="tm">📦 ${t}</div>`).join('') + dec.map(d => `<div class="td">✦ ${d.note}</div>`).join('') + '</div></div>';
  }
  return h + '</div><button id="mbBack">Geri</button>';
}
