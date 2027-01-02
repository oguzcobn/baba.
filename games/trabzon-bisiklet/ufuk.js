'use strict';
/* ==== Ufuk kesme ====
   Trabzon tepelik: bir sırtın ardında kalan mahalle, arazi karesi ve yapı hiç görünmediği hâlde çiziliyordu. Kameradan nesnenin en yüksek
   noktasına giden ışınlar 25 metrelik yükseklik ızgarasında izlenir; hepsi araziye takılıyorsa nesne çizilmez. Hesap temkinlidir:
   arazi olduğundan 3 m alçak, kamera 2 m yüksek sayılır, 260 metreden yakına hiç dokunulmaz. Yalnız arazi perdeler, binalar perdelemez. */
const UFK={L:[],i:0,on:1,gz:0,F:3000,n:0,
 y(x,z){const i=(x-GX)/G|0,j=(z-GZ)/G|0;if(x<GX||z<GZ||i<0||j<0||i>=NX-1||j>=NZ-1)return -99;const k=j*NX+i;return Math.min(H[k],H[k+1],H[k+NX],H[k+NX+1])-3},
 kur(sc){const B=new THREE.Box3,gor=new Set(),ek=(g,top,o)=>{const x=(B.min.x+B.max.x)/2,z=(B.min.z+B.max.z)/2,r=Math.hypot(B.max.x-B.min.x,B.max.z-B.min.z)/2;if(z>1.5e4||!(r<900)||!isFinite(top))return;UFK.L.push({x,z,r:r+6,top:top+5,o:g,c:o,h:0})};
  const kutu=g=>{if(!g.boundingBox)g.computeBoundingBox();return g.boundingBox};
  for(const c of CH.values()){gor.add(c.g);if(c.terr){gor.add(c.terr);B.copy(kutu(c.terr.geometry));const t=B.max.y;ek(c.terr,t,null);
    /* parçanın tepesi: en yüksek yapı ya da arazi + ağaç boyu */let T=t+20;c.g.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&o.geometry.attributes.position?.array){const b=kutu(o.geometry);T=Math.max(T,b.max.y+6);B.union(b)}});B.expandByScalar(12);ek(c.g,T,c)}}
  const mesh=o=>{if(!o.isMesh||o.isSkinnedMesh||!o.frustumCulled||o.position.lengthSq()>0||o.rotation.x||o.rotation.y||o.rotation.z)return;const g=o.geometry;if(!g?.attributes.position||g.isInstancedBufferGeometry&&!o.isInstancedMesh)return;
   if(o.isInstancedMesh){if(!o.boundingSphere)o.computeBoundingSphere();const s=o.boundingSphere;if(!(s.radius>0))return;B.setFromCenterAndSize(s.center,UFK.v.set(s.radius*1.42,s.radius*2,s.radius*1.42))}else{if(!g.attributes.position.array)return;B.copy(kutu(g))}ek(o,B.max.y,null)};
  for(const o of sc.children){if(gor.has(o))continue;mesh(o);for(const p of o.children)if(o.isMesh)mesh(p)}},
 v:new THREE.Vector3,
 gizli(q,cx,cy,cz){const dx=q.x-cx,dz=q.z-cz,lim=260+q.r,d2=dx*dx+dz*dz;if(d2<lim*lim)return 0;const d=Math.sqrt(d2),n=d-q.r,ux=dx/d,uz=dz/d,f=d+q.r,a=(q.top-cy)/n,b=(q.top-cy)/f,e=a>b?a:b,K=q.r<45?1:2;
  for(let k=-K;k<=K;k++){const l=k/K*q.r,tx=dx-uz*l,tz=dz+ux*l,D=Math.sqrt(tx*tx+tz*tz),vx=tx/D,vz=tz/D;let s=45,ok=0;const ad=Math.max(25,n/56);for(;s<n;s+=ad)if(UFK.y(cx+vx*s,cz+vz*s)>cy+e*s){ok=1;break}if(!ok)return 0}return 1},
 yap(q,h){if(q.h===h)return;q.h=h;UFK.gz+=h?1:-1;if(q.c){q.c.uk=h;q.o.visible=!h&&Math.hypot(q.c.x-cam.position.x,q.c.z-cam.position.z)<UFK.F}else{/* maskeyi uzaklık ve küçüklük denetimi de kullanır */const o=q.o;o.uf=h;if(h)o.layers.mask=0;else if(!o.kuc){o.layers.mask=1;UZAK17.k=-1}}},
 /* Faz 4: kamera hareket etmediyse ve tam tarama bittiyse ufuk ışın taraması atlanır */
 tik(){const L=UFK.L;if(!L.length)return;const p=cam.position;if(!UFK.on||S.mode!=='ride'||p.z>1.5e4){if(UFK.gz)for(const q of L)UFK.yap(q,0);UFK.x=1e9;UFK.y_=1e9;UFK.n=0;return}
  const dx=p.x-UFK.x,dz=p.z-UFK.z,dy=p.y-(UFK.y_??1e9),d2=dx*dx+dz*dz;
  if(UFK.n===0&&d2<2.25&&Math.abs(dy)<.5)return;
  const at=d2>900;let n=at?L.length:Math.ceil(L.length/24);if(at){UFK.x=p.x;UFK.z=p.z;UFK.y_=p.y;UFK.n=0}else if((UFK.n=(UFK.n+1)%24)===0){UFK.x=p.x;UFK.z=p.z;UFK.y_=p.y}
  const cy=p.y+2;while(n--){const q=L[UFK.i=(UFK.i+1)%L.length];UFK.yap(q,UFK.gizli(q,p.x,cy,p.z))}},x:1e9,z:0,y_:1e9};
