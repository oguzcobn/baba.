// GENESIS · Aşama 38 — Yerel Türkçe niyet çözümleme (ağ yok, model yok; kural tabanlı)
// Doğal cümleyi ("GEN-01, bankın yanına gidebilir misin lütfen?") mevcut komutlardan birine çevirir ("banka git").
// Çeviremediğinde metni olduğu gibi bırakır; eksik bilgi varsa kısa bir soru döndürür.

const POLITE = /(?<![\p{L}\d-])(lütfen|rica etsem|rica ederim|hadi|haydi|bi|bir|biraz|şimdi|artık|acaba|şu|şuna|da|de|ya|bakalım|benim için)(?![\p{L}\d])/gu;
export const norm = (s) => String(s).toLocaleLowerCase('tr').replace(/[’`]/g, "'").replace(/[.!?,;:]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Hitap: cümle başında ya da sonunda ad. */
export function addressee(q) {
  const m = q.match(/^(gen-?01|gen 01|ulaş|ulas)(?:[, ]+(.*)|$)/u) || q.match(/^(.*?)[, ]+(gen-?01|gen 01|ulaş|ulas)$/u);
  if (!m) return { who: null, rest: q };
  const name = /^(gen-?01|gen 01|ulaş|ulas)$/.test(m[1]) ? m[1] : m[2];
  const rest = (/^(gen-?01|gen 01|ulaş|ulas)$/.test(m[1]) ? m[2] : m[1]) || '';
  return { who: /ula/.test(name) ? 1 : 0, rest: rest.trim() };
}

// Fiil biçimleri → kanonik fiil
const VERBS = [
  ['git', /(?:^|\s)(gidebilir misin|gidebilir misiniz|gider misin|gider misiniz|gitsene|gidin|gidelim|git|uğra|uğrar mısın|yürü|yürür müsün|gidiver|ilerle)$/],
  ['al', /(?:^|\s)(alabilir misin|alır mısın|alsana|al|kaldır|kaldırır mısın|kap|tut)$/],
  ['it', /(?:^|\s)(itebilir misin|iter misin|itsene|it|ittir|dürt)$/],
  ['götür', /(?:^|\s)(götürebilir misin|götürür müsün|götürsene|götür|getir|getirir misin|taşı|taşır mısın)$/],
  ['birlikte-getir', /(?:^|\s)(birlikte|beraber)\b.*\b(getirin|götürün|getirir misiniz|götürür müsünüz|getirelim|götürelim)$/],
  ['bırak', /^(bırak|bıraksana|bırakır mısın|yere koy|elindekini bırak|onu bırak)$/],
  ['dur', /^(dur|durun|dursana|bekle|bekleyin|durur musun|dur bakalım|yeter)$/],
];
// Yer adlarının yönelme ve iyelik biçimleri ("bankın yanına", "seyir terasına", "sahile")
function placeOf(s, places) {
  for (const p of [...places].sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`(^|\\s)${p}('?(n?[ıiuü]n|y?[ae]|n[ae]|s?[ıiuü]n[ae])?)?( yanına| önüne| tarafına| kenarına)?(\\s|$)`);
    if (re.test(s)) return p;
  }
  return null;
}
const OBJ = [[/(^|\s)(top|topu|topa|toptan)(\s|$)/, 'topu'], [/(^|\s)mavi küp/, 'mavi küpü'], [/(^|\s)mor küp/, 'mor küpü'], [/(^|\s)(küp|küpü|kutu|kutuyu)(\s|$)/, 'küpü']];
const objOf = (s) => { for (const [re, f] of OBJ) if (re.test(s)) return f; return null; };
const SIMPLE = [
  [/^(ne yapıyorsun|ne yapıyorsunuz|neyle uğraşıyorsun|şu an ne yapıyorsun)$/, 'ne yapıyorsun'],
  [/^(kaçıncı seviyedesin|seviyen kaç|seviyeniz kaç|ne kadar gelişti(n|niz)|seviye(n|niz)? ne( durumda)?)$/, 'seviyen ne'],
  [/^(rampa(da)? deney(i)? yap(sana|ar mısın|abilir misin)?|rampa(yla)? deney yapalım|deney yap(sana)?)$/, 'rampa deneyi yap'],
  [/^(saat kaç|saat ne|kaç oldu saat)$/, 'saat kaç'],
  [/^(hava nasıl|hava ne durumda|dışarısı nasıl)$/, 'hava nasıl'],
  [/^(antrenman yapın|çalışın|kendi kendinize çalışın|antrenmana başla(yın)?)$/, 'antrenman yap'],
  [/^(devam et|devam edin|devam)$/, 'devam'],
];

/**
 * parse(text, places) → { cmd, who, from, ask? }
 * cmd: kanonik komut (Talk'ın anladığı biçim) ya da null; who: hitap edilen karakter (0/1) ya da null.
 */
export function parseIntent(text, places = []) {
  const raw = norm(text), { who, rest } = addressee(raw);
  const s = rest.replace(POLITE, ' ').replace(/\s+/g, ' ').trim();
  for (const [re, c] of SIMPLE) if (re.test(s)) return { cmd: c, who, from: raw };
  let verb = null; for (const [v, re] of VERBS) if (re.test(s)) { verb = v; break; }
  if (!verb) return { cmd: null, who, from: raw };
  if (verb === 'dur') return { cmd: 'dur', who, from: raw };
  if (verb === 'bırak') return { cmd: 'bırak', who, from: raw };
  const place = placeOf(s, places), obj = objOf(s), verbOnly = VERBS.some(([v, re]) => v === verb && re.test(s) && s.replace(re, '').trim() === '');
  if (verb === 'birlikte-getir') return place ? { cmd: `birlikte topu ${place}${suffix(place)} getirin`, who, from: raw } : { cmd: null, who, from: raw, ask: 'Topu birlikte nereye getirelim?' };
  if (verb === 'git') {
    if (/(?:^|\s)(ulaş|ulas)('?[ıiuü]n)? yanına\b/.test(s)) return { cmd: "ulaş'ın yanına git", who, from: raw };
    if (/\bgen-?01('?[ıiuü]n)? yanına\b/.test(s)) return { cmd: "gen-01'in yanına git", who, from: raw };
    return place ? { cmd: `${place}${suffix(place)} git`, who, from: raw } : verbOnly ? { cmd: null, who, from: raw, ask: 'Nereye gideyim? Örneğin bank, sahil ya da seyir terası.' } : { cmd: null, who, from: raw };
  }
  if (verb === 'götür') {
    if (!obj) return verbOnly ? { cmd: null, who, from: raw, ask: 'Neyi götüreyim? Top, mavi küp ya da mor küp.' } : { cmd: null, who, from: raw };
    return place ? { cmd: `${obj} ${place}${suffix(place)} götür`, who, from: raw } : { cmd: null, who, from: raw, ask: `${cap(obj)} nereye götüreyim?` };
  }
  if (!obj) return verbOnly ? { cmd: null, who, from: raw, ask: verb === 'al' ? 'Neyi alayım? Top, mavi küp ya da mor küp.' : 'Neyi iteyim?' } : { cmd: null, who, from: raw };
  return { cmd: `${obj} ${verb}`, who, from: raw };
}
const cap = (s) => s[0].toLocaleUpperCase('tr') + s.slice(1);
/** Yönelme eki (ünlü uyumu): bank→a, sahil→e, seyir terası→na, şarj istasyonu→na, havuz→a, tekne→ye. */
export function suffix(word) {
  const v = [...word].reverse().find((c) => 'aeıioöuü'.includes(c)) || 'a', back = 'aıou'.includes(v) ? 'a' : 'e';
  return 'aeıioöuü'.includes(word.at(-1)) ? (/[ıiuü]$/.test(word) && word.includes(' ') ? 'n' + back : 'y' + back) : back;
}
