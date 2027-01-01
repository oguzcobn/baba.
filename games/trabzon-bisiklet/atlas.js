/* ==== Tam Trabzon il haritası ve gerçek coğrafi koordinat dönüşümü ==== */
const BLG_GEO={
 sumela:()=>{const q=P(40.6902,39.6583);return[q[0]+8,q[1]-62]},
 macka:()=>{const q=P(40.8135,39.6115);return[q[0]-150,q[1]-120]},
 esir:()=>{const q=P(40.8965,39.6730);return[q[0]-2260,q[1]+2050]},
 guzelce:()=>{const q=P(40.7205,39.5370);return[q[0]-190,q[1]-72]},
 degir:()=>{const q=P(40.9850,39.7480);return[q[0]-1500,q[1]+4300]},
 sukenari:()=>{const q=P(40.7640,39.5750);return[q[0]-730,q[1]+1260]},
 hamsi:()=>{const q=P(40.6870,39.4680);return[q[0]+300,q[1]-900]},
 koster:()=>{const q=P(40.5870,39.4130);return[q[0]+215,q[1]-240]},
 akca:()=>{const q=P(41.0218,39.5720);return[q[0]+1180,q[1]+1455]},
 hidir:()=>{const q=P(40.9535,39.4310);return[q[0]-352,q[1]+520]}
};
function geoPos(x,z){
 if(z<15000)return[x,z];
 if(z<50000){const o=BLG_GEO.sumela();return[o[0]+x,o[1]+z-SUZ]}
 let best=null,bd=1e9;
 for(const k in BLG){const d=Math.abs(z-BLG[k].Z);if(d<bd){bd=d;best=k}}
 const o=best&&BLG_GEO[best]?BLG_GEO[best]():[0,0];
 return[o[0]+x,o[1]+z-(best?BLG[best].Z:0)];
}

