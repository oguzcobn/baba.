# BABA. 2.0 — Aşama 01 Denetim Raporu

- **Tarih:** 2026-12-08
- **İncelenen sürüm:** `main` @ `7ab7f91` (Merge PR #134), yedek dalı `baba-2.0/yedek-main-7ab7f91`
- **Çalışma dalı:** `baba-2.0/asama-01`
- **Kapsam:** Envanter, mevcut testlerin yeniden çalıştırılması, yeni test altyapısı, başlangıç performans ölçümü. Uygulama koduna **dokunulmadı**.

## 1. Özet

| Alan | Durum | Kanıt |
|---|---|---|
| Uygulama kabuğu (28 rota + ZEN + ROMAN) | Masaüstü ve mobilde hatasız açılıyor | `app-routes.spec.cjs` 66/66 |
| Oyunlar (52 katalog oyunu) | Hepsi açılıyor, kapanıyor ve yeniden açılıyor; kapatınca iframe/medya sızıntısı yok | `game-lifecycle.spec.cjs` 106 test |
| CDN'e bağımlı oyunlar | 4 oyun ağsız ortamda açılmıyor (`THREE is not defined`) | KI-07 |
| Veri koruma | localStorage, CBN IndexedDB ve 2048 kaydı gezinme, kilitleme, yenileme ve SW güncellemesinden sonra korunuyor | `data-preservation.spec.cjs` 5/5 |
| Statik bütünlük | 14/14 kontrol geçti (eksik dosya, sözdizimi, RLS, veri silme çağrısı yok) | `static-integrity.cjs` |
| Mevcut test paketi | 167 Playwright testinin 132'si geçti, 35'i kırık; Node testleri 8/8, Python 1/1 | TEST-BASELINE.md |
| Güvenlik | Sahip PIN'i, davet kodları ve oturum bayrağı yalnız istemci tarafında; üçü de aşılabiliyor | KI-01…KI-05 |
| Performans | Her rota 47 betik ve 27 CSS yüklüyor; Lighthouse mobil skoru giriş ekranında 78, Oyunlar sayfasında 45 | PERFORMANCE-BASELINE.json |
| CI / yayın | `main`'e her push testlerin sonucunu beklemeden GitHub Pages'e yayınlanıyor; iki iş akışı `main`'de kırmızı | KI-10 |

## 2. Envanter

Makinece okunabilir tam liste: `docs/BABA-2.0/INVENTORY.json`. Komut: `node tools/baba2/inventory.cjs`.

### 2.1 Depo
- 1.094 izlenen dosya, ~186 MB. En büyükler: `media/oyunlar-hero-2160.mp4` (28 MB), `media/oyunlar-hero-1440.mp4` (18 MB), `roman/falezde-sabah.html` (7,8 MB tek HTML), çok sayıda 1–3 MB `.glb`/`.hdr` dosyası.
- 54 klasör `games/` altında. `games/arcade` dışındaki her klasörde `index.html` var; referanssız oyun klasörü yok.

### 2.2 Uygulama kabuğu (`index.html`)
- **47 klasik `<script>`** ve **27 stil dosyası**, hepsi senkron. Giriş ekranı dahil her rotada hepsi yükleniyor (sıkıştırılmamış toplam ~1,78 MB; gzip ile ~621 KB aktarım).
- Bütün modüller global ad alanında: `App`, `CBN`, `Draft`, `Career`, `Msn`, `Dost`, `Is`, `TS`, `BABADaily`, `BABAGroups`, `BABALibrary`, `Lab`, `Play`, …
- Yönlendirici: `js/games.js` içindeki `render()`. Hash tabanlı, yaklaşık 66 dallı bir `if / else if` zinciri. `js/games.js` (130 KB) aynı zamanda kimlik doğrulamayı, oyun kataloğunu (`GAMES`, 52 oyun) ve birkaç satır içi oyunu (2048, Sudoku, Mayın, Blok) barındırıyor.
- Tek ES modülü: `js/globe.js` (Seyahat küresi), `js/travel.js` içinden dinamik `import()` ile yükleniyor. Bağımlılıkları (`js/vendor/three.module.min.js`, `topojson-client.min.js`) depoda mevcut.
- Önbellek kırma, elle yazılan `?v=N` sorgularıyla yapılıyor (her dosyada farklı sayılar).

### 2.3 Rotalar
- **Kabuk rotaları:** `''`, `today`, `cbn` (+ `cbn/*` alt modülleri), `kesfet`, `hayat`, `sosyal`, `ismerkez`, `oyunlar`, `ts`, `is`, `dost` (+ `dost/*`), `msn`, `skor`, `seyahat`, `gezilerim`, `foto`, `gundem`, `lab`, `play`, `akis`, `backup`, `erisim`, `futbol`, `draft`, `career`, `hayat-oyunu`.
- **Sahibe özel:** `is`, `erisim`, `ts` (`OWNER_ONLY`). `ismerkez` için ayrıca `isOwner()` kontrolü yapılıyor.
- **Oturum gerektirmeyenler:** `#oyunlar` ve `GAMES` içindeki her oyun (`OWNER_GAMES` boş olduğu için).
- **Ayrı sayfalar:** `zen/index.html`, `roman/kitaplik.html` (+ `roman/*.html`), `games/<id>/index.html`.
- **Ölü yönlendirmeler:** `ates-ve-su`, `wild-ones`, `age-of-war`, `warfare-1917`, `the-waitress`, `fancy-pants-3`, `territory-war`, `electric-man-2`, `gta-vice-city`, `tekken-3` → `#oyunlar`'a yönlendiriliyor (kaldırılmış oyunlar).

### 2.4 Veri depoları
| Depo | Ad / anahtar | Sahibi | Not |
|---|---|---|---|
| IndexedDB | `cbn` (sahip), `cbn-g-<kod>` (davetli) | CBN | Stores: notes, folders, tasks, events, items, meta. Şema yükseltmesi yalnızca ekleme yapıyor. |
| IndexedDB | `baba-game-covers-v1` | Kapak düzenleyici | |
| IndexedDB | `baba-roman` | ROMAN. | |
| IndexedDB | `RailwayMemoriesDB`, `demolition`, `amsterdam-coffeeshop`, `ecosystem` | Oyunların kendisi | |
| localStorage | 86 farklı anahtar | Kabuk + oyunlar | Tam liste INVENTORY.json → `storage.localStorageKeys` |
| sessionStorage | `baba_ok`, CBN oturumu (hatırlanmıyorsa), `baba-local-ai-token` | | |
| Cache Storage | `baba-vNNN` (şu an `baba-v226`) | Service worker | Kullanıcı verisinden ayrı tutuluyor. |
| Supabase | 17 tablo, hepsinde RLS açık | CBN eşitleme, Messenger, skorlar, Hayat | `zjzbpeiuhreyfdihzzzj.supabase.co`, publishable key 4 dosyada |

Korunması gereken kritik oyun ve kariyer kayıtları: `baba_career_save`, `draft_state`, `sc_squad`, `ll_career`, `baba_1919_autosave`, `jack_boston_save_v1` (+ `jack_slot`), `dsan_3d_tycoon_save_v2`, `demir_cephe_save_v2`, `demir_cephe_campaign_v1`, `apex3d_career_v1`, `DEMOLITION_CAREER_V2`, `modern-age-v02-save`, `dune_sim_save_v1`, `ember_sim_state_v1`, `metenin_cubugu_v1`, `AmsterdamAAA_v1`, `bb_2048_state`, `bb_best_*`, `rota_conference_records_v2`, `trips`, `is_notes`.

### 2.5 Kimlik doğrulama mimarisi (mevcut)
1. **Sahip PIN'i** (`js/games.js`): 6 haneli PIN, `cyrb53('lale-ela:'+pin)` ile karşılaştırılıyor. Varsayılan özet kaynak kodda duruyor; PIN değiştirilirse yeni özet o cihazın localStorage'ına (`baba_pin6_hash`) yazılıyor. Başarılı girişte `baba_ok=1` hem localStorage'a hem sessionStorage'a yazılıyor.
2. **Davetli:** `inviteCode(ad) = 'B-' + cyrb53('baba-davet:'+ad)[0..6]`. Bağlantıda `?davet=KOD&ad=AD` taşınıyor; ana ekrana eklenen uygulamalar için manifest blob olarak yeniden yazılıyor.
3. **Supabase Auth:** Yalnız CBN eşitlemesi ve Messenger için. PIN'den bağımsız; e-posta ile oturum açılıyor ve token yerel depoda tutuluyor. Sunucu tarafı yetki RLS ile sağlanıyor.
4. **Oyun içi kopya kapı:** `games/amsterdam-coffeeshop/src/owner-gate.js` aynı PIN mantığını tekrar uyguluyor.
5. Kodun kendi yorumunda PIN'in çocukların yanlışlıkla girmesini önlemek için olduğu, gerçek bir güvenlik olmadığı yazıyor (`js/games.js` satır 4). Aşama 02 bu varsayımı gözden geçirecek.

### 2.6 Service worker (`sw.js`)
- `CACHE='baba-v226'`. `CORE` 11 dosyayı içeriyor ve kurulumda indiriliyor. `FILES` ise 317 benzersiz dosyayı (**40,3 MB**) içeriyor ve etkinleştirme sırasında (`activate`) arka planda dörderli gruplar hâlinde indiriliyor. Bu, ilk ziyarette mobil veriyle 40 MB demek.
- Yalnız aynı kökenli GET isteklerini yakalıyor. Video ve range istekleri doğrudan ağa gidiyor. Oyun gezinmelerinde 2,2 sn ağ zaman aşımından sonra önbellekteki kopyaya dönüyor. Çapraz kökenli kaynakları (CDN) **önbelleğe almıyor**.
- Yeni sürüm geldiğinde eski önbellekten kopyalıyor, eski `baba-v*` önbelleklerini siliyor. IndexedDB ve localStorage'a dokunmuyor (statik test ve gerçek tarayıcı testiyle doğrulandı).
- Web Push ve bildirim tıklaması yönetimi de bu dosyada (Messenger).

### 2.7 Dış bağımlılıklar
65 farklı dış alan adı var (INVENTORY.json → `externalHosts`). Çalışma zamanı için kritik olanlar:
- **CDN betikleri (10 oyun):** `cdnjs.cloudflare.com` (Three r128, Cannon), `cdn.jsdelivr.net`, `unpkg.com`, `cdn.tailwindcss.com` (çalışma zamanı Tailwind derleyicisi). Etkilenen oyunlar: apex-gp, demir-cephe, ember, geko-bahcesi, kar, kiri, living-island, railway, solstice-swell, yorunge.
- **API'ler:** Supabase (REST, RPC, Edge Function `flights`), ESPN `site.api.espn.com`, TheSportsDB, Nominatim/OSM.
- **Harici gömülü uygulamalar (ZEN):** `afterhours25d.ai.studio`, `pixelhaven1.ai.studio` (iframe).

### 2.8 Mevcut test ve CI altyapısı
- `tests/`: 21 Playwright testi (`*.spec.cjs`), 8 Node testi, 1 Python testi. `package.json` yok; CI'da `npm install --no-save @playwright/test@1.58.2` kullanılıyor.
- `.github/workflows/`: 11 iş akışı, çoğu yol filtreli (oyun bazlı). Kabuğun tamamını ya da veri korumayı kapsayan bir iş akışı yoktu.
- GitHub Pages `main`'den otomatik yayınlanıyor. Test iş akışları yayını engellemiyor (bkz. KI-10).

## 3. Doğrulanmış bulgular
Ayrıntılar, kanıtlar ve önem dereceleri: **KNOWN-ISSUES.md**. Kısaca:
- **Güvenlik (KI-01…KI-06):** Varsayılan PIN kaynak koddan 0,5 sn'de bulunabiliyor; davet kodu herkesçe üretilebiliyor (test sahte daveti kabul etti); `baba_ok` bayrağı tek satırla aşılıyor; "sahibe özel" içerik statik olarak herkese açık; yetişkin temalı bir oyun herkese açık katalogda ve yalnız aşılabilir bir PIN kapısıyla korunuyor.
- **Performans (KI-08, KI-09, KI-11, KI-12):** Kabuk her rotada bütün modülleri yüklüyor; SW ilk ziyarette 40 MB indiriyor; Oyunlar sayfası 4,4–8 MB ve mobilde ağır; aynı kökenli ağır 3D oyunlar ana iş parçacığını uzun süre kilitliyor.
- **Güvenilirlik (KI-07, KI-10, KI-13):** CDN'e bağımlı oyunlar çevrimdışı açılmıyor; CI kırmızıyken yayın sürüyor; mevcut testlerin 35'i eskimiş ya da kırık.

## 4. Bu aşamada yapılmayanlar
- Uygulama, oyun ya da veri koduna hiçbir düzeltme uygulanmadı. Aşama 01 yalnızca ölçüm ve altyapı aşaması.
- Supabase'e bağlanılmadı; canlı veriye dokunulmadı.
- Branch koruma ve Pages ayarları değiştirilmedi. Bunlar repo ayarı ve sahibinin onayını gerektiriyor (ROADMAP → Aşama 02 giriş koşulları).
