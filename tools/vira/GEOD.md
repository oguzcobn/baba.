# Ortahisar atlası

GeoD / Overpass üzerinden alınmış WGS84 Point verilerini places.geojson ile birleştir. Mevcut kayıtları ve kaynak atıflarını koru. Koordinatlar boylam, enlem sırasındadır. İçe aktarıcı yalnız merkez sınırları içindeki adlı noktaları alır. Bina konturlarını nokta olarak kullanmak için önce doğrulanmış bir temsil noktası seç. approach isteğe bağlıdır ve yerel oyun metrelerinde [x,z] biçimindedir. Haritada yapının konumu korunur.

```sh
node tools/vira/points.cjs tools/vira/places.geojson > /tmp/vira-points.js && cp /tmp/vira-points.js games/trabzon-bisiklet/places.js
```

Geliştirme konsolunda yol denetimi
```js
for(const l of LM.filter(l=>l.geo)){
 for(const [a,b] of [[L.meydan,l],[l,L.meydan]]){
  const path=NAV.yol(...a.p,...b.p)
  console.assert(path?.uz>0,a.n,b.n)
 }
}
```

© OpenStreetMap contributors (ODbL 1.0) https://www.openstreetmap.org/copyright
Temsil noktaları Mapcarta üzerinden doğrulandı. Bu sürümde GeoD ile toplu indirme yapılmadı.
- Trabzon Müzesi (Kostaki Konağı) https://mapcarta.com/W391984327
- Küçük Ayvasıl Kilisesi (St. Anna) https://mapcarta.com/W391978298
- Trabzon Şehir Müzesi https://mapcarta.com/W392041790
- Çarşı Camii https://mapcarta.com/W377509549