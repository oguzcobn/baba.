# Köz ile Ayaz: proje durumu (23.12.2026)
- Three.js 0.180, derleme yok. js/main.js giriş ve arayüz; game.js kurallar ve yapay zekâ; looks.js yedi muhafız (görünüm LOOK, huy PERSONA), avlular THEME, yetenekler PERKS, yol ve hikâye ROAD/TALE; duel.js koreografi (izleme); duelist.js beden, taç, kumaş; blade.js; arena.js; fx.js; post.js; audio.js (müzik dahil)
- Modlar: Yol (6 kapı, aralarda 3 yetenekten 1'i, Gece iki evreli), Tek dövüş (yenilen muhafızlar rakip olur), Talim (8 ders), İzle
- Tuşlar: WASD, J seri, K ağır (savuşturma ya da kırılan savunma sonrası karşı vuruş), L dürt, U dön, I sıçra, F güç, Boşluk savun, Shift kaçın, P duraklat, Esc menü
- Kayıt: koz.me, koz.lv, koz.best, koz.yol, koz.seen, koz.done
- BABA. kopyası: baba-oyun/games/koz-ile-ayaz (three yerel, SDK satırı)
- Denenmedi: gerçek ekran kartında fps, gerçek telefon, sesin kulakla kontrolü
- ŞİMŞEK (23.12.2026): üçüncü oynanabilir karakter, kılıcı elektrik saçar. js/arcs.js arkları çizer; main.js spark_/grip/bolt; game.js el/chg (her üçüncü isabet çarpar, savunmadan nefes sızdırır, güç dalgası gökten yıldırım indirir). hero 0 Köz, 1 Ayaz, 2 Şimşek; me yalnız duruş yeridir (0/1)
- NOVA (23.12.2026): dördüncü oynanabilir karakter (hero 3), gri beyaz uzay giysisi js/suit.js (kemiklere takılan parçalar), ışın kılıcı blade.js 'bladeX' (açılıp kapanır), beam_ main.js; game.js bm: savunmadan %24 hasar geçer, sıçrayışı yüksek ve uzun. Yeni avlu THEME.yildizli
- BABA. canlı kopyasında Şimşek ve Nova henüz YOK; alınınca games.js'teki ?v=1 artırılmalı
- FİRAVUN (23.12.2026): beşinci oynanabilir karakter (hero 4), js/regalia.js (altın maske, nemes, yaka, etek), orak kılıç shape.kh; game.js sn: isabet eden vuruş kuma bulaştırır (2,8 sn yavaş hareket ve nefes), dalga geniş. Yeni avlu THEME.col (piramitler arena.pyr)
- BABA. canlı kopyasında Şimşek, Nova ve Firavun henüz YOK

## 23.12.2026: Yeniçeri (6. dövüşçü, hero=5)
- Model: `yeniceri.glb` (9,9 MB, yalnız CC0 MakeHuman gövdesi + kendi üretimimiz), malzemeler ve bağlama `js/janissary.js`. Yüzü açık; börk, kaşıklık, dolama, kuşak, hançer, şalvar, çizme.
- Yatağan: `blade.js` `steel` malzemesi ve `hC` kabzası. Avlu: `THEME.kale`, `arena.fort`.
- Kurallar (`game.js`): `fu` = savunma %38 az nefes yer, her blok öfke biriktirir (en çok 3), sonraki ağır vuruşa +5 hasar/adet; `hb` = Güç humbara atar.
- Müzik: `audio.js` `march()` (mehter tarzı, özgün, anlık üretim).
- Bot dengesi: 24 dövüşte 24/24/18 (Çırak/Usta/Efsane). Gerçek ekran kartı, telefon ve ses kulakla denenmedi.

## 23.12.2026: Viking (hero=6) ve Kızılderili (hero=7)
- Modeller: `viking.glb`, `yerli.glb` (CC0 MakeHuman gövdesi + kendi üretimimiz). Saç, sakal, kürk ve saçaklar GLB'de eğri olarak durur, `js/janissary.js` `tubes()` tüpe çevirir (telefonda yarısı).
- Figür dosyaları (yeniceri/viking/yerli) yalnız o dövüşçü gerekince yüklenir (`tx.fig`, main.js `KIT`).
- Viking: balta (`shape.ax`), bloklayanı %35 fazla yorar, canı 40 altındayken %22 sert vurur. Avlu `fiyort`.
- Kızılderili: dipçik sopa (`shape.gc`), kaçıştan sonraki 1,4 sn içindeki vuruş +6, nefesi %30 hızlı dolar, Güç balta fırlatır (`tw`). Avlu `bozkir`. Avlular `js/courts.js`, müzik `audio.js` `north/plainsong`.
- Bot dengesi (24'er dövüş, Çırak/Usta/Efsane): Viking 24/23/18, Kızılderili 24/24/22. Gerçek ekran kartı, telefon ve ses kulakla denenmedi.
