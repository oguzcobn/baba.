'use strict';
// Gerçek kare aralıklarıyla karar ver. Fizik adımı ve hız bu ölçüme bağlı değil.
const AKICI={
 sifirla(){this.ms=this.say=this.kotu=this.cok=this.iyi=this.bekle=0;this.donus=0},
 olc(ms,k,mobil){
  if(!(ms>0)||ms>=1000){this.sifirla();return k}
  const limit=mobil?34.5:22;
  if(this.bekle>0){this.bekle-=ms;return k}
  this.ms+=Math.min(ms,120);this.say++;
  if(ms>limit)this.kotu++;if(ms>limit*1.9)this.cok++;
  if(this.ms<900||this.say<10)return k;
  const avg=this.ms/this.say,bad=this.kotu/this.say,hard=this.cok/this.say,span=this.ms;
  this.ms=this.say=this.kotu=this.cok=0;
  if(bad>.31||hard>.14||avg>limit*1.14){
   this.iyi=0;if(k>=4)return k;
   this.bekle=hard>.48?1250:2700;
   this.donus=Math.max(this.donus,11000);
   return Math.min(4,k+(hard>.48?2:1))
  }
  if(avg<(mobil?26:18.6)&&bad<.05&&k>0){
   this.iyi+=span;
   if(this.iyi>=(this.donus||8500)){
    this.iyi=0;this.bekle=4800;this.donus=Math.min(60000,(this.donus||8500)*2);return k-1
   }
  }else this.iyi=0;
  return k
 },
 oran(w,h,dpr,mobil,hafif,k,mod){
  const cap=mod==='yuksek'? (mobil?2200000:4200000):mobil?[1150000,870000,660000][hafif]:2100000;
  const base=Math.min(dpr,mobil?[1.45,1.18,1][hafif]:1.65,Math.sqrt(cap/Math.max(1,w*h)));
  return Math.max(.32,base*[1,.9,.8,.71,.61][k])
 },
 golge(t,k,mobil,x,z){
  const hz=k>=4?12:k>=3?18:k>=2||mobil?30:60;
  if(this.t===undefined||t-this.t>=1/hz-.001||(x-this.x)**2+(z-this.z)**2>4){
   this.t=t;this.x=x;this.z=z;return true
  }
  return false
 }
};
AKICI.sifirla();

// Sadece dünya koordinatlarında üretilmiş, sabit ve bağımsız kent ayrıntıları.
// Arazi, yollar, hareketli modeller, büyük siluetler ve uçuş kamerası korunur.
const UZAK17={
 nesneler:[],
 kur(){
  this.nesneler.length=0;
  for(const o of scene.children){
   if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||!o.frustumCulled||o.layers.mask!==1||o.children.length||o.position.lengthSq()||o.quaternion.w!==1||o.scale.x!==1||o.scale.y!==1||o.scale.z!==1)continue;
   if(o.material===MAT.gnd||o.material===MAT.swd||o.material?.isShaderMaterial||!o.geometry.attributes.position?.count)continue;
   const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();
   const {center:p,radius:r}=g.boundingSphere;
   if(r>210||r<=0||!Number.isFinite(r)||p.x*p.x+p.z*p.z<25)continue;
   this.nesneler.push({o,x:p.x,z:p.z,r})
  }
 },
 tik(force=false){
  const x=cam.position.x,z=cam.position.z,aktif=S.mode==='ride';
  if(!force&&this.aktif===aktif&&this.k===kal&&(!aktif||(x-this.x)**2+(z-this.z)**2<144))return;
  this.x=x;this.z=z;this.aktif=aktif;this.k=kal;
  const oran=(touch?.82:1)*(GQ==='yuksek'?1.35:1-kal*.065);
  for(const q of this.nesneler){
   const {o,r}=q;
   const d=oran*Math.min(2700,570+15*r)+r+(o.layers.mask?75:0);
   o.layers.mask=!aktif||o.position.lengthSq()||(q.x-x)**2+(q.z-z)**2<d*d?1:0
  }
 }
};
