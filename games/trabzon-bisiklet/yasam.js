'use strict';
// Günlük yaşam. Kasa ile aynı kayıt içinde yalnızca sayılar saklanır.
const YASAM={
 MD:{cips:'cips0',cikolata:'cikolata0',gazoz:'gazoz0',su:'susise',elma:'elma',portakal:'portakal',armut:'armut',nar:'nar',seftali:'seftali',uzum:'uzum',muz:'muzm',cekirdek:'cekirdek'},
 urun:{simit:['Simit',15,24,3],ayran:['Ayran',12,8,18],tost:['Kaşarlı tost',30,46,12],findik:['Fındık',18,18,24]},
 adres:['','murat','nurten','emre'],say:0,uyari:0,
 ozet(){return 'Gün '+VIRA.gun+'   •   Tokluk %'+Math.ceil(VIRA.tokluk)+'   •   Enerji %'+Math.ceil(VIRA.enerji)+'\n'+VCT.ozet()},
 ev(){return Math.hypot(S.x-CBE.o[0],S.z-CBE.o[1])<60},
 kayit(){MEK.ENV.simit=VIRA.simit;CZD.kaydet()},
 al(id){
  const u=this.urun[id];if(!u||VIRA[id]>=9)return 'Bu üründen en fazla 9 tane taşıyabilirsin.';
  if(VIRA.para<u[1])return 'Bakiye yetersiz. Büfeden teslimat işi alabilirsin.';
  VIRA.para-=u[1];VIRA[id]++;this.kayit();return u[0]+' çantanda. Kalan '+VIRA.para+' TL.'
 },
 ye(id){
  const u=this.urun[id];if(!u||!VIRA[id])return 'Çantanda kalmadı.';
  if(VIRA.tokluk>=99.5&&VIRA.enerji>=99.5)return 'Şimdilik dinç ve toksun.';
  VIRA[id]--;VIRA.tokluk=Math.min(100,VIRA.tokluk+VCT.ye(u[2],id));VIRA.enerji=Math.min(100,VIRA.enerji+u[3]);this.kayit();
  return u[0]+' tüketildi.'
 },
 hediye(){
  if(VIRA.ikram===VIRA.gun)return this.al('simit');
  if(VIRA.simit>=9)return 'Çantanda yer yok.';
  VIRA.simit++;VIRA.ikram=VIRA.gun;this.kayit();return 'İlk simit benden. Afiyet olsun!'
 },
 cay(){VIRA.enerji=Math.min(100,VIRA.enerji+4);this.kayit()},
 uyku(ev){
  if(VIRA.aranma||SEMT.kavga||KVG.a||DLM.a)return 'Önce mahalledeki olayı çöz.';
  if(ev&&!this.ev()||!ev&&!OYN.oturuyor())return 'Dinlenmek için otur veya Çoban Ev’e git.';
  if(ev){
   VIRA.yeniGun(true);
  }else{
   if(VIRA.enerji>=99)return 'Enerjin zaten dolu.';
   VIRA.enerji=Math.min(100,VIRA.enerji+28);VIRA.tokluk=Math.max(0,VIRA.tokluk-4)
  }
  this.kayit();DLG_.kapat();
  const e=$('mola');e.textContent=ev?'Gün '+VIRA.gun+'  •  Çoban Ev':'Kısa bir mola';
  e.getAnimations().forEach(a=>a.cancel());e.animate([{opacity:0},{opacity:1,offset:.23},{opacity:1,offset:.68},{opacity:0}],{duration:1750});
  toast(ev?'Günaydın!':'Dinlendin',this.ozet());return ''
 },
 git(hedef){
  SEMT.etiket=hedef;DLG_.kapat();toast(hedef.ad,'Ekrandaki oku takip et. Haritayı M ile açabilirsin.')
 },
 menu(mesaj=''){
  const n=this.alici(),liste=[];
  $('dad').textContent='Çantam';$('dmes').textContent=VIRA.para+' TL';
  const urunler=Object.keys(this.urun).filter(k=>VIRA[k]);
  $('dsoz').textContent=[this.ozet(),mesaj||(!urunler.length?'Çantan boş. Meydan’daki büfeye uğra.':'Bir ürün seçip tüketebilirsin.'),n?'Teslimat • '+n.ad+'  /  '+n.isy:''].filter(Boolean).join('\n');
  for(const id of urunler)liste.push({ad:this.urun[id][0]+' × '+VIRA[id],yap:()=>this.pis?.has(id)?this.menu(this.urun[id][0]+' evdeki ocakta pişer.'):this.tuket(id)});
  if(VIRA.adet())liste.push({ad:'Kovam • '+VIRA.fiyat()+' TL',yap:()=>{const n=NPC.L.mustafa;n.plan(true);this.git(n)}});
  if(this.ev()||OYN.oturuyor())liste.push({ad:this.ev()?'Sabaha kadar uyu':'Biraz dinlen',yap:()=>{const m=this.uyku(this.ev());if(m)this.menu(m)}});
  if(VIRA.istek&&VIRA.yardim!==VIRA.gun){
   const q=NPC.L[this.adresTalep[VIRA.istek]],ad=['','Ayran','Fındık','Tost'][VIRA.istek];
   $('dsoz').textContent+='\n'+q.ad+' • '+ad+' bekliyor.';
   if(q.gor)liste.push({ad:q.ad+' adlı kişiyi bul',yap:()=>this.git(q)})
  }
  if(n){
   liste.push({ad:'Alıcıyı bul',yap:()=>this.git(n)},{ad:'Teslimatı bırak',yap:()=>{this.birak();this.menu('Teslimat bırakıldı.')}})
  }
  liste.push({ad:'Meydan büfesini bul',yap:()=>this.git(this.buf)}, {ad:'Çoban Ev’i bul',yap:()=>this.git({ad:'Çoban Ev',x:CBE.o[0],z:CBE.o[1]})});
  if(SEMT.etiket)liste.push({ad:'İşareti kaldır',yap:()=>{SEMT.etiket=null;this.menu()}});
  liste.push({ad:'Telefona dön',yap:()=>DLG_.telAna()},{ad:'Kapat',yap:()=>DLG_.kapat()});DLG_.sun(liste)
 },
 alici(){return NPC.L[this.adres[VIRA.siparis]]},
 teklif(){
  const i=VIRA.teslim===0?1:1+VIRA.teslim%3;
  return {i,n:NPC.L[this.adres[i]],ucret:[0,30,40,120][i]}
 },
 kabul(i){
  if(VIRA.siparis||i!==this.teklif().i)return;
  VIRA.siparis=i;const n=this.alici();n.plan(true);NPC.st=0;this.kayit();this.git(n)
 },
 birak(){
  const n=this.alici();if(SEMT.etiket===n)SEMT.etiket=null;VIRA.siparis=0;NPC.st=0;this.kayit()
 },
 teslim(n){
  if(!VIRA.siparis||!n||n!==this.alici()||!n.gor||Math.hypot(n.x-S.x,n.z-S.z)>3.5)return false;
  const tl=[0,30,40,120][VIRA.siparis];VIRA.para+=tl;VIRA.teslim++;VIRA.itibar=Math.min(100,VIRA.itibar+2);
  this.birak();n.ilis(5);n.ani('teslimat');DLG_.kapat('Sıcacık geldi, eline sağlık!');OYN.eylem('al',{T:1.4});
  toast('Teslimat tamamlandı','+'+tl+' TL  •  İtibar +2  •  Bakiye '+VIRA.para+' TL');return true
 },
 dukkan(s=''){
  if(!DLG_.acik){
   if(!OYN.yerde())return;
   DLG_.acik=true;DLG_.n=null;OYN.kl=1;OYN.vx=OYN.vz=0;
   for(const k in key)key[k]=0;ETK.cb.on=0;
   $('hud').classList.add('konusma');$('dlg').classList.remove('off');$('dlg').inert=false
  }
  if(SEMT.etiket===this.buf)SEMT.etiket=null;
  $('dlg').classList.add('bufede');$('dad').textContent='Meydan Büfesi';$('dmes').textContent=NPC.saatYaz()+'  •  '+VIRA.para+' TL';
  const t=this.teklif(),n=this.alici();
  $('dsoz').textContent=[s||'Aldıklarını telefonundaki Çantam menüsünden tüketebilirsin.',n?'Paket bekliyor • '+n.ad:'Kurye aranıyor • '+t.n.ad+' / '+t.n.isy+' • '+t.ucret+' TL'].join('\n');
  const l=Object.entries(this.urun).filter(([id])=>!this.bufe||this.bufe.includes(id)).map(([id,u])=>({ad:u[0]+' • '+u[1]+' TL',yap:()=>this.dukkan(this.al(id))}));
  l.push(n?{ad:'Alıcıyı bul',yap:()=>this.git(n)}:{ad:'Teslimatı üstlen',yap:()=>this.kabul(t.i)},{ad:'Ayrıl',yap:()=>DLG_.kapat()});DLG_.sun(l)
 },
 tik(dt){
  if(this.lokma&&(KVG.a||SEMT.kavga||SLH.el>=0))this.kaldir();
  if(this.lokma&&(S.mode!=='ride'||DLG_.acik||!OYN.yaya()))this.kaldir();
  if(S.mode!=='ride'||DLG_.acik||document.hidden)return;
  if(this.lokma&&(!OYN.yaya()||DLG_.acik||!OYN.yerde()&&!OYN.oturuyor()))this.kaldir();
  if((this.uyari-=dt)<=0){this.uyari=6;this.istekAc()}
  const otur=OYN.oturuyor(),kos=OYN.d==='DEPAR'||OYN.d==='KOS',pedal=OYN.d==='BISIKLET'&&S.gas;
  const once=VIRA.enerji;
  VIRA.tokluk=Math.max(0,VIRA.tokluk-dt*(kos?.095:pedal?.065:.037));
  const tuket=kos?.44*VCT.yor():pedal?.12:otur?-.34:OYN.d==='BEKLE'?-.11:.026;
  VIRA.enerji=clamp(once-dt*(tuket+(VIRA.tokluk<15?.07:0)),0,100);
  if(once>=15&&VIRA.enerji<15)toast('Yoruldun','Bir banka otur veya çantandan bir şeyler ye.');
  if((this.say+=dt)>15){this.say=0;this.kayit()}
 },
 kur(){
  const m=L.meydan.p,[x,z,y]=mkBos(m[0]-12,m[1]-7,{r:2.15,ar:3,yol:1.4});
  this.buf={x,y,z,ad:'Meydan Büfesi'};
  const b=new Build(x,y,z),renk='#086268',krem='#fff0cf';
  b.box(2.48,.94,1.04,renk,0,0,0).box(2.61,.08,1.17,'#b77442',0,.94,0).blk(1.24,.53,0,0,1.07);
  for(const i of [-1,1])for(const j of [-1,1])b.box(.055,1.34,.055,krem,i*1.17,1.02,j*.44);
  for(let i=-6;i<=6;i++){
   const c=i%2?krem:'#b7333f';b.box(.232,.1,2.52,c,i*.23,2.33,-.31);
   for(const j of [-1,1])b.box(.232,.18,.036,c,i*.23,2.16,-.31+j*1.24)
  }
  for(let i=0;i<6;i++){
   b.add(new THREE.TorusGeometry(.096,.025,6,16).rotateX(1.57),'#b06023',-.93+i%3*.25,1.055+Math.floor(i/3)*.054,.15);
   b.cyl(.044,.039,.183,krem,.44+i*.107,1.02,.25,9).cyl(.046,.046,.013,renk,.44+i*.107,1.203,.25,9)
  }
  b.box(.45,.24,.31,'#22272b',.15,1.02,-.06);
  const obj=b.done(scene);
  const c=document.createElement('canvas');c.width=768;c.height=128;const g=c.getContext('2d');
  g.fillStyle=renk;g.fillRect(0,0,768,128);g.fillStyle=krem;g.textAlign='center';g.font='900 75px Arial';g.fillText('MEYDAN BÜFESİ',384,91);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const pano=new THREE.Mesh(new THREE.PlaneGeometry(2.42,.41),new THREE.MeshBasicMaterial({map:tex}));
  pano.position.set(x,y+1.96,z+.5);scene.add(pano);
  ETK.ekle({id:'bufe61',tur:'dukkan',ad:this.buf.ad,p:[x,y+1.22,z],m:3.1,yo:1.2,pay:1.36,on:.72,ey:[{ad:'Büfeye bak',yap:()=>this.dukkan()}]});
  return obj
 }
};

