# Match3D varlıkları
- Gövde, ten dokuları, saç, kaş, forma/ayakkabı kalıpları: MakeHuman (CC0 1.0), npm `makehuman-data@0.0.2` ve github.com/makehumancommunity (makehuman, mpfb2 `src/mpfb/data`). Sadeleştirildi, kesildi, yeniden kaplandı.
- Hareketler (`players.bin`, `moves.bin`): CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), BVH çevirisi Bruce Hahne (cgspeed). Ticari kullanım dâhil serbest. "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."

- Ten yüzeyi pürüzlülüğü için [Three.js r164 ImprovedNoise](https://github.com/mrdoob/three.js/blob/r164/examples/jsm/math/ImprovedNoise.js) (MIT). Lisans metni `js/vendor/ImprovedNoise.js` içinde. Üç beden profili, mevcut MakeHuman geometrisinin iskelete göre şekillendirilmesiyle üretilir.
