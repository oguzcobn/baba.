// Yerelleştirme altyapısı: t('anahtar', {değişken}) — dil localStorage 'jack_lang' (tr|en). Yeni dil = yeni sözlük nesnesi.
// Not: hikâye diyalogları şimdilik Türkçe (bkz. docs/PROJECT_STATE.md); arayüz metinleri buradan gelir.
const D = {
  tr: {
    subtitle: "BOSTON'A GİDEN YOL", tag: "Oakridge'de bir yaz sonu. Paslı bir sedan, ilk aşk, ilk ihanet — ve bir gün Boston'a uzanacak uzun bir yol.",
    newGame: 'YENİ OYUN', settings: 'AYARLAR', cont: 'DEVAM ET', contFree: 'DEVAM ET — Serbest zaman (sırada Bölüm {n})', contCh: 'DEVAM ET — Bölüm {n}, Görev {m}', contRoam: 'DEVAM ET — Serbest Dolaşım',
    slot: 'Yuva {n}', empty: 'Boş', corrupt: 'Bozuk', chapter: 'Bölüm {n}', confirmNew: 'Yeni oyun başlatılsın mı? Bu yuvadaki kayıt yedeklenip sıfırlanacak.',
    gfx: 'GRAFİK KALİTESİ', sound: 'SES', music: 'Radyo/Müzik', on: 'Açık', off: 'Kapalı', volDown: 'Ses −', volUp: 'Ses +', volume: 'Ses seviyesi', gpu: 'Ekran kartı',
    save: 'KAYIT', exportSave: 'Kaydı dışa aktar', importSave: 'Kayıt içe aktar', language: 'DİL', controls: 'Kontroller', back: 'Geri',
    paused: 'DURAKLATILDI', resume: 'Devam', restartMission: 'Görevi yeniden başlat', completed: 'TAMAMLANDI', achievements: 'başarım',
    saveFail: '⚠ Oyun kaydedilemedi (tarayıcı depolaması dolu veya kapalı). İlerleme kaybolabilir.', saveRecovered: 'Kayıt bozuktu — son yedekten kurtarıldı.',
    noExport: 'Dışa aktarılacak kayıt yok.', badImport: 'Geçersiz kayıt dosyası.',
    qAuto: 'Otomatik', qHigh: 'Yüksek', qMed: 'Orta', qLow: 'Düşük', qVLow: 'Çok Düşük',
  },
  en: {
    subtitle: 'THE ROAD TO BOSTON', tag: 'The end of a summer in Oakridge. A rusty sedan, first love, first betrayal — and a long road that will one day reach Boston.',
    newGame: 'NEW GAME', settings: 'SETTINGS', cont: 'CONTINUE', contFree: 'CONTINUE — Free time (Chapter {n} next)', contCh: 'CONTINUE — Chapter {n}, Mission {m}', contRoam: 'CONTINUE — Free Roam',
    slot: 'Slot {n}', empty: 'Empty', corrupt: 'Corrupt', chapter: 'Chapter {n}', confirmNew: 'Start a new game? The save in this slot will be backed up and reset.',
    gfx: 'GRAPHICS QUALITY', sound: 'AUDIO', music: 'Radio/Music', on: 'On', off: 'Off', volDown: 'Volume −', volUp: 'Volume +', volume: 'Volume', gpu: 'Graphics card',
    save: 'SAVE', exportSave: 'Export save', importSave: 'Import save', language: 'LANGUAGE', controls: 'Controls', back: 'Back',
    paused: 'PAUSED', resume: 'Resume', restartMission: 'Restart mission', completed: 'COMPLETE', achievements: 'achievements',
    saveFail: '⚠ The game could not be saved (browser storage full or disabled). Progress may be lost.', saveRecovered: 'Your save was corrupted — restored from the last backup.',
    noExport: 'No save to export.', badImport: 'Invalid save file.',
    qAuto: 'Auto', qHigh: 'High', qMed: 'Medium', qLow: 'Low', qVLow: 'Very Low',
  },
};
export let LANG = 'tr';
try { LANG = localStorage.getItem('jack_lang') || ((navigator.language || 'tr').startsWith('tr') ? 'tr' : 'en'); } catch { }
if (!D[LANG]) LANG = 'tr';
export function t(k, v = {}) { let s = (D[LANG] && D[LANG][k]) ?? D.tr[k] ?? k; for (const n in v) s = s.replace('{' + n + '}', v[n]); return s; }
export function setLang(l) { if (!D[l]) return; try { localStorage.setItem('jack_lang', l); } catch { } location.reload(); }
export const LANGS = [['tr', 'Türkçe'], ['en', 'English']];
