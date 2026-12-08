# BABA Design System (Aşama 05)

Kaynaklar: `css/tokens.css` (token'lar), `js/ui.js` (bileşenler), `css/app.css` sonundaki `.bb-dlg` kuralları.
Kabukta yükleme sırası: `tokens.css` → `app.css` → diğer stiller; `ui.js` → `auth.js` → `loader.js` → … → `games.js`.

## 1. Token katmanları

| Katman | Önek | Örnek | Ne zaman kullanılır |
|---|---|---|---|
| Palet | `--bb-c-*` | `--bb-c-orange-500: #ff4d00` | Ham renk. Yeni kodda doğrudan kullanmayın; anlamsal token'ı tercih edin. |
| Anlamsal | `--bb-*` | `--bb-fg`, `--bb-bg`, `--bb-mute`, `--bb-accent`, `--bb-border`, `--bb-danger`, `--bb-focus` | Bileşenlerde ve yeni CSS'te. |
| Biçim | `--bb-radius*`, `--bb-space-1…7`, `--bb-text-xs…xl`, `--bb-shadow-1/2`, `--bb-dur*`, `--bb-ease`, `--bb-z-*` | Boşluk, köşe, tipografi, gölge, hareket, katman sırası. |

**Eski adlar** (`--ink`, `--paper`, `--soft`, `--line`, `--mute`, `--acc`, `--r`, `--sans`, `--serif`) `app.css`'te anlamsal token'lara bağlıdır. Mevcut 400'ü aşkın `var(--ink)` vb. kullanım değişmeden token'lardan beslenir.

**Erişilebilirlik kuralları**
- Açık zeminde küçük vurgu metni: `--bb-accent-text` (#b83a00, beyazda 5,76:1). `--bb-accent` (#ff4d00) beyazla küçük metinde 3,33:1 verir; yalnızca büyük metin ve dekor için uygun.
- İkincil metin: `--bb-mute` (#6b6b66, beyazda 5,36:1). Eski #7a7a75 4,31:1'di.
- Odak halkası: `outline: 3px solid var(--bb-focus); outline-offset: 2px`.
- `prefers-reduced-motion` açıkken `--bb-dur*` sıfırlanır.

## 2. Mevcut CSS'in token'lara bağlanma durumu

27 stil dosyasında birebir aynı değerli 546 sabit renk palet token'ına çevrildi: beyaz, siyah, mürekkep, sıcak mürekkep, iki turuncu, gece tonları, limon, yeşil, tehlike kırmızısı, taş griler. Değerler aynı olduğu için görünüm değişmedi; Aşama 03 ile piksel karşılaştırmasıyla doğrulandı. `url(...)`, tırnak ve yorum içleri değiştirilmedi.

Kalan: yaklaşık 990 farklı, tek tük kullanılan renk değeri (çoğu modüle özel: CBN kutucukları, futbol temaları, oyun sayfaları). Bunları zorla token'a bağlamak tasarım kararı ister; ilgili modüller elden geçirilirken (Aşama 06 / 07 / 10) anlamsal token'lara taşınmalı.

## 3. Bileşenler — `BABAUI` (js/ui.js)

| API | Döner | Davranış |
|---|---|---|
| `BABAUI.confirm(mesaj, { ok, cancel, danger, title })` | `Promise<boolean>` | Evet → `true`; Vazgeç / Esc → `false`. `danger: true` olunca kırmızı onay düğmesi ve odak "Vazgeç"te. |
| `BABAUI.prompt(mesaj, varsayılan, { readonly, cancel })` | `Promise<string \| null>` | Enter / Tamam → metin; Vazgeç / Esc → `null`. |
| `BABAUI.alert(mesaj)` | `Promise<void>` | Tek "Tamam" düğmesi; Enter ve Esc kapatır. |

- Yerleşik `<dialog>` + `showModal()` kullanılıyor: kipli (arka plan etkisiz), odak tuzağı, Esc ve `aria-labelledby`. Kapanınca odak açan öğeye döner. Düğmeler en az 44 px yüksekliğinde.
- `<dialog>` desteklemeyen eski tarayıcıda yerleşik `confirm` / `prompt` / `alert`'e düşer.
- Kural: Uygulama kodunda `confirm(`, `prompt(` ve `alert(` yasak; `static-integrity.cjs` bunu denetler.

**Dönüştürülen yerler (KI-14):** `games.js` (davetli çıkışı ×2, doğrulayıcı kopyalama), `daily.js` (yedek geri yükleme), `travel.js` (pin silme, not/tarih düzenleme), `is.js` (LinkedIn adresi, bildirim uyarıları, hatırlatma ve not silme), `msn.js` (8 yer), `life-game.js` (11 yer), `lab-runtime.js` (RustDesk). Kariyer modu kendi arayüz bileşenini kullanmaya devam ediyor.

## 4. Doğrulama
- `tests/baba2/design-system.spec.cjs`: token'ların çözülmesi (tembel yüklenen CSS dahil); diyalogların klavye, odak ve dönüş değerleri; gerçek akışta (davetli çıkışı) uygulama içi diyalog; gezinme boyunca yerleşik diyalog açılmaması.
- `tests/baba2/static-integrity.cjs`: `tokens.css` kabukta ilk stil; temel token'lar tanımlı; yerleşik diyalog yok.
- Lighthouse erişilebilirlik puanları (aynı makine, masaüstü ön ayarı) TEST-BASELINE.md §7'de.
