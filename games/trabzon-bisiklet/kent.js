'use strict';
const KENT={
 bekleyen:new Map(),
 tempo(c,dt){
  if(c.tep>0){c.tep-=dt;return 2.35}
  if(c.r.t==='bridge'||skyI===3)return c.v*(skyI===3?1.23:1);
  c.mola-=dt;if(c.mola<-(1+c.ph*.31))c.mola=13+c.ph*4;
  return c.mola<=0?0:c.v
 },
 adim(c,dt){
  const dx=c.x+c.jx-c.ax,dz=c.z+c.jz-c.az,d=Math.hypot(dx,dz),s=Math.min(d,Math.max(0,c.cv*dt));
  if(s>0){c.ax+=dx*s/d;c.az+=dz*s/d;c.h=Math.atan2(dx,-dz);c.adim=(c.adim+s/1.42)%1}
  c.jx=c.ax-c.x;c.jz=c.az-c.z
 },
 temas(v){
  const speed=v.hiz(),dir=v.p.u<0?-1:1;
  const check=(x,z,n,c)=>{
   if(Math.abs(x-v.x)>v.L+1||Math.abs(z-v.z)>v.L+1)return;
   const [a,b]=v.yer(x,z),side=Math.sign(a)||1;
   if(Math.abs(a)>v.W+.32||Math.abs(b)>v.L/2+.36||Math.abs((n?n.y:ground(x,z))-v.p.y)>1.45)return;
   if(n&&(n.sl||n.kv||n.otr||n.kon||n.id==='umut'||this.bekleyen.has(n)))return;
   if(speed<.65||b*dir>.45){
    if(!n){c.tep=1;c.o+=side*clamp(v.W+.33-Math.abs(a),0,.025)*Math.cos(c.h-v.h)}
    return
   }
   if(!n)n=SLH.kisiYap(c);
   const kenar=Math.abs(a)/Math.max(.1,v.W),h=v.h+Math.atan2(side*(.19+.82*kenar),dir);
   this.bekleyen.set(n,{x:Math.sin(h),z:-Math.cos(h),side,kenar,speed,t:0});
   v.p.u*=Math.max(.69,1-95/(v.T?.m||1300));
  };
  for(const n of NPC.yk)if(n.gor&&!n.dis&&!n.arac)check(n.x,n.z,n,null);
  for(const c of per.a)if(c.r&&!c.npc)check(c.x+c.jx,c.z+c.jz,null,c)
 },
 tik(dt){
  for(const [n,q] of this.bekleyen){
   q.t+=dt;
   if(!n.H||!n.P){if(q.t>.8){this.bekleyen.delete(n);if(n.gec&&NPC.A.includes(n))NPC.birak(n)}continue}
   this.bekleyen.delete(n);if(n.sl||n.kv)continue;
   const {speed,side,x,z,kenar}=q;
   const par=kenar>.78?'kol':speed<6?'bacak':'govde';
   const s=n.sl={car:true,hp:85,t:0,par,yan:side<0?'L':'R',v:[0,1.25,0],lk:1,uy:Math.min(2,speed*.09)};
   n.git=null;
   if(speed<2.4||kenar>1&&speed<5){
    Object.assign(s,{d:'SEND',T:.95,vx:x*speed,vz:z*speed,x:0,y:0,z:0,wx:-3*Math.cos(n.h),wy:side*3,wz:-side*2});
    n.der('Dikkat!',1.6)
   }else{
    SLH.yik(n,par,_v(x,clamp(speed*.14,.32,1.9),z),_v(n.x,n.y+.85,n.z),clamp(speed*.49,1.35,5.7));s.b.can=.9;
    if((this.son??-10)<clock-2){
     this.son=clock;VIRA.aranma=Math.min(3,VIRA.aranma+1);CZD.kaydet();
     toast('Trafik kazası','Çevredekiler polisi aradı.')
    }
    for(const c of per.a)if(c.r&&!c.npc&&Math.hypot(n.x-c.x,n.z-c.z)<12)c.tep=3+c.ph*.3;
    for(const k of NPC.yk)if(k!==n&&k.gor&&!k.sl&&!k.kon&&k.id!=='memur'&&Math.hypot(n.x-k.x,n.z-k.z)<10)k.bakT=2.2
   }
  }
  for(let i=NPC.A.length-1;i>=0;i--){
   const n=NPC.A[i];if(!n.sl?.car||n.D<74&&!(n.sl.d==='TOP'&&n.sl.t>1.3))continue;
   n.sl=null;n.rt=null;n.gecis(.35);
   if(n.gec)NPC.birak(n);else n.plan(n.D>74)
  }
 },
 polis(dt){
  const n=NPC.L.memur;if(!n||!ADM[n.tip]||EVM.ic||KVG.a||S.mode!=='ride')return;
  let q=SEMT.devriye;
  if(!q){
   if((SEMT.deneme=(SEMT.deneme||0)-dt)>0)return;
   SEMT.deneme=2;
   const p=n.gor?{x:n.x,y:n.y,z:n.z,h:n.h}:SEMT.nokta(25);if(!p)return;
   q=SEMT.devriye={p,t:0,tut:0,kayip:0,x:S.x,z:S.z,X:S.x,Z:S.z,vx:0,vz:0};
   n.rt=null;n.plan(!n.gor);NPC.st=0
  }
  const d=SEMT.uzak(n),gorus=d<58&&Math.abs(S.y-n.y)<9&&ETK.gorus([n.x,n.y+1.2,n.z]);
  q.kayip=gorus?0:q.kayip+dt;
  if(q.kayip>12&&d>30){VIRA.aranma=Math.max(0,VIRA.aranma-1);CZD.kaydet();q.kayip=0;if(!VIRA.aranma){SEMT.silPolis();toast('İzini kaybettirdin','Aranma sona erdi.');return}}
  const k=1-Math.exp(-dt*5);
  if(gorus){q.X=S.x;q.Z=S.z;q.vx+=k*(clamp((S.x-q.x)/Math.max(dt,.001),-7,7)-q.vx);q.vz+=k*(clamp((S.z-q.z)/Math.max(dt,.001),-7,7)-q.vz)}
  q.x=S.x;q.z=S.z;
  const close=gorus&&d<1.68&&Math.abs(S.y-n.y)<1.05&&OYN.yerde()&&!VHC.ak&&!n.sl&&!n.kv&&n.gor&&!DLG_.acik;
  if(close&&!q.yakin){if(SEMT.kavga)SEMT.bitir('polis');n.der('Polis! Dur!',1.3)}
  q.yakin=!!close;q.tut=clamp(q.tut+(close?dt:-3*dt),0,1.5);
  if(close){n.git=null;n.yer.h=Math.atan2(S.x-n.x,n.z-S.z);if(q.tut>=1.5)SEMT.ifade();return}
  if(!n.gor||n.sl||n.kv||d>68)return;
  q.t-=dt;if(q.t>0)return;q.t=.32+Math.min(.6,d*.012);
  const lead=gorus?clamp((d-2)/10,0,.7):0;
  const yol=viraRota(n.x,n.z,q.X+lead*q.vx,q.Z+lead*q.vz)||viraRota(n.x,n.z,q.X,q.Z);
  if(yol?.length)n.git={i:0,yol,kos:true,v:Math.min(4.8,3.45+.43*VIRA.aranma)}
 },
 poz(o,n){
  const q=SEMT.devriye;if(!q?.tut||n&&n.id!=='memur')return;
  const w=sm(.04,.65,q.tut);
  const stop=[[0,1,-.12],[0,-.12,-1],[.08,.13,.23]];
  if(n){
   ANI.el(o,'R_',_v(.17,o.pel.y+.51,-.44),w,_v(.45,-1,.1),stop);
   ANI.el(o,'L_',_v(-.15,o.pel.y+.34,-.23),w,_v(-.65,-1,.12),ANI.YON.tut)
  }else for(const s of [-1,1])ANI.el(o,s<0?'L_':'R_',_v(s*.32,o.pel.y+.84,-.12),w,_v(s*.62,-.5,.1),stop)
 },
 giy(n,an,P){
  if(!this.form)this.dik();
  const f=this.form;f.visible=true;f.position.set(n.x,n.y,n.z);f.rotation.y=an;
  this.cap.position.copy(P.Head);this.cap.position.z*=-1;
  const t=this.vest,a=P.Pelvis,b=P.Neck;
  t.position.copy(a).lerp(b,.55);t.position.z*=-1;
  t.quaternion.setFromUnitVectors(this.up,this.vec.set(b.x-a.x,b.y-a.y,a.z-b.z).normalize())
 },
 dik(){
  this.up=_v(0,1,0);this.vec=_v(0,0,0);
  const f=this.form=new THREE.Group(),c=this.cap=new THREE.Group(),t=this.vest=new THREE.Group();f.add(c,t);scene.add(f);
  const navy=0x162f52,dark=0x101c2c;
  function piece(g,geo,color,x,y,z){
   const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.78}));m.position.set(x,y,z);g.add(m);return m
  }
  const box=(g,w,h,d,col,x,y,z)=>piece(g,new THREE.BoxGeometry(w,h,d),col,x,y,z);
  piece(c,new THREE.CylinderGeometry(.102,.112,.082,22),navy,0,.157,0).scale.z=1.16;
  piece(c,new THREE.CylinderGeometry(.095,.096,.012,22),dark,0,.119,.101).scale.z=.85;
  box(c,.035,.041,.009,0xe6bd68,0,.153,.129);
  piece(t,new THREE.CylinderGeometry(.233,.19,.405,16),dark,0,0,0).scale.z=.74;
  piece(t,new THREE.CylinderGeometry(.217,.22,.068,16),0x090e17,0,-.206,0).scale.z=.75;
  const cv=document.createElement('canvas');cv.width=256;cv.height=64;const g=cv.getContext('2d');g.fillStyle='#10243d';g.fillRect(0,0,256,64);g.font='bold 56px Arial';g.textAlign='center';g.fillStyle='#ffffff';g.fillText('POLİS',128,54);
  const mat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv)});
  for(const s of [-1,1]){
   const m=new THREE.Mesh(new THREE.PlaneGeometry(.28,.072),mat);m.position.set(0,.085,s*.18);if(s<0)m.rotation.y=Math.PI;t.add(m);
   box(t,.31,.017,.009,0xcadfde,0,.026,s*.174);
   box(t,.082,.11,.074,dark,s*.162,-.166,.103);
   box(t,.081,.18,.19,navy,s*.135,.147,0)
  }
  box(t,.05,.12,.054,0x070b13,-.15,.067,.125);box(t,.008,.074,.008,dark,-.15,.157,.125);
  box(t,.039,.047,.012,0xe8b753,.115,-.025,.159)
 }
};
const YOKUS={
 // Eğim açısı radyan. Düşük viteste kalkış, hız arttıkça sınırlı güç.
 ivme(v,gaz,fren,aci){
  const a=clamp(aci,-.45,.45);
  const pedal=gaz*Math.min(4.25,8.8/Math.max(1,v));
  return pedal-fren*9-.0065*v*v-.09*Math.cos(a)-9.81*Math.sin(a)
 }
};
const REHBER={
 levha:[],havuz:[],hucre:new Map(),
 ad(r){
  const s=(r?.n||'').trim();
  if(!s||/^(Ara sokak|Cadde|Devlet yolu|Spor Kompleksi Yolu|Meydan)$/.test(s))return '';
  return / (Sokak|Sokağı|Caddesi|Bulvarı|Köprüsü|Alanı|Yolu|Geçidi|Çıkmazı|Meydanı|Yokuşu)$/u.test(s)?s:''
 },
 konum(x,z,h){
  let best=Infinity,yol;
  const dx=Math.sin(h),dz=-Math.cos(h);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const s of RH.get(rk(x+a*RC,z+b*RC))||[]){
   const r=RD[s[2]],i=s[3],p=r.p[i],q=r.p[i+1];if(!q)continue;
   const u=q[0]-p[0],v=q[1]-p[1],l=u*u+v*v;if(!l)continue;
   const t=clamp(((x-p[0])*u+(z-p[1])*v)/l,0,1),d=Math.hypot(x-p[0]-u*t,z-p[1]-v*t);
   if(d>r.w/2+2)continue;
   const puan=d-.75*Math.abs(dx*u+dz*v)/Math.sqrt(l);
   if(puan<best){best=puan;yol=r}
  }
  return this.ad(yol)
 },
 kur(){
  this.levha.length=0;this.hucre.clear();this.son=null;
  RD.forEach((r,id)=>{
   const ad=this.ad(r);
   if(!ad||!r.tan||!(r.st>0)||r.len<12)return;
   const dar=r.t==='walk'||r.t==='lane',adet=Math.max(1,Math.round(r.len/(dar?78:120)));
   for(let j=0;j<adet;j++){
    const hedef=Math.floor((j+.5)*r.len/adet/r.st);
    arama:for(const kay of [0,-1,1,-2,2,-3,3,-4,4]){
     const i=hedef+kay;if(i<0||i>=r.p.length-1)continue;
     const [x0,z0]=r.p[i],[x1,z1]=r.p[i+1],l=Math.hypot(x1-x0,z1-z0);
     if(l<.1)continue;
     const X=(x0+x1)/2,Z=(z0+z1)/2,a=(x1-x0)/l,b=(z1-z0)/l;
     if(this.konum(X,Z,Math.atan2(a,-b))!==ad)continue;
     for(const dir of (j%2?[-1,1]:[1,-1])){
      const w=r.w/2+(dar?.34:.68),x=X-b*w*dir,z=Z+a*w*dir,y=ground(x,z);
      if(!Number.isFinite(y)||Math.abs(y-ground(X,Z))>.85||hit(x,z,.37,y+1.3))continue;
      if(nearRoad(x,z,1,s=>s[2]===id).d<1.2)continue;
      if(this.levha.some(q=>(q.x-x)**2+(q.z-z)**2<(q.ad===ad?45:11)**2))continue;
      const q={x,y,z,a:a*dir,b:b*dir,ad,id,i,dar};
      this.levha.push(q);const key=Math.floor(x/140)*65536+Math.floor(z/140);
      if(!this.hucre.has(key))this.hucre.set(key,[]);this.hucre.get(key).push(q);
      break arama
     }
    }
   }
  })
 },
 yaz(g,ad){
  g.fillStyle='#093953';g.fillRect(0,0,512,192);
  g.strokeStyle='white';g.lineWidth=5;g.strokeRect(7,7,498,178);
  g.fillStyle='#a42a50';g.fillRect(13,13,486,11);
  const isim=ad.toLocaleUpperCase('tr'),kelime=isim.split(' ');
  let satir=[isim];g.font='bold 56px Arial';
  if(g.measureText(isim).width>465&&kelime.length>1){
   let en=Infinity;
   for(let i=1;i<kelime.length;i++){
    const alt=[kelime.slice(0,i).join(' '),kelime.slice(i).join(' ')];
    const max=Math.max(...alt.map(t=>g.measureText(t).width));
    if(max<en){en=max;satir=alt}
   }
  }
  g.textAlign='center';g.textBaseline='middle';g.fillStyle='white';
  g.font=satir.length===1?'bold 74px Arial':'bold 59px Arial';
  satir.forEach((t,i)=>g.fillText(t,256,satir.length===1?105:70+66*i,468))
 },
 pano(){
  const c=document.createElement('canvas');c.width=512;c.height=192;
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const group=new THREE.Group(),mat=new THREE.MeshBasicMaterial({map:tex});
  for(const s of [1,-1]){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2.24,.84),mat);mesh.position.set(0,2.78,.035*s);mesh.rotation.y=s<0?Math.PI:0;group.add(mesh)}
  const b=new Build(0,0,0);b.cyl(.055,.045,2.62,'#a2abb1',0,0,0,8);b.box(2.25,.85,.065,'#b4bfc6',0,2.355,0);b.cyl(.105,.086,.34,'#424b50',0,0,0,8);
  for(let j=0;j<3;j++)b.cyl(.061,.061,.105,'#edc845',0,.5+j*.23,0,8);
  b.done(group);scene.add(group);return {group,c,tex}
 },
 goster(){
  $('hud').classList.toggle('hizli',!!VHC.ak&&VHC.ak.hiz()>3&&!DLM.a);$('hud').classList.toggle('suruste',!!VHC.ak||OYN.d==='BISIKLET');const h=VHC.ak?.h??S.h,yon=['Kuzey','Kuzeydoğu','Doğu','Güneydoğu','Güney','Güneybatı','Batı','Kuzeybatı'][(Math.round(h*4/Math.PI)%8+8)%8];
  const e=OYN.d==='BISIKLET'?Math.round(Math.tan(S.pitch||0)*100):0;
  $('yon').textContent=yon+(e?'  •  '+(e>0?'Çıkış':'İniş')+' %'+Math.abs(e):'');
  $('st').textContent=this.konum(S.x,S.z,h)||(S.z>20000?'Sümela':'—');$('st').style.opacity=1;
  if(this.son&&Math.hypot(S.x-this.son.x,S.z-this.son.z)<6)return;
  this.son={x:S.x,z:S.z};
  const a=[],ix=Math.floor(S.x/140),iz=Math.floor(S.z/140);
  for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){
   const part=this.hucre.get(i*65536+j);if(!part)continue;
   for(const q of part){q.d=(q.x-S.x)**2+(q.z-S.z)**2;if(q.d<19600)a.push(q)}
  }
  a.sort((p,q)=>p.d-q.d);
  for(let i=0;i<12;i++){
   const q=a[i];if(!q){if(this.havuz[i])this.havuz[i].group.visible=false;continue}
   const v=this.havuz[i]??=this.pano(),{group,c,tex}=v;group.visible=true;if(v.q===q)continue;v.q=q;
   group.position.set(q.x,q.y,q.z);group.rotation.y=Math.atan2(-q.a,-q.b);
   group.scale.x=q.dar?.80:1;this.yaz(c.getContext('2d'),q.ad);tex.needsUpdate=true
  }
 }
};
