# BABA. 2.0 — Mimari

Bu belgenin iki bölümü var: **mevcut mimari** (Aşama 01'de ölçülen hâl) ve **hedef mimari** (sonraki aşamaların yönü). Hedef mimari bir taahhüt değil; her aşama, kendi ölçümleriyle bu yönü doğrular ya da düzeltir.

## 1. Mevcut mimari (main @ 7ab7f91)

```
GitHub Pages (statik, sunucu tarafı yetki yok)
│
├── index.html ─────────── tek kabuk; 47 klasik <script> + 27 CSS, hepsi senkron
│     │
│     ├── js/core.js ...... I18N, Snd, confetti, ortak yardımcılar
│     ├── js/games.js ..... App: PIN/davet kapısı + hash yönlendirici (render) + GAMES kataloğu
│     │                       + satır içi oyunlar (2048, Sudoku, Mayın, Blok) + iframe oyun kabukları
│     ├── js/cbn/*.js ..... CBN kişisel OS (IndexedDB 'cbn' / 'cbn-g-<kod>', Supabase eşitleme)
│     ├── js/oyunlar.js ... BABALibrary (#oyunlar kütüphanesi)
│     ├── js/daily.js ..... BABADaily (#today, #backup)
│     ├── js/groups.js .... BABAGroups (#kesfet, #hayat, #sosyal, #ismerkez)
│     ├── js/msn.js ....... Messenger (Supabase Auth + Realtime + Web Push)
│     ├── js/career*.js, draft*.js, match2d.js, football-hub.js, club-id.js ... futbol oyunları
│     └── … (dost, is, ts, travel→globe.js [ES modül], foto, gundem, lab, play, akis, life-game)
│
├── sw.js ──────────────── CORE (11) kurulumda + FILES (317 dosya / 40 MB) etkinleştirmede önbelleğe
├── manifest.webmanifest ─ davetliler için çalışma zamanında blob URL olarak yeniden yazılıyor
├── zen/index.html ─────── bağımsız sayfa (ZEN dizisi, iframe sahneler)
├── roman/ ─────────────── bağımsız okuyucu (IndexedDB 'baba-roman')
├── games/<id>/ ────────── 54 bağımsız oyun; kabuk içinde aynı kökenli <iframe> ile açılıyor
└── supabase/*.sql ─────── 17 tablo + RPC (elle SQL Editor'den uygulanıyor)
```

### 1.1 Yükleme akışı
1. `index.html` ayrıştırılırken 47 betik sırayla indirilir ve çalıştırılır. Hepsi `window` üzerinde global nesne tanımlar.
2. Satır içi başlangıç betiği `App.render()`, `Is.start()` ve (oturum varsa) `CBN.start()` çağırır, ardından SW'yi kaydeder.
3. `render()`, `location.hash`'i okur: oturum yoksa ve rota herkese açık bir oyun değilse kilit ekranını gösterir. Aksi hâlde ilgili modülün `open()` / `mount()` fonksiyonunu çağırır. Önceki ekran `leave()` ile temizlenir.
4. Oyunlar ya satır içi fonksiyonla ya da `openEmbeddedGame({url})` ile `#view` içine iframe olarak açılır. `baba-play-route` / `baba-play-embedded` sınıfları tam ekran düzeni verir.

### 1.2 Erişim katmanları
| Katman | Mekanizma | Nerede tutuluyor | Sunucu doğrulaması |
|---|---|---|---|
| Ziyaretçi | Yalnız `#oyunlar` ve `GAMES` rotaları | — | Yok |
| Davetli | `?davet=KOD&ad=AD`; kod addan türetiliyor | localStorage `baba_guest` | Yok |
| Sahip | 6 haneli PIN → `baba_ok=1` | local/sessionStorage | Yok |
| Bulut (CBN, Messenger, skorlar) | Supabase Auth (e-posta) | local/sessionStorage token | **Var** (RLS) |

Gerçek yetki sınırı yalnızca Supabase'de. Diğer üç katman istemci tarafında ve aşılabilir (KNOWN-ISSUES KI-01…KI-05).

### 1.3 Veri akışı
- **CBN:** Bellekteki `CBN.S` ↔ IndexedDB (`notes`, `folders`, `tasks`, `events`, `items`, `meta`). Eşitleme bir giden kutusu (`meta/outbox`) üzerinden `cbn_records` tablosuna `updated_at` / `server_at` ile çift yönlü yapılıyor.
- **Oyun kayıtları:** Her oyun kendi localStorage anahtarını ya da IndexedDB'sini yönetiyor. Ortak bir kayıt API'si, sürüm alanı ya da yedek/geri yükleme sözleşmesi yok.
- **Önbellek:** Kullanıcı verisinden tamamen ayrı (`baba-vNNN`). SW yalnız Cache Storage'a dokunuyor.

### 1.4 Gözlenen yapısal riskler
- Yönlendirici, yetki, katalog ve oyun kodu tek dosyada (`js/games.js`); bir oyundaki değişiklik bütün uygulamanın yeniden yüklenmesini tetikliyor (`?v=` artışı + SW sürümü).
- Global ad alanı ve elle sırayla yüklenen betikler: bağımlılık grafiği yalnız `index.html`'deki sırada örtük olarak yaşıyor.
- Oyunların kabukla sözleşmesi yok (aç/duraklat/kapat/kaydet olayları, ses ve tam ekran). Kapatma, iframe'in DOM'dan silinmesine dayanıyor. Testler sızıntı olmadığını gösterdi, ama bunu güvenceye alan bir sözleşme yok.

## 2. Hedef mimari (BABA. 2.0 yönü)

```
index.html (ince kabuk: kritik CSS + boot.js)
  └── boot.js
        ├── auth/        tek yetki modülü (Aşama 02) — sahip/davetli/ziyaretçi + Supabase oturumu
        ├── router/      rota tablosu → lazy import() (Aşama 03)
        ├── ds/          BABA Design System token + bileşenleri (Aşama 05)
        ├── launcher/    Game Launcher: katalog manifesti, iframe yaşam döngüsü (Aşama 04)
        ├── sdk/         BABA Game SDK: postMessage sözleşmesi, kayıt API'si (Aşama 08)
        └── modules/     today, cbn, oyunlar, zen, lab … her biri kendi paketi
sw.js: CORE kabuk + istek anında (runtime) önbellek; oyunlar ancak açıldıklarında önbelleğe alınır
```

### 2.1 İlkeler
1. **Veri önce:** Hiçbir aşama mevcut anahtar adlarını, IndexedDB adlarını ya da şemaları kırmaz. Gerekirse okuma-uyumlu göç yapılır, eski anahtar silinmez. `data-preservation.spec.cjs` her aşamada bekçidir.
2. **Ölçerek ilerle:** Her optimizasyon `PERFORMANCE-BASELINE.json` ile aynı betikle (`tools/baba2/perf-baseline.cjs`) karşılaştırılır.
3. **Yavaş geçiş:** Global modüller önce aynen korunur, sonra tek tek `import()` ile yüklenen paketlere taşınır (bir rota bir PR).
4. **Tek katalog:** Oyunlar, `GAMES` dizisi yerine kimlik, yol, kapak, yetki, CDN bağımlılığı ve kayıt anahtarlarını içeren bir manifestten okunur. Testler de aynı manifesti kullanır.
5. **Ücretsiz kalır:** GitHub Pages + Supabase ücretsiz katmanı. Yeni ücretli servis yok.

### 2.2 Güvenlik yönü (Aşama 02 için girdi, karar değil)
- Statik barındırmada gerçek gizlilik ancak verinin sunucuda (Supabase, RLS) ya da istemcide şifreli tutulmasıyla mümkün. "Sahibe özel" içerik ya Supabase arkasına taşınmalı ya da açıkça "gizli değil, yalnız gizlenmiş" olarak sınıflanmalı.
- PIN kalacaksa çocuk kilidi olarak kalmalı; sahip yetkisi Supabase Auth oturumuna bağlanmalı.
- Davetler sunucu tarafında üretilen ve iptal edilebilen kodlara dönüşmeli (örneğin bir `invites` tablosu + RPC).

## 3. Aşama 03 sonrası yükleme akışı (dal `baba-2.0/asama-03`)

```
index.html ── kabuk: core.js · auth.js · loader.js · engagement.js · quick-nav.js · games.js
             + app.css · v2.css · engagement.css · quick-nav.css           (12 istek, ~84 KB)
App.render(route)
  └─ BABALoad.forRoute(route) → eksik paketler varsa "Yükleniyor…" → BABALoad.need() → render() tekrar
       ziyaretçi, kilit ekranı     : hiçbiri
       ziyaretçi, #oyunlar / oyun  : library
       oturum açık sayfa           : social + cbn + rotanın paketi
       oyun rotası (oturum açık)   : library + rotanın paketi (ör. futbol → football)
  └─ oturum açıkken ve oyunda değilken: boşta BABALoad.need(ALL) → eski index.html'deki tüm küreseller
BABALoad.boot(): Is.start (sahip) · CBN.start (oturum) · boşta tam yükleme (oyun rotasında ertelenir)
```

Paketler (`js/loader.js`): library, social, football, dost, is, travel, foto, cbn, ts, msn, kesfet, life. Her paket önce CSS'ini, sonra betiklerini eski sırayla yükler; `?v=` sürümleri korunur.

**Service worker (baba-v228):** Kurulumda kabuk (CORE), etkinleşince yalnız `js/`, `css/` ve ikonlar (`WARM_RE`, 81 dosya / 1,84 MB). Oyunlar, `games/_lib`, medya ve romanlar ilk istekte önbelleğe giriyor. Sürüm güncellemesinde eski önbellekteki tüm girdiler yeni önbelleğe taşınıyor; açılmış oyunlar çevrimdışı kalıyor.
