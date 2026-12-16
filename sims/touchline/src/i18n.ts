/**
 * TR / EN localisation for TOUCHLINE.
 *
 * The language follows the BABA. shell (`localStorage.baba_lang`, default Turkish) and can be
 * forced with `?lang=en|tr`. Outside a browser (Vitest) it is English, so engine-level strings
 * asserted by the test suites keep their original wording. Match-engine text (banners, half
 * labels) stays English inside the simulation and is translated only where it is displayed.
 */
export type Lang = 'tr' | 'en';

function detectLang(): Lang {
  try {
    if (typeof window === 'undefined') return 'en';
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'en' || q === 'tr') return q;
    return window.localStorage.getItem('baba_lang') === 'en' ? 'en' : 'tr';
  } catch {
    return 'tr';
  }
}

export const LANG: Lang = detectLang();

/** Pick the English or Turkish string, mirroring the BABA. shell's `T(tr, en)` helper (argument order: en, tr). */
export function L(en: string, tr: string): string {
  return LANG === 'tr' ? tr : en;
}

/** Turkish upper-casing (i → İ) for dynamic names. */
export function upper(s: string): string {
  return LANG === 'tr' ? s.toLocaleUpperCase('tr-TR') : s.toUpperCase();
}

const BANNER_TR: Record<string, string> = {
  OFFSIDE: 'OFSAYT',
  KICKOFF: 'BAŞLAMA VURUŞU',
  ADVANTAGE: 'AVANTAJ',
  'HALF TIME': 'DEVRE ARASI',
  'EXTRA TIME': 'UZATMALAR',
  'ET HALF TIME': 'UZATMA DEVRE ARASI',
  'PENALTY SHOOTOUT': 'PENALTI ATIŞLARI',
  'FULL TIME': 'MAÇ SONU',
  'THROW-IN': 'TAÇ ATIŞI',
  'CORNER KICK': 'KORNER',
  'GOAL KICK': 'KALE VURUŞU',
  'FREE KICK': 'SERBEST VURUŞ',
  'PENALTY KICK': 'PENALTI',
  '1ST HALF': '1. YARI',
  '2ND HALF': '2. YARI',
  'ET 1': 'UZ. 1',
  'ET 2': 'UZ. 2',
  PENALTIES: 'PENALTILAR',
};

/** Translate a match-engine banner / half label for display. */
export function matchText(text: string): string {
  if (LANG === 'en') return text;
  if (BANNER_TR[text]) return BANNER_TR[text];
  if (text.startsWith('GOAL! ')) return `GOL! ${text.slice(6)}`;
  if (text === 'GOAL!') return 'GOL!';
  const dot = text.indexOf(' · ');
  if (dot > 0) {
    const head = text.slice(0, dot);
    if (BANNER_TR[head]) return `${BANNER_TR[head]}${text.slice(dot)}`;
  }
  return text.replace(/ vs /g, ' - ');
}

const MODE_TR: Record<string, [string, string]> = {
  quick_match: ['Hızlı Maç', 'Herhangi bir stadyumda anında 5v5, 7v7 ya da 11v11 hazırlık maçı.'],
  street_5v5: ['5v5 Sokak Futbolu', 'Court 09’da sert zeminli, hızlı sekmeli kafes futbolu.'],
  match_7v7: ['7v7 Futbol', 'Geniş 60 m saha, 2-3-1 taktik ve yan hakemler.'],
  match_11v11: ['11v11 Futbol', 'Tam ölçü saha, 4-3-3 / 4-4-2 / 3-5-2 taktikler ve ofsayt kuralı.'],
  penalty_shootout: ['Penaltı Atışları', '5 tur + ani ölüm; tribün baskısı altında penaltı.'],
  free_kick_challenge: ['Serbest Vuruş Meydan Okuması', 'Magnus falsolu, hedef puanlı 5 zorlaşan duran top noktası.'],
  training_arena: ['Antrenman Sahası', 'Anında sıfırlanan açık sahada top sürme, şut ve pas çalışması.'],
  tournament: ['Turnuva', 'Çeyrek finalden kupaya 8 kulüplü eleme turnuvası.'],
  league: ['Lig', 'Puan, averaj ve fikstürlü 8 kulüplü lig.'],
  career: ['Kariyer', 'Kulübünü sezonlar boyunca yönet; forma tasarla, kadroyu geliştir.'],
};

/** Localised [title, subtitle] for a game-mode catalog entry. */
export function modeText(id: string, title: string, subtitle: string): [string, string] {
  if (LANG === 'en') return [title, subtitle];
  return MODE_TR[id] ?? [title, subtitle];
}

const WORD_TR: Record<string, string> = {
  // Weather
  Sunny: 'Güneşli',
  Sunset: 'Gün batımı',
  Night: 'Gece',
  Overcast: 'Kapalı',
  Rain: 'Yağmur',
  // Difficulty
  Amateur: 'Amatör',
  SemiPro: 'Yarı profesyonel',
  Pro: 'Profesyonel',
  WorldClass: 'Dünya yıldızı',
  // Touch pad
  PASS: 'PAS',
  SHOOT: 'ŞUT',
  THROUGH: 'ARA PAS',
  SPRINT: 'DEPAR',
  SWITCH: 'DEĞİŞTİR',
  SLIDE: 'KAYARAK',
  TACKLE: 'MÜDAHALE',
  // Kit patterns
  SOLID: 'DÜZ',
  STRIPES: 'ÇUBUKLU',
  HOOPS: 'YATAY ÇİZGİ',
  SASH: 'ÇAPRAZ ŞERİT',
  HALVES: 'İKİ RENK',
  GRADIENT: 'GEÇİŞLİ',
  CHEVRON: 'V DESEN',
  PINSTRIPE: 'İNCE ÇİZGİ',
};

/** Translate a short UI word (weather, difficulty, action label, pattern). */
export function word(en: string): string {
  if (LANG === 'en') return en;
  return WORD_TR[en] ?? WORD_TR[en.toUpperCase()] ?? en;
}
