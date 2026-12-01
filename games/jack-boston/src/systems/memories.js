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
  // Önemli kararlar: tek bir kayıt + oyuncuya "bu hatırlanacak" geri bildirimi
  G.decide = (id, value, note = '') => {
    const S = G.story; S.decisions ||= {}; const c = ch();
    S.decisions[id] = { v: value, ch: c, age: AGE[c] || 16, note };
    if (S.choices && id in S.choices) S.choices[id] = value;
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