const ATLAS={
 f:new Map(),
 active(){return !$('map').classList.contains('off')},
 /* dolmuş işi: haritada yalnız şehir durakları seçilir */
 yerler(){return this.dol?OZG.D:LM},
 /* il haritası sınırları: Vakfıkebir/Hıdırnebi'den Arsin'e, Karadeniz'den Zigana/Torul'a */
 sinir(){
  if(this.dol)return[mx0,mx1,mz0,mz1];
  return this._b??=(()=>{const a=P(41.12,39.34),b=P(40.54,39.88);return[a[0],b[0],a[1],b[1]]})();
 },
 konum(l){return l.m||geoPos(l.p[0],l.p[1])},
 open(){
  if(!this.ready)this.bind();
  $('bul').value='';this.selected=null;$('secim').hidden=true;
  $('mh').textContent=LM.filter(l=>seen.includes(l.id)).length+' / '+LM.length+' keşfedildi';
  if(this.dol)$('mh').textContent='Dolmuş durağını seç';
  $('pin').textContent=this.dol?'Bu durakta çalış':'İşaretle';
  $('git').textContent=this.dol?'Beni oraya bırak':'Git';
  this.list();this.center();if(this.dol)this.fit()
 },
 center(){
  const[px,pz]=geoPos(S.x,S.z);
  this.x=px;this.z=pz;
  this.k=this.dol?.58:S.z>15000?.055:.45;
  this.draw()
 },
 fit(){
  const[x0,x1,z0,z1]=this.sinir();
  this.x=(x0+x1)/2;this.z=(z0+z1)/2;this.k=0;this.draw()
 },
 label(d){return d>=1000?(d/1000).toFixed(1).replace('.',',')+' km':Math.round(d)+' m'},
 list(){
  const key=t=>t.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i');
  const s=key($('bul').value.trim()),a=$('list'),[px,pz]=geoPos(S.x,S.z);
  a.replaceChildren();
  const d=l=>{const q=this.konum(l);return Math.hypot(q[0]-px,q[1]-pz)};
  for(const l of this.yerler().filter(l=>key(l.n+' '+(l.s||'')).includes(s)).sort((u,v)=>d(u)-d(v))){
   const b=document.createElement('button'),n=document.createElement('b'),m=document.createElement('i');
   n.textContent=(seen.includes(l.id)?'✓ ':'')+l.n;
   m.textContent=(this.dol?(l.hat.length>1?l.hat.length+' hat · ':'Meydan hattı · '):'')+this.label(d(l));
   n.append(m);b.append(n);b.dataset.id=l.id;b.onclick=()=>this.select(l,true);a.append(b)
  }
  if(!a.children.length)a.textContent='Eşleşen yer bulunamadı.'
 },
 select(l,focus){
  this.selected=l;const[x,z]=this.konum(l);
  if(focus){this.x=x;this.z=z;this.k=Math.max(l.p[1]>15000?.085:.55,this.k)}
  $('hedef').textContent=l.n;$('secim').hidden=false;$('git').hidden=!l.id;
  for(const b of $('list').children)b.setAttribute('aria-pressed',b.dataset.id===l.id);
  this.draw()
 },
 zoom(f,u=0,v=0){
  const k=clamp(this.k*f,this.min,4);
  this.x+=u*(1/this.k-1/k);this.z+=v*(1/this.k-1/k);this.k=k;this.draw()
 },
 bind(){
  this.ready=true;const c=$('big'),F=this.f,pt=e=>{const r=c.getBoundingClientRect();return[e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2]};
  $('art').onclick=()=>this.zoom(1.65);$('az').onclick=()=>this.zoom(1/1.65);$('ben').onclick=()=>this.center();$('tum').onclick=()=>this.fit();$('bul').oninput=()=>this.list();
  $('git').onclick=()=>{if(this.dol&&this.selected)return OZG.secildi(this.selected,1);if(this.selected?.id)go(this.selected)};
  $('pin').onclick=()=>{const l=this.selected;if(this.dol)return OZG.secildi(l,0);GRV.isaret={n:l.n,p:[...l.p]};openMap(false);toast('Hedef işaretlendi',l.n)};
  c.onwheel=e=>{e.preventDefault();e.stopPropagation();this.zoom(Math.exp(-clamp(e.deltaY,-240,240)*.002),...pt(e))};
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);F.set(e.pointerId,pt(e));this.travel=F.size>1?99:0};
  const state=()=>{const[a,b=a]=F.values();return[(a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))]};
  c.onpointermove=e=>{if(!F.has(e.pointerId))return;const[a,b,d]=state();F.set(e.pointerId,pt(e));const[x,z,h]=state();this.travel+=Math.hypot(a-x,b-z);this.x+=(a-x)/this.k;this.z+=(b-z)/this.k;this.zoom(h/d,x,z)};
  c.onlostpointercapture=c.onpointercancel=e=>F.delete(e.pointerId);
  c.onpointerup=e=>{if(!F.delete(e.pointerId)||this.travel>6)return;const[u,v]=pt(e),x=this.x+u/this.k,z=this.z+v/this.k;
   let near=null,D=(this.dol?30:22)/this.k;for(const l of this.yerler()){const p=this.konum(l),d=Math.hypot(p[0]-x,p[1]-z);if(d<D){near=l;D=d}}
   if(near||!this.dol&&x>=mx0&&x<=mx1&&z>=mz0&&z<=mz1)this.select(near||{p:[x,z],n:'Özel hedef'})
  };
  new ResizeObserver(()=>{if(this.active())this.draw()}).observe(c)
 },
 /* tam Trabzon il haritası tabanı: Karadeniz kıyısı, Pontik dağ kabartması, vadiler, akarsular ve ana yollar */
 buildProv(){
  const[x0,x1,z0,z1]=this._b??=(()=>{const a=P(41.12,39.34),b=P(40.54,39.88);return[a[0],b[0],a[1],b[1]]})();
  const W=1100,H=Math.round(W*(z1-z0)/(x1-x0));
  const c=this.prov=document.createElement('canvas');c.width=W;c.height=H;
  const g=c.getContext('2d'),im=g.createImageData(W,H);
  const px=x=>(x-x0)/(x1-x0)*W,pz=z=>(z-z0)/(z1-z0)*H;
  /* gerçek Karadeniz kıyı çizgisi (Vakfıkebir → Yoroz Burnu → Mersin → Akçaabat → Söğütlü → Trabzon → Yomra → Arsin) */
  const kiyi=[[41.055,39.28],[41.064,39.34],[41.078,39.38],[41.104,39.423],[41.092,39.455],[41.066,39.488],[41.046,39.525],[41.033,39.555],[41.0245,39.572],[41.017,39.5975],[41.008,39.625],[41.002,39.655],[41.005,39.695],[41.010,39.725],[41.011,39.745],[41.003,39.768],[40.996,39.792],[40.986,39.812],[40.968,39.845],[40.960,39.865],[40.955,39.92]].map(([a,b])=>P(a,b));
  const coastZ=x=>{
   if(x<=kiyi[0][0])return kiyi[0][1];
   for(let i=1;i<kiyi.length;i++)if(x<=kiyi[i][0]){const a=kiyi[i-1],b=kiyi[i];return lerp(a[1],b[1],(x-a[0])/(b[0]-a[0]))}
   return kiyi[kiyi.length-1][1];
  };
  /* başlıca vadiler (kabartma haritasında vadi tabanlarını çizer) */
  const vadiler=[
   /* Değirmendere – Maçka – Sukenarı – Güzelce – Hamsiköy */
   [[41.003,39.756],[40.985,39.748],[40.945,39.728],[40.8965,39.673],[40.855,39.638],[40.8135,39.6115],[40.764,39.575],[40.7205,39.537],[40.687,39.468]].map(([a,b])=>P(a,b)),
   /* Altındere – Sümela Vadisi */
   [[40.8135,39.6115],[40.780,39.632],[40.742,39.648],[40.710,39.658],[40.6902,39.6583],[40.665,39.665]].map(([a,b])=>P(a,b)),
   /* Galyan Vadisi */
   [[40.8965,39.673],[40.870,39.708],[40.835,39.745],[40.790,39.780]].map(([a,b])=>P(a,b)),
   /* Söğütlü / Akçaabat vadisi */
   [[41.022,39.572],[40.995,39.545],[40.968,39.505],[40.9535,39.431],[40.9304,39.4096]].map(([a,b])=>P(a,b)),
   /* Sera Vadisi */
   [[41.006,39.615],[40.985,39.614],[40.955,39.608],[40.915,39.595]].map(([a,b])=>P(a,b))
  ];
  const segD=(x,z,L)=>{let m=1e9;for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1),d=Math.hypot(x-(a[0]+dx*t),z-(a[1]+dz*t));if(d<m)m=d}return m};
  const elev=(x,z,cz)=>{
   const d=Math.max(0,z-cz);
   let e=Math.min(1850,Math.pow(d*.052,1.15)*9.2)+(noise(x/5200,z/5200)-.5)*420+(noise(x/1900+7,z/1900+3)-.5)*170+(noise(x/780+19,z/780+11)-.5)*58;
   /* vadileri oy */
   for(let i=0;i<vadiler.length;i++){const vd=segD(x,z,vadiler[i]);if(vd<2800)e-=lerp(i<2?340:230,0,sm(0,i<2?2600:1800,vd))}
   return Math.max(2,e);
  };
  for(let j=0;j<H;j++){
   const z=z0+(j+.5)/H*(z1-z0);
   for(let i=0;i<W;i++){
    const x=x0+(i+.5)/W*(x1-x0),cz=coastZ(x),dist=z-cz,o=(j*W+i)*4;
    if(dist<0){
     const s=Math.exp(dist*.00065)*19;
     im.data[o]=22+s|0;im.data[o+1]=66+s*1.2|0;im.data[o+2]=96+s*1.3|0;im.data[o+3]=255;
    }else{
     const e0=elev(x,z,cz),ex=elev(x+180,z,coastZ(x+180)),ez=elev(x,z+180,cz);
     const sh=clamp(((e0-ex)+(e0-ez))*.095,-18,18);
     const alt=clamp(e0/1750,0,1),forst=sm(.05,.45,alt)*(1-sm(.72,1.0,alt)*.45);
     const r=lerp(52,38,forst)+alt*14+sh,gr=lerp(69,80,forst)+alt*9+sh,bl=lerp(77,67,forst)+alt*4+sh;
     im.data[o]=clamp(r,18,140)|0;im.data[o+1]=clamp(gr,32,165)|0;im.data[o+2]=clamp(bl,30,145)|0;im.data[o+3]=255;
    }
   }
  }
  g.putImageData(im,0,0);
  /* akarsular ve göller */
  const ciz=(pts,col,lw,dash)=>{
   g.save();g.beginPath();pts.forEach((p,i)=>i?g.lineTo(px(p[0]),pz(p[1])):g.moveTo(px(p[0]),pz(p[1])));
   g.strokeStyle=col;g.lineWidth=lw;g.lineCap=g.lineJoin='round';if(dash)g.setLineDash(dash);g.stroke();g.restore();
  };
  for(const v of vadiler)ciz(v,'rgba(78,162,196,.72)',2.1);
  /* Hıdırnebi, Balıklı ve Sera göletleri */
  for(const[la,lo,r]of[[40.988,39.615,3.5],[40.9618,39.4294,2.4],[40.9304,39.4096,2.1]]){
   const q=P(la,lo);g.beginPath();g.arc(px(q[0]),pz(q[1]),r,0,Math.PI*2);g.fillStyle='#3b8eb2';g.fill();
  }
  /* il geneli ana yollar: D010 Sahil Yolu, D885 Maçka-Zigana, Sümela, Hıdırnebi, Hamsiköy, Livera */
  const yol=(pts,lw,col,dash)=>{ciz(pts,'rgba(22,36,46,.85)',lw+2.4,dash);ciz(pts,col,lw,dash)};
  /* D010 Karadeniz Sahil Yolu */
  yol([[41.053,39.32],[41.076,39.38],[41.099,39.423],[41.064,39.488],[41.035,39.548],[41.0225,39.572],[41.0155,39.5975],[41.005,39.635],[41.001,39.675],[41.007,39.730],[40.996,39.790],[40.984,39.814],[40.962,39.858],[40.953,39.91]].map(([a,b])=>P(a,b)),3.2,'#f7c975');
  /* D885 Trabzon – Değirmendere – Esiroğlu – Maçka – Sukenarı – Güzelce – Başarköy */
  yol([[41.001,39.754],[40.9850,39.7480],[40.952,39.732],[40.922,39.708],[40.8965,39.6730],[40.858,39.640],[40.8135,39.6115],[40.7640,39.5750],[40.728,39.545],[40.7010,39.4743]].map(([a,b])=>P(a,b)),3.0,'#f7c975');
  /* Yeni Zigana Tüneli (14,5 km çift tüp, kesikli çizgi) */
  yol([[40.7010,39.4743],[40.644,39.444],[40.5870,39.4130]].map(([a,b])=>P(a,b)),2.8,'#ffd88a',[7,5]);
  /* Köstere – Torul devamı */
  yol([[40.5870,39.4130],[40.555,39.385]].map(([a,b])=>P(a,b)),2.6,'#f7c975');
  /* Maçka – Altındere – Sümela Manastırı yolu */
  yol([[40.8135,39.6115],[40.788,39.626],[40.752,39.644],[40.715,39.655],[40.6902,39.6583]].map(([a,b])=>P(a,b)),2.1,'#d5e2e8');
  /* Maçka – Livera (Yazlık) yolu */
  yol([[40.8135,39.6115],[40.805,39.621],[40.7963,39.6275]].map(([a,b])=>P(a,b)),1.6,'#b7c8d0');
  /* Güzelce köy yolu */
  yol([[40.735,39.552],[40.7205,39.5370]].map(([a,b])=>P(a,b)),1.6,'#b7c8d0');
  /* Başarköy – Hamsiköy – Eski Zigana yolu */
  yol([[40.7010,39.4743],[40.6870,39.4680],[40.665,39.445],[40.635,39.418],[40.5870,39.4130]].map(([a,b])=>P(a,b)),1.8,'#c6d5dc');
  /* Akçaabat – Hıdırnebi – Balıklı Yayla yolu */
  yol([[41.0218,39.5720],[41.005,39.540],[40.985,39.500],[40.968,39.462],[40.9535,39.4310],[40.9618,39.4294],[40.9680,39.4285]].map(([a,b])=>P(a,b)),2.0,'#d5e2e8');
  yol([[40.9535,39.4310],[40.942,39.420],[40.9304,39.4096]].map(([a,b])=>P(a,b)),1.7,'#b7c8d0');
  /* bölge ve deniz yazıları */
  g.textAlign='center';g.textBaseline='middle';
  const bolge=(t,la,lo,sz,col)=>{const q=P(la,lo);g.font=`700 ${sz}px system-ui`;g.fillStyle=col;g.fillText(t,px(q[0]),pz(q[1]))};
  bolge('K A R A D E N İ Z',41.072,39.675,15,'rgba(140,204,232,.46)');
  bolge('AKÇAABAT',41.000,39.540,11,'rgba(220,235,240,.34)');
  bolge('ORTAHİSAR · TRABZON',40.972,39.710,11,'rgba(220,235,240,.34)');
  bolge('YOMRA',40.940,39.845,10,'rgba(220,235,240,.32)');
  bolge('MAÇKA',40.828,39.615,12,'rgba(220,235,240,.36)');
  bolge('ALTINDERE VADİSİ',40.725,39.690,10,'rgba(210,235,220,.34)');
  bolge('ZİGANA DAĞLARI',40.655,39.535,11,'rgba(220,235,240,.34)');
  bolge('TORUL · GÜMÜŞHANE',40.562,39.470,10,'rgba(220,235,240,.34)');
 },
 draw(){
  const c=$('big'),w=c.clientWidth,h=c.clientHeight;if(!w||!h||!this.ready)return;
  const d=Math.min(2,devicePixelRatio);if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
  const[bx0,bx1,bz0,bz1]=this.sinir();
  this.min=Math.min(w/(bx1-bx0),h/(bz1-bz0))*.96;
  const k=this.k=clamp(this.k,this.min,4);
  this.x=clamp(this.x,bx0,bx1);this.z=clamp(this.z,bz0,bz1);
  const g=c.getContext('2d'),X=x=>w/2+(x-this.x)*k,Y=z=>h/2+(z-this.z)*k;
  g.setTransform(d,0,0,d,0,0);g.fillStyle='#163144';g.fillRect(0,0,w,h);
  if(!this.prov)this.buildProv();
  if(!this.tile){
   const t=this.tile=document.createElement('canvas');t.width=mw;t.height=mhh;
   const ctx=t.getContext('2d'),im=ctx.createImageData(mw,mhh);
   for(let j=0;j<mhh;j++)for(let i=0;i<mw;i++){
    const x=mx0+i/ms,z=mz0+j/ms,o=(j*mw+i)*4,v=inland(x,z),sea=v<0||golD(x,z)>0;
    const green=!sea&&isGreen(x,z),shade=sea?18*Math.exp(-Math.abs(v)*.006):clamp((hAt(x-25,z-25)-hAt(x+25,z+25))*.65,-17,17);
    im.data[o]=(sea?24:green?44:53)+shade;im.data[o+1]=(sea?76:green?85:68)+shade;im.data[o+2]=(sea?106:green?76:79)+shade;im.data[o+3]=255
   }
   ctx.putImageData(im,0,0);
   this.paths=['lane','walk','road','main','bridge'].map(type=>{
    const p=new Path2D();
    for(const r of[...RD,KNB.R,ALT.R,VYD.Rr,GNT.Rr])if((['lane','walk','main','bridge'].includes(r.t)?r.t:'road')===type)r.p.forEach(([x,z],i)=>i?p.lineTo(x,z):p.moveTo(x,z));
    return p
   })
  }
  /* 1. Tam il haritası tabanı */
  const[rx0,rx1,rz0,rz1]=this._b;
  g.drawImage(this.prov,X(rx0),Y(rz0),(rx1-rx0)*k,(rz1-rz0)*k);
  /* 2. Yüksek çözünürlüklü Trabzon merkez paftası ve gerçek sokak ağı */
  g.drawImage(this.tile,X(mx0),Y(mz0),mw/ms*k,mhh/ms*k);
  if(k>.045){
   g.save();g.translate(X(0),Y(0));g.scale(k,k);g.lineJoin=g.lineCap='round';
   for(const edge of[1,0])this.paths.forEach((p,i)=>{
    if(k<.11&&i<2)return;
    g.lineWidth=(Math.max([.9,1,1.4,2.1,2][i],[3,4,7,11,9][i]*k)+edge*1.7)/k;
    g.strokeStyle=edge?'#22333f':['#7c929f','#8cd5c8','#b7c8d0','#f7c975','#e8edf3'][i];g.stroke(p)
   });
   g.beginPath();g.moveTo(RW[0][0],RW[0][1]);g.lineTo(RW[1][0],RW[1][1]);g.strokeStyle='#96a6ae';g.lineWidth=28;g.stroke();g.restore();
  }
  const dot=(x,y,r,col)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=col;g.fill();g.strokeStyle='white';g.lineWidth=1.7;g.stroke()};
  const text=(s,x,y)=>{g.lineWidth=4;g.lineJoin='round';g.strokeStyle='#112335';g.strokeText(s,x,y);g.fillStyle='white';g.fillText(s,x,y)};
  const[px,pz]=geoPos(S.x,S.z);
  g.font='600 13px system-ui';const rects=[{x:X(px)-18,y:Y(pz),end:X(px)+18},{x:0,y:34,end:305}];
  {const v=DLM.a?.v||(this.dol?OZG.v:null);if(v&&DLM.a)DLM.ciz(g,(x,z)=>[X(x),Y(z)],4,6);if(v){const[vx,vz]=geoPos(v.x,v.z);dot(X(vx),Y(vz),10,'#ffd34a');g.fillStyle='#10233f';g.textAlign='center';g.fillText('D',X(vx),Y(vz)+5);g.textAlign='left'}}
  /* uzak ölçekte ilçe ve bölge merkezleri öncelikli çizilir */
  const MAJ=this._maj??=new Set(['meydan','ayasofya','boztepe','havalimani','liman','akcaabat','hidirnebi','balikli','degirmendere','esiroglu','macka','livera','sumela','guzelce','koyevi','hamsikoy','zigana','zigana_g']);
  const liste=this.yerler().slice().sort((a,b)=>(MAJ.has(b.id)?1:0)-(MAJ.has(a.id)?1:0));
  for(const l of[this.selected,...liste].filter(Boolean)){
   const p=this.konum(l),x=X(p[0]),y=Y(p[1]),sel=l===this.selected,maj=MAJ.has(l.id);
   if(x<-10||x>w+10||y<-10||y>h+10)continue;
   if(!sel&&!maj&&k<.07)continue;
   if(!sel&&rects.some(r=>x>r.x-10&&x<r.end&&Math.abs(y-r.y)<(maj?11:14)))continue;
   const end=x+14+g.measureText(l.n).width;
   const show=sel||(maj||k>.18)&&end<w&&!rects.some(r=>Math.abs(y-r.y)<20&&x<r.end&&r.x<end);
   dot(x,y,sel?(this.dol?12:9):this.dol?9:maj&&k<.14?6.5:5,sel?'#ff7739':this.dol?'#1d6fd0':seen.includes(l.id)?'#007970':'#cf426c');
   if(show)text(l.n,x+12,y+5);
   rects.push({x,y,end:show?end:x+8})
  }
  /* işaretlenmiş hedef */
  if(GRV.isaret&&!this.dol){const q=geoPos(GRV.isaret.p[0],GRV.isaret.p[1]);dot(X(q[0]),Y(q[1]),8,'#ffd34a')}
  /* oyuncu konumu (gerçek coğrafi koordinatta) */
  g.save();g.translate(X(px),Y(pz));g.rotate(S.h);dot(0,0,13,'#103459');g.fillStyle='#76ffdf';g.beginPath();g.moveTo(0,-10);g.lineTo(8,8);g.lineTo(0,4);g.lineTo(-8,8);g.fill();g.restore();
  const len=[20000,10000,5000,2000,1000,500,200,100,50,20,10].find(v=>v*k<115)||10;
  text('↑ K',w-38,32);text(this.label(len),18,h-16);g.fillStyle='#132639';g.fillRect(16,h-10,len*k,5);g.fillStyle='white';g.fillRect(16,h-9,len*k,2)
 }
};
addEventListener('keydown',e=>{if(!ATLAS.active())return;e.stopImmediatePropagation();if(e.code==='Escape'||e.code==='KeyM'&&e.target!==$('bul'))openMap(false)},true)
