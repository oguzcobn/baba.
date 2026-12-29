'use strict';
/* ==== Tabakhane Sokak (TBS_): iki yandaki yapılar tek tek. Renk, kat, balkon, kaplama ve vitrin düzeni Panoramax dizisinden (Robot8A, 2020, CC BY-SA 4.0)
   okundu; cephe sınırları OpenStreetMap parsellerinden (ODbL). Arka cepheler ve kesin ölçüler temsilî, tabela adları geneldir. ==== */
const TBS_={
 /* yan (-1 batı, 1 doğu), z0 (kuzey), z1 (güney), derinlik, kat, seçenekler */
 L:[[-1,-56,-36.5,9,5,{c:'#a8a193',tip:'yiv',nw:7,ww:.75,wh:2.1,dk:'giysi',sac:'#a59c86',yz:['SİGORTA','GİYİM','MUHASEBE']}],
  [-1,-64.4,-56,9,4,{c:'#d9d2bf',tip:'kap',nw:3,ww:1.5,wh:1.6,dk:'cam',vk:'#d8d1c0',yz:['AVUKAT']}],
  [-1,-72.8,-64.4,9,4,{c:'#e4dccb',tip:'balkon',nw:3,ww:1.2,wh:1.5,bk:'#8a5f66',dk:'cam',vk:'#1d1e21',yz:['EV TEKSTİLİ']}],
  [-1,-83,-72.8,9,2,{c:'#b9b09c',tip:'duz',nw:4,ww:1.2,wh:1.3,dk:'cam',vk:'#a8842f',vk2:'#202226',sac:'#8b8a86',yz:['AYAKKABI','ÇEYİZ']}],
  [-1,-92.6,-83,10,4,{c:'#7b8b94',tip:'duz',nw:3,ww:1.7,wh:1.4,sv:'#eef0ee',bol:3,dk:'kepenk',vk:'#8a8d90',bant:'#a7a49b'}],
  [-1,-97.4,-92.6,10,4,{c:'#b9a98c',tip:'duz',nw:1,ww:2.4,wh:1.4,dk:'cam',vk:'#4a4038',sac:'#6b5a44',yz:['EMLAK']}],
  [-1,-111.2,-97.4,11,4,{c:'#c2938a',tip:'duz',nw:4,ww:1.5,wh:1.4,sv:'#d8d0c4',dk:'teras',vk:'#3c4247',les:1}],
  [1,-38.2,-34,7,1,{c:'#75594a',tip:'bufe',nw:0,dk:'giysi',sac:'#ad4a42'}],
  [1,-42.8,-38.2,9,3,{c:'#bfcdc0',tip:'duz',nw:2,ww:1,wh:1.4,sv:'#eef2ea',dk:'kepenk',vk:'#8f9a90',yz:['TERZİ']}],
  [1,-55,-42.8,11,5,{c:'#e2d8c0',tip:'tugla',nw:4,ww:1.25,wh:1.75,bk:'#85514b',dk:'cam',vk:'#5b5d5e',sac:'#77706c',yz:['AYAKKABI','GIDA']}],
  [1,-70,-55,11,5,{c:'#a3a9b1',tip:'kap',nw:6,ww:1.05,wh:1.6,sv:'#6d5b4e',dk:'tas',vk:'#8d908f',yz:['KİTAP','HEDİYELİK']}],
  [1,-78.2,-70,11,5,{c:'#d6cdb8',tip:'kap',nw:3,ww:1.05,wh:1.6,sv:'#6d5b4e',dk:'tas',vk:'#8d908f',yz:['ÇEYİZ']}],
  [1,-88.4,-78.2,11,5,{c:'#d3d0c6',tip:'suslu',nw:4,ww:1.1,wh:1.7,sv:'#efece3',dk:'tas',vk:'#77797a',ahsap:1,yz:['GİYİM']}],
  [1,-108.5,-89.2,12,6,{tip:'mavi'}]],
 plat(){const X=z=>lerp(-669,-662,clamp((z+101)/63,0,1));for(const s of[-1,1])for(let z=-113;z<-35;z+=13){const b=Math.min(-35,z+13.5),q=(a,o)=>[X(a)+s*o,a],c=[q(z,2.6),q(z,15),q(b,15),q(b,2.6)];if(s<0)c.reverse();c.bb=ALT.kb(c);SHQ.push(c)}},
 kur(sc){const r=RD.find(r=>/Tabakhane Sokak/.test(r.nm||r.n||''));if(!r)return;const ax=z=>SRN.ek(z,r.p)??-667,F=4.45;TBS_.say=0;
  const isim=[...new Set(TBS_.L.flatMap(l=>l[5].yz||[]))],RK=['#2c4a78','#84393a','#2a2e32','#3d5f4f','#5f4055'],at=cvs(1024,1024,g=>{g.fillStyle='#222';g.fillRect(0,0,1024,1024);isim.forEach((t,i)=>{const y=i*78;g.fillStyle=RK[i%5];g.fillRect(0,y,1024,78);g.fillStyle='#f4f1e8';g.font='800 50px Archivo,Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t,256,y+41);g.fillStyle='#f3efe4';g.fillRect(512,y,512,78);g.fillStyle=RK[(i+2)%5];g.fillText(t,768,y+41)})}),SM=SM_({map:at,roughness:.6}),sg=mb();
  const lv=(P,w,h,x,y,z,t,k)=>{const i=isim.indexOf(t),n=sg.p.length/3,v1=1-i*78/1024,v0=1-(i+1)*78/1024,u0=k?.5:0;for(const[a,b,u,v]of[[-w/2,0,0,v0],[w/2,0,1,v0],[w/2,h,1,v1],[-w/2,h,0,v1]]){const q=P(x+a,z);sg.p.push(q[0],y+b,q[1]);sg.n.push(P.n[0],0,P.n[1]);sg.c.push(1,1,1);sg.u.push(u0+u*.5,v)}sg.i.push(n,n+1,n+2,n,n+2,n+3)};
  for(const[s,z0,z1,D,n,o]of TBS_.L){const a=[ax(z0)+s*F,z0],b=[ax(z1)+s*F,z1],[A,B]=s<0?[b,a]:[a,b],W=Math.hypot(B[0]-A[0],B[1]-A[1]),c=(B[0]-A[0])/W,e=(B[1]-A[1])/W,ang=Math.atan2(e,c),cx=(A[0]+B[0])/2,cz=(A[1]+B[1])/2,P=(x,z)=>[cx+x*c-z*e,cz+x*e+z*c];P.n=[-e,c];
   const yer=x=>ground(...P(x,.35)),g0=Math.max(yer(-W/2+.3),yer(0),yer(W/2-.3)),ga=Math.min(yer(-W/2),yer(W/2),hAt(...P(-W/2,-D)),hAt(...P(W/2,-D)))-1.2,Y=g0+3.45,k=new Build(cx,0,cz,ang),kt=3.05,H=Y+(n-1)*kt;TBS_.say++;
   const wn=(x,y,w,h,sv='#e9e7e0',z=0,bol=2)=>{k.box(w+.22,h+.2,.1,sv,x,y-.1,z+.03).box(w,h,.14,h2(x*9+cz,y*3)>.7?'#53656f':'#28343c',x,y,z+.03);for(let i=1;i<bol;i++)k.box(.06,h,.18,sv,x-w/2+w*i/bol,y,z+.03);k.box(w,.05,.18,sv,x,y+h*.7,z+.03).box(w+.34,.08,.3,sv,x,y-.16,z+.08)};
   block(...P(0,-D/2),W/2,D/2,c,e,o.tip==='bufe'?g0+3:H+1);
   if(o.tip==='mavi'){/* kavisli mavi cam yapı: beyaz kat bantları, çıkma, altta kolonlu geri çekik dükkân */const Hh=Y+.6+(n-1)*3.1,R=5.5,pt=[];pt.push([-W/2,-D]);for(let i=0;i<=9;i++){const t=Math.PI-(i/9)*Math.PI/2;pt.push([-W/2+R+Math.cos(t)*R,1.25-R+Math.sin(t)*R])}pt.push([W/2,1.25]);
     k.box(W-1.5,Y+.6-ga,D-2.6,'#8f8a80',.4,ga,-D/2-1.1);for(const x of[-W/2+2.2,-W/2+7,0,W/2-6,W/2-.8])k.box(.55,Y+.6-ga,.55,'#a6a198',x,ga,-.35);for(let i=0;i<4;i++){const x=-W/2+3.4+i*(W-5)/3.6;k.box(3.7,2.5,.12,'#28343c',x,yer(x)+.15,-2.35).box(3.7,.1,.16,'#c9ccce',x,yer(x)+2.65,-2.35)}
     {const S_=new THREE.Shape(pt.map(p=>new THREE.Vector2(p[0],-p[1])).concat([new THREE.Vector2(W/2,D)]));k.add(new THREE.ExtrudeGeometry(S_,{depth:Hh-Y-.6,bevelEnabled:false}).rotateX(-Math.PI/2),'#5a6f82',0,Y+.6,0).add(new THREE.ExtrudeGeometry(S_,{depth:.3,bevelEnabled:false}).rotateX(-Math.PI/2),'#b3aea2',0,Y+.35,0)}
     const KC=['#4a6a8c','#33495f','#5a7f9f','#27343f','#9db3c0','#435f7c'];for(let i=1;i<pt.length;i++){const p=pt[i-1],q=pt[i],l=Math.hypot(q[0]-p[0],q[1]-p[1]),m=Math.max(1,Math.round(l/1.05)),t=Math.atan2(q[1]-p[1],q[0]-p[0]),nx=Math.sin(t),nz=-Math.cos(t),sg_=i===1?-1:1;for(let f=0;f<n-1;f++){const y=Y+.6+f*3.1;for(let j=0;j<m;j++){const u=(j+.5)/m,x=lerp(p[0],q[0],u),z=lerp(p[1],q[1],u);k.box(l/m-.05,2.3,.1,KC[h2(i*5+j,f*3+1)*6|0],x,y+.72,z,-0+t).box(.05,2.3,.16,'#aab4bb',lerp(p[0],q[0],j/m),y+.72,lerp(p[1],q[1],j/m),t)}k.box(l+.12,.74,.22,'#e8eaea',(p[0]+q[0])/2,y,(p[1]+q[1])/2,t)}k.box(l+.12,.8,.24,'#e8eaea',(p[0]+q[0])/2,Hh-.1,(p[1]+q[1])/2,t)}k.box(W-6,.2,D-1.5,'#77746d',2,Hh+.02,-D/2+.3).box(3,2.2,3,'#a39b8c',3,Hh,-D*.6);
     const m=k.done(sc);m.castShadow=m.receiveShadow=true;DET.push([m,cx,cz,900]);continue}
   if(o.tip==='bufe'){k.box(W,3.1+g0-ga,D,o.c,0,ga,-D/2).box(W+.4,.12,D+1.2,'#8d8a84',0,g0+3.05,-D/2+.4)}
   else{k.box(W,H-ga,D,o.c,0,ga,-D/2).box(W+.16,.45,D+.2,o.tip==='kap'?'#7e838a':'#cfc9bb',0,H,-D/2);if(o.tip!=='yiv')k.box(W+.5,.16,.7,'#c8c3b6',0,H-.05,.1);/* çatı: koyu örtü, parapet, merdiven evi, depo, çanak */k.box(W-.5,.06,D-.5,'#77746d',0,H+.42,-D/2).box(2.6,2.1,2.8,'#a39b8c',W*.2,H+.4,-D*.6).box(2.8,.14,3,'#6f6b63',W*.2,H+2.5,-D*.6).cyl(.55,.55,1.1,'#b9c0c4',-W*.25,H+.45,-D*.7,10).add(new THREE.CylinderGeometry(.42,.42,.06,12).rotateX(1.05),'#c2c5c6',-W*.38,H+1.3,-D*.3).box(.05,.9,.05,'#6c7073',-W*.38,H+.4,-D*.32);
    for(let f=0;f<n-1;f++){const y=Y+f*kt+.95;for(let i=0;i<Math.max(1,W/3.4|0);i++){const m=Math.max(1,W/3.4|0),x=-W/2+(i+.5)*W/m;k.box(1.4,1.5,.1,'#dcd8cd',x,y-.08,-D-.02).box(1.2,1.32,.14,'#303b42',x,y,-D-.02).box(.05,1.32,.18,'#dcd8cd',x,y,-D-.02)}if(z1===-36.5||z0<-107||z0===-55||o.tip==='yiv')for(const s_ of[-1,1])k.box(.1,1.4,1.2,'#dcd8cd',s_*(W/2+.02),y-.05,-D*.5).box(.14,1.25,1.05,'#303b42',s_*(W/2+.02),y+.02,-D*.5)}
    const gz=W/o.nw,cik=o.tip==='kap'||o.tip==='duz'&&n>2?.0:0;for(let f=0;f<n-1;f++){const y=Y+f*kt;
     if(o.tip==='kap')for(let j=0;j<5;j++)k.box(W+.02,.035,.05,'#4e535a',0,y+j*.61,.01);
     if(o.tip==='tugla'){k.box(W+.02,.75,.07,o.bk,0,y+.02,.01)}
     for(let i=0;i<o.nw;i++){const x=-W/2+(i+.5)*gz;
      if(o.tip==='yiv'){k.box(.55,kt,.42,'#b3ac9d',x-gz/2+.3,y,.14).box(o.ww+.5,kt,.1,'#8e887b',x+.2,y,.0).box(o.ww,o.wh,.14,'#232d34',x+.2,y+.55,.03).box(o.ww,.05,.18,'#4a5055',x+.2,y+1.9,.03);if(h2(i+3,f+z0)>.62)k.box(.75,.5,.28,'#cfd0cc',x+.2,y+.05,.2)}
      else if(o.tip==='balkon'||o.tip==='tugla'&&(i===0||i===o.nw-1)){wn(x,y+.12,o.ww+.35,2.05,'#efeee9');const w=gz*.92;k.box(w,.16,1.05,'#d8d3c6',x,y-.12,.5);if(o.tip==='balkon')k.box(w,.85,.09,o.bk,x,y+.04,1).box(.09,.85,.95,o.bk,x-w/2+.05,y+.04,.5).box(.09,.85,.95,o.bk,x+w/2-.05,y+.04,.5);else{for(const h of[.3,.6,.92])k.box(w,.045,.045,'#c6cacc',x,y+h,1);for(let q=0;q<5;q++)k.box(.045,.9,.045,'#c6cacc',x-w/2+w*q/4,y+.04,1)}}
      else wn(x,y+.95,o.ww,o.wh,o.sv,o.tip==='kap'?.03:0,o.bol||2);
      if(o.tip==='suslu')k.box(o.ww+.9,.18,.4,'#eae7dd',x,y+.95+o.wh+.14,.1).box(.24,kt,.2,'#e6e3d9',x-gz/2+.12,y,.04).box(o.ww+.5,.5,.45,'#dedbd1',x,y+.3,.12);
      if(o.tip==='duz'&&h2(i*3+z0,f)>.66)k.box(.72,.48,.28,'#cdceca',x+gz*.38,y+.3,.14)}}
    if(o.bant)k.box(W+.06,1.0,.3,o.bant,0,Y-1.0,.1);
    if(o.tip==='tugla')for(let i=0;i<=o.nw;i++)k.box(.38,H-Y,.16,'#ece4d0',clamp(-W/2+i*gz,-W/2+.19,W/2-.19),Y,.05)}
   /* zemin kat */const nb=Math.max(1,Math.round(W/(o.dk==='tas'?3.4:3))),bw=W/nb,top=o.tip==='bufe'?g0+2.95:Y-.05;for(let i=0;i<nb;i++){const x=-W/2+(i+.5)*bw,y=yer(x)+.1,vk=o.vk2&&i>=nb/2?o.vk2:o.vk||'#777',h=top-.75-y;
     k.box(.32,top-y+.3,.26,vk,x-bw/2+.16,y-.3,.08);if(i===nb-1)k.box(.32,top-y+.3,.26,vk,x+bw/2-.16,y-.3,.08);k.box(bw,.7,.24,vk,x,top-.7,.08);
     if(o.dk==='kepenk'&&i%3!==2){k.box(bw-.36,h,.12,'#a8a9a7',x,y,.02);for(let j=0;j<h/.16;j++)k.box(bw-.38,.035,.05,'#7d7f7e',x,y+j*.16,.09)}
     else if(o.dk==='giysi'){k.box(bw-.3,h,.1,'#17181a',x,y,.0);const K=['#a34642','#c9a648','#3c4c78','#d6d3cc','#26282c','#b0808f','#4d7560','#6a5876'];for(let r=0;r<3;r++)for(let j=0;j<6;j++){const X=x-bw/2+.45+j*(bw-.8)/5,q=h2(i*7+j,r*3+z0),w=.36;if(q>.9)continue;const yy=y+h-.75-r*.72;k.box(w,.5,.08,K[q*8|0],X,yy,.16+r*.09).box(w+.22,.17,.07,K[q*8|0],X,yy+.33,.16+r*.09)}k.box(bw*.8,.55,.75,'#dcdad3',x,y,.62);for(let j=0;j<7;j++)k.box(.13,.1,.3,K[h2(j,i+9)*8|0],x-bw*.36+j*bw*.12,y+.56,.6);if(o.tip!=='bufe')block(...P(x,.65),bw*.42,.42,c,e,y+.7)}
     else{k.box(bw-.34,h,.08,'#26323a',x,y,.0).box(bw-.34,.35,.16,o.dk==='tas'?'#8a8d8c':'#3a3b3c',x,y,.04);const K=['#e8dcc0','#c9a25a','#a34a3a','#d9d9d4','#5f7f93'];for(let j=0;j<5;j++)k.box(.28,.3+h2(j,i+z0)*.5,.06,K[h2(j+2,i-z0)*5|0],x-bw*.36+j*bw*.17,y+.38,.03);k.box(.07,h,.13,'#b9bcbe',x+bw*.18,y,.03).box(.07,h,.13,'#b9bcbe',x+bw*.42,y,.03).box(.04,.8,.2,'#d5d7d8',x+bw*.23,y+.8,.06)}
     if(o.yz&&(i%2===0||nb<3))lv(P,Math.min(bw-.3,2.9),.5,x,top-.6,.215,o.yz[(i>>1)%o.yz.length],i%4===2);
     if(o.sac)k.add(new THREE.BoxGeometry(bw-.05,.05,1.25).rotateX(.32),o.sac,x,top-.85,.72)}
   if(o.ahsap){k.box(W+.05,1.15,.36,'#7d6450',0,Y-1.15,.12);for(let j=0;j<7;j++)k.box(W+.06,.03,.4,'#5e3f22',0,Y-1.1+j*.165,.12);k.box(W+.1,.06,.44,'#a8694e',0,Y-1.2,.12)}
   if(o.les){/* camlı teras ve turkuaz korkuluk */const y=yer(0);for(let x=-W/2+.4;x<W/2;x+=1.5)k.box(.08,2.4,.08,'#4a4f53',x,y+.1,1.25);k.box(W-.6,.1,1.4,'#3b3f42',0,y+2.5,.6).box(W-.6,.7,.06,'#c9a89a',0,y+.1,1.25).box(W-.6,1.55,.03,'#7d8f97',0,y+.85,1.25);block(...P(0,.6),W/2-.3,.7,c,e,y+2.5)}
   if(o.dk==='tas')for(let i=0;i<nb;i++){const x=-W/2+(i+.5)*bw;k.box(bw-.5,1.9,.12,'#2e3b43',x,Y+.45,.05).box(.07,1.9,.2,'#d5d5cf',x+bw*.1,Y+.45,.05).box(bw-.3,.1,.24,'#6f7476',x,Y+2.4,.05)}
   /* yandan çıkan dik levhalar */if(o.yz&&n>2){const q=P(W*.32,.1),i=isim.indexOf(o.yz[0]),x=W*.32;k.box(.1,.75,1.15,RK[(i+1)%5],x,Y+.25,.75).box(.04,.04,1.3,'#777',x,Y+1.05,.7)}
   const m=k.done(sc);m.castShadow=m.receiveShadow=true;DET.push([m,cx,cz,900])}
  if(sg.i.length){const m=mesh(sg,SM);sc.add(m);DET.push([m,-667,-70,240])}
  /* sokağın üstüne asılı çan biçimli lambalar */{const b=new Build(-667,0,-70,0),L=new Build(-667,0,-70,0);for(let z=-106;z<-36;z+=11.5){const x=ax(z),y=ground(x,z)+5.7;b.add(new THREE.CylinderGeometry(.012,.012,F*2,5).rotateZ(Math.PI/2),'#26282a',x+667,y+.95,z+70).cyl(.05,.05,.35,'#3a3d40',x+667,y+.6,z+70,8).cyl(.17,.13,.3,'#8b9094',x+667,y+.32,z+70,14).add(new THREE.LatheGeometry([[.13,.34],[.2,.3],[.36,.12],[.43,0]].map(p=>new THREE.Vector2(...p)),18),'#a3a8ab',x+667,y,z+70);FLOOD.push([x,z,y])}const m=b.done(sc);m.material=SM_({vertexColors:true,roughness:.4,metalness:.5,side:2});m.castShadow=true;DET.push([m,-667,-70,260])}
 }};
