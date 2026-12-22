# DOKSAN — Mimari
Derleme yok; klasik betikler `js/loader.js` futbol paketinde sırayla yüklenir ve `DOKSAN` ad alanına yazılır. Node testleri aynı dosyaları kullanır.

```
doksan/core/configuration.js      lig kuralları (kota, play-off, Avrupa), sürüm ve şema no
doksan/core/random-engine.js      rastgelelik; seed(n) ile yinelenebilir test
doksan/core/migration-manager.js  kayıt denetimi, onarım, bir kez çalışan dönüşümler, doğrulama
doksan/core/save-manager.js       localStorage + IndexedDB, yedek, kurtarma, dışa/içe aktarma
doksan/simulation/league-engine.js fikstür, BAY, sıralama, play-off, yükselme/düşme, dünya denetimi (saf)
doksan/simulation/player-engine.js futbolcu: özellik, güç, gizli karakter, gelişim, gerileme, form (saf)
doksan/simulation/match-engine.js maç: top sahipliği, olaylar, xG, rakip yönetimi (saf)
doksan/simulation/universe-engine.js rakip kulüpler: kadro, para, teknik direktör, transfer (saf)
doksan/presentation/save-panel.js Kayıtlar penceresi
doksan/presentation/player-attributes.js oyuncu kartı ayrıntıları
doksan/presentation/club-card.js  rakip kulüp penceresi, dünya haberi metinleri
js/career.js                      durum `S`, ekranlar ve henüz ayrılmamış sistemler
doksan/tests/                     unit · integration · simulation · regression · fixtures (eski sürümün gerçek kayıtları)
```

## Kayıt
- Etkin kariyer: `baba_career_save` (biçim eskisiyle uyumlu, `v:1` değişmedi). Diğer BABA sayfaları bunu okumaya devam eder.
- İkinci kopya: IndexedDB `doksan` → `saves` (kariyer başına bir), `backups` (sezon sonu 5, elle 10, silinen 5, geri yükleme öncesi 5; dönüşüm öncesi ve bozuk kayıtlar budanmaz).
- `uni` (v0.2): `clubs` (itibar, bütçe, yönetim karakteri, teknik direktör, oyun anlayışı, altyapı, beklenti, son 6 sezon), `squads` (kısa diziler), `log` (son 90 olay).
- Yeni alanlar: `schema` (3), `sid` (kariyer kimliği), `world` (hangi kulüp hangi ligde), `otherRounds`, `lastSeason`.
- Eski kayıt: önce aynen `baba_career_save_v1_yedek` ve IndexedDB'ye kopyalanır → bellekte dönüştürülür → kadro/bütçe/geçmiş karşılaştırılır → yazılır. Uymazsa asıl kayda dokunulmaz.

## Sezon akışı
`finishWeek → seasonEnd` (sonuç bir kez hesaplanıp `S.pending.outcome`'a yazılır) `→ newSeason → applyOutcome` (bütün ligler aynı anda) `→ setupSeason`.
Değişmezler: 4 lig × 18 = 72 kulüp, her kulüp tek ligde; bir sezon bir kez kapanır; kaydı açmak ligi değiştirmez.

## Futbolcu
`p.at`: 38 özellik, sırası `player-engine.js` içindeki `KEYS` (değiştirme, yalnız sona ekle). Değişmez: `round(ovr(p.at)) === p.r`; `save()` her yazımdan önce uyumlar. Gizli özellikler ve zirve yaşı kaydedilmez, ad+mevkiden üretilir.

## Maç
`ME.start({home, away}).minute()` o dakikanın olaylarını döndürür; `career.js` bunları anlatıma, 2D/3D pozisyona ve kayda çevirir. İstatistikler `team.s` ve `player.s` içinde olay anında sayılır.
**Katsayılar varsayımdır.** Elde doğrulanmış maç verisi yok; `K` tablosu maç başına takım için yaklaşık 1,5 gol, 12 şut, %82 pas verecek biçimde elle ayarlandı. Test aralıkları: `tests/simulation/match-engine.test.cjs`.
Şut: z = sabit + uzaklık + açı + baskı + vuruş türü; xG = 1/(1+e^-z). Gol olasılığına ayrıca bitirici ve kaleci özelliği girer.

## Yaşayan dünya
Sezon dönüşü: gelir−maaş → itibar → teknik direktör → yaş/gelişim/bırakma → altyapı → transfer. Hafta %30, %50, %72'de teknik direktör değerlendirmesi; %50'de devre arası transferi. Kulübün doğal düzeyi (`TIER.lvl` + itibar) güçleri uzun vadede dengede tutar.

## Kural
Lig kuralı eklemek/değiştirmek yalnız `configuration.js`'te yapılır. Yeni kayıt dönüşümü: `SCHEMA`'yı artır, `STEPS`'e tek adım ekle, eski kaydı `tests/fixtures`'a koy.
