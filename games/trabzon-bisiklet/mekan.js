'use strict';
/* ==== Girilebilen ve kullanılabilen mekânlar: Arkadaş Çay Evi'nin içi, Faroz rıhtımı, Ganita / Boztepe / Meydan bankları ====
   Çay evinin yeri ve dış cephesi sokak.js'te; içi, eşyası ve düzeni temsilîdir. Yerel eksen: +z sokak, -z dip duvar. */
const MEK={sand:[],bar:[],G:new THREE.Group(),tv:{ac:1,t:0},ENV:{simit:0,balik:0,cay:0}};
const mkIsik=(o,k=.34)=>{const m=SM_(o);m.onBeforeCompile=h=>{h.fragmentShader=h.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.90,.76)*${k.toFixed(3)};`)};m.customProgramCacheKey=()=>'mkI'+k;return m};
/* yerel yön (dx,dz) → oyuncu başlığı h */
const mkH=(T,dx,dz)=>{const c=Math.cos(T.r),s=Math.sin(T.r);return Math.atan2(dx*c-dz*s,-(dx*s+dz*c))};
const mkP=(T,x,y,z)=>{const q=T.w(x,z);return[q[0],T.y+y,q[1]]};
/* duran düz geometriyi kur, malzemesini ver */
const mkBit=(b,sc,m)=>{const o=b.done(sc);o.material=m;return o};
function mkBank(b,x,z,a,w=1.55){const c=Math.cos(a),s=Math.sin(a),q=(u,v)=>[x+u*c+v*s,z-u*s+v*c],B=(W,H,D,k,u,y,v)=>{const p=q(u,v);b.box(W,H,D,k,p[0],y,p[1],a)};for(let i=0;i<4;i++)B(w,.035,.095,i%2?'#8a5a34':'#7d4f2c',0,.43,-.17+i*.115);for(let i=0;i<3;i++)B(w,.095,.03,i%2?'#8a5a34':'#7d4f2c',0,.56+i*.125,.245);for(const u of[-w/2+.12,w/2-.12]){B(.05,.43,.05,'#2c2f31',u,0,-.17);B(.05,.9,.05,'#2c2f31',u,0,.215);B(.05,.045,.44,'#2c2f31',u,.39,.02)}}
/* boş yer: engelsiz, yoldan uzak, düz */
function mkBos(x,z,o={}){for(let k=0;k<260;k++){const a=k*2.399,d=k*(o.ad||.09),X=x+Math.cos(a)*d,Z=z+Math.sin(a)*d,y=ground(X,Z);if(hit(X,Z,o.r||.5,y+.6)||!OYN.gecer(X,Z)||nearRoad(X,Z,2).d<0)continue;if(o.yol&&roadGap(X,Z).d<o.yol)continue;let e=0;for(const[u,v]of[[.8,0],[-.8,0],[0,.8],[0,-.8]])e=Math.max(e,Math.abs(ground(X+u,Z+v)-y));if(e>(o.eg||.16))continue;if((MEK.dl||[]).some(q=>Math.hypot(q[0]-X,q[1]-Z)<(o.ar||1)))continue;(MEK.dl??=[]).push([X,Z]);return[X,Z,y]}return[x,z,ground(x,z)]}

function mekanKur(sc){sc.add(MEK.G);cayEviKur(sc);farozKur(sc);bankKur(sc);UMT.kur(sc);
 // ince belli bardak: çay dolu gövde ve cam ağız
 {const P=[[0,0],[.019,0],[.0245,.006],[.0245,.018],[.0185,.034],[.0195,.046],[.0245,.060],[.0265,.070],[.0262,.0702],[.0268,.086],[.0255,.086],[.0245,.0705],[0,.0705]].map(p=>new THREE.Vector2(...p)),g=new THREE.LatheGeometry(P,14),n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++){const y=g.attributes.position.getY(i),q=y>.0703?[.72,.74,.72]:[.36,.055,.012];c.set(q,i*3)}g.setAttribute('color',new THREE.BufferAttribute(c,3));const m=MEK.bm=new THREE.InstancedMesh(g,mkIsik({vertexColors:true,roughness:.12,envMapIntensity:1.3,side:2},.25),40);m.frustumCulled=false;m.count=0;sc.add(m)}
 // tabağıyla masada duran bardaklar için yer
 MEK.tab=new THREE.InstancedMesh(new THREE.CylinderGeometry(.052,.036,.010,16),mkIsik({color:'#d6d2c8',roughness:.4},.06),40);MEK.tab.frustumCulled=false;MEK.tab.count=0;sc.add(MEK.tab)}
/* bardak kaydı: p dünya yeri, eg eğim, h yön, tb tabak göster */
const mkBardak=o=>{MEK.bar.push(o);return o},mkBarSil=o=>{const i=MEK.bar.indexOf(o);if(i>=0)MEK.bar.splice(i,1)};

/* ---------------- Arkadaş Çay Evi'nin içi ---------------- */
const CAY={T:null,mas:[[-1.5,-2.2],[1.7,-2.2],[-1.5,-5.4],[1.7,-5.4]],MY:.74,sip:null};
function cayEviKur(sc){const T=CAY.T=MKN.T;if(!T)return;const N=Math.PI,Y=.05,n=()=>new Build(T.w(0,0)[0],T.y,T.w(0,0)[1],T.r),b=n(),k=n(),W=T.W-.32,D=T.D-.3,zc=-T.D/2;
 // zemin: karo; tavan; duvarların alt yarısı lambri, üstü krem
 const rep=(t,x,y)=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(x,y);t.anisotropy=8;return t},tK=rep(cvs(256,256,g=>{for(let i=0;i<4;i++)for(let j=0;j<4;j++){const v=h2(i*3+1,j*5+2)*10;g.fillStyle=(i+j)%2?`rgb(${176+v},${158+v},${132+v})`:`rgb(${132+v},${96+v},${72+v})`;g.fillRect(i*64,j*64,64,64);g.strokeStyle='rgba(70,58,48,.55)';g.lineWidth=2;g.strokeRect(i*64+1,j*64+1,62,62)}for(let i=0;i<600;i++){g.fillStyle=`rgba(${h2(i,3)<.5?'255,250,240':'50,40,30'},.05)`;g.fillRect(h2(i,1)*256,h2(i,2)*256,3,2)}}),W/1.6,D/1.6);
 const duz=(w,h,m,x,y,z,rx_,ry)=>{const q=T.w(x,z),o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);o.rotation.order='YXZ';o.position.set(q[0],T.y+y,q[1]);o.rotation.set(rx_,ry-T.r,0);o.receiveShadow=true;MEK.G.add(o);return o};
 duz(W,D,mkIsik({map:tK,roughness:.42},.24),0,Y+.004,zc,-N/2,0);duz(W,D,mkIsik({color:'#efeadd'},.40),0,3.26,zc,N/2,0);
 const xD=W/2+.004;
 for(let i=0;i<D/.13;i++){const z=-.2-i*.13;for(const s of[-1,1])b.box(.03,1.08,.122,h2(i,s)<.5?'#7a4e2e':'#835534',s*(xD-.01),Y,z)}for(let i=0;i<W/.13;i++)b.box(.122,1.08,.03,h2(i,7)<.5?'#7a4e2e':'#835534',-W/2+.06+i*.13,Y,-T.D+.17);
 b.box(.05,.06,D,'#5d3a21',xD-.02,1.12,zc).box(.05,.06,D,'#5d3a21',-xD+.02,1.12,zc).box(W,.06,.05,'#5d3a21',0,1.12,-T.D+.18);
 b.box(.02,2.1,D,'#e7dcc0',xD-.0,1.16,zc).box(.02,2.1,D,'#e7dcc0',-xD+.0,1.16,zc).box(W,2.1,.02,'#e3d7b9',0,1.16,-T.D+.165);
 // ön duvarın iç yüzü
 b.box(.42,3.2,.02,'#e7dcc0',-5.04,Y,-.16).box(1.02,3.2,.02,'#e7dcc0',-3.33,Y,-.16).box(.42,3.2,.02,'#e7dcc0',5.04,Y,-.16).box(9,.5,.02,'#e7dcc0',.3,2.76,-.16).box(7.6,.5,.06,'#7a4e2e',1,Y,-.10).box(7.7,.05,.22,'#5d3a21',1,.53,-.14);
 // masalar ve sandalyeler
 const san=(x,z,a)=>{const c=Math.cos(a),s=Math.sin(a),B=(w,h,d,kl,u,y,v)=>b.box(w,h,d,kl,x+u*c+v*s,Y+y,z-u*s+v*c,a);B(.40,.035,.39,'#8c5b33',0,.435,0);for(const u of[-.17,.17]){B(.036,.435,.036,'#5f3d22',u,0,-.165);B(.036,.90,.036,'#5f3d22',u,0,.175)}B(.36,.07,.022,'#8c5b33',0,.80,.178);B(.36,.05,.02,'#8c5b33',0,.66,.178);B(.34,.022,.022,'#5f3d22',0,.20,-.165);B(.022,.022,.33,'#5f3d22',-.17,.24,0);B(.022,.022,.33,'#5f3d22',.17,.24,0)};
 CAY.mas.forEach(([x,z],m)=>{b.box(.82,.03,.82,'#6b4226',x,Y+.705,z).box(.74,.006,.74,m===3?'#7a4a2a':'#1f6a48',x,Y+.735,z).box(.10,.70,.10,'#4a2e1a',x,Y,z).box(.56,.05,.10,'#4a2e1a',x,Y,z).box(.10,.05,.56,'#4a2e1a',x,Y,z);b.blk(.36,.36,x,z,.80);
  [[1,0],[0,-1],[-1,0],[0,1]].forEach(([u,v],i)=>{const X=x+u*1.06,Z=z+v*1.06,a=Math.atan2(u,v);san(X,Z,a);b.blk(.19,.19,X,Z,.95);const q=T.w(X,Z),mp=mkP(T,x+u*.27+v*.10,Y+.742,z+v*.27-u*.10),e={id:`say${m}${i}`,m,i,x:q[0],z:q[1],y:T.y+Y,h:mkH(T,-u,-v),masa:mp};MEK.sand.push(e);
   ETK.ekle({id:'sandalye'+m+i,tur:'sandalye',ad:'Sandalye',p:[q[0],T.y+.5,q[1]],yo:.45,m:1.35,pay:.5,on:-.12,kosul:()=>!NPC.dolu(q[0],q[1],.4),ey:[{ad:'Otur',yap:()=>OYN.otur(e)}]})})});
 // ocak: tezgâh, semaver, raflar, bardaklar
 b.box(5.0,1.02,.62,'#6b4226',2.1,Y,-8.55).box(5.12,.05,.74,'#d8d3c6',2.1,Y+1.02,-8.55).box(5.0,.9,.03,'#7d5030',2.1,Y+.06,-8.22);for(let i=0;i<9;i++)b.box(.03,.9,.04,'#573620',-.36+i*.615,Y+.06,-8.205);b.blk(2.5,.34,2.1,-8.55,1.1);
 b.box(4.6,.9,.5,'#8d9094',2.3,Y,-10.45).box(4.7,.04,.56,'#c3c6c8',2.3,Y+.9,-10.45);b.blk(2.3,.27,2.3,-10.5,1);
 {const S_='#c7a65a',M='#d7dadb';for(const x of[1.5,2.15]){k.cyl(.17,.17,.05,M,x,Y+.94,-10.45,16).cyl(.15,.17,.34,M,x,Y+.99,-10.45,18).cyl(.17,.12,.07,M,x,Y+1.33,-10.45,18).cyl(.085,.11,.13,'#b9bcbe',x,Y+1.40,-10.45,14).cyl(.03,.02,.05,'#222',x,Y+1.53,-10.45,8).box(.03,.03,.10,S_,x,Y+1.08,-10.24);k.add(new THREE.TorusGeometry(.05,.01,6,12),'#222',x+.14,Y+1.47,-10.45)}k.cyl(.12,.12,.2,'#b03a2a',3.0,Y+.94,-10.45,14).box(.5,.10,.36,M,3.9,Y+.94,-10.45)}
 for(const y of[1.55,1.95]){b.box(3.9,.03,.24,'#7a4e2e',2.5,Y+y,-10.72);for(let i=0;i<20;i++)k.cyl(.018,.024,.07,i%5?'#e7ecec':'#c9d3d3',.75+i*.185,Y+y+.03,-10.68+(i%2)*.06,8)}
 for(let i=0;i<7;i++)k.cyl(.05,.05,.13,['#b5452c','#d2a03a','#7a3b1f','#3f7a57','#c9682c','#8d2a35','#e0d6bd'][i],.9+i*.17,Y+2.40-.05,-10.72,10);b.box(1.5,.03,.24,'#7a4e2e',1.4,Y+2.32,-10.72);
 // tavla
 {const[x,z]=CAY.mas[3],t=cvs(256,220,g=>{g.fillStyle='#8a5a30';g.fillRect(0,0,256,220);g.fillStyle='#d9b37c';g.fillRect(8,8,114,204);g.fillRect(134,8,114,204);for(let q=0;q<2;q++)for(let i=0;i<6;i++)for(const u of[0,1]){g.fillStyle=(i+u)%2?'#6e2a1e':'#2f2219';const X=(q?134:8)+i*19;g.beginPath();g.moveTo(X,u?212:8);g.lineTo(X+19,u?212:8);g.lineTo(X+9.5,u?124:96);g.fill()}}),q=T.w(x,z),o=new THREE.Mesh(new THREE.BoxGeometry(.46,.035,.40),[0,0,1,0,0,0].map(v=>v?mkIsik({map:t,roughness:.6},.08):mkIsik({color:'#5d3a21'},.2)));o.position.set(q[0],T.y+Y+.757,q[1]);o.rotation.y=-T.r+N/2;MEK.G.add(o);CAY.pul=[];for(let i=0;i<22;i++){const s=i%2?1:-1,u=-.17+(i*7%11)*.034;k.cyl(.0135,.0135,.008,s>0?'#f0e6d2':'#2a1c14',x+s*(.17-(i%3)*.028),Y+.775,z+u,12)}for(const s of[-1,1])k.box(.014,.014,.014,'#fff',x+.02*s,Y+.775,z+.03*s,.6*s)}
 // çerçeveler (deniz, yayla, taka), ayna, saat, takvim, askılık, soba
 const res=(f)=>mkIsik({map:cvs(256,180,f),roughness:.6},.34),cer=(m,w,h,x,y,z,ry)=>{duz(w,h,m,x,y,z,0,ry);const c=Math.cos(ry),s=Math.sin(ry);for(const e of[-1,1]){b.box(ry?.03:w+.08,.04,ry?w+.08:.03,'#4a2e1a',x+s*.0,y+e*(h/2+.02)-.02,z);b.box(ry?.03:.04,h+.08,ry?.04:.03,'#4a2e1a',x+c*e*(w/2+.02),y-h/2-.04,z+s*e*(w/2+.02))}};
 cer(res(g=>{const q=g.createLinearGradient(0,0,0,180);q.addColorStop(0,'#e8b27a');q.addColorStop(.45,'#f3dcb0');q.addColorStop(.46,'#4f7f94');q.addColorStop(1,'#23485a');g.fillStyle=q;g.fillRect(0,0,256,180);g.fillStyle='#7a2d22';g.beginPath();g.moveTo(80,118);g.quadraticCurveTo(130,150,190,108);g.lineTo(178,132);g.lineTo(96,134);g.fill();g.fillStyle='#efe8d6';g.fillRect(118,98,26,20);g.strokeStyle='#3a2a1a';g.beginPath();g.moveTo(150,118);g.lineTo(150,70);g.stroke();for(let i=0;i<40;i++){g.fillStyle='rgba(255,240,210,.25)';g.fillRect(h2(i,1)*256,90+h2(i,2)*88,14,1.5)}}),1.0,.7,-xD+.03,1.95,-2.6,N/2);
 cer(res(g=>{g.fillStyle='#b9d2de';g.fillRect(0,0,256,180);for(let l=0;l<4;l++){g.fillStyle=['#7f9aa0','#5f8a63','#477a45','#5d9a4a'][l];g.beginPath();g.moveTo(0,180);for(let x=0;x<=256;x+=8)g.lineTo(x,60+l*28+Math.sin(x*.02*(l+1)+l*2)*16+h2(x,l)*5);g.lineTo(256,180);g.fill()}for(const[x,y]of[[60,140],[95,146],[180,138]]){g.fillStyle='#6b4326';g.fillRect(x,y,20,12);g.fillStyle='#8f3a2a';g.beginPath();g.moveTo(x-3,y);g.lineTo(x+10,y-9);g.lineTo(x+23,y);g.fill()}}),1.0,.7,-xD+.03,1.95,-5.2,N/2);
 cer(res(g=>{g.fillStyle='#efe9d8';g.fillRect(0,0,256,180);g.fillStyle='#7a1632';g.fillRect(0,0,256,40);g.fillStyle='#fff';g.font='700 24px Arial';g.textAlign='center';g.fillText('TAKVİM',128,29);g.fillStyle='#333';g.font='15px Arial';for(let i=0;i<31;i++)g.fillText(i+1,30+i%7*33,66+(i/7|0)*24)}),.46,.42,xD-.03,1.75,-7.3,-N/2);
 {const q=res(g=>{g.fillStyle='#f6f2e6';g.fillRect(0,0,256,180)}),m=cvs(128,128,()=>{});CAY.sk=m;m.din=1;q.map=m;const o=new THREE.Mesh(new THREE.CircleGeometry(.17,28),q),p=T.w(xD-.035,-4.0);o.position.set(p[0],T.y+2.35,p[1]);o.rotation.y=-T.r-N/2;MEK.G.add(o);b.add(new THREE.TorusGeometry(.175,.018,6,26).rotateY(N/2),'#5d3a21',xD-.03,2.35,-4.0)}
 b.box(1.6,.06,.04,'#5d3a21',-3.6,1.75,-T.D+.2);for(let i=0;i<5;i++)b.box(.02,.07,.09,'#b08a3a',-4.2+i*.3,1.70,-T.D+.24);b.box(.36,.75,.12,'#27303a',-3.9,1.0,-T.D+.28).box(.36,.7,.11,'#5a4632',-3.3,1.05,-T.D+.27);
 {const x=4.55,z=-4.0;k.cyl(.24,.27,.08,'#2b2d2f',x,Y,z,14).cyl(.23,.23,.72,'#35383a',x,Y+.08,z,18).cyl(.25,.20,.05,'#2b2d2f',x,Y+.80,z,18).cyl(.055,.055,2.4,'#6d7072',x,Y+.85,z,10).box(.02,.18,.16,'#8f4a2a',x-.235,Y+.35,z);k.cyl(.10,.12,.16,'#c9ccce',x,Y+.85,z,14).blk(.27,.27,x,z,1)}
 // duvar kanepesi (pencere altı)
 b.box(3.6,.42,.46,'#5d2630',1.2,Y,-.42).box(3.6,.06,.48,'#7a3440',1.2,Y+.40,-.42);b.blk(1.8,.24,1.2,-.42,.52);
 // televizyon
 {const x=-2.9,y=2.05,z=-T.D+.30;b.box(1.36,.82,.07,'#17191b',x,y-.03,z).box(.3,.3,.14,'#333',x,y+.2,z-.08);const c=MEK.tv.c=document.createElement('canvas');c.width=320;c.height=180;const t=MEK.tv.x=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;MEK.tv.m=duz(1.28,.72,new THREE.MeshBasicMaterial({map:t,toneMapped:false}),x,y+.38,z+.04,0,0);const p=mkP(T,x,y+.3,z+.1);
  ETK.ekle({id:'tv',tur:'televizyon',ad:'Televizyon',p:p,yo:1.9,yf:1.2,m:2.6,on:-.2,pay:.6,ey:[{ad:'Televizyonu kapat',kosul:()=>MEK.tv.ac,yap:()=>{MEK.tv.ac=0;NPC.olay('tv',p)}},{ad:'Televizyonu aç',kosul:()=>!MEK.tv.ac,yap:()=>{MEK.tv.ac=1}}]})}
 // menü tahtası (fiyatsız) ve tavan lambaları
 T.yazi('ÇAY · ORALET · TÜRK KAHVESİ · TOST',3.4,.26,2.3,2.72,-T.D+.19,0,'#f7ecd0','#5d2630');
 {const l=mkIsik({color:'#fff7e2'},1.6);for(const[x,z]of[[-1.5,-2.4],[1.7,-2.4],[-1.5,-5.6],[1.7,-5.6],[2.2,-9.4]]){const q=T.w(x,z),o=new THREE.Mesh(new THREE.BoxGeometry(1.15,.05,.16),l);o.position.set(q[0],T.y+3.21,q[1]);o.rotation.y=-T.r;MEK.G.add(o)}}
 mkBit(b,MEK.G,mkIsik({vertexColors:true,roughness:.72},.27));mkBit(k,MEK.G,mkIsik({vertexColors:true,roughness:.35,metalness:.25},.27));
 // camlar: içi dışarıdan, dışı içeriden görünür
 {const g=new THREE.MeshStandardMaterial({color:'#9fb4ba',transparent:true,opacity:.16,roughness:.04,metalness:0,envMapIntensity:1.6,depthWrite:false,side:2});for(let i=0;i<5;i++){const q=T.w(-2.04+i*1.52,.02),o=new THREE.Mesh(new THREE.PlaneGeometry(1.45,2.2),g);o.position.set(q[0],T.y+1.62,q[1]);o.rotation.y=-T.r;o.renderOrder=3;MEK.G.add(o)}}
 // kapı kanadı: menteşe solda, içeri açılır
 {const pv=new THREE.Group(),q=T.w(-4.82,-.05),d=new Build(0,0,0);pv.position.set(q[0],T.y+Y,q[1]);d.box(.94,2.28,.05,'#1f4e9e',.47,.02,0).box(.62,.95,.06,'#a9c0c8',.47,1.12,0).box(.74,.06,.07,'#17396f',.47,.95,0).box(.74,.06,.07,'#17396f',.47,.35,0);for(const s of[-1,1])d.box(.13,.025,.03,'#d7c07a',.83,1.02,s*.05);const o=d.done(pv);o.material=mkIsik({vertexColors:true,roughness:.45},.1);MEK.G.add(pv);CAY.kp={g:pv,a:0,h:0};const c=T.w(-4.35,-.05);block(c[0],c[1],.5,.08,Math.cos(T.r),Math.sin(T.r),T.y+2.4);const bl=BX.get(Math.floor(c[0]/BC)*4096+Math.floor(c[1]/BC)).at(-1);CAY.kp.bl=bl;CAY.kp.top=bl.top;const kol=mkP(T,-4.0,1.05,-.05);CAY.kol=kol;
  const ac=h=>{CAY.kp.h=h;if(h)bl.top=-1e9;ayakSes('ahsap',.4,1)},gir=h=>()=>{const dx=T.w(-4.35,-.05),y=Math.atan2(dx[0]-S.x,-(dx[1]-S.z));OYN.eylem('kapi',{tam:1,T:1.5,u1:.36,h:y,an:.45,el:()=>kol,yap:()=>ac(h)})};CAY.ac=ac;
  ETK.ekle({id:'caykapi',tur:'kapi',ad:'Çay evinin kapısı',p:mkP(T,-4.35,1.0,-.05),yo:.95,m:1.7,pay:.35,on:.25,ey:[{ad:'Kapıyı aç',kosul:()=>!CAY.kp.h,yap:gir(1)},{ad:'Kapıyı kapat',kosul:()=>!!CAY.kp.h&&!NPC.dolu(T.w(-4.35,-.05)[0],T.w(-4.35,-.05)[1],.8),yap:gir(0)}]})}
 // kapı önü sahanlığı ve basamaklar: çizilen her yüzey ile basılan yükseklik aynı listeden gelir
 {const s=n(),yS=.03,zS=.945,gz=ground(...T.w(-4.35,2.2))-T.y,fark=yS-gz,ns=Math.max(1,Math.ceil(fark/.19)),L_=[[-T.W/2,T.W/2,.02,zS,yS]];
  for(let i=1;i<ns;i++)L_.push([-5.2,-3.62,zS+(i-1)*.30,zS+i*.30,yS-fark*i/ns]);
  for(const[x0,x1,z0,z1,y]of L_){if(z0>.5)s.box(x1-x0,2,z1-z0,z0>1.2?'#8f897e':'#9b958a',(x0+x1)/2,y-2,(z0+z1)/2);const c=T.w((x0+x1)/2,(z0+z1)/2);MKZ.unshift({cx:c[0],cz:c[1],R:(x1-x0)/2+1.2,y:T.y+y,ses:'tas',d:(x,z)=>{const a=x-c[0],b=z-c[1],C=Math.cos(T.r),S_=Math.sin(T.r),u=a*C+b*S_,v=-a*S_+b*C;return Math.min((x1-x0)/2-Math.abs(u),(z1-z0)/2+.004-Math.abs(v))}})}
  const o=s.done(sc);o.material=SM_({vertexColors:true,roughness:.9});b.blk(.46,.05,-3.1,zS,yS+.75);b.blk(.05,.45,T.W/2,.5,yS-.05);b.blk(.05,.45,-T.W/2,.5,yS-.05)}
 // tezgâh ve masa etkileşimleri
 ETK.ekle({id:'ocak',tur:'dukkan',ad:'Çay ocağı',p:mkP(T,1.6,1.1,-8.2),yo:1.05,m:1.7,pay:.5,ey:[{ad:'Çay söyle',kosul:()=>!CAY.sip,yap:()=>caySoyle()}]});
 ETK.ekle({id:'tavla',tur:'masa',ad:'Tavla masası',p:mkP(T,1.7,.8,-5.4),yo:.75,m:1.75,pay:.6,on:-.3,kosul:()=>NPC.L.yusuf?.gor&&NPC.L.kemal?.gor,ey:[{ad:'Tavlayı izle',yap:()=>{const T_=['Yusuf Amca zarı salladı: şeş beş! Kemal Usta yüzünü buruşturdu.','Kemal Usta iki kapı birden aldı, Yusuf Amca homurdanıyor.','Yusuf Amca mars peşinde; Kemal Usta “daha dur” diyor.','Zar tavladan fırladı. “Olmadı, yeniden!” dediler, küçük bir tartışma çıktı.'];CAY.ti=((CAY.ti??-1)+1)%T_.length;toast('Tavla',T_[CAY.ti])}}]});
 // tavla ve cam önü bardakları
 for(const[m,u,v]of[[3,.30,.30],[3,-.30,-.30],[1,.27,-.10],[2,.10,.27]]){const[x,z]=CAY.mas[m];const o=mkBardak({p:mkP(T,x+u,Y+.742,z+v),tb:1});(CAY.mb??=[]).push(o)}
 {const p=mkP(T,1.7,1.0,-5.4);ses3('kalabalik',mkP(T,0,1.4,-5),.55,2.6,null,34);ses3('stat',mkP(T,-2.9,2.2,-10.6),.20,1.6,()=>MEK.tv.ac,22);void p}
 // dışarıdaki motosiklet
 }
/* sipariş: Hasan bardağı getirir. yer verilmezse oyuncunun oturduğu masaya */
function caySoyle(){const h=NPC.L.hasan;if(!h||!h.gor){toast('Ocakta kimse yok','Çaycı Hasan sabah yediden gece yarısına kadar burada.');return}CAY.sip={d:0};GRV.olay('siparis');OYN.oturuyor()?h.der('Hemen geliyor!'):h.der('Demli mi? Otur sen, getiriyorum.');return true}
/* her kare: siparişi yürüt */
function cayTik(dt){UMT.tik(dt);const T=CAY.T;if(!T)return;const kp=CAY.kp,D=Math.hypot(S.x-T.w(0,-5)[0],S.z-T.w(0,-5)[1]);CAY.D=D;
 {const a=kp.a;kp.a+=clamp((kp.h?1:0)-kp.a,-dt*2.2,dt*2.2);if(a!==kp.a){kp.g.rotation.y=-T.r+sm(0,1,kp.a)*1.62;if(!kp.h&&kp.a<.02)kp.bl.top=kp.top}else if(!kp.ok){kp.ok=1;kp.g.rotation.y=-T.r}}
 MEK.G.visible=D<150;if(D>60)return;
 const t=MEK.tv;t.t+=dt;if(t.t>.14&&D<26){t.t=0;tvCiz()}
 if((CAY.st=(CAY.st||0)+dt)>5&&CAY.sk){CAY.st=0;const c=CAY.sk.image,g=c.getContext('2d'),s=NPC.saat();g.fillStyle='#f6f2e6';g.fillRect(0,0,128,128);g.strokeStyle='#222';g.lineCap='round';for(let i=0;i<12;i++){const a=i*Math.PI/6;g.lineWidth=i%3?2:5;g.beginPath();g.moveTo(64+Math.sin(a)*52,64-Math.cos(a)*52);g.lineTo(64+Math.sin(a)*(i%3?47:43),64-Math.cos(a)*(i%3?47:43));g.stroke()}for(const[a,l,w]of[[s/12*6.283,28,6],[s%1*6.283,43,3.5]]){g.lineWidth=w;g.beginPath();g.moveTo(64,64);g.lineTo(64+Math.sin(a)*l,64-Math.cos(a)*l);g.stroke()}CAY.sk.needsUpdate=true}
 if(CAY.sip&&!OYN.oturuyor()&&!['OTURMA','YAKLAS'].includes(OYN.d)&&D>25)CAY.sip=null}
function tvCiz(){const c=MEK.tv.c,g=c.getContext('2d'),t=clock;if(!MEK.tv.ac){g.fillStyle='#060708';g.fillRect(0,0,320,180);MEK.tv.x.needsUpdate=true;return}const px=Math.sin(t*.13)*40;for(let i=-1;i<9;i++){g.fillStyle=i%2?'#3f8a3f':'#469646';g.fillRect(i*44-px%88,0,44,180)}g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=1.6;g.strokeRect(14-px,18,300,150);g.beginPath();g.arc(160-px,93,24,0,7);g.moveTo(160-px,18);g.lineTo(160-px,168);g.stroke();const bx=160-px+Math.sin(t*.5)*92+Math.sin(t*1.3)*20,by=93+Math.cos(t*.37)*52;for(let i=0;i<20;i++){const e=i%2,x=160-px+(h2(i,1)-.5)*230+(bx-160+px)*.35+Math.sin(t*.6+i*2)*13,y=93+(h2(i,2)-.5)*130+(by-93)*.25+Math.cos(t*.5+i*3)*10;g.fillStyle='rgba(0,0,0,.25)';g.fillRect(x-2,y+4,7,2);g.fillStyle=e?'#6d1230':'#f2f2f2';g.fillRect(x-2.5,y-4,5,6);g.fillStyle=e?'#4aa3d8':'#222';g.fillRect(x-2.5,y+2,5,3);g.fillStyle='#d9a27c';g.fillRect(x-1.5,y-7,3,3)}g.fillStyle='#fff';g.beginPath();g.arc(bx,by,2.2,0,7);g.fill();g.fillStyle='rgba(15,18,24,.82)';g.fillRect(12,10,112,18);g.fillStyle='#fff';g.font='700 12px Arial';g.textAlign='left';g.fillText('BORDO 1 - 0 BEYAZ',17,23);g.fillText((58+(t/20|0)%32)+"'",298,23);MEK.tv.x.needsUpdate=true}

/* ---------------- Faroz rıhtımı ---------------- */
const FRZ={};
function farozKur(sc){const Y=FRY,b=new Build(0,0,0),k=new Build(0,0,0),N=Math.PI,sh=new THREE.Shape(FRP.map(p=>new THREE.Vector2(p[0],-p[1])));
 {const t=cvs(512,512,g=>{g.fillStyle='#86827a';g.fillRect(0,0,512,512);for(let i=0;i<5200;i++){const v=h2(i,5);g.fillStyle=v<.5?'rgba(40,38,34,.10)':'rgba(215,210,198,.10)';g.fillRect(h2(i,1)*512,h2(i,2)*512,1+h2(i,3)*4,1+h2(i,4)*3)}for(let i=0;i<16;i++){const x=h2(i,21)*512,y=h2(i,22)*512,q=g.createRadialGradient(x,y,2,x,y,30+h2(i,23)*60);q.addColorStop(0,'rgba(38,36,34,.20)');q.addColorStop(1,'rgba(38,36,34,0)');g.fillStyle=q;g.fillRect(0,0,512,512)}g.strokeStyle='rgba(38,36,32,.55)';g.lineWidth=3;g.strokeRect(0,0,512,512);g.lineWidth=1.2;g.strokeStyle='rgba(38,36,32,.35)';g.beginPath();g.moveTo(90,0);g.lineTo(130,180);g.lineTo(100,330);g.lineTo(170,512);g.stroke()});t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(.2,.2);t.anisotropy=8;const g=new THREE.ExtrudeGeometry(sh,{depth:5.5,bevelEnabled:false}).rotateX(-N/2),o=new THREE.Mesh(g,SM_({map:t,roughness:.92}));o.position.y=Y-5.502;o.receiveShadow=true;o.castShadow=true;sc.add(o)}
 // rıhtım kenarı: kalın taş bordür, babalar, lastikler
 const K=[[-2192,-564],[-2197,-540],[-2201,-518],[-2203,-480],[-2209,-425]],nk=(t)=>{let L_=0;const l=K.slice(1).map((q,i)=>Math.hypot(q[0]-K[i][0],q[1]-K[i][1]));const T_=l.reduce((a,v)=>a+v,0)*t;let i=0,s=T_;while(i<l.length-1&&s>l[i])s-=l[i++];const a=K[i],e=K[i+1],f=s/l[i];void L_;return[lerp(a[0],e[0],f),lerp(a[1],e[1],f),(e[0]-a[0])/l[i],(e[1]-a[1])/l[i]]};FRZ.nk=nk;
 for(let i=0;i<56;i++){const[x,z,u,v]=nk((i+.5)/56),a=-Math.atan2(v,u);b.box(2.44,.16,.5,i%2?'#8f8a80':'#878277',x-v*.28*-1*-1,Y,z+u*.28*-1*-1,a);block(x-v*.28,z+u*.28,1.22,.25,u,v,Y+.16);BX.get(Math.floor((x-v*.28)/BC)*4096+Math.floor((z+u*.28)/BC)).at(-1).ust=Y+.16;if(i%7===3){const X=x-1.0,Z=z;k.cyl(.17,.13,.42,'#2b3033',X,Y,Z,12).cyl(.21,.21,.09,'#2b3033',X,Y+.38,Z,12);block(X,Z,.18,.18,1,0,Y+.5)}if(i%5===1&&Math.abs(z+461.25)>2)k.add(new THREE.TorusGeometry(.36,.13,7,16).rotateY(a+0),'#1c1e20',x+.18,Y-.5,z)}
 // balıkçı barınakları: sırt sırta küçük depolar
 const R=['#c9d3d6','#d6cdb8','#b8c9bd','#d9c3b0','#c5c9d2'],KP=['#1f5f8f','#7a2f2a','#2f6b4a','#8a5a24','#3d4c63'];for(let i=0;i<9;i++){const t=i/8,x=lerp(-2256,-2248.5,sm(0,1,t))+2.2,z=-437-i*13.2,a=-.10+.02*i*.3;b.box(4.4,2.7,9.2,R[i%5],x,Y,z,a).box(4.9,.14,9.8,'#8b8f90',x,Y+2.7,z,a);const c=Math.cos(a),s=Math.sin(a),q=(u,v)=>[x+u*c+v*s,z-u*s+v*c];for(const v of[-2.4,1.9]){const p=q(2.23,v);b.box(.08,2.2,1.7,KP[(i+(v>0?2:0))%5],p[0],Y,p[1],a);for(let j=0;j<5;j++)b.box(.1,.03,1.66,'#22282c',p[0]+.01,Y+.3+j*.42,p[1],a)}const p=q(2.24,-.25);b.box(.06,.6,.8,'#33414a',p[0],Y+1.35,p[1],a);block(x,z,2.25,4.65,c,-s,Y+2.8);if(i===2){const w=q(2.30,-.25);kmYazi(sc,'BALIKÇI BARINAKLARI',4.6,.42,w[0]+.02,Y+2.35,w[1],N/2+a,'#f3efe4','#1f4a63')}}
 // ağ yığınları, kasalar, şamandıralar
 const ag=(x,z,s,c)=>{for(let i=0;i<46;i++){const a=h2(i,3)*6.28,d=Math.sqrt(h2(i,4))*1.05*s,h=(1-d/(1.15*s))*.34;k.add(new THREE.IcosahedronGeometry(.20*s*(.7+h2(i,x|0)*.7),0).scale(1.5,.6,1.1).rotateY(a*3),[c,'#2f3f3a',c,'#4a4438'][i%4],x+Math.cos(a)*d,Y+.03+h*h2(i,5),z+Math.sin(a)*d)}for(let i=0;i<60;i++){const a=i/60*18.8,d=(.35+i/60*.75)*s;k.add(new THREE.BoxGeometry(.16,.014,.014).rotateY(-a+1.57+(h2(i,9)-.5)),'#d8cfae',x+Math.cos(a)*d,Y+.20+(1-d/(1.2*s))*.22,z+Math.sin(a)*d)}for(let i=0;i<20;i++){const a=i*.9,d=(.3+h2(i,11)*.75)*s;k.add(new THREE.SphereGeometry(.05,7,5).scale(1.3,.8,.8),i%4?'#e0881e':'#d8d2c2',x+Math.cos(a)*d,Y+.20+(1-d/(1.2*s))*.24,z+Math.sin(a)*d)}block(x,z,.85*s,.85*s,1,0,Y+.6)},kasa=(x,z,n,c)=>{for(let j=0;j<n;j++){const a=(h2(j,x|0)-.5)*.2;b.box(.62,.06,.42,c,x,Y+j*.23,z,a);for(const s of[-1,1]){b.box(.62,.17,.03,c,x+Math.sin(a)*s*.2,Y+j*.23+.05,z+Math.cos(a)*s*.2,a).box(.03,.17,.42,c,x+Math.cos(a)*s*.3,Y+j*.23+.05,z-Math.sin(a)*s*.3,a)}}block(x,z,.34,.24,1,0,Y+n*.23+.05)};
 ag(-2224,-470,1.1,'#24564a');ag(-2221,-503,1.3,'#7a3b2a');ag(-2219,-536,1.0,'#27506a');kasa(-2227,-480,4,'#2b6fa0');kasa(-2227.8,-480.7,3,'#c9682c');kasa(-2226,-514,5,'#2b6fa0');kasa(-2225.2,-513.6,2,'#d8d5cb');kasa(-2222,-545,3,'#3f7a57');
 // oltacıların yeri: ayaklı olta, kova, tabure
 const olta=(x,z,h,ek)=>{const g=new Build(0,0,0),f=[Math.sin(h),-Math.cos(h)];k.cyl(.13,.16,.28,'#c9d3d6',x-f[0]*.5+.4,Y,z-f[1]*.5+.3,12).cyl(.125,.125,.01,'#35606e',x-f[0]*.5+.4,Y+.2,z-f[1]*.5+.3,12);if(!ek)k.box(.05,.62,.05,'#5d6468',x+f[0]*.1,Y,z+f[1]*.1);void g;return{x,z,h}};
 FRZ.o1=(()=>{const[x,z]=nk(.62);return olta(x-1.35,z,N/2)})();FRZ.o2=(()=>{const[x,z]=nk(.40);return olta(x-1.35,z,N/2,1)})();
 // olta (kamış + misina): biri sehpada, biri Emre'nin elinde
 const kam=()=>{const g=new Build(0,0,0);g.add(new THREE.CylinderGeometry(.004,.013,2.9,6).translate(0,1.45,0),'#2b2f33').cyl(.016,.016,.34,'#7a4e2e',0,0,0,8).cyl(.03,.03,.04,'#8d9396',.03,.36,0,10);const o=g.done(sc);o.material=SM_({vertexColors:true,roughness:.4});o.geometry.computeBoundingSphere();const m=new THREE.Line(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(27),3)),new THREE.LineBasicMaterial({color:'#dfe6ea',transparent:true,opacity:.55}));m.frustumCulled=false;sc.add(m);return{o,m}};
 MEK.k1=kam();MEK.k2=kam();oltaKoy(MEK.k1,[FRZ.o1.x+.1,Y+.55,FRZ.o1.z],FRZ.o1.h,.62);oltaKoy(MEK.k2,[FRZ.o2.x+.3,Y+1.05,FRZ.o2.z],FRZ.o2.h,.75);
 ETK.ekle({id:'olta',tur:'balikcilik',ad:'Olta',p:[FRZ.o1.x+.1,Y+.7,FRZ.o1.z],yo:.6,m:1.7,pay:.5,ey:[{ad:'Oltayı at',yap:()=>oltaAt()}]});
 // bağlı takalar
 const TR=[['#2b8a96','#e8a51e'],['#a3372f','#f1ead6'],['#2f6f9f','#f1ead6'],['#3f7a57','#e8c02a']];[.12,.27,.50,.74,.90].forEach((t,i)=>{const[x,z,u,v]=nk(t),m=taka(8.2+i%3*.9,...TR[i%4],i===3);sc.add(m);const p=[x+m.userData.B*.5+1.0,z];GEM.push({m,L:m.userData.L,B:m.userData.B,f:i*2.1,p,a:i===3?-Math.PI/2:Math.atan2(v,u),tk:i===3?2:0});if(i===3)farozTekne(sc,b,m,x,z,p);if(m.userData.isik)(DZ.is??=[]).push(m.userData.isik);m.traverse(o=>{if(o.userData.isik&&o!==m)(DZ.is??=[]).push(o.userData.isik)});
  if(i!==3)ETK.ekle({id:'taka'+i,tur:'tekne',ad:'Taka',p:[x-.5,Y+.4,z],yo:.4,m:1.8,pay:.3,on:-.1,ey:[{ad:'Takaya bak',yap:()=>{S.h=N/2;OYN.eylem('bakin',{tam:1,T:3.2});toast(['Yunus','Seher','Karayel','Mavi Umut','Poyraz'][i]+' (taka)',['Yeni boyanmış; halatları sıkı bağlı.','Kıçında ağ kurutuyorlar.','Motoru sabah çalıştırılmış, güverte hâlâ ıslak.','Pruvada nazarlık asılı.','Sahibi barınakta ağ onarıyor olmalı.'][i])}}]});
  const h=new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(x-.9,Y+.4,z),V3(x+.6,Y-.55,z+.5),V3(p[0]-1,Y-1.1,z+1.2)]),new THREE.LineBasicMaterial({color:'#c9b98f'}));sc.add(h)});
 mkBit(b,sc,SM_({vertexColors:true,roughness:.88}));mkBit(k,sc,SM_({vertexColors:true,roughness:.6}));
 MEK.bkf=[[-2231,-468],[-2229,-508],[-2227,-548]];ses3('liman',[-2200,2,-500],.7,14,null,150);ses3('dalga',[-2205,1,-470],.5,9,null,110)}
/* oltayı el/sehpa noktasına koy; misina kavisle suya iner */
function oltaKoy(k,p,h,eg,uz=5.2){const d=V3(Math.sin(h)*Math.sin(eg),Math.cos(eg),-Math.cos(h)*Math.sin(eg));k.o.position.set(...p);k.o.quaternion.setFromUnitVectors(U1,d);const u=V3(...p).addScaledVector(d,2.9),e=[u.x+Math.sin(h)*uz,SY0+.02,u.z-Math.cos(h)*uz],a=k.m.geometry.attributes.position;for(let i=0;i<9;i++){const t=i/8;a.setXYZ(i,lerp(u.x,e[0],t),lerp(u.y,e[1],t*t*.35+t*.65),lerp(u.z,e[2],t))}a.needsUpdate=true;k.uc=e}
function oltaAt(){const o=FRZ.o1,Y=FRY;if(MEK.ol)return;OYN.yakla({x:o.x-.15,z:o.z,y:Y+.0,h:o.h,yol:[],bit:()=>{OYN.vx=OYN.vz=0;const e=()=>{const f=[Math.sin(S.h),-Math.cos(S.h)],r=[Math.cos(S.h),Math.sin(S.h)];return[S.x+f[0]*.42+r[0]*.16,S.y+1.12,S.z+f[1]*.42+r[1]*.16]};MEK.ol={t:0,e};OYN.gecisle();OYN.gec('BEKLE');OYN.eylem('bekle',{tam:1,T:8.5,h:o.h,el:e,an:.9,yap:()=>{const q=Math.random();if(q<.42){toast('İstavrit!','Oltaya bir istavrit takıldı. Kovaya attın.');MEK.ENV.balik++}else if(q<.62){toast('Mezgit!','Küçük bir mezgit geldi. Kovaya attın.');MEK.ENV.balik++}else toast('Boş çıktı','Yemi yemişler. Bir daha dene.')},bit:()=>{MEK.ol=null;oltaKoy(MEK.k1,[o.x+.1,Y+.55,o.z],o.h,.62)}})}})}

/* ---------------- banklar, motosikletler ---------------- */
function bankKur(sc){const b=new Build(0,0,0),Y=[];
 /* bank kaydı: iki kişilik; manzara yönü h */
 const bank=(id,ad,x,z,h,man)=>{const y=ground(x,z,1e3),a=-h;const g=new Build(0,y,0);mkBank(g,x,z,a);for(const k of['P','N','C'])for(const v of g[k])b[k].push(v);const r=[Math.cos(h),Math.sin(h)];block(x,z,.78,.24,Math.cos(h),Math.sin(h),y+.47);[-.36,.36].forEach((u,i)=>{const e={id:id+i,x:x+r[0]*u,z:z+r[1]*u,y,h,man,bank:id};Y.push(e);MEK.sand.push(e);ETK.ekle({id:'bank'+id+i,tur:'bank',ad:ad,p:[e.x,y+.5,e.z],yo:.45,m:1.5,pay:.6,on:-.05,kosul:()=>!NPC.dolu(e.x,e.z,.34),ey:[{ad:'Banka otur',yap:()=>OYN.otur(e)}]})});return Y.at(-1)};
 const BN=MEK.BN={};
 // Ganita kayalığının üstü (deniz kuzeyde)
 for(const[i,u,v,h]of[[0,366,-363,-.25],[1,385,-371,.35],[2,322,-342,-.75]]){const q=mkBos(u,v,{r:.95,ar:2.4});BN['g'+i]=bank('gan'+i,'Ganita bankı',q[0],q[1],h,1)}
 // Boztepe: kuzey korkuluğunun önü, masaların arası
 [[0,-33.95],[1,-18.65],[2,-8.45],[3,11.95],[4,22.15]].forEach(([i,x])=>{const p=CBH.W(x,-27.55),q=CBH.W(x,-28.55);BN['b'+i]=bank('boz'+i,'Boztepe bankı',p[0],p[1],Math.atan2(q[0]-p[0],-(q[1]-p[1])),1)});
 for(const[i,x,z]of MEK.bkf.map((p,i)=>[i,...p]))BN['f'+i]=bank('far'+i,'Rıhtım bankı',x,z,Math.PI/2,1);
 // Meydan
 {const m=L.meydan.p;for(let i=0;i<3;i++){const q=mkBos(m[0]+[-12,10,2][i],m[1]+[6,8,-12][i],{r:1.05,yol:1.2,ar:4,eg:.12});BN['m'+i]=bank('mey'+i,'Meydan bankı',q[0],q[1],Math.atan2(m[0]-q[0],-(m[1]-q[1])),0)}}
 const o=b.done(sc);o.material=SM_({vertexColors:true,roughness:.8});
 // motosikletler
 const T=CAY.T,L_=[];if(T){const q=T.w(6.4,.62);L_.push([q[0],q[1],-T.r+1.45,'#8d1f2c'])}{const q=mkBos(MEK.bkf[0][0]-3,MEK.bkf[0][1]+14,{r:1});L_.push([q[0],q[1],.6,'#2b6f8f'])}{const q=mkBos(L.meydan.p[0]+24,L.meydan.p[1]+14,{r:1,yol:.8});L_.push([q[0],q[1],1.2,'#d8d4c8'])}
 MEK.mot=L_;masaKur();
 // simit ve büfe
 const D=(id,ad,p,f)=>ETK.ekle({id,tur:'dukkan',ad,p:[p[0],ground(...p)+1,p[1]],yo:1,yf:2.5,m:7,uz:1,on:-.6,ey:f});
 D('simitci','Simit Sarayı',LM.find(l=>l.id==='simit').p,[{ad:'Simit al',yap:()=>{OYN.eylem('al',{tam:1,T:1.8,u1:.5,yap:()=>{MEK.ENV.simit++;toast('Simit',`Sıcacık. Cebinde ${MEK.ENV.simit} simit var; telefondan (T) yiyebilirsin.`)}})}}]);
 D('tsv','TS Club Meydan',LM.find(l=>l.id==='tsclub').p,[{ad:'Forma ve ceket dene',yap:()=>EVM.gardrop(null,0,k=>k.ts,'TS Club')},{ad:'Bere ve şapka dene',yap:()=>EVM.gardrop(null,1,null,'TS Club')},{ad:'Vitrine bak',yap:()=>{OYN.eylem('bakin',{tam:1,T:3});toast('TS Club','Vitrinde bordo mavi atkılar, formalar.')}}]);
 // masalarda oturulan çay bahçesi sesi
 ses3('kalabalik',[CBH.W(0,-20)[0],BZ.t3+1.5,CBH.W(0,-20)[1]],.5,7,null,90);ses3('dalga',[372,3,-405],.6,14,null,140)}

/* her kare: kapı, TV, olta, bardaklar */
function mekanTik(dt){cayTik(dt);if(MEK.ol){MEK.ol.t+=dt;const p=MEK.ol.e(),k=sm(0,.8,MEK.ol.t),o=FRZ.o1;oltaKoy(MEK.k1,[lerp(o.x+.1,p[0],k),lerp(FRY+.55,p[1],k),lerp(o.z,p[2],k)],o.h,.62-.5*Math.sin(clamp((MEK.ol.t-.8)/1.1,0,1)*Math.PI)+.1*k,5.2+2*sm(1,2,MEK.ol.t))}
 // bardaklar: masada duranlar, elde taşınanlar, oyuncunun bardağı
 const L_=[];for(const b of MEK.bar)L_.push(b);const c=OYN.cay;if(c&&c.masa){const e=c.k&&c.icer?c.k:null;L_.push({p:e?OYN.dunya(e.p):c.masa,eg:e?e.eg:0,h:S.h,tb:0});L_.push({p:c.masa,tb:2})}
 let n=0,t=0;const m4=MEK.m4??=new THREE.Matrix4,q=MEK.q4??=new THREE.Quaternion,eu=MEK.eu??=new THREE.Euler(0,0,0,'YXZ'),un=V3(1,1,1);for(const b of L_){if(Math.hypot(b.p[0]-cam.position.x,b.p[2]-cam.position.z)>45)continue;if(b.tb&&t<40)MEK.tab.setMatrixAt(t++,m4.makeTranslation(b.p[0],b.p[1]+.004,b.p[2]));if(b.tb===2||n>=40)continue;eu.set(b.eg||0,-(b.h||0),0);MEK.bm.setMatrixAt(n++,m4.compose(V3(b.p[0],b.p[1]+(b.tb?.009:0),b.p[2]),q.setFromEuler(eu),un))}
 MEK.bm.count=n;MEK.tab.count=t;MEK.bm.instanceMatrix.needsUpdate=MEK.tab.instanceMatrix.needsUpdate=true}

/* Mavi Umut: sürülebilen taka. Dümen yekesi, rıhtımda demir merdiven ve bağlama halkaları */
function farozTekne(sc,b,m,x,z,p){const L_=m.userData.L,B=m.userData.B,g=L_*.075-.38,d=new Build(0,0,0),q=new THREE.Group();q.position.set(-L_*.455,g+.90,0);d.box(.72,.055,.06,'#7a4e2e',.36,-.03,0).cyl(.035,.035,.95,'#5d6468',0,-.93,0,10).box(.16,.05,.075,'#4a2e1a',.66,-.03,0);const o=d.done(q);o.material=SM_({vertexColors:true,roughness:.7});m.add(q);m.userData.dum=q;
 const X=p[0]-B*.5-1.0;for(const s of[-.24,.24])b.box(.05,3.3,.05,'#8d3b2a',X+.10,FRY-2.35,z+s).box(.34,.05,.05,'#8d3b2a',X-.05,FRY+.93,z+s).box(.05,.95,.05,'#8d3b2a',X-.20,FRY,z+s);for(let i=0;i<8;i++)b.box(.035,.035,.48,'#a3492f',X+.10,FRY-2.2+i*.30,z);
 // denizdeki ağ yeri: işaret şamandırası
 const s=new Build(0,0,0);s.add(new THREE.SphereGeometry(.42,14,10),'#e0601f',0,.12,0).cyl(.03,.02,2.0,'#d8d2c2',0,.3,0,6).box(.02,.34,.5,'#e8c02a',0,1.9,.25);const so=s.done(sc);so.material=SM_({vertexColors:true,roughness:.6});FRZ.sam=so;FRZ.sp=[-1890,-702]}
/* Meydan, Ganita ve Boztepe'deki hazır masa takımlarının sandalyeleri de oturulabilir (sandalye yerleri modelden ölçülür) */
function masaKur(){for(const[id,ad,x,y,z,h,mx,mz]of MSND){const e={id:'ms'+id,x,y,z,h,masa:null,man:0};MEK.sand.push(e);ETK.ekle({id:'msan'+id,tur:'sandalye',ad,p:[x,y+.5,z],yo:.45,m:1.25,pay:.55,on:-.15,kosul:()=>!NPC.dolu(x,z,.4),ey:[{ad:'Otur',yap:()=>OYN.otur(e)}]});void mx;void mz}}
