// Yerelleştirme altyapısı: t('anahtar', {değişken}) — oyun yalnız Türkçe; arayüz metinleri tek yerde.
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
};
// Oyun yalnız Türkçe (kullanıcı kararı); metin merkezileştirme korunur
export const LANG = 'tr';
export function t(k, v = {}) { let s = (D[LANG] && D[LANG][k]) ?? D.tr[k] ?? k; for (const n in v) s = s.replace('{' + n + '}', v[n]); return s; }
export function setLang(l) { if (!D[l]) return; try { localStorage.setItem('jack_lang', l); } catch { } location.reload(); }
export const LANGS = [['tr', 'Türkçe']];
