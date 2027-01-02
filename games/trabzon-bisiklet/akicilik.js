'use strict';
// Gerçek kare aralıklarıyla karar ver. Fizik adımı ve hız bu ölçüme bağlı değil.
const AKICI={
 sifirla(){this.ms=this.say=this.kotu=this.cok=this.iyi=this.bekle=0;this.donus=0},
 olc(ms,k,mobil){
  if(!(ms>0)||ms>=1000){this.sifirla();return k}
  const limit=mobil?34.5:19.5;
  if(this.bekle>0){this.bekle-=ms;return k}
  this.ms+=Math.min(ms,120);this.say++;
  if(ms>limit)this.kotu++;if(ms>limit*1.9)this.cok++;
  if(this.ms<700||this.say<10)return k;
  const avg=this.ms/this.say,bad=this.kotu/this.say,hard=this.cok/this.say,span=this.ms;
  this.ms=this.say=this.kotu=this.cok=0;
  if(bad>.31||hard>.14||avg>limit*(mobil?1.14:1.06)){
   this.iyi=0;if(k>=4)return k;
   this.bekle=hard>.48?1250:2700;
   this.donus=Math.max(this.donus,11000);
   return Math.min(4,k+(hard>.48?2:1))
  }
  if(avg<(mobil?26:17.6)&&bad<.05&&k>0){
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
  return Math.max(.32,base*[1,.9,.8,.71,.61][k]*(mod==='oto'?PROFIL20.dr:1))
 },
 /* Faz 4: durgun/yavaş hareket ile yağmur-gece sahnelerinde yakın gölge yenileme hızı uyarlanır */
 golge(t,k,mobil,x,z,durgun=false,soluk=false){
  let hz=k>=4?10:k>=3?14:k>=2?18:k>=1||mobil?20:24;
  if(durgun)hz*=.62;
  if(soluk)hz*=.55;
  const dx=x-(this.x??1e9),dz=z-(this.z??1e9);
  if(this.t===undefined||t-this.t>=1/hz-.001||dx*dx+dz*dz>4){
   this.t=t;this.x=x;this.z=z;return true
  }
  return false
 }
};
AKICI.sifirla();

/* v20: cihaz profili ve uyarlanır çözünürlük.
   Profil hedefleri: Ultra PC 120, High PC 90, Balanced PC 60, High Mobile 60, Balanced Mobile 45, Low Mobile 30.
   Ekran tazeleme hızı son 120 karenin ortancasından ölçülür; hedef hiçbir zaman ekranın yapabildiğinden yüksek seçilmez.
   Balanced PC ve Low Mobile'da eski kademe sistemi (olc) olduğu gibi çalışır, görüntü bu katmanda değişmez.
   Daha yüksek profillerde önce çözünürlük en çok %15 kademeyle (0,05 adım) iner; yetmezse profil bir basamak iner, görüntü kademesi değişmez.
   Kararlar saniyelik pencerelerin 90. yüzdeliğine bakar, inmek 2 kötü saniye, çıkmak 4 iyi saniye ister (histerezis).
   Telefonda uzun süreli düşüş (ısınma) sonrası 5 dakika profil yükseltilmez. */
const PROFIL20={
 AD:['Ultra PC','High PC','Balanced PC','High Mobile','Balanced Mobile','Low Mobile'],FPS:[120,90,60,60,45,30],
 sifirla(){this.h=new Float32Array(120);this.hi=this.hn=0;this.w=new Float32Array(240);this.wn=0;this.wt=0;this.kotu=this.iyi=this.cokKotu=0;this.dr=1;this.p=-1;this.tavan=-1;this.kilit=0;this.t=0;this.degisti=0},
 /* ilk profil: ölçülen tazeleme hızı ve donanım ipuçları */
 sec(hz,mobil,hafif,cekirdek,bellek){
  if(!mobil)return hz>=115?0:hz>=85?1:2;
  if(hafif>0)return 5;
  return hz>=58&&(cekirdek>=8||bellek>=6)?3:4
 },
 aktif(){return this.p===0||this.p===1||this.p===3||this.p===4},
 // Harita, arka sekme, elle kalite seçimi: geçici ölçümleri karıştırma.
 ara(){this.wn=this.wt=this.kotu=this.iyi=this.cokKotu=0;if(this.p<0)this.hi=this.hn=0},
 hedefMs(){return 1000/this.FPS[this.p<0?2:this.p]},
 /* ms: son kare aralığı. Döner: çözünürlük ya da profil değiştiyse true */
 olc(ms,mobil,hafif,cekirdek=4,bellek=4){
  if(!(ms>0)||ms>=1000){this.ara();return false}
  this.t+=ms;this.h[this.hi]=ms;this.hi=(this.hi+1)%120;if(this.hn<120)this.hn++;
  if(this.p<0){if(this.hn<120)return false;const q=Array.from(this.h).sort((a,b)=>a-b),hz=1000/q[60];this.hz=hz;this.p=this.tavan=this.sec(hz,mobil,hafif,cekirdek,bellek);return this.degisti=1,true}
  if(this.wn<240)this.w[this.wn++]=ms;this.wt+=ms;if(this.wt<1000)return false;
  const n=this.wn,a=this.w.subarray(0,n);a.sort();const p90=a[Math.floor(n*.9)];this.wn=0;this.wt=0;
  {const hz=1000/a[Math.floor(n*.1)];if(hz>this.hz*1.08&&n>=20){this.hz=hz;const t=this.sec(hz,mobil,hafif,cekirdek,bellek);if(t<this.tavan)this.tavan=t}}
  // v79: Balanced PC / Low Mobile profillerinde çözünürlük denetimi
  // pasiftir, ancak daha hızlı bir ekranda veya yük kalkınca profil toparlanabilir.
  if(!this.aktif()){
   this.kotu=this.cokKotu=0;
   if(this.p!==this.tavan&&this.t>=this.kilit){
    const u=this.p===2?1:4,Tu=1000/this.FPS[u];
    if(u>=this.tavan&&this.FPS[u]<=this.hz+2&&p90<Tu*.85){
     if(++this.iyi>=4){this.iyi=0;this.p=u;this.dr=1;return this.degisti=1,true}
    }else this.iyi=0
   }else this.iyi=0;
   return this.degisti=0,false
  }
  const T=this.hedefMs();let ch=false;
  if(p90>T*1.12){this.iyi=0;this.kotu++;
   if(this.kotu>=2){this.kotu=0;
    if(this.dr>.851){this.dr=Math.round((this.dr-.05)*100)/100;ch=true}
    else if(++this.cokKotu>=2){this.cokKotu=0;this.p=this.p===1?2:this.p===0?1:this.p===3?4:5;this.dr=this.aktif()?Math.min(1,this.dr+.05):1;if(mobil)this.kilit=this.t+300000;ch=true}}
  }else if(p90<T*.88){this.kotu=0;this.cokKotu=0;this.iyi++;
   if(this.iyi>=4){this.iyi=0;
    if(this.dr<.999){this.dr=Math.round((this.dr+.05)*100)/100;ch=true}
    else if(this.p!==this.tavan&&this.t>=this.kilit){const u=this.p===2?1:this.p===1?0:this.p===5?4:3;const Tu=1000/this.FPS[u];if(p90<Tu*.85&&this.FPS[u]<=this.hz+2){this.p=u;ch=true}}}
  }else{this.kotu=0;this.iyi=0}
  return this.degisti=ch?1:0,ch
 }
};
PROFIL20.sifirla();

// Sadece dünya koordinatlarında üretilmiş, sabit ve bağımsız kent ayrıntıları.
// Arazi, yollar, hareketli modeller, büyük siluetler ve uçuş kamerası korunur.
const UZAK17={
 nesneler:[],set:new Set(),
 kur(){
  this.nesneler.length=0;this.set.clear();
  for(const o of scene.children){
   if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||!o.frustumCulled||o.layers.mask!==1||o.children.length||o.position.lengthSq()||o.quaternion.w!==1||o.scale.x!==1||o.scale.y!==1||o.scale.z!==1)continue;
   if(o.material===MAT.gnd||o.material===MAT.swd||o.material?.isShaderMaterial||!o.geometry.attributes.position?.count)continue;
   const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();
   const {center:p,radius:r}=g.boundingSphere;
   if(r>210||r<=0||!Number.isFinite(r)||p.x*p.x+p.z*p.z<25)continue;
   this.nesneler.push({o,x:p.x,z:p.z,r});this.set.add(o)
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
   o.layers.mask=!aktif||!o.uf&&(o.position.lengthSq()||(q.x-x)**2+(q.z-z)**2<d*d)?1:0
  }
 }
};