// Ürün karakterin eline bağlanır. Hareket kesilirse eldeki nesne de kaldırılır.
Object.assign(YASAM,{
 tuket(id){
  const adet=VIRA[id],mesaj=this.ye(id);
  if(adet===VIRA[id])return this.menu(mesaj);
  DLG_.kapat();toast(mesaj,this.ozet());
  this.kaldir();
  const ayran=id==='ayran',g=id==='simit'?new THREE.TorusGeometry(.081,.019,8,22):
    ayran?new THREE.CylinderGeometry(.041,.034,.142,12):YASAM.MD[id]&&DKN.G[YASAM.MD[id]]?DKN.G[YASAM.MD[id]].clone():id==='findik'?new THREE.SphereGeometry(.027,8,6):new THREE.BoxGeometry(.121,.044,.105);
  const m=new THREE.Mesh(g,YASAM.MD[id]&&g.attributes.color?new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6}):new THREE.MeshStandardMaterial({color:ayran?0xeeeadd:id==='tost'?0xe2aa59:0xb3662b}));
  OYN.g.add(m);this.lokma={id,m,t:0};OYN.us=null
 },
 kaldir(){
  if(!this.lokma)return;
  const {m}=this.lokma;m.removeFromParent();m.geometry.dispose();m.material.dispose();this.lokma=null
 },
 poz(o,dt){
  const l=this.lokma;if(!l)return;
  l.t+=dt;
  if(l.t>=2.1||DLG_.acik||SEMT.kavga||!(OYN.yerde()||OYN.oturuyor()))return this.kaldir();
  const k=sm(.27,.93,l.t)*(1-sm(1.27,1.94,l.t)),w=sm(0,.32,l.t)*(1-sm(1.81,2.1,l.t));
  const p=ANI.zincir(o).Head.clone();
  p.x+=.26-.19*k;p.y-=.56-.43*k;p.z-=.31-.095*k;
  ANI.don(o,['Head','Neck'],rx((['ayran','su','gazoz'].includes(l.id)?.11:-.14)*k));
  ANI.el(o,'R_',p,w,null,['ayran','su','gazoz'].includes(l.id)?ANI.YON.bardak:ANI.YON.tut);
  l.m.position.copy(ANI.zincir(o).R_Hand);l.m.position.z-=.062;
  l.m.rotation.x=['ayran','su','gazoz'].includes(l.id)?-.84*k:1.2-.79*k;
  l.m.scale.setScalar(w)
 },
 ikram(n,K){
  const r=VIRA.istek;
  if(!r||this.adresTalep[r]!==n.id||VIRA.yardim===VIRA.gun)return [];
  const id=['','ayran','findik','tost'][r],ad=this.urun[id][0];
  return [K(ad+' ikram et',()=>{
   if(!VIRA[id])return DLG_.soyle('Yanında '+ad.toLocaleLowerCase('tr-TR')+' yoksa Meydan’daki büfeden alabilirsin.');
   if(VIRA.yardim===VIRA.gun)return;
   if(SEMT.etiket===n)SEMT.etiket=null;VIRA[id]--;VIRA.yardim=VIRA.gun;VIRA.itibar=Math.min(100,VIRA.itibar+7);this.kayit();
   n.ilis(10);n.ani('ikram');DLG_.ben('al',1.4);DLG_.soyle('Tam zamanında geldin. Sağ ol!  •  İtibar +7')
  })]
 },
 adresTalep:['','deniz','nurten','murat'],
 istekAc(){
  if(DLM.a||KVG.a||EVM.ic||VIRA.gun===VIRA.yardim||VIRA.istek||GRV.a||VIRA.aranma||SEMT.kavga||!OYN.yerde()||!ANI.ok2)return;
  const uygun=[1,2,3].filter(i=>{
   const n=NPC.L[this.adresTalep[i]];
   return n&&n.gor&&!n.git&&n!==this.alici()&&SEMT.uzak(n)<9
  });
  if(!uygun.length)return;
  const i=uygun[Math.floor(Math.random()*uygun.length)],n=NPC.L[this.adresTalep[i]];
  VIRA.istek=i;n.bakT=4;n.der(['','Bir ayran iyi giderdi.','Bir avuç fındık olsa keşke.','Sabahtan beri yoldayım. Bir tost olsa…'][i],5);
  this.kayit()
 }
});
