# DOKSAN — Değişiklikler

## v0.2.0 — 2026-12-22 (dal `doksan/v0.1`, yayınlanmadı)
**Eklenen:** yaşayan dünya: rakip kulüpler yaşlanır, genç yetiştirir, transfer yapar, borca girer, teknik direktör ve oyun anlayışı değiştirir. Lig tablosunda kulübe dokununca kulüp penceresi; "Futbol dünyası" haberleri; rakip analizinde teknik direktör ve oyun anlayışı.
**Değişen:** pazar artık rakiplerin güncel kadrosunu gösterir; ödediğin para satan kulübe gider, sattığın oyuncu alıcının kadrosuna girer. Rakipler geliştiği için hiçbir şey yapmadan yükselmek zorlaştı.
**Düzeltilen:** uygulama her açılışta önbelleğini silmiyor, kariyer çevrimdışı açılıyor; sıradaki maç kutusunda takım adları okunuyor.
**Kayıt:** şema 3; eski kayıtlar aynı kadro ve güçle geçer. Boyut yaklaşık 42 → 130 KB.

## v0.1.0 — 2026-12-22 (dal `doksan/v0.1`, yayınlanmadı)
**Düzeltilen:** çift yükselme; bozuk kaydın üzerine yazılması; yabancı lige Türk kulübü girmesi; kaybolan kulüpler; BAY haftasında kilitlenme; 20 takımlı ligde eksi ödül; sessiz kayıt hatası.
**Eklenen:** lig motoru (fikstür, gerçek play-off, eşzamanlı yükselme/düşme, kalıcı lig dünyası); kayıt yöneticisi (IndexedDB, çoklu kariyer, yedek, elle kayıt, JSON dışa/içe aktarma, kurtarma ekranı); sezon sonu özeti; Kayıtlar penceresi; çift yükselmiş eski kayıtlara "doğru lige geç" seçeneği.
**Değişen kural:** play-off artık şans oranı değil maç. 1. Lig 3–7. sıra, 2. Lig 2–5. sıra. 2. Lig gruplarından toplam 3 kulüp çıkar.
**Testler:** `node --test 'doksan/tests/**/*.test.cjs'` · tarayıcı: `doksan/tests/regression/browser.spec.cjs` (kök dizini 4173 portunda sun).
**Geri dönüş:** eski sürüm yeni kayıtları açar (`v:1` korunur).
