'use strict';
/* ==== Babanın Odunları: Çoban Ev'in bahçesinde yarılmış odunu duvarın dibine istifle, baba sevinsin, soba yansın ====
   Yerler evin yerel ekseninde (CEV.W): kesim kütüğü ağacın altında, istif bahçe duvarında. */
const ODN={N:4,kt:[17.3,7.6],is:[5.72,-2.7],M:null,ka:[],du:null,
 /* yarma odun: x boyunca uzanan üçgen/yarım kesit, kabuk koyu, kesik yüz açık */
 parca(b,x,y,z,l,r,i,ry=0){const s=h2(i,31),n=s<.45?3:s<.8?4:7,a=h2(i,32)*6.28,ag=['#c79a63','#b98a55','#d2aa74','#bf9360'][i%4],kb=['#5d4733','#6a523b','#4f3c2b'][i%3];
  b.add(new THREE.CylinderGeometry(r,r*(.92+h2(i,33)*.1),l,n).rotateY(a).rotateZ(1.5708).rotateY(ry),n===7?kb:ag,x,y,z);
  if(n<7)b.add(new THREE.CylinderGeometry(r*1.02,r*1.02,l*.995,5,1,true,a-.75,1.5).rotateZ(1.5708).rotateY(ry),kb,x,y,z);
  for(const q of[-1,1])b.add(new THREE.CircleGeometry(r*(n===7?.97:.6),n===7?9:5).rotateY(q*1.5708+ry),n===7?'#d9b684':'#dcbb8a',x+q*(l/2+.003)*Math.cos(ry),y,z-q*(l/2+.003)*Math.sin(ry))},
 ag(b,p){const m=b.done(p);m.material=SM_({vertexColors:true,roughness:.92,side:THREE.DoubleSide});m.castShadow=m.receiveShadow=true;return m},
 /* taşınan bağ: yedi yarma, iki ip */
 bag(g){const b=new Build(0,0,0),Y=[[-.11,.07],[0,.065],[.11,.07],[-.055,.165],[.06,.17],[-.10,.25],[.03,.262]];Y.forEach(([z,y],i)=>ODN.parca(b,(h2(i,4)-.5)*.03,y,z,.50+h2(i,6)*.04,.066,i+3));for(const x of[-.15,.15])b.add(new THREE.TorusGeometry(.176,.008,5,18).rotateY(1.5708).scale(1,.93,1),'#cdb88a',x,.163,-.01);return ODN.ag(b,g)},
 /* duran eşya: çardak altı istif sehpası, kesim kütüğü, balta, yarılmamış tomruklar */
 kur(){if(ODN.M)return;const r=CBE.r+Math.PI,b=new Build(CBE.o[0],CBE.y,CBE.o[1],r),[ix,iz]=ODN.is,[kx,kz]=ODN.kt;
  for(const e of[-1,1])b.box(.09,1.62,.09,'#6b4527',ix+.30,0,iz+e*1.42).box(.09,1.86,.09,'#6b4527',ix-.34,0,iz+e*1.42).box(.72,.07,.07,'#6b4527',ix,.07,iz+e*1.0);
  b.add(new THREE.BoxGeometry(1.12,.035,3.2).rotateZ(-.30),'#7d5a3c',ix+.02,1.80,iz);for(let i=0;i<8;i++)b.add(new THREE.BoxGeometry(1.14,.012,.03).rotateZ(-.30),'#5d422b',ix+.02,1.824,iz-1.4+i*.4);
  for(let i=0;i<13;i++)ODN.parca(b,ix,.21,iz-1.27+i*.211,.52,.094,i+40);
  b.cyl(.29,.33,.44,'#5d4733',kx,0,kz,14).cyl(.285,.285,.012,'#cfa672',kx,.44,kz,14).cyl(.16,.16,.004,'#b98d5a',kx,.452,kz,12);
  b.add(new THREE.CylinderGeometry(.017,.02,.74,7).rotateZ(-1.02),'#b98a4e',kx+.335,.70,kz).add(new THREE.BoxGeometry(.05,.17,.035).rotateZ(.5),'#6d7478',kx+.0,.525,kz).add(new THREE.BoxGeometry(.012,.15,.02).rotateZ(.5),'#c9d0d3',kx-.035,.50,kz);
  for(let i=0;i<9;i++){const t=i<4?0:i<7?1:2,k=i<4?i:i<7?i-4:i-7;b.add(new THREE.CylinderGeometry(.13,.14,.9,10).rotateX(1.5708),['#5d4733','#66503a','#544030'][i%3],kx+1.3+k*.275+t*.138,.14+t*.235,kz+1.0);for(const e of[-1,1])b.add(new THREE.CircleGeometry(.125,10).rotateY(e>0?0:Math.PI),'#d3ae7c',kx+1.3+k*.275+t*.138,.14+t*.235,kz+1.0+e*.453)}
  for(let i=0;i<70;i++){const a=h2(i,51)*6.28,d=.4+Math.sqrt(h2(i,52))*1.1;b.add(new THREE.BoxGeometry(.05+h2(i,53)*.06,.012,.02).rotateY(a*3),i%3?'#cfa978':'#b98d5a',kx+Math.cos(a)*d,.012,kz+Math.sin(a)*d)}
  b.blk(.44,1.5,ix-.02,iz,1.9).blk(.33,.33,kx,kz,.5).blk(.62,.5,kx+1.7,kz+1.0,.75);
  ODN.M=ODN.ag(b,scene);DET.push([ODN.M,CBE.o[0],CBE.o[1],260]);
  for(let k=0;k<ODN.N;k++){const c=new Build(CBE.o[0],CBE.y,CBE.o[1],r);for(let s=0;s<(k===3?1:2);s++){const t=k*2+s;for(let i=0;i<13-(t%2?0:1);i++)ODN.parca(c,ix+(h2(i,t)-.5)*.05,.375+t*.158,iz-1.27+(t%2?0:.105)+i*.211,.50+h2(i,t+7)*.04,.092,i+t*13)}const m=ODN.ag(c,scene);m.visible=false;ODN.ka.push(m)}
  // bacadan çıkan duman
  {const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(255,255,255,.75)');g.addColorStop(.5,'rgba(255,255,255,.28)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c),w=CEV.W(-2.6,-1.2);ODN.du={p:[w[0],CBE.y+12.0,w[1]],L:[...Array(TEL?14:20)].map((_,i)=>{const o=new THREE.Sprite(new THREE.SpriteMaterial({map:t,color:'#e3e6ea',transparent:true,depthWrite:false,opacity:0,rotation:i*1.7}));o.visible=false;scene.add(o);return o})}}
  ODN.goster()},
 say(){return Math.min(ODN.N,GRV.f.odn||0)},
 goster(){const n=ODN.say();ODN.ka.forEach((m,i)=>{m.visible=i<n})},
 yer(){const w=CEV.W(ODN.is[0]+1.05,ODN.is[1]);return[w[0],CBE.y+.5,w[1]]},
 /* bekleyen bağları kütüğün yanına diz (kayıttan dönünce de kalan kadar) */
 yuk(){if(TASI.L.some(k=>k.tur!=='odun'))TASI.temiz();if(TASI.L.length||ODN.say()>=ODN.N)return;for(let i=ODN.say();i<ODN.N;i++){const w=CEV.W(ODN.kt[0]-1.25-(i%2)*.12,ODN.kt[1]-1.9+i*.95);TASI.ekle({id:'od'+i,tur:'odun',x:w[0],z:w[1],y:ground(w[0],w[1],CBE.y+1),r:-(CBE.r)+1.57+(h2(i,8)-.5)*.5})}},
 hedef(){if(!CEV.d||CEV.d===1)return[CBE.o[0],CBE.y+1,CBE.o[1]];ODN.yuk();if(TASI.n)return ODN.yer();const k=TASI.L.find(k=>!k.bitti);return k?[k.x,k.y+.35,k.z]:null},
 yakin(){const p=ODN.yer();return Math.hypot(p[0]-S.x,p[2]-S.z)<1.9},
 istif(k){if(GRV.a!=='odun'||GRV.kay('odun').i!==1)return;const p=ODN.yer();if(Math.hypot(k.x-p[0],k.z-p[2])>2.3){toast('Biraz daha','Bağı duvar dibindeki istifin önüne götür.');return}
  k.bitti=1;ETK.sil('kasa'+k.id);k.g.visible=false;const n=GRV.f.odn=ODN.say()+1;ODN.goster();GRV.kaydet();bell();const b=NPC.L.amca;b?.ilis(3);
  b?.der(['Eline sağlık oğlum! Belinle değil dizinle kalk ha.','Bak bak, nasıl da düzgün diziyor! Bana çekmiş.','Kış gelsin de görelim, bu evde üşüyen olmaz artık!','Bitti ha! Gel hele yanıma, gel!'][n-1],4);if(n>1)CEV.sal=1},
 bitir(n){GRV.f.ods=1;n.ilis(22);n.ani('odun');CEV.sal=1;NPC.L.yenge?.ilis(6);GRV.kaydet()},
 karsila(n){if(n.id!=='amca'||GRV.a!=='odun')return null;const i=GRV.kay('odun').i;
  if(i===0&&!GRV.f.odk)return ODN.anlat(n);
  if(i===2&&!GRV.f.ods)return{soz:['Dört bağ, hepsi duvarın dibinde. Ben olsam üç kere oturur dinlenirdim.','Oğlum, odun bahane. Sen gelince bu bahçenin havası değişiyor.','Annen sobayı yaktı bile, bak baca tütüyor. Çay da üstünde. Hadi, elini yıka da içelim.'],dug:'Ellerinden öperim baba',son:()=>{ODN.bitir(n);DLG_.kapat('Allah senden razı olsun oğlum.');return true}};return null},
 anlat(n){return{soz:['Hoş geldin oğlum! Tam vaktinde geldin.','Kış kapıda, odunu yardım ama bel müsaade etmiyor taşımaya. Komşuya da söyleyemedim.','Şu ağacın altında dört bağ var. Evin duvarındaki sundurmaya istif edersen bu kış sırtımız yere gelmez.'],dug:'Sen otur baba, ben taşırım',son:()=>{if(GRV.a!=='odun'){if(GRV.a)GRV.birak();GRV.basla('odun')}GRV.f.odk=1;n.ilis(4);GRV.kaydet();DLG_.kapat('Aslan oğlum benim!');return true}}},
 secenek(n){if(n.id!=='amca'||GRV.a==='odun')return[];const d=GRV.kay('odun').d;return[{ad:d==='bitti'?'Yine odun var mı baba?':'Yapılacak iş var mı baba?',yap:()=>{if(d==='bekliyor'){GRV.surdur('odun');DLG_.kapat('Kaldığın yerden devam oğlum.');return}DLG_.yaz_(ODN.anlat(n))}}]},
 /* görev bittiyse soba yanar, baca tüter */
 tik(dt){const D=Math.hypot(cam.position.x-CBE.o[0],cam.position.z-CBE.o[1]);if(D<700&&CEV.d===2&&!ODN.M)ODN.kur();const d=ODN.du;if(!d)return;const ac=D<650&&(GRV.f.odn||0)>=ODN.N,n=d.L.length;d.t=(d.t||0)+dt*.11;d.L.forEach((o,i)=>{o.visible=ac;if(!ac)return;const u=(d.t+i/n)%1,k=u*u;o.position.set(d.p[0]+u*2.6+Math.sin(i*2.1+u*5)*.3*u,d.p[1]+u*7.5-k*1.8,d.p[2]+u*1.5+Math.cos(i*1.3+u*4)*.3*u);o.scale.setScalar(.9+u*4.2);o.material.opacity=.85*Math.min(1,u*8)*(1-u)*(SAAT.t>19.5||SAAT.t<5.5?.4:1)})}};
