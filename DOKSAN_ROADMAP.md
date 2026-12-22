# DOKSAN — Yol haritası
"DEVAM" denince: son doğrulanan aşamaya bak → aşağıdaki ilk açık işi yap → test et → bu dosyayı ve CHANGELOG'u güncelle.

| Aşama | İçerik | Durum |
|---|---|---|
| 00 | Teknik denetim ve belgeler | VERIFIED |
| 01 | Kariyer motoru, kayıt güvenliği, lig geçişleri (v0.1) | VERIFIED — YAYINDA (2026-12-22, ae0c472) |
| 02 | Yaşayan futbol evreni (v0.2) | VERIFIED — YAYINDA (2026-12-22, ae0c472). PARTIAL: maç içi rakip taktiği (B10), uzak lig kadroları (B11) |
| 03 | Futbolcu veritabanı ve gelişim (v0.3) | VERIFIED — YAYINDA (2026-12-22). PARTIAL: hırs, sadakat, uyum henüz transferi etkilemiyor (B12); rakiplerde günlük form yok (B13) |
| 04 | Profesyonel maç motoru (v0.4) | VERIFIED — YAYINDA (2026-12-22). PARTIAL: görünen top fiziği 2D/3D sahada ayrı hesaplanıyor (B14); rakip–rakip lig maçları hızlı güç formülüyle (B15) |
| Ara | 3D grafik ve 120 Hz (v0.5) | IMPLEMENTED — YAYINDA (2026-12-22). Gerçek cihazda FPS ölçümü bekliyor |
| 05 | Taktik motoru | IMPLEMENTED (v0.6, YAYINDA 2026-12-22) — özel diziliş, görevler, hazır taktikler, markaj, maç içi diziliş ve görev, rakip talimatları ve karşı hamle, denge ölçümü. PARTIAL: rakip dizilişleri tek kalıp |
| 07 | Kulüp ekonomisi | PARTIAL (v0.7, YAYINDA 2026-12-22) — gelir/gider motoru, kredi, taksit, vergi. Açık: bütçe ayrımı, sponsor pazarlığı, bilet fiyatı |

## Sıradaki işler (öncelik sırasıyla)
1. P1 · Avrupa eleme turları ve final; yabancı liglerden katılım (B3)
2. P2 · Play-off'u canlı oynama (B6), Türkiye Kupası (B4), ligler arası transfer (B5)
3. P2 · Hırs, sadakat ve uyumun transfere etkisi (B12; Aşama 06)
4. P2 · career.js'ten taktik, ekonomi ve transferi ayırma (B7)
5. P2 · DOKSAN marka arayüzü (renk ve yazı tipleri)
