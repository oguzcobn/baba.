'use strict';
/* ==== Uzun Sokak: Sultan Sokak – Hüseyin Kazazoğlu Sokak arası ====
   Yol ekseni ve parsel cepheleri: OpenStreetMap (ODbL) z19 izlerinden okunan noktalar.
   İki tarihî yapı: KTÜ Trabzon Tarihi Kent Mimari Yapı Kataloğu'ndaki anlatım ve görünüşe göre baştan modellendi (61.13.54.13 ve 61.13.36.14);
   sokağın genel hâli: Robot8A, Wikimedia Commons, 5 Mart 2020 (CC BY-SA 4.0). Ölçüler parsel eninden orantılandı; öbür binaların kat ve rengi temsilîdir. */
const UZG={
 yol:[[-346,-63],[-332.1,-59.5],[-315,-55.2],[-297.8,-51.2],[-289.7,-46.9],[-280.7,-42.6],[-264.5,-37.9],[-249.2,-32.9],[-233.9,-28.4],[-222.1,-24.1]],
 K:{a:[-321.3,-60.4],b:[-298.9,-55.5],y:-1},T:{a:[-247.6,-28],b:[-235.4,-24.1],y:1},
 // Meydan ucunda, hamamın önündeki üç tarihî dükkân (KTÜ kataloğu 61.13.54.16, .15, .14)
 Z:{a:[-87.9,-6.1],b:[-77,-6.1],y:-1},U:{a:[-76.9,-6.1],b:[-68.5,-6.1],y:-1},V:{a:[-68.4,-6.1],b:[-56.5,-6.1],y:-1},
 // cephe uçları (batı, doğu), yaka (-1 kuzey, 1 güney), derinlik, kat, renk, düz cephe camı, kiremit
 P:[[-346.6,-66.3,-334.6,-63.3,-1,14,5,'#efe6d2'],[-334.2,-63.3,-321.7,-60.5,-1,18,6,'#dfa78f'],
  [-294.3,-54.4,-289.2,-51.9,-1,9,3,'#e9e4d8',0,1],[-288.8,-51.9,-281.2,-47.4,-1,10,4,'#c9d2d4'],[-280.7,-47.1,-274.7,-45.3,-1,14,5,'#efe9dc'],[-274.3,-45.1,-260.4,-40.8,-1,16,7,'#d8c8a8'],[-260,-40.6,-251.4,-37.9,-1,12,5,'#b9c4c8',1],
  [-241.2,-32.7,-228.8,-28.9,-1,14,6,'#efede6'],[-228.4,-28.8,-223.4,-27.2,-1,10,3,'#d9b3a0',0,1],[-218.8,-25.6,-206,-21.9,-1,13,4,'#e9e1cf',0,1],[-205.6,-21.8,-200.9,-20.4,-1,9,2,'#9fb4c4',0,1],[-197.4,-18.6,-188,-16.1,-1,13,5,'#efede6'],
  [-332,-52.9,-317.7,-49.6,1,13,5,'#8fa7b8',1],[-317.3,-49.5,-309.3,-47.6,1,16,4,'#5a4a42',1],[-308.9,-47.5,-293.4,-44,1,15,6,'#e4dccb'],
  [-277.2,-35.8,-267.4,-33.3,1,10,3,'#f0e7d0',0,1],[-267,-33.2,-259,-31.3,1,14,5,'#cfc6b8'],[-258.7,-31.2,-254.1,-30,1,12,4,'#efede6'],
  [-96.3,-6.1,-88,-6.1,-1,7,4,'#a9a6a0'],[-54.8,-6.1,-40.6,-6.1,-1,14,7,'#eceae4'],[-131.2,3.5,-122.8,3.4,1,13,5,'#d8c8a8'],[-122.6,3.4,-111.8,3.1,1,13,6,'#efede6'],[-107.3,2.6,-95.7,2.6,1,8,4,'#c9d2d4'],[-95.6,2.7,-82.4,2.9,1,16,7,'#efe6d2'],[-82.3,2.9,-75.3,3,1,16,5,'#9fa9ae',1],[-68.1,3.1,-59.5,3.1,1,13,5,'#efede6'],[-59.4,3.1,-51.4,3.1,1,13,6,'#dfd3bd'],
  [-235,-24,-226.9,-21.4,1,12,5,'#efede6'],[-226.6,-21.3,-218.3,-18.9,1,11,6,'#b0703c',1],[-217.9,-18.8,-196.6,-12.5,1,18,7,'#d8c8a8']],
 // iki tarihî yapının oturduğu alana başka bina gelmesin
 yer(){for(const[k,W,D]of[['K',23,25],['T',12.7,14.6],['Z',10.9,9],['U',8.4,9],['V',11.9,9]]){const o=UZG.dik(k),w=[[0,0],[W,0],[W,-D],[0,-D]].map(([x,z])=>o.W(x-W/2,z));w.bb=[Math.min(...w.map(q=>q[0])),Math.min(...w.map(q=>q[1])),Math.max(...w.map(q=>q[0])),Math.max(...w.map(q=>q[1]))];SHQ.push(w)}},
 // cephe ortası; yerel +z sokağa bakar
 dik(k){const o=UZG[k],A=o.y<0?o.a:o.b,B=o.y<0?o.b:o.a,r=Math.atan2(B[1]-A[1],B[0]-A[0]),c=Math.cos(r),s=Math.sin(r),p=[(A[0]+B[0])/2,(A[1]+B[1])/2];return{r,c,s,p,W:(x,z)=>[p[0]+x*c-z*s,p[1]+x*s+z*c]}},
 yolKur(){const r=RD.find(r=>r.p.length>9&&[r.p[0],r.p.at(-1)].some(q=>Math.hypot(q[0]+346,q[1]+63)<2)&&[r.p[0],r.p.at(-1)].some(q=>Math.hypot(q[0]+222.1,q[1]+24.1)<2));if(!r)return console.warn('Uzun Sokak ara parçası bulunamadı');
  const Y=UZG.yol,p=[];for(let i=1;i<Y.length;i++){const a=Y[i-1],b=Y[i],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/7));for(let j=0;j<n;j++)p.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}p.push(Y.at(-1).slice());
  r.n=r.nm='Uzun Sokak';r.c=1;r.t='walk';r.w=6.5;r.p=p},
 parsel(){let n=0;for(const[x0,z0,x1,z1,k,d,fl,col,of,hip]of UZG.P){const l=Math.hypot(x1-x0,z1-z0),c=(x1-x0)/l,s=(z1-z0)/l,x=(x0+x1)/2-s*k*d/2,z=(z0+z1)/2+c*k*d/2;if(building(x,z,c,s,l,d,fl,-k,!!hip,{uz:1,col,of:!!of,hip:!!hip,yg:hAt((x0+x1)/2+s*k*4,(z0+z1)/2-c*k*4)+.3}))n++}UZG.n=n},
 kur(scene,lm2,YK,camI,cam_){UZG.kultur(scene,lm2,YK,camI,cam_);UZG.tevfik(scene,lm2,YK,camI);UZG.dukkan3(scene,lm2,YK,camI)},
 /* iki katlı, kiremit saçaklı dükkân dizisi: üstte basık kemerli pencereler, altta bugünkü vitrinler */
 dukkan3(scene,lm2,YK,camI){for(const[k,n,S,B,so,DM,AL]of[['Z',4,'#a89d8c','#8f8577',0,0,[['#b3262a',.42,0],['#6a4a30',.27,0],['#1f2022',.31,1]]],['U',4,'#bab9b5','#eceae4',1,1,[['#17181a',.5,0],['#5a2226',.5,2]]],['V',5,'#86b0c3','#eceae4',1,0,[['#7a2a2e',.5,2],['#4b4a47',.5,2]]]]){
  const o=UZG.dik(k),W=Math.hypot(UZG[k].b[0]-UZG[k].a[0],UZG[k].b[1]-UZG[k].a[1])-.06,D=9,h0=Math.max(hAt(...o.W(-W/2,1)),hAt(...o.W(W/2,1)))+.12,b=new Build(o.p[0],h0,o.p[1],o.r),g=new Build(o.p[0],h0,o.p[1],o.r),AH=k==='Z'?'#3a2a20':'#4a2620',DE='#1d1e20';
  b.box(W,7.7+3,D,S,0,-3,-D/2);b.box(W,.2,.22,B,0,3.95,.05).box(W,.28,.3,so?B:'#7d7266',0,7.42,.08);
  // üst kat pencereleri: çift grup aralığı, taş söve ve kilit taşı
  for(let i=0;i<n;i++){const x=k==='U'?[-W*.36,-W*.15,W*.15,W*.36][i]:-W/2+W*(i+.5)/n;if(so){b.arch(1.5,2.45,.14,B,x,4.55,.03);for(let j=0;j<6;j++)for(const u of[-1,1])if(j%2)b.box(.2,.36,.15,B,x+u*.78,4.6+j*.36,.03);b.box(.3,.42,.2,B,x,6.72,.05)}
   g.arch(.94,2.05,.1,'#26313a',x,4.7,.1);b.box(.07,2,.06,AH,x,4.7,.17).box(.94,.08,.06,AH,x,5.95,.17);for(const u of[-1,1])b.box(.09,1.75,.08,AH,x+u*.45,4.7,.16);b.box(so?1.65:1.2,.13,.3,so?B:'#8a7f70',x,4.45,.1);
   if(DM){for(let j=0;j<8;j++)b.box(.022,.62,.022,DE,x-.5+j*.143,4.62,.34);b.box(1.06,.04,.05,DE,x,5.24,.34).box(1.06,.04,.05,DE,x,4.64,.34)}}
  if(so)for(const u of[-1,1])for(let j=0;j<10;j++)b.box(j%2?.5:.36,.36,.12,B,u*(W/2-.24),4.1+j*.335,.03);
  // zemin kat: düz renk alınlık, vitrin, tente
  let x0=-W/2;for(const[c,f,t]of AL){const w=W*f,x=x0+w/2;x0+=w;/* yokuşta her dükkânın eşiği kendi önündeki kaldırıma iner */const hy=Math.min(0,Math.max(hAt(...o.W(x-w/2,1)),hAt(...o.W(x+w/2,1)))-h0+.1);b.box(w-.06,.85,.24,c,x,2.95,.08);for(const u of[-1,1])b.box(.2,2.95-hy+.6,.24,c,x+u*(w/2-.13),hy-.6,.08);g.box(w-.5,2.7-hy,.08,'#26313a',x,.22+hy,.03);b.box(w-.4,.82,.16,'#3a3b3d',x,hy-.6,.06);for(let j=1;j<Math.round(w/1.4);j++)b.box(.06,2.7-hy,.09,'#26282b',x-w/2+.2+j*(w-.4)/Math.round(w/1.4),.22+hy,.08);if(hy<-.5)b.box(w-.4,.1,.12,'#26282b',x,2.4,.08);
   if(t===2){b.add(new THREE.BoxGeometry(w-.1,.05,1.45).rotateX(.32),c,x,3.45,.85);for(let j=0;j<Math.floor(w/.3);j++)b.box(.27,.2,.02,j%2?c:'#d9d2c6',x-w/2+.2+j*.3,3.0,1.54)}}
  // alçak kiremit çatı, koyu ahşap saçak
  b.box(W,.12,1.1,'#4a3328',0,7.7,.3);b.add(new THREE.BoxGeometry(W,.12,5.3).rotateX(.24),'#7e4432',0,8.4,-1.75).add(new THREE.BoxGeometry(W,.12,5.1).rotateX(-.24),'#7e4432',0,8.4,-6.75);
  if(k!=='V')b.box(.6,1.3,.6,'#8f8b84',W*.3,8.3,-4);b.blk(W/2,D/2,0,-D/2,9);lm2(b,YK);lm2(g,camI)}},
 cati(b,w,d,y,h,c,z=0,x=0){const X=w/2,Z=d/2,m=Math.min(X,Z),rx=X-m,rz=Z-m,V=[],A=[-X,y,Z],B=[X,y,Z],C=[X,y,-Z],E=[-X,y,-Z],M=[-rx,y+h,rz],N=[rx,y+h,rz],O=[rx,y+h,-rz],P_=[-rx,y+h,-rz],p=(...a)=>V.push(...a.flat());p(A,B,N,A,N,M,B,C,O,B,O,N,C,E,P_,C,P_,O,E,A,M,E,M,P_,M,N,O,M,O,P_);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.computeVertexNormals();b.add(g,c,x,0,z)},
 /* İl Kültür ve Turizm Müdürlüğü (eski mahkeme binası, 1904): kesme taş, dört akslı, yivli yarım sütunlu */
 kultur(scene,lm2,YK,camI,cam_){const o=UZG.dik('K'),h0=Math.max(hAt(...o.W(-9,1)),hAt(...o.W(9,1)))+.1,mk=()=>new Build(o.p[0],h0,o.p[1],o.r),w_=mk(),t=mk(),b=mk(),g=mk(),gz=mk(),T1='#a3a09a',T2='#aaa79f',T3='#8d8a84',AH='#5b3024',DE='#1d1e20';
  const X=-3.75,W=15.2,D=24,x0=X-W/2,H=13.1;
  w_.box(W,H+3,D,T1,X,-3,-D/2).box(W+.16,3.6,D+.16,T3,X,-3,-D/2);
  // zemin kat: parmaklıklı büyük pencereler, aralarında üst camlı iki kapı
  ['p','k','p','p','k','p'].forEach((q,i)=>{const x=x0+W*(i+.5)/6;if(q==='p'){gz.box(1.75,2.85,.06,'#2c3a42',x,.75,.02);t.box(2.05,.16,.22,T2,x,.6,.06).box(2.05,.2,.16,T2,x,3.6,.05);for(const k of[-1,1])t.box(.15,2.9,.14,T2,x+k*.95,.72,.05);b.box(.09,2.85,.08,AH,x,.75,.06).box(1.75,.09,.08,AH,x,2.7,.06);for(let j=0;j<9;j++)b.box(.03,2.85,.03,DE,x-.8+j*.2,.75,.17);for(let j=0;j<4;j++)b.box(1.75,.035,.035,DE,x,1+j*.8,.17)}
   else{b.box(1.2,2.45,.08,'#33201a',x,.12,.03).box(.05,2.45,.06,'#120c0a',x,.12,.07);for(const k of[-1,1])b.box(.42,.8,.05,'#46291f',x+k*.29,.3,.07).box(.42,.95,.05,'#46291f',x+k*.29,1.35,.07);gz.box(1.2,.55,.06,'#2c3a42',x,2.85,.03);for(let j=0;j<4;j++)b.box(1.2,.04,.08,DE,x,2.92+j*.13,.07);t.box(1.62,.2,.2,T2,x,3.5,.06).box(1.5,.14,.6,T3,x,-.02,.3);for(const k of[-1,1])t.box(.2,3.5,.16,T2,x+k*.7,0,.05)}});
  // dükkân saçağı gibi derin kat silmesi ve üstündeki taş kuşak
  t.box(W+.3,.42,.22,T2,X,3.86,.08).box(W+.8,.16,.75,T2,X,4.28,.3).box(W+1,.12,.9,T2,X,4.44,.36).box(W+.3,.62,.14,T1,X,4.56,.06).box(W+.4,.12,.26,T2,X,5.18,.1);
  // yivli beş yarım sütun
  for(let i=0;i<5;i++){const x=x0+.42+(W-.84)*i/4;t.box(.86,.35,.24,T2,x,5.3,.08).box(.7,6.1,.13,T1,x,5.65,.05);for(let j=0;j<4;j++)t.box(.085,5.7,.07,T2,x-.24+j*.16,5.8,.13);t.box(.92,.14,.3,T2,x,11.75,.1).box(.8,.32,.24,T3,x,11.42,.09);for(const k of[-1,1])t.add(new THREE.CylinderGeometry(.11,.11,.26,8).rotateX(1.5708),T2,x+k*.36,11.64,.1)}
  const pen=(x,z,y,h,al,ry)=>{const c=ry?0:1,B=(q,w,hh,d,col,u,yy,v)=>q.box(c?w:d,hh,c?d:w,col,c?x+u:x+v,yy,c?z+v:z-u);B(g,1.12,h,.06,'#2c3a42',0,y,.02);B(b,.07,h*.68,.07,AH,0,y,.06);B(b,1.12,.09,.08,AH,0,y+h*.68,.06);for(const k of[-1,1]){B(b,.09,h,.08,AH,k*.52,y,.06);B(t,.17,h+.1,.14,T2,k*.68,y,.05)}B(b,1.12,.08,.08,AH,0,y+h-.08,.06);B(t,1.75,.15,.32,T2,0,y-.15,.12);B(t,1.55,.2,.16,T2,0,y+h,.05);
   if(al){for(const k of[-1,1]){B(t,.2,.75,.22,T2,k*.86,y+h-.55,.08);B(t,.26,.12,.28,T3,k*.86,y+h+.2,.1)}B(t,2.15,.14,.42,T2,0,y+h+.32,.16);const gg=new THREE.Shape([[-1.1,0],[1.1,0],[0,.62]].map(p=>new THREE.Vector2(...p))),e=new THREE.ExtrudeGeometry(gg,{depth:.2,bevelEnabled:false});if(ry)e.rotateY(ry);t.add(e,T1,x,y+h+.46,z);
     const L=Math.hypot(1.18,.66),a=Math.atan2(.66,1.18);for(const k of[-1,1]){const s=new THREE.BoxGeometry(L,.13,.42).rotateZ(-k*a).translate(k*.59,.36,.2);if(ry)s.rotateY(ry);t.add(s,T2,x,y+h+.5,z)}}
   else for(const k of[-1,1])B(t,.26,.5,.14,T2,k*.78,y+h-.3,.05)};
  for(let i=0;i<4;i++){const x=x0+.42+(W-.84)*(i+.5)/4;pen(x,0,5.95,2.15,1);pen(x,0,9.45,1.85,0)}
  for(let i=0;i<5;i++){const z=-2.6-i*4.55;if(i>2)pen(x0+W,z,1.2,2.1,0,Math.PI/2);pen(x0+W,z,5.95,2.15,i<2,Math.PI/2);pen(x0+W,z,9.45,1.85,0,Math.PI/2)}
  // geniş saçak: konsollar, profilli silmeler
  t.box(W+.2,.55,D+.2,T1,X,12,-D/2).box(W+.5,.16,D+.5,T2,X,12.55,-D/2);for(let i=0;i<=15;i++)t.box(.2,.42,.72,T2,x0+.15+(W-.3)*i/15,12.66,.36).box(.16,.24,.4,T3,x0+.15+(W-.3)*i/15,12.44,.24);for(let i=0;i<24;i++)t.box(.72,.42,.2,T2,x0+W+.36,12.66,-.4-i*1.01);
  t.box(W+1.7,.2,D+1.7,T2,X,13.06,-D/2).box(W+2,.16,D+2,T2,X,13.26,-D/2);
  UZG.cati(b,W+1.4,D+1.4,13.42,1.9,'#8d4a34',-D/2,X);b.box(3.5,1.7,3.2,T2,X,13.5,-2.9).gable(4.1,.85,3.7,'#8d4a34',X,15.2,-2.9);g.box(2.5,1,.06,'#2c3a42',X,13.95,-1.28);for(let j=0;j<4;j++)b.box(.09,1,.07,AH,X-1.2+j*.8,13.95,-1.25);
  for(const z of[-6,-14])b.box(.75,2.1,.75,'#b0674a',x0+W-1.1,13.5,z).box(.95,.14,.95,T2,x0+W-1.1,15.6,z);
  // doğudaki tek katlı teraslı kanat ve bahçe kapısı
  const w=7.2,wx=x0+W+w/2,wd=12.5;w_.box(w,4.5+3,wd,T3,wx,-3,-wd/2-.12);t.box(w+.2,.2,wd+.3,T2,wx,3.95,-wd/2).box(w+.1,.95,.3,'#c3bdb0',wx,4.35,-.12).box(w+.3,.14,.5,T2,wx,5.3,-.12);
  for(const k of[-1,1])gz.box(1.45,2.5,.06,'#2c3a42',wx+k*2.35,.95,-.1),t.box(1.75,.16,.24,T2,wx+k*2.35,.8,-.04).box(1.75,.2,.16,T2,wx+k*2.35,3.45,-.04),[...Array(8)].forEach((_,j)=>b.box(.03,2.5,.03,DE,wx+k*2.35-.66+j*.19,.95,.02));
  b.box(1.45,2.5,.08,'#191a1c',wx,.05,-.09);gz.box(1.2,.6,.06,'#2c3a42',wx,3.05,-.09);for(const k of[-1,1])t.box(.3,2.75,.26,T2,wx+k*.92,0,-.02).box(.4,.2,.34,T2,wx+k*.92,2.7,0);t.box(2.5,.18,.4,T2,wx,2.85,0).box(1.7,.12,.9,T3,wx,-.05,.35);
  for(let i=0;i<=36;i++)b.box(.03,.85,.03,DE,wx-w/2+w*i/36,5.44,-.12);b.box(w,.05,.06,DE,wx,6.28,-.12);
  t.blk(W/2+.1,D/2+.1,X,-D/2,H+3).blk(w/2,wd/2,wx,-wd/2,5.6);
  lm2(w_,MAT.kes);lm2(t,YK);lm2(b,YK);lm2(g,camI);lm2(gz,cam_);
  const q=o.W(wx,.05);kmYazi(scene,'İL KÜLTÜR VE TURİZM MÜDÜRLÜĞÜ',6.4,.42,q[0],h0+4.82,q[1],-o.r,'#5f5b54')},
 /* Tevfik Serdar Kültür ve Sanat Merkezi (1898): açık sarı sıva, beyaz payeler, kemerli kapı, ortada demir balkon, alınlıklı çatı katı */
 tevfik(scene,lm2,YK,camI){const o=UZG.dik('T'),h0=Math.max(hAt(...o.W(-5,1)),hAt(...o.W(5,1)))+.1,mk=()=>new Build(o.p[0],h0,o.p[1],o.r),b=mk(),g=mk(),S='#e6d59a',B='#efece2',GR='#d9d5c8',DE='#1f2022',W=12.6,D=14.4;
  b.box(W,12.2+3,D,S,0,-3,-D/2).box(3.9,12.2,.24,S,0,0,.06);
  const pen=(x,y,h,z=.02)=>{g.box(1.02,h,.06,'#33434d',x,y,z);b.box(.06,h,.07,'#6a5a4c',x,y,z+.03).box(1.02,.07,.07,'#6a5a4c',x,y+h*.66,z+.03);for(const k of[-1,1])b.box(.16,h+.1,.13,B,x+k*.59,y-.05,z+.03);b.box(1.5,.16,.26,B,x,y-.17,z+.09).box(1.42,.2,.18,B,x,y+h,z+.05).box(1.6,.09,.28,B,x,y+h+.2,z+.09)};
  for(const k of[-1,1])for(const u of[-.82,.82]){pen(k*4.1+u,5.6,2.05);pen(k*4.1+u,9.25,1.85)}for(const u of[-.75,.75])pen(u,5.75,2,.19);
  // payeler, kat silmeleri, saçak
  for(const x of[-W/2+.3,-2.15,2.15,W/2-.3])for(const[y,h]of[[4.75,3.4],[8.6,2.95]]){b.box(.52,h,.16,B,x,y,Math.abs(x)<3?.2:.04).box(.68,.2,.26,B,x,y+h-.2,Math.abs(x)<3?.2:.06).box(.64,.22,.22,B,x,y,Math.abs(x)<3?.2:.05);for(let j=0;j<3;j++)b.box(.07,h-.8,.05,GR,x-.13+j*.13,y+.4,Math.abs(x)<3?.3:.13)}
  b.box(W+.3,.24,.34,B,0,4.42,.1).box(W+.5,.12,.5,B,0,4.62,.16).box(W+.3,.2,.3,B,0,8.22,.1).box(W+.5,.1,.44,B,0,8.4,.14).box(W+.3,.36,D+.3,B,0,11.55,-D/2).box(W+.9,.16,D+.9,B,0,11.95,-D/2);for(let i=0;i<30;i++)b.box(.16,.16,.2,B,-W/2+.2+i*.42,11.79,.32);
  // yan sokağa bakan cephe
  for(let i=0;i<4;i++)for(const[y,h]of[[1.5,1.7],[5.6,2.05],[9.25,1.85]]){const z=-2-i*3.45,x=W/2;g.box(.06,h,1.02,'#33434d',x+.02,y,z);b.box(.07,h,.06,'#6a5a4c',x+.05,y,z).box(.07,.07,1.02,'#6a5a4c',x+.05,y+h*.66,z).box(.26,.16,1.5,B,x+.09,y-.17,z).box(.18,.2,1.42,B,x+.05,y+h,z);for(const k of[-1,1])b.box(.13,h+.1,.16,B,x+.05,y-.05,z+k*.59)}
  // orta balkon ve kemerli kapısı
  b.box(4.5,.2,1.25,B,0,8.42,.7);for(const k of[-1,1])b.box(.26,.5,.9,B,k*1.7,7.95,.55);b.arch(1.5,2.5,.2,B,0,8.75,.16);g.arch(1.16,2.3,.1,'#33434d',0,8.75,.24);b.box(.06,2.2,.05,'#6a5a4c',0,8.75,.31).box(1.16,.07,.05,'#6a5a4c',0,10.4,.31);
  for(let i=0;i<=26;i++)b.box(.025,.9,.025,DE,-2.15+i*4.3/26,8.62,1.28);for(const k of[-1,1])for(let i=0;i<6;i++)b.box(.025,.9,.025,DE,k*2.15,8.62,.2+i*.2);b.box(4.35,.05,.05,DE,0,9.5,1.28).box(.05,.05,1.15,DE,-2.15,9.5,.72).box(.05,.05,1.15,DE,2.15,9.5,.72);
  // ana kapı: kare ayaklar, at nalına yakın yuvarlak kemerli tepe penceresi
  b.box(3.7,4.4,.3,'#dcd8cb',0,0,.12).arch(1.95,3.95,.2,B,0,0,.24);g.arch(1.6,3.7,.1,'#2c3a42',0,0,.32);b.box(1.6,2.55,.14,'#33201a',0,0,.33).box(.05,2.5,.05,'#120c0a',0,0,.42).box(1.9,.16,.28,B,0,2.58,.32);for(const k of[-1,1]){b.box(.3,3.6,.22,B,k*1.45,0,.3).box(.44,.3,.34,B,k*1.45,3.6,.32).box(.44,.35,.32,B,k*1.45,0,.32);for(const[y,h]of[[.25,.7],[1.15,1.2]])b.box(.55,h,.05,'#4a2c21',k*.38,y,.42)}b.box(1.9,.14,.7,GR,0,-.04,.65);
  // iki yandaki dükkânlar
  for(const k of[-1,1]){g.box(3.7,3,.08,'#1f282d',k*4.12,.25,.02);b.box(4.1,.8,.3,'#26282b',k*4.12,3.45,.12).box(4,.25,.2,'#3a3c3f',k*4.12,0,.05);for(let j=0;j<4;j++)b.box(.07,3,.1,'#2a2c2f',k*4.12-1.85+j*1.233,.25,.06)}
  // kiremit kırma çatı ve üçgen alınlıklı çatı katı
  UZG.cati(b,W+1,D+1,12.11,1.9,'#a4553a',-D/2);b.box(4.6,2,4,S,0,12.1,-2.1).box(4.8,.14,.3,B,0,14.05,-.12).gable(5.2,1.05,4.6,B,0,14.15,-2.1);for(const u of[-.8,.8])pen(u,12.65,1.15,-.08);
  b.blk(W/2,D/2,0,-D/2,15);lm2(b,YK);lm2(g,camI);
  const q=o.W(0,.36);kmYazi(scene,'TEVFİK SERDAR KÜLTÜR VE SANAT MERKEZİ',3.3,.34,q[0],h0+4.22,q[1],-o.r,'#e2c27a','#17181a')}
};
UZG.yer();
