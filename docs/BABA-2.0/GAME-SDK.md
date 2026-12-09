# BABA Game SDK (v1) — Aşama 08

Oyun ile BABA. kabuğu arasındaki sözleşme. Amaç: her oyun için ayrı kod yazmadan **duraklat / devam / kaydet / çıkış** davranışını tek yerden yönetmek.

| Taraf | Dosya | Nerede yüklenir |
|---|---|---|
| Oyun | `games/_lib/baba-sdk.js` | Oyunun `<head>`'inde, **oyun betiklerinden önce** |
| Kabuk | `js/game-host.js` | `library` paketi (oyun rotalarında zaten yükleniyor) |

## İletiler
Kabuk → oyun: `{ baba: 1, type: 'pause' | 'resume' | 'save' }`. Aynı kökende kabuk `BABASDK._cmd(type)` ile doğrudan, eşzamanlı çağırır; böylece rotadan çıkarken iframe kaldırılmadan önce kayıt biter.

Oyun → kabuk: `ready` (id, version, caps), `state` (paused), `saved` (ok), `exit`.

Yalnız aynı kökenden ve doğru pencereden gelen iletiler işlenir.

## Varsayılan davranış (oyunda ek kod gerekmez)
- **pause:** `requestAnimationFrame` geri çağrıları bekletilir. `performance.now()` ve rAF zaman damgası duraklatma süresi kadar geri alınır, böylece devamda "dt sıçraması" olmaz. Oyunun açtığı `AudioContext`'ler askıya alınır, çalan `<audio>`/`<video>` durdurulur.
- **resume:** hepsi kaldığı yerden sürer.
- **save:** oyunun `BABASDK.on('save', fn)` ile verdiği işleyiciler çağrılır.
- Kabuk dışında (oyun tek başına açılınca) SDK sessizdir.

Sınırlar: `setInterval`/`setTimeout` ile dönen oyun döngüleri varsayılan duraklatmaya girmez; bu oyunlar `BABASDK.on('pause'|'resume', fn)` ile kendi döngülerini durdurmalı. `Date.now()` değiştirilmez.

## Kabuk davranışı
- SDK hazır olunca oyun çubuğunda **⏸ Duraklat** düğmesi görünür; duraklatınca oyunun üstünde "Duraklatıldı · Devam et" katmanı çıkar.
- Sayfa arka plana geçince (sekme değişimi, telefon kilidi): duraklat + kaydet. Geri gelince oyuncu "Devam et" ile sürdürür.
- Rotadan çıkarken ve `pagehide` anında: kaydet.
- Oyun `BABASDK.exit()` çağırırsa `#oyunlar`'a dönülür.
- SDK'sı olmayan oyunlarda hiçbir şey değişmez (düğme gizli kalır).

## SDK'ya geçen oyunlar
| Oyun | Kayıt işleyicisi | Not |
|---|---|---|
| `kafa-topu` | `persist` (kupa/galibiyet) | |
| `yilan-arenasi` | — | Kayıt yalnız oyun sonunda (en iyi uzunluk); yalnız duraklatma |
| `runaway-cheese` | — | Rekor yalnız koşu sonunda yazılıyor; yarım koşuyu rekor saymamak için kayıt işleyicisi eklenmedi |
| `akvaryum` | `save` (akvaryum durumu) | |
| `dune` | `persistSave` (araç ayarları) | |

## Yeni bir oyunu SDK'ya geçirmek
1. `<meta charset>`'tan hemen sonra: `<script src="../_lib/baba-sdk.js?v=1"></script>`
2. Kayıt fonksiyonu varsa: `if (window.BABASDK) BABASDK.on('save', kaydet);`
3. Döngü rAF dışındaysa `pause`/`resume` işleyicisi ekle.
4. `js/games.js`'te oyun URL'sinin `?v=` sürümünü artır; `tests/baba2/game-sdk.spec.cjs` içindeki `SDK_GAMES` listesine ekle.

## ZEN. (Aşama 09)
`zen/index.html`, `js/game-host.js`'i doğrudan yükler ve her yerel sahneyi `BABAGameHost.attach(iframe, { onExit: closeStage })` ile bağlar. SDK'daki 11 sahne: zen-yolculuk, ember, railway, demolition, ocean, gemini-neon, solace-orb, kiri, pixel-landscapes, ecosystem, karesansui. Harici sahneler (`ext: true`) SDK'ya bağlanmaz; `sandbox` ile izole açılır. Açılış süreleri tarayıcıda `ZENTiming` dizisinde (loadMs, readyMs).

