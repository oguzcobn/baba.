// Object categories are supplied by the simulator. Distances use current world positions.
const entries=[
 ['ball','Top','Kauçuk top yuvarlanır ve yüzeylerden seker. Turuncu deney topuyla atış yapıyoruz.','Kauçuk'],
 ['cube','Küp','Ahşap küpler itilince kayabilir veya devrilebilir.','Küp'],
 ['ramp','Rampa','Eğimli tahta yüzey, topun yuvarlanma yönünü ve hızını etkiler.','Eğik düzlem'],
 ['lane','Deney şeridi','Çizgiler, topun başlangıçtan kaç metre gittiğini ölçmemizi sağlar.','Uzunluk'],
 ['target','Hedef','Turkuaz işaret, topu ulaştırmaya çalıştığımız mesafeyi gösterir.','Ölçüm'],
 ['prediction','Tahmin çizgisi','Turuncu çizgi modelin top için öngördüğü mesafeyi gösterir.','Tahmin'],
 ['charger','Şarj istasyonu','GEN-01 enerjisini burada yeniler. Halkası, sütunu ve durum ışığı var.','Kablosuz enerji aktarımı'],
 ['door','Kapı','Laboratuvarın cam kapısı yana kayarak açılır.','Kapı'],
 ['lab','Laboratuvar','Deney alanının yanındaki araştırma binasıdır.','Laboratuvar'],
 ['roof','Çatı','Laboratuvarı örten beton çıkmadır.','Çatı'],
 ['glass','Pencere','Cam cephe ışığın içeri girmesini sağlar.','Cam'],
 ['frame','Çelik profil','Cam cephenin dikey taşıyıcı parçasıdır.','Çelik'],
 ['desk','Çalışma tezgâhı','Laboratuvarın içindeki çalışma yüzeyidir.','Tezgâh'],
 ['wall','Duvar','Bahçenin sınırlarını ve laboratuvarın kenarlarını oluşturur.','Duvar'],
 ['step','Basamak','Üç beton basamak farklı yükseklikleri birbirine bağlar.','Merdiven'],
 ['bench','Bank','Saksının yanındaki beton oturma yeridir.','Bank (mobilya)'],
 ['planter','Saksı','Bitkilerin çevresindeki dairesel beton haznedir.','Saksı'],
 ['pond','Havuz','Sığ su yüzeyi çevredeki ışığı yansıtır.','Yansıma'],
 ['stone','Yol taşı','Çimlerin üzerinde yürüyüş yolunu işaretler.','Peyzaj mimarlığı'],
 ['rock','Kaya','Bahçedeki kayaların üstünde yosun bulunur.','Kayaç'],
 ['tree','Ağaç','Gövdesi ve rüzgârla hareket eden bir yaprak örtüsü var.','Ağaç'],
 ['fern','Eğrelti otu','Bahçede kümeler hâlinde yetişen bitkidir.','Eğrelti otu'],
 ['ivy','Sarmaşık','Kavisli duvarın üstünden sarkan bitkidir.','Sarmaşık'],
 ['grass','Çim','Bahçe zeminindeki yeşil bitki örtüsüdür.','Çim'],
 ['leaf','Yaprak','Bahçe zeminine dökülmüş yapraklar var.','Yaprak'],
 ['moss','Yosun','Kayaların üzerindeki yeşil örtüdür.','Kara yosunları'],
 ['patio','Beton avlu','Deney şeridinin bulunduğu düz ve sert zemindir.','Beton'],
 ['robot','Robot','GEN-01, Ulaş ile birlikte keşif yapan robot.','Robot'],
 ['ulas','Ulaş','Ulaş Birinci, Trabzonlu keşif arkadaşımız. GEN-02 olarak da bilinir.','Trabzon'],
 ['boat','Balıkçı teknesi','Sahilde, kıyıya bağlı mavi bir balıkçı teknesi; denizde durduğu için yalnız kıyıdan bakılabilir.','Balıkçı teknesi'],
 ['table','Çay masası','Sahildeki mor örtülü küçük çay masası.','Çay'],
 ['ring','Can simidi','Sahilde direğe asılı turuncu can simidi; denize düşen birine atılır.','Can simidi'],
 ['viewpoint','Seyir terası','Sahilin ucundaki terasta deniz ve kıyıdaki yeşil tepeler görünür. Bu sahil Trabzon kıyısından esinlenerek yapıldı.','Karadeniz'],
 ['sea','Deniz','Sahilin kuzeyindeki deniz; tahta yolun korkuluğu denize düşmeyi önler.','Deniz']
];
export const topics=entries.map(e=>e[3]);
const aliases={ball:['toplar','deney topu'],cube:['kutu','kutular','küpler','ahşap küp'],step:['merdiven'],pond:['su','gölet'],charger:['şarj','şarj cihazı'],tree:['ağaçlar'],lab:['bina'],robot:['robotlar'],grass:['çimen'],rock:['taş'],lane:['şerit']};
export class Atlas23{
 constructor(a){
  this.a=a;
  this.groups=entries.map(([id,name,fact,topic])=>({id,name,fact,topic,items:[]}));
  const add=(id,item)=>this.groups.find(g=>g.id===id)?.items.push(item);
  a.garden.group.traverse(o=>{if(o.userData.kind23)add(o.userData.kind23,o)});
  a.sahil37?.group.traverse(o=>{if(o.userData.kind23)add(o.userData.kind23,o)});
  add('robot',a.robot.root);add('ulas',a.pair.peer.root);
  this.vec=a.robot.position.clone();
 }
 describe(g,who){
  const p=who?this.a.pair.peer.position:this.a.robot.position;
  let d=Infinity,dx=0,dz=0;
  for(const o of g.items){
   if(!o.visible||o.isInstancedMesh||o===this.a.robot.root&&!who||o===this.a.pair.peer.root&&who)continue;
   const v=o.getWorldPosition(this.vec);const dist=Math.hypot(p.x-v.x,p.z-v.z);if(dist<d){d=dist;dx=v.x-p.x;dz=v.z-p.z}
  }
  const count=g.items.reduce((n,o)=>n+(o.isInstancedMesh?o.count:1),0);
  const yaw=(who?this.a.pair.peer:this.a.robot).yaw;
  const rel=Math.atan2(dx,dz)-yaw;
  const side=Math.abs(Math.sin(rel))>.7?(Math.sin(rel)>0?'sağımda':'solumda'):(Math.cos(rel)>0?'önümde':'arkamda');
  const distance=Number.isFinite(d)&&!['lab','patio','grass','lane','wall'].includes(g.id)?' '+(count>1?'En yakını':'Merkezi')+' benden '+d.toFixed(1).replace('.',',')+' m uzakta'+(d>.25?', '+side:'')+'.':'';
  return g.name+' · '+count+(g.items[0]?.isInstancedMesh||g.id==='lane'?' görsel parça':' adet')+'. '+g.fact+distance;
 }
 answer(q,who){
  if(/^(neler var|dünyanda neler var|hangi nesneleri biliyorsun|nesneleri say)$/.test(q))return this.groups.map(g=>g.name).join(', ')+'.';
  const name=q.replace(/^(?:kaç tane |kaç |en yakın |bana )/,'').replace(/ (?:nerede|nerde|ne işe yarar|nedir|kaç metre uzakta|var|hakkında bilgi ver|ne kadar uzakta)$/,'');
  if(name===q)return;
  const g=this.groups.find(g=>g.name.toLocaleLowerCase('tr')===name||aliases[g.id]?.includes(name));
  if(g)return this.describe(g,who);
 }
}
