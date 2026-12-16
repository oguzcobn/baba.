# Kafa Travması Simülatörü — durum
- Tek dosya: index.html (vanilla JS, canvas). Route: #kafa-travma (js/games.js kafaTravma()).
- Model: 2 kütle (kafatası 3,1 kg + beyin 1,4 kg, 120 Hz yay), Hunt–Crossley temas, astar = plastik plato (baret 3,5 kN/30 mm, kask 6 kN/22 mm). dt 2 µs, 30 ms.
- Çıktılar: tepe kuvvet, g, HIC15 (Prasad–Mertz AIS3+), sarsıntı (Zhang 2004 lojistik), kırık eşikleri (Yoganandan & Pintar 2004; yaklaşık), coup/contrecoup basıncı.
- Kapsam kararı: fotogerçekçi yüzde hasar/ateşli silah YOK; yalnız şematik anatomik kesit.
- Açık: dönme ivmesi, boyun bağlantısı, 3D görünüm.
- v2: render.js — anatomik atlas çizimi (koronal/sagital), beyin ekran dışı tuvalde + üçgen ağ deformasyonu (kayma dalgası ~6 m/s), kafatası içe bükülme/çökme, yüzey çatlak penceresi, Anatomi/Basınç/Gerinim modları, etiketler, yakın plan.
- v3: 3D Model görünümü (view3d.js, three r164 vendor). Veri: head3d.bin/json — BodyParts3D (CC BY 4.0, human-atlas uyarlamasından), 171 parça: kafatası/yüz kemikleri/dişler/C1–C7 + 100+ beyin yapısı. Kesit düzlemi + arka yüz "kapak" hilesi, kemik içe bükülme/çökme (CPU), beyin kayma dalgası (CPU), basınç/yer değiştirme shader, çatlak dokusu (crackNetwork). Yeniden üretim: /home/claude/kt3/extract.py mantığı.