/* v56: ekranda birkaç pikselden küçük kalan ağ hiç çizilmez (katman maskesiyle; visible başka kodun elinde).
   Örneklenmiş ağda tek örneğin boyu ve kümenin en yakın kenarı ölçülür. Yer, su, gökyüzü ve ışık noktaları dışarıda.
   Liste birkaç saniyede bir yenilenir, her karede bir dilimi denetlenir. */
const KUC={L:[],i:0,t:-99,B:new WeakMap(),v:null,
 boy(o){let b=KUC.B.get(o);if(b&&b.n===(o.count||0))return b;const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();/* telefonda ağ verisi ekran kartına gidince bellekten silinir: kutu yoksa küreden alınır */if(!g.boundingBox&&g.attributes.position.array)g.computeBoundingBox();const G=g.boundingSphere;let e=1;if(o.isInstancedMesh){if(!o.boundingSphere)o.computeBoundingSphere();const a=o.instanceMatrix.array;e=0;for(let k=0;k<o.count;k++){const j=k*16;for(let c=0;c<3;c++){const s=a[j+c*4]**2+a[j+c*4+1]**2+a[j+c*4+2]**2;if(s>e)e=s}}e=Math.sqrt(e)}b={n:o.count||0,r:G.radius*e,h:(g.boundingBox?g.boundingBox.max.y-g.boundingBox.min.y:2*G.radius)*e,s:o.isInstancedMesh?o.boundingSphere:G};KUC.B.set(o,b);return b},
 liste(){const D=UZAK17.set,L_=KUC.L;L_.length=0;scene.traverseVisible(o=>{if(!o.isMesh||o.isSkinnedMesh||!o.frustumCulled||D.has(o)||!o.geometry?.attributes.position?.count)return;const m=Array.isArray(o.material)?o.material[0]:o.material;if(!m||m===MAT.gnd||m===MAT.swd||!m.isMeshStandardMaterial||m.emissiveIntensity>1.2&&m.emissive?.r>.5)return;if(o.layers.mask!==1&&!o.kuc&&!o.uf)return;L_.push(o)});KUC.i=0},
 tik(f){/* ışınlanınca liste hemen yenilenir: uzaktayken gizlenen yol yüzeyi görünmeden kalmasın */{const q=cam.position,a=KUC.sp??=new THREE.Vector3(1e9,0,0);if(a.distanceToSquared(q)>3600){KUC.zr=12;if(S.mode==='ride'){/* parçalar ve yakın bordürler yeni yere göre hemen açılır */vis(1);UFK.x=1e9;UFK.tik()}}a.copy(q);if(KUC.zr>0){KUC.zr--;f=1}}/* Faz 4: sahne taraması 8s->18s, birim matrisli statik ağlarda applyMatrix4 atlanır */if(clock-KUC.t>18||f){KUC.t=clock;KUC.liste()}const L_=KUC.L,len=L_.length;if(!len)return;const n=f?len:Math.ceil(len/16),p=cam.position,px=p.x,py=p.y,pz=p.z,ak=S.mode==='ride'&&!FOT.a,F=innerHeight/2/Math.tan(cam.fov*.00872665),T=[4,5,6,7.5,9][kal]*(GQ==='yuksek'?.6:1)*Math.max(.7,innerHeight/900),v=KUC.v??=new THREE.Vector3();
  for(let k=0;k<n;k++){const o=L_[KUC.i=(KUC.i+1)%len];if(!o)break;let c=1;if(ak){const b=KUC.boy(o),e=o.matrixWorld.elements,id=e[12]===0&&e[13]===0&&e[14]===0&&e[0]===1&&e[5]===1&&e[10]===1;const s=id?1:Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10]));let vx,vy,vz;if(id){vx=b.s.center.x;vy=b.s.center.y;vz=b.s.center.z}else{v.copy(b.s.center).applyMatrix4(o.matrixWorld);vx=v.x;vy=v.y;vz=v.z}const dx=vx-px,dy=vy-py,dz=vz-pz,D=Math.sqrt(dx*dx+dy*dy+dz*dz),d=D-(o.isInstancedMesh?b.s.radius*s:b.r*s);if(d>40){const h=o.kuc?1.2:1;
    if(2*b.r*s/d*F<T*h)c=0;else if(!o.isInstancedMesh&&d>900){/* yassı uzak parça: düşey izi */const y=Math.abs(py-vy);if((b.h*s/d+2*b.r*s*y/(d*D))*F<1.6*h)c=0}}}
   if(c?o.kuc:!o.kuc){o.kuc=!c;o.layers.mask=c&&!o.uf?1:0}}}
};
// v80: 60 FPS hedefi. Fizik adımına veya tarayıcı yenilemesine müdahale etmez.
const AKIS60={
 reset(){this.times=new Float32Array(768);this.lock=0;this.probe=0;this.delay=15000;this.good=this.bad=this.cool=0;this.pause()},
 pause(){this.ms=this.n=this.slow=this.good=this.bad=0;this.skip=true},
 sample(ms,k){
  if(!Number.isFinite(ms)||ms<=0||ms>=1000){this.pause();return k}
  if(this.skip){this.skip=false;return k}
  this.lock=Math.max(0,this.lock-ms);this.probe=Math.max(0,this.probe-ms);
  if(this.n<this.times.length)this.times[this.n]=ms;
  this.ms+=ms;this.n++;if(ms>21)this.slow++;
  if(this.ms<1500)return k;
  const sorted=this.times.subarray(0,Math.min(this.n,this.times.length)).sort();
  this.p95=sorted[Math.ceil(sorted.length*.95)-1];
  const fps=1000*this.n/this.ms,ratio=this.slow/this.n;
  this.ms=this.n=this.slow=0;
  this.fps=fps;this.update(fps,k);
  if(this.cool>0){this.cool--;return k}
  this.bad=fps<54||ratio>.18||this.p95>28?this.bad+1:0;
  this.good=!this.lock&&fps>=58.5&&ratio<.035?this.good+1:0;
  let next=k;
  if(this.bad>=2&&k<4)next++;
  else if(this.good>=8&&k>0)next--;
  // Yükseltmeden hemen sonra kare süresi bozulursa aynı denemeyi sık tekrarlama.
  if(next<k)this.probe=12000;
  if(next>k&&this.probe){this.lock=this.delay;this.delay=Math.min(120000,this.delay*2);this.probe=0}
  if(next!==k){this.good=this.bad=0;this.cool=next<k?2:1;this.skip=true}
  return next
 },
 update(){}
};
AKIS60.reset();
