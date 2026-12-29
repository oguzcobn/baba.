'use strict';
// Günlük yaşam ve kova, dolmuş cüzdanıyla birlikte saklanır.
const VIRA={
 istek:0,yardim:0,gun:1,enerji:100,tokluk:85,simit:0,ayran:0,tost:0,findik:0,ikram:0,siparis:0,teslim:0,itibar:0,aranma:0,istavrit:0,mezgit:0,bos:0,

 get para(){return CZD.tl},
 set para(n){CZD.tl=Math.max(0,Math.round(n))},
 yukle(k={}){
  for(const a of ['istavrit','mezgit','bos'])this[a]=Number.isSafeInteger(k[a])&&k[a]>0?k[a]:0;
  this.gun=Number.isSafeInteger(k.gun)&&k.gun>0?k.gun:1;
  for(const a of [...Object.keys(YASAM.urun),'istek','yardim','simit','ayran','tost','findik','ikram','teslim','siparis'])this[a]=Number.isSafeInteger(k[a])&&k[a]>0?k[a]:0;
  if(this.istek>3)this.istek=0;
  if(this.siparis>3)this.siparis=0;
  for(const a of ['enerji','tokluk'])this[a]=Number.isFinite(k[a])?clamp(k[a],0,100):a==='enerji'?100:85;
  MEK.ENV.simit=this.simit;
  this.itibar=clamp(Number.isSafeInteger(k.itibar)?k.itibar:0,-100,100);
  this.aranma=0;/* oyun hep temiz başlar: önceki oturumun takibi sürmez */
  MEK.ENV.balik=this.adet();
 },
 adet(){return this.istavrit+this.mezgit},
 fiyat(){return this.istavrit*45+this.mezgit*70},
 durum(){return 'Cüzdan  ·  '+this.para+' TL'+(this.adet()?'\nKova  ·  '+this.istavrit+' istavrit, '+this.mezgit+' mezgit  ·  '+this.fiyat()+' TL':'')},
 tut(q=Math.random()){
  if(q>=.62&&this.bos<2){this.bos++;toast('Boş çıktı','Yemi kaptı. Bir daha dene.')}
  else{
   const tur=q<.42||q>=.62?'istavrit':'mezgit';
   this[tur]++;this.bos=0;MEK.ENV.balik=this.adet();
   toast(tur==='istavrit'?'İstavrit!':'Mezgit!',this.adet()+' balık • '+this.fiyat()+' TL. Mustafa Kaptan’a götür.');
  }
  CZD.kaydet();
 },
 sat(n){
  const tl=this.fiyat();if(!tl)return false;
  this.para+=tl;this.istavrit=this.mezgit=MEK.ENV.balik=0;
  n.ilis(4);n.ani('satis');

  if(SEMT.etiket===n)SEMT.etiket=null;
  CZD.kaydet();
  if(GRV.a==='av'&&GRV.kay('av').i===3){GRV.D.av.son='Kaptan kovayı aldı. Kazancın '+tl+' TL.';GRV.tamam('av')}
  else toast('Balık satışı  +'+tl+' TL',this.durum());return true
 },
 konus(n){
  if(GRV.a!=='av')return null;
  const i=GRV.kay('av').i;
  if(i===3&&n.id==='mustafa'&&this.adet())return{
   soz:['Bakayım şu kovaya… İstavrite 45, mezgide 70 veririm. Hepsine '+this.fiyat()+' TL. Anlaştık mı?'],
   dug:'Balıkları sat',son:()=>{this.sat(n);DLG_.kapat('Bereketli olsun!');return true}};
  const kaptan=i===0&&n.id==='mustafa';
  if(!kaptan&&!(i===1&&n.id==='emre'))return null;
  return {soz:kaptan?[GRV.B.mahalle?.d==='bitti'?'İsmail haber verdi. Hoş geldin!':'Bir çift el arıyordum. Denize alışık mısın?',
   'Emre rıhtımda. Sana oltayı göstersin. İki balık getir, paranı peşin vereyim.']:
   ['Şu ilerideki boş oltayı al. Misina gerilince ben seslenirim.','İki balık yeter. Kova dolunca kaptanın yanına dön.'],
   dug:kaptan?'Emre’yi bulayım':'Rastgele!',son:()=>{
    if(GRV.kay('av').i===i){GRV.kay('av').i++;n.ilis(5);n.ani('av');GRV.kaydet();GRV.ciz()}
    DLG_.kapat();return true}};
 },
 kur(){
  let k,eski;
  try{k=JSON.parse(localStorage.getItem('trabzon-para'));eski=JSON.parse(localStorage.getItem('trabzon-gorev'))?.kasa}catch{}
  this.yukle(k?.vira||eski||{});
  if(!k&&Number.isSafeInteger(eski?.para))this.para=eski.para;
  if(Number.isFinite(k?.saat)&&k.saat>=0&&k.saat<24){SAAT.kur(k.saat);if(k.yag)setSky(3)}
  const n=YASAM.alici();if(n){n.plan(true);SEMT.etiket=n}
  NPC.st=0;
  const kaydet=()=>{if(S.mode!=='intro')CZD.kaydet()};
  addEventListener('pagehide',kaydet);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)kaydet()})
 },
 yeniGun(uyku=false){
  const hedef=NPC.L[YASAM.adresTalep[this.istek]];
  if((hedef&&hedef===SEMT.etiket&&hedef!==YASAM.alici())||SEMT.etiket?.ad==='Çoban Ev')SEMT.etiket=null;
  this.gun++;this.istek=0;NPC.st=0;
  if(uyku){this.enerji=100;this.tokluk=Math.max(0,this.tokluk-12);SAAT.kur(8)}
  CZD.kaydet()
 }
};
// Kısa dış mekân rotaları. Önce görüş hattı, engel varsa sınırlı A*.
function viraRota(x,z,X,Z){
 const mes=(a,b)=>Math.hypot(X-a,Z-b);
 function acik(a,b,c,d){
  const n=Math.ceil(Math.hypot(c-a,d-b)/.35);let y=ground(a,b);
  for(let i=1;i<=n;i++){
   const u=a+(c-a)*i/n,v=b+(d-b)*i/n,h=ground(u,v,y+1);
   if(Math.abs(h-y)>.42||hit(u,v,.26,h+.6)||!OYN.gecer(u,v))return false;
   y=h;
  }return true;
 }
 if(mes(x,z)>60||acik(x,z,X,Z))return [[X,Z]];
 const queue=[{a:x,b:z,g:0,f:0,i:0,j:0}],cost=new Map([[0,0]]);
 for(let count=0;queue.length&&count<280;count++){
  let k=0;for(let l=1;l<queue.length;l++)if(queue[l].f<queue[k].f)k=l;
  const p=queue.splice(k,1)[0];
  if(mes(p.a,p.b)<6&&acik(p.a,p.b,X,Z)){
   const yol=[[X,Z]];for(let r=p;r.prev;r=r.prev)yol.push([r.a,r.b]);
   return yol.reverse()
  }
  for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
   const i=p.i+di,j=p.j+dj,id=i*2048+j,g=p.g+Math.hypot(di,dj);
   if((cost.get(id)??Infinity)<=g)continue;
   const a=x+i,b=z+j;if(!acik(p.a,p.b,a,b))continue;
   cost.set(id,g);queue.push({a,b,i,j,g,f:g+mes(a,b)*1.12,prev:p})
  }
 }
 return null
}
