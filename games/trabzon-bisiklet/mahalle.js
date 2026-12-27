'use strict';
// Küçük karşılaşmalar ana görevden ayrı çalışır.
const SEMT={
 kavga:null,devriye:null,olay:null,bekle:18,ara:0,etiket:null,
 uzak(n){return Math.hypot(S.x-n.x,S.z-n.z)},
 puan(delta){
  VIRA.itibar=clamp(VIRA.itibar+delta,-100,100);CZD.kaydet()
 },
 ad(){return VIRA.itibar>=20?'Güvenilir':VIRA.itibar<0?'Tedirginlik var':'Yeni yüz'},
 telefon(l){
  l.push({ad:'Mahalle • '+VIRA.itibar,yap:()=>{
   DLG_.soyleT('Mahalle itibarı  '+VIRA.itibar+' / 100   ·   '+this.ad()+'\n'+
   (VIRA.aranma?'Polis seni arıyor. Yaya olarak dur ve ifade ver.':this.olay?'Bir cüzdan bulundu. İşareti takip et.':'Meydan’da Bora ile konuş ya da yürüyüşte çevrene bak.'));
   $('dad').textContent='Mahalle';$('dmes').textContent='Trabzon';
   const a=[];
   if(this.etiket===NPC.L.bora)a.push({ad:'Bora işaretini kaldır',yap:()=>{this.etiket=null;DLG_.kapat()}});
   if(!VIRA.aranma){
    if(!this.etiket&&!this.olay)a.push({ad:'Bora’yı bul',yap:()=>{DLG_.kapat();this.etiket=NPC.L.bora;toast('Meydan • Bora','M ile haritadan Meydan’a gidebilirsin. İşarete yaklaş ve konuş.')}});
    if(!this.etiket&&!this.olay&&this.bekle<=18&&!OYN.otr)a.push({ad:'Çevreyi araştır',yap:()=>{DLG_.kapat();if(!this.cuzdan())toast('Şimdi bir şey yok','Biraz dolaş ve açık bir alanda tekrar dene.')}})
   }
   DLG_.sun([...a,{ad:'Geri',yap:()=>DLG_.telAna()},{ad:'Kapat',yap:()=>DLG_.kapat()}])
  }})
 },
 konus(n){
  if(n.id!=='bora'||!OYN.yerde()||KVG.a||SLH.el>=0)return false;
  this.etiket=null;
  if(VIRA.aranma||this.ara>0){DLG_.soyle(VIRA.aranma?'Önce şu polisle konuş.':'Biraz soluklanalım. Sonra konuşuruz.');DLG_.sun([{ad:'Ayrıl',yap:()=>DLG_.kapat()}]);return true}
  const metin=['Dükkânın önünü yine kapatmışlar! Bir de bana çıkışıyorlar.','Az önce biri sepeti devirdi. Sen de mi onlardansın?','Sıraya kaynak yaptığını söylediler. Doğru mu?'];
  DLG_.soyle(VIRA.itibar>=20?'Seni mahalleden tanıyorum. Şu sıra meselesini bir de senden dinleyelim.':metin[Math.floor(Math.random()*metin.length)],1);
  DLG_.sun([{ad:'Sakinleştir',yap:()=>{this.ara=55;this.puan(4);n.ilis(5);n.ani('uzlasma');DLG_.kapat('Ben de biraz abarttım. Sağ ol.');toast('Mesele kapandı','Mahalle itibarı +4')}},
  {ad:'Meydan oku',yap:()=>{DLG_.kapat();this.basla(n)}},{ad:'Uzaklaş',yap:()=>DLG_.kapat()}]);return true
 },
 basla(n){
  $('hud').classList.add('mucadele');
  this.kavga={n,t:0,hak:3,rakip:3,blok:0,vur:0,sonraki:2.1,seri:0,tepki:0,uzat:0,sars:0};
  n.der('Öyle mi? Hadi bakalım!');n.bakT=9;
  for(const q of NPC.yk)if(q!==n&&q.gor&&this.uzak(q)<13){q.bakT=5;if(!q.otr&&!q.git)q.yap('bakin',2)}
  ETK.yenile()
 },
 tuslar(){
  const f=this.kavga;
  return [{ad:'Gard al',yap:()=>{if(!f.vur&&!f.blok)f.blok=.9}},
   {ad:'Yumruk',yap:()=>{if(!f.vur&&!f.blok){f.vur=.67;f.temas=false;f.seri++}}},
   {ad:'Geri çekil',yap:()=>this.bitir('ayril')}]
 },
 bitir(son){
  const f=this.kavga;if(!f)return;this.kavga=null;$('hud').classList.remove('mucadele');this.ara=65;
  const ad={ayril:'Tartışmadan ayrıldın',blok:'Bora geri çekildi',kayip:'Nefeslenmek için durdun',son:'Bora pes etti',polis:'Polis müdahale etti'}[son];
  if(son==='blok'&&!f.suc)this.puan(3);
  f.n.der(son==='blok'?'Tamam, uzatmayalım.':'Burada bitsin.');f.n.ani(son);
  toast(ad,f.suc?'Polis seni arıyor. Durup ifade ver.':son==='blok'?'Mahalle itibarı +3':'Tartışma sona erdi.');ETK.yenile()
 },
 dovus(dt){
  const f=this.kavga,n=f.n,d=this.uzak(n);
  if(KVG.a||SLH.olu||SLH.el>=0||!OYN.yaya()||!n.gor||d>4||Math.abs(n.y-S.y)>1.25)return this.bitir('ayril');
  f.t+=dt;for(const k of ['vur','blok','sars','tepki','uzat'])f[k]=Math.max(0,f[k]-dt);
  n.h=Math.atan2(S.x-n.x,n.z-S.z);n.bakT=.8;
  const h=Math.atan2(n.x-S.x,S.z-n.z);
  S.h=h;OYN.ky=h;
  if(d>1.08&&f.sonraki-f.t>.48&&!f.tepki){
   const step=Math.min(d-1.08,1.55*dt),x=n.x-Math.sin(h)*step,z=n.z+Math.cos(h)*step;
   if(!hit(x,z,.29,n.y+.6)&&OYN.gecer(x,z)&&Math.abs(ground(x,z)-n.y)<.35){n.x=x;n.z=z;n.y=ground(x,z);n.v=1.3}
  }
  if(f.vur>0&&f.vur<=.39&&!f.temas){
   f.temas=true;
   if(d<1.55&&OYN.yerde()&&ETK.gorus([n.x,n.y+1.2,n.z])){
    f.rakip--;f.tepki=.34;f.sonraki=Math.max(f.sonraki,f.t+.85);
    if(!f.suc){f.suc=true;this.suc(n)}else{VIRA.aranma=Math.min(3,VIRA.aranma+1);this.puan(-3)}
    if(!f.rakip)return this.bitir('son')
   }
  }
  if(f.t>=f.sonraki){
   f.uzat=.24;f.sonraki=f.t+1.9+Math.random()*.7;
   if(d<1.6&&ETK.gorus([n.x,n.y+1.2,n.z])){
    if(f.blok>.14){f.sav=(f.sav||0)+1;n.der('İyi savundun!');if(f.sav>=2)return this.bitir('blok')}
    else{f.hak--;f.sars=.34;if(!f.hak)return this.bitir('kayip')}
   }
  }
  if(f.t>28)this.bitir('ayril')
 },
 poz(o,n){
  const f=this.kavga;if(!f||(n&&n!==f.n))return;
  const kalan=f.sonraki-f.t;
  const t=n?.id?(f.uzat ? .98-f.uzat*2:clamp(.5-kalan/.95,0,.5)):clamp(1-f.vur/.67,0,1);
  const yumruk=sm(.17,.48,t)*(1-sm(.51,.94,t)),blok=!n&&f.blok>.14?1:0;
  const taraf=n?1:f.seri%2?1:-1,tepki=Math.sin(Math.PI*(n?f.tepki:f.sars)/.34);
  ANI.don(o,['Spine','Spine1','Spine2','Neck','Head'],rx(.24*tepki-.13*blok));
  ANI.don(o,['Spine1','Spine2'],_q().setFromAxisAngle(_v(0,1,0),taraf*yumruk*.31));
  for(const s of [-1,1]){
   const y=s===taraf?yumruk:0;
   ANI.el(o,s===1?'R_':'L_',_v(s*(.19-.09*y-.07*blok),o.pel.y+.46+.15*blok+.06*y,-.29-.55*y),1,_v(s*.55,-1,.1),ANI.YON.tut)
  }
 },
 suc(n){
  n.ilis(-8);VIRA.aranma=Math.min(3,VIRA.aranma+1);this.puan(-8);
  const tanik=NPC.yk.find(q=>q!==n&&q.gor&&!q.otr&&this.uzak(q)<16);
  if(tanik){tanik.der('Polisi arıyorum!');tanik.yap('telkon',3)}
  toast('İhbar edildi','Mahalle itibarı −8. Devriye yolda.')
 },
 nokta(m){
  for(let i=0;i<24;i++){
   const h=S.h+(i%2?-1:1)*(.45+i*.33),d=m+(i%4)*.7,x=S.x+Math.sin(h)*d,z=S.z-Math.cos(h)*d,y=ground(x,z,S.y+1);
   if(Math.abs(y-S.y)<1.5&&!hit(x,z,.55,y+.7)&&OYN.gecer(x,z)&&!NPC.dolu(x,z,1)&&viraRota(x,z,S.x,S.z))return{x,y,z,h:h+Math.PI}
  }
 },
 polis(dt){
  const n=NPC.L.memur;
  if(!this.devriye){
   if(KVG.a||EVM.ic||!OYN.yaya()||!OYN.yerde()||!ADM[n.tip])return;
   this.deneme=(this.deneme||0)-dt;if(this.deneme>0)return;
   this.deneme=3;const p=this.nokta(10);if(!p)return;
   this.devriye={p,t:0};n.rt=null;n.plan(true);NPC.st=0
  }
  const d=this.uzak(n),q=this.devriye;
  if(d>65){this.silPolis();return}
  q.dur=(q.dur||0)+dt;
  if(d>2.4&&q.dur>16&&OYN.yerde()){this.silPolis();this.deneme=.5;return}
  if(!OYN.yaya()||!n.gor)return;
  if(d<2.4&&Math.abs(n.y-S.y)<1.4&&ETK.gorus([n.x,n.y+1.2,n.z])){
   n.git=null;n.yer.h=Math.atan2(S.x-n.x,n.z-S.z);
   if(this.kavga)this.bitir('polis');
   q.dur=0;if(!q.yakin)n.der('Polis! İfadenizi alalım.');q.yakin=true
  }else{
   q.yakin=false;q.t-=dt;
   if(q.t<=0){q.t=1.25;const yol=viraRota(n.x,n.z,S.x,S.z);if(yol)n.git={i:0,yol,kos:true}}
  }
 },
 silPolis(){const n=NPC.L.memur;n.git=null;n.gor=0;n.rt=null;n.birakSatir();this.devriye=null;NPC.st=0},
 ifade(){
  if(!this.devriye?.yakin||!VIRA.aranma)return;
  const ceza=Math.min(VIRA.para,VIRA.aranma*20);VIRA.para-=ceza;VIRA.aranma=0;
  CZD.kaydet();this.silPolis();toast('İfade tamamlandı','Aranma sona erdi. Oyun cezası '+ceza+' TL.');ETK.yenile()
 },
 cuzdan(){
  if(this.olay||this.kavga||VIRA.aranma||!OYN.yerde()||this.bekle>18||MKZ.some(m=>m.ic&&m.d(S.x,S.z)>0))return false;
  const p=this.nokta(3);if(!p)return false;
  const o=new THREE.Group();scene.add(o);o.position.set(p.x,p.y+.04,p.z);
  for(const [y,c,w] of [[0,0x733920,.21],[.028,0xf1d096,.15]]){
   const k=new THREE.Mesh(new THREE.BoxGeometry(w,.033,.14),new THREE.MeshStandardMaterial({color:c}));k.position.y=y;k.castShadow=true;o.add(k)
  }
  this.etiket=null;this.olay={...p,o,t:75};ETK.ekle({id:'cuzdan61',tur:'esya',ad:'Kayıp cüzdan',p:[p.x,p.y+.2,p.z],yo:.2,m:2,on:.95,
   ey:[{ad:'Sahibine ulaştır',yap:()=>this.al(true)},{ad:'Parayı al',yap:()=>this.al(false)}]});
  toast('Yerde bir cüzdan var','İşarete yaklaş ve ne yapacağına karar ver.');return true
 },
 al(iade){
  if(!this.olay)return;
  this.temizle();OYN.eylem('al',{T:1.35});
  if(iade){this.puan(6);toast('Cüzdan teslim edildi','Mahalle itibarı +6')}
  else{VIRA.para+=30;VIRA.aranma=Math.min(3,VIRA.aranma+1);this.puan(-10);toast('Cüzdan kayıp olarak bildirildi','+30 TL • İtibar −10 • Polis seni arıyor.')}
 },
 temizle(){
  const o=this.olay.o;ETK.sil('cuzdan61');scene.remove(o);for(const k of o.children){k.geometry.dispose();k.material.dispose()}
  this.olay=null;this.bekle=100+Math.random()*80
 },
 tik(dt){
  const e=$('semt'),f=this.kavga;
  if(S.mode!=='ride'||DLG_.acik){e.hidden=true;if(f&&S.mode!=='ride')this.bitir('ayril');return}
  this.ara=Math.max(0,this.ara-dt);
  if(f)this.dovus(dt);
  if(VIRA.aranma)this.polis(dt);
  if(this.olay){this.olay.t-=dt;if(this.olay.t<=0||this.uzak(this.olay)>105)this.temizle()}
  else if(!DLM.a&&!EVM.ic&&!KVG.a&&!GRV.a&&!f&&!this.etiket&&!VIRA.aranma&&OYN.yerde()&&(this.bekle-=dt)<=0){if(!this.cuzdan())this.bekle=10}
  const hedef=this.devriye?NPC.L.memur:this.etiket||this.olay;
  let s='';
  if(this.kavga){const k=this.kavga;s='Sen '+k.hak+'/3   •   Bora '+k.rakip+'/3   •   '+(k.sonraki-k.t<.72?'Gard al!':'Savunma '+(k.sav||0)+'/2')}
  else if(VIRA.aranma)s='Aranma '+VIRA.aranma+'/3  ·  '+(this.devriye?.yakin?'İfade ver':OYN.yaya()?'Devriye yolda':'Dur ve araçtan in');
  if(hedef&&!this.kavga&&!this.devriye?.yakin){
   const h=Math.atan2(hedef.x-S.x,S.z-hedef.z)-(OYN.yaya()?OYN.ky:S.h+S.ly);
   s+=(s?'  ·  ':'')+(hedef.ad||'Cüzdan')+'  '+Math.round(this.uzak(hedef))+' m '+['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(h*4/Math.PI)%8+8)%8]
  }
  e.hidden=!s;if(s&&s!==e.textContent)e.textContent=s;
  e.classList.toggle('uyari',!!VIRA.aranma||!!this.kavga&&this.kavga.sonraki-this.kavga.t<.72)
 }
};
