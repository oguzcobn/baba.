'use strict';
/* ==== Yük taşıma: kasayı çömelip al (gerçek kayıt), iki elle taşı, yere bırak ==== */
const TASI={n:null,L:[],
 ekle(o){/* {id, x, z, y, r} */const b=new Build(0,0,0),c='#2b6fa0',g=new THREE.Group();b.box(.60,.05,.40,c,0,0,0);for(const s of[-1,1])b.box(.60,.21,.025,c,0,.04,s*.19).box(.025,.21,.40,c,s*.29,.04,0).box(.60,.035,.035,'#245d87',0,.24,s*.195);for(let i=0;i<9;i++)b.add(new THREE.CapsuleGeometry(.028,.16,3,7).rotateZ(1.57).rotateY(h2(i,2)*3).scale(1,.7,1),i%2?'#9fb2bb':'#7f97a3',-.20+(i%5)*.10,.15+h2(i,5)*.04,-.10+(i%3)*.10);const m=b.done(g);m.material=SM_({vertexColors:true,roughness:.55});m.castShadow=true;scene.add(g);const k={...o,g};g.position.set(o.x,o.y,o.z);g.rotation.y=o.r||0;TASI.L.push(k);TASI.etk(k);return k},
 etk(k){ETK.sil('kasa'+k.id);ETK.ekle({id:'kasa'+k.id,tur:'yuk',ad:'Balık kasası',p:()=>[k.x,k.y+.2,k.z],m:1.5,pay:.5,on:.25,kosul:()=>!TASI.n&&!k.bitti,ey:[{ad:'Kasayı al',yap:()=>TASI.al(k)}]})},
 al(k){const o=OYN,dx=S.x-k.x,dz=S.z-k.z,l=Math.hypot(dx,dz)||1;o.yakla({x:k.x+dx/l*.52,z:k.z+dz/l*.52,y:S.y,h:Math.atan2(-dx,dz),yol:[],bit:()=>{o.gecisle();o.gec('BEKLE');TASI.e={k,t:0,al:1};o.eylem('comel',{tam:1,T:1.15,u0:.18,u1:.62,an:.96,yap:()=>{TASI.n=k},bit:()=>o.eylem('comkalk',{tam:1,T:1.25,u0:.30,u1:.82})})}})},
 birakK(){const o=OYN,k=TASI.n;if(!k||!o.yerde())return;o.eylem('comel',{tam:1,T:1.2,u0:.18,u1:.62,an:.96,yap:()=>{const f=[Math.sin(S.h),-Math.cos(S.h)];k.x=S.x+f[0]*.5;k.z=S.z+f[1]*.5;k.y=ground(k.x,k.z,S.y+1);k.g.position.set(k.x,k.y,k.z);k.g.rotation.set(0,-S.h,0);TASI.n=null;TASI.etk(k);ayakSes('ahsap',.5,1);GRV.kasa(k)},bit:()=>o.eylem('comkalk',{tam:1,T:1.2,u0:.30,u1:.82})})},
 at(){const k=TASI.n;if(!k)return;TASI.n=null;k.g.position.set(k.x,k.y,k.z)},
 simdi(){return OYN.yerde()?[{ad:'Kasayı bırak',yap:()=>TASI.birakK()}]:[]},
 temiz(){for(const k of TASI.L){scene.remove(k.g);ETK.sil('kasa'+k.id)}TASI.L=[];TASI.n=null},
 /* taşırken eller kasanın iki yanında, gövde hafif geriye */
 poz(o){const k=TASI.n;if(!k)return;const q=OYN.d==='EYLEM'?1:1;ANI.don(o,['Spine','Spine1','Spine2'],rx(.05*q));const P=ANI.zincir(o),y=Math.max(.42,P.Spine1.y-.10),H=_v(0,y,P.Spine1.z-.40);for(const[s,a]of[['L_',-1],['R_',1]])ANI.el(o,s,_v(a*.315,y+.02,H.z+.03),1,_v(a*.8,-.9,.35),[[0,-.35,-1],[-1,0,-.1],[.35,.8,1.1]]);const w=OYN.dunya(H);k.g.position.set(w[0],w[1]-.10,w[2]);k.g.rotation.set(0,-S.h,0)}};
