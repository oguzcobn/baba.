'use strict';
/* ==== Araç kazası: ezilme bölgesi, kopan parça, kırılan cam, savrulan karşı araç, duman ====
   Ezilme derinliği çarpma hızıyla doğrusal büyür (kaza yeniden kurma hesabındaki b0 + b1·C bağıntısı; b0 = 2 m/sn, ön b1 ≈ 25, yan b1 ≈ 34 m/sn/m).
   Yolcu kafesi serttir: aynı darbede motor bölümünün üçte biri kadar göçer. Kayıt v.vurus'ta durur; araç yeniden yüklenince aynı ezilme aynı sırayla kurulur. */
const HSR={sav:[],P:null,n:0,D:null,s:0,tr:0,
 /* ---- sac ---- */
 bol(v){const T=ARC[v.tip].top;return{on:T[5][0]-.10,ar:v.tip==='minibus'?1.9:v.tip==='ticari'?1.45:Math.min(T[9][0]+.25,v.L/2-.55)}},
 derin(v,s,z,yan){const b=HSR.bol(v),kab=z>b.on&&z<b.ar,C=Math.max(0,s-2)/(yan?34:25);return Math.min(C*(kab?.62:1),kab?.24:.62)},
 ez(v,x,y,z,nx,nz,s){const M=v.M;if(!M||!M.pos)return;const P=M.pos.array,H=M.ham,L=v.L/2,W=v.W,yan=Math.abs(nx)>Math.abs(nz)*1.3,d=HSR.derin(v,s,z,yan),B=HSR.bol(v),bas=Math.abs(nz)>.8,R=(bas?.62:.46)+s*.045,tan_=Math.min(1,s/11);if(d<.004)return;
  // temas düzlemi: gövdenin bu yandaki en dış noktası
  let en=1e9;for(let i=0;i<P.length;i+=3){const t=(P[i]-x)*nz-(P[i+2]-z)*nx;if(Math.abs(t)<R*.8&&H[i+1]>.25&&H[i+1]<1.15)en=Math.min(en,P[i]*nx+P[i+2]*nz)}if(en===1e9)return;
  const der=d*2.6+.25;for(let i=0;i<P.length;i+=3){const q=P[i]*nx+P[i+2]*nz-en;if(q>der)continue;const t=(P[i]-x)*nz-(P[i+2]-z)*nx,a=Math.abs(t);if(a>R*1.5)continue;const hy=H[i+1],yk=hy<.95?1:Math.max(0,1-(hy-.95)/.55),yn=1-sm(R*.55,R*1.5,a),gir=Math.max(0,1-q/der),n1=noise(H[i]*5+7,H[i+2]*5+hy*4),n2=noise(H[i]*13+3,H[i+2]*13+hy*11);
   let k=d*Math.pow(gir,1.25)*yn*yk*(.72+.56*n1);const top=.66;const X=P[i]+nx*k,Z=P[i+2]+nz*k,D=Math.hypot(X-H[i],Z-H[i+2]);if(D>top)k*=Math.max(0,1-(D-top)/k);P[i]+=nx*k;P[i+2]+=nz*k;
   // buruşma: sac kısalınca katlanır; kaput kalkar, tampon sarkar, yan sac dalgalanır
   const kv=Math.min(k,.30),dal=Math.sin(q*17+n1*5)*kv*.20+(n2-.5)*kv*.42;if(hy>.62)P[i+1]+=bas&&hy>.7?kv*.34*(1-Math.abs(H[i])/W*.5)+dal*.6:dal*.5;else P[i+1]-=kv*.16*(bas?1:.4);if(bas)P[i]+=(n2-.5)*kv*.35;else P[i+2]+=(n2-.5)*kv*.30}
  // büyük önden darbede göğüs hizası hafif bükülür, tavan kırışır
  if(s>12)for(let i=0;i<P.length;i+=3)if(H[i+1]>1.2){const e=(noise(H[i]*3+z,H[i+2]*3)-.5)*.05*tan_;P[i+1]+=e}
  HSR.motorB(v,B);HSR.nor(M);M.pos.needsUpdate=M.nor.needsUpdate=true},
 ana(M){return M.ic.ana??=M.ic.g.children.filter(o=>o.isMesh).sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count)[0]},
 /* motor bölmesi ve ön tekerler ezilen burunla birlikte geri gider */
 motorB(v,B){const M=v.M,P=M.pos.array,H=M.ham,W=v.W,K=[0,0,0,0,0,0,0],n=[0,0,0,0,0,0,0],L=v.L/2;for(let i=0;i<P.length;i+=3)if(H[i+2]<-L+.45&&H[i+1]>.35&&H[i+1]<.9){const k=clamp(Math.round((H[i]/W+1)*3),0,6);const e=P[i+2]-H[i+2];K[k]=Math.max(K[k],e);n[k]+=e}const top=Math.max(...K),it=K.map(q=>lerp(q,top,.45)),al=x=>{const t=clamp((x/W+1)*3,0,6),a=Math.min(5,t|0);return lerp(it[a],it[a+1],t-a)};
  const o=HSR.ana(M),p=o?.geometry?.attributes?.position;if(p){const h=M.icH??=p.array.slice();for(let i=0;i<h.length;i+=3)if(h[i+2]<B.on)p.array[i+2]=Math.min(B.on+.02,Math.max(h[i+2],-L+.12+al(h[i])+Math.max(0,h[i+2]-(M.S.top[3][0]+.12))*(1-al(h[i])*.9)));p.needsUpdate=true}
  M.tz=[-1,1].map(q=>{const e=al(q*W*.8);return Math.max(0,e-.16)*.75})},
 /* ezilen köşelerin yüzey yönü yeniden hesaplanır: katlar ışıkta görünür */
 nor(M){const P=M.pos.array,H=M.ham,N=M.nor.array,ix=M.S.ix_??=arabaTip(M.tip).g.index.array,A=M.nA??=new Float32Array(P.length);A.fill(0);for(let i=0;i<ix.length;i+=3){const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;if(P[a]===H[a]&&P[a+2]===H[a+2]&&P[b]===H[b]&&P[b+2]===H[b+2]&&P[c]===H[c]&&P[c+2]===H[c+2])continue;const x1=P[b]-P[a],y1=P[b+1]-P[a+1],z1=P[b+2]-P[a+2],x2=P[c]-P[a],y2=P[c+1]-P[a+1],z2=P[c+2]-P[a+2],X=y1*z2-z1*y2,Y=z1*x2-x1*z2,Z=x1*y2-y1*x2;for(const q of[a,b,c]){A[q]+=X;A[q+1]+=Y;A[q+2]+=Z}}
  for(let i=0;i<P.length;i+=3){const D=Math.hypot(P[i]-H[i],P[i+1]-H[i+1],P[i+2]-H[i+2]);if(D<.008)continue;const l=Math.hypot(A[i],A[i+1],A[i+2]);if(l<1e-9)continue;const s=A[i]*N[i]+A[i+1]*N[i+1]+A[i+2]*N[i+2]<0?-1:1;N[i]=A[i]/l*s;N[i+1]=A[i+1]/l*s;N[i+2]=A[i+2]/l*s}},
 /* ---- darbe ---- */
 zarar(v,s,X,Z,nx,nz){if(s<.8)return;const yak=Math.hypot(v.x-S.x,v.z-S.z)<60;const c=Math.cos(v.h),S_=Math.sin(v.h),lx=nx*c+nz*S_,lz=-nx*S_+nz*c,w=v.w(X-lx*v.W*.5,Z-lz*v.W*.5,.55);
  if(s<1.6){// sürtünme: kıvılcım ve çizik
   if(!v.iki&&v.hiz()>4&&(v.srt||0)<clock){v.srt=clock+.10;v.hasar=Math.min(99,v.hasar+.12);if(yak){HSR.kivil(w,v,3);if((v.srs||0)<clock){v.srs=clock+.35;VSES.at('m_vur',.14,1.7,w)}}}else if(v===VHC.ak&&(v.srs||0)<clock){v.srs=clock+.4;VSES.vur(v,s)}return}
  if((v.zt||0)>clock&&s<(v.zs||0)*1.15)return;if(v===VHC.ak||yak){VSES.vur(v,s);if(s>6)VSES.at('m_vur',.8,.55,w);if(s>4)HSR.camSes(w,s)}
  v.zt=clock+.22;v.zs=s;const h0=v.hasar,k=v.iki?1.5:1,on=lz>.5?1:lz<-.5?.72:.8;v.hasar=Math.min(100,v.hasar+k*on*(s<4?(s-1.4)*3.2:s<9?8.3+(s-4)*6.2:39+(s-9)*8.5));v.dok=1;
  if(v===VHC.ak){HSR.tr=Math.min(1,HSR.tr+s*.075);const p=v.p;p.ax=clamp(p.ax+lz*-1*Math.min(s*1.6,14),-14,14);p.ay=clamp(p.ay+lx*Math.min(s*1.3,11),-11,11)}
  if(!v.iki&&!v.tekne){const p=v.p,q=[+(X-lx*v.W*.5).toFixed(2),.62,+(Z-lz*v.W*.5).toFixed(2),+lx.toFixed(2),+lz.toFixed(2),+Math.min(s,22).toFixed(1)];
   // gövde sıçrar: önden darbede arkası kalkar, yandan darbede yatar
   p.vp-=lz*Math.min(s,16)*.085;p.vr+=lx*Math.min(s,16)*.075;if(s>5)p.vy+=Math.min(1.5,(s-5)*.13);
   if(s>2.2){v.vurus.push(q);if(v.vurus.length>14){v.vurus.sort((a,b)=>b[5]-a[5]);v.vurus.length=12}VHC.ez(v,...q);v.dai=null}
   const on_=Z<-v.L*.25,ar=Z>v.L*.25,yn=Math.abs(lx)>.6;
   if(s>3.2&&on_)v.farB=(v.farB||0)|(Math.abs(X)<.15||s>9?3:X<0?1:2);
   // cam: 1 ön, 2 sol, 4 sağ, 8 arka; 16 ön cam çatlak
   const cb=v.camB||0;if(yn&&s>5)v.camB=(v.camB||0)|(X<0?2:4);if(ar&&s>7)v.camB|=8;if(on_&&s>6)v.camB|=16;if(on_&&s>13||yn&&s>12)v.camB|=16|(s>16?1:0);
   if(s>7.5&&Math.abs(Math.abs(Z)-v.L*.3)<.75){const i=(Z<0?0:2)+(X<0?0:1);if(!p.pat[i]){p.pat[i]=1;v.lastik=p.pat.slice();if(v===VHC.ak)toast('Lastik patladı','Araç o yana çeker, tutuşu azalır.')}}
   // ön takım: tekerlek açısı bozulur, direksiyon bir yana çeker
   if(on_&&s>6)v.rot=clamp((v.rot||0)+(X<0?-1:X>0?1:0)*(s-5)*.012,-.13,.13);
   // kaput ve bagaj kilidi atar
   if(on_&&s>7)v.kpt=Math.min(1,Math.max(v.kpt||0,.18+(s-7)*.06));if(ar&&s>7)v.bgj=Math.min(1,Math.max(v.bgj||0,.15+(s-7)*.06));
   HSR.parcala(v,s,w,lx,lz,X,Z,(v.camB||0)&~cb);HSR.kur_(v)}
  else if(v.iki&&v===VHC.ak&&yak)HSR.kivil(w,v,8);
  if(v===VHC.ak){if(h0<100&&v.hasar>=100){v.motor=0;v.gec('DAMAGED');toast('Araç kullanılamaz hâlde','İnip telefondan usta çağırabilirsin.')}else if(h0<35&&v.hasar>=35)toast('Motor hasar aldı','Gücü düştü, su kaynatıyor; usta görse iyi olur.');else if(v.hasar>55&&v.motor&&s>6&&h2(clock*10|0,3)<.5){v.motor=0;toast('Motor stop etti','Gaza basınca yeniden çalışır.')}}},
 /* gövdeye bağlı kalıcı görünüm */
 kur_(v){const M=v.M;if(!M?.pos)return;const c=v.camB||0,U=M.U;U.camB.value.set(c&2?1:0,c&4?1:0,c&8?1:0,c&1?2:c&16?1:0);v.kh[2]=Math.max(v.kh[2],0)},
 /* ---- etrafa saçılanlar: tek örneklenmiş ağ, yere düşer, seker, kalır ---- */
 hav(){if(HSR.D)return HSR.D;const N=TEL?110:300,g=new THREE.BoxGeometry(1,1,1),m=new THREE.InstancedMesh(g,SM_({roughness:.35}),N);m.frustumCulled=false;m.castShadow=!TEL;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.setColorAt(0,new THREE.Color('#fff'));m.count=0;scene.add(m);
  const kg=new THREE.BufferGeometry(),K=TEL?60:160;kg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(K*6),3));const km=new THREE.LineSegments(kg,new THREE.LineBasicMaterial({color:new THREE.Color(4,2.1,.6),transparent:true,toneMapped:false}));km.frustumCulled=false;km.visible=false;scene.add(km);
  const c=document.createElement('canvas');c.width=c.height=64;{const x=c.getContext('2d'),r=x.createRadialGradient(32,32,2,32,32,31);r.addColorStop(0,'rgba(255,255,255,.7)');r.addColorStop(.5,'rgba(255,255,255,.25)');r.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=r;x.fillRect(0,0,64,64)}const t=new THREE.CanvasTexture(c),du=[...Array(TEL?16:34)].map((_,i)=>{const o=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,opacity:0,rotation:i*1.3}));o.visible=false;scene.add(o);return{o,t:9}});
  return HSR.D={N,m,L:[],K,km,kv:[],du,di:0,o:new THREE.Object3D,c:new THREE.Color}},
 at(w,v,b,r,o={}){const D=HSR.hav();if(D.L.length>=D.N)D.L.splice(D.L.findIndex(e=>!e.buyuk)>>>0||0,1);const q=v.p,s=Math.sin(v.h),c=Math.cos(v.h),g=.30+Math.random()*.4,a=Math.random()*6.28,h=(o.h??2.2)*(.35+Math.random());D.L.push({x:w[0]+(Math.random()-.5)*(o.y??.5),y:w[1]+(Math.random()-.3)*.3,z:w[2]+(Math.random()-.5)*(o.y??.5),vx:(s*q.u+c*q.w)*g+Math.cos(a)*h,vz:(-c*q.u+s*q.w)*g+Math.sin(a)*h,vy:.8+Math.random()*(o.v??2.6),rx:a,ry:a*2,rz:0,w:(Math.random()-.5)*16,b,r,t:o.t??24+Math.random()*10,d:0,buyuk:o.buyuk})},
 parcala(v,s,w,lx,lz,X,Z,yeniCam){if(Math.hypot(v.x-S.x,v.z-S.z)>70||s<2.6)return;const n=Math.min(TEL?14:34,(s-2)*3|0),R_=v.renk;for(let i=0;i<n;i++){const u=Math.random(),e=.02+Math.random()*.05*Math.min(2,s/6);HSR.at(w,v,[e*2,.012,e],u<.35?'#17181a':u<.55?R_:u<.8?'#dfe8ea':'#8a2018')}
  const cam=(p,k)=>{for(let i=0;i<k;i++)HSR.at(p,v,[.014+Math.random()*.012,.007,.014],'#cfe6e2',{y:.9,h:1.5,t:18})},K=TEL?14:44;if(yeniCam&2)cam(v.w(-v.W,.1,1.15),K);if(yeniCam&4)cam(v.w(v.W,.1,1.15),K);if(yeniCam&8)cam(v.w(0,v.L*.38,1.1),K);if(yeniCam&1)cam(v.w(0,-v.L*.2,1.1),K);
  const bir=(ad,b,r)=>{v.kop??={};if(v.kop[ad])return;v.kop[ad]=1;HSR.at(w,v,b,r,{buyuk:1,t:90,v:2.2,h:1.6})};
  if(s>8&&Math.abs(lz)>.6)bir(lz>0?'ot':'at',[v.W*1.35,.13,.05],R_);if(s>5&&Math.abs(lx)>.5)bir(X<0?'sa':'da',[.20,.13,.10],R_);if(s>6)bir('jk'+(X<0?0:1)+(Z<0?0:1),[.36,.02,.36],'#b9bdc0');if(s>11&&lz>.6)bir('plk',[.50,.012,.11],'#eceee8');
  HSR.kivil(w,v,Math.min(TEL?14:40,s*3|0))},
 kivil(w,v,n){const D=HSR.hav(),p=v.p,s=Math.sin(v.h),c=Math.cos(v.h);for(let i=0;i<n&&D.kv.length<D.K;i++){const a=Math.random()*6.28,h=1+Math.random()*4;D.kv.push({x:w[0],y:w[1]-.1+Math.random()*.2,z:w[2],vx:(s*p.u+c*p.w)*.6+Math.cos(a)*h,vy:.5+Math.random()*3,vz:(-c*p.u+s*p.w)*.6+Math.sin(a)*h,t:.18+Math.random()*.45})}},
 camSes(w,s){if(!AC)return;const b=HSR.cb??=(()=>{const n=AC.sampleRate*.6|0,q=AC.createBuffer(1,n,AC.sampleRate),d=q.getChannelData(0);for(let i=0;i<n;i++){const t=i/n;d[i]=(Math.random()*2-1)*Math.exp(-t*9)*.5}for(let k=0;k<26;k++){const o=(Math.random()**1.6)*n*.75|0,f=2600+Math.random()*5200;for(let i=0;i<1600&&o+i<n;i++)d[o+i]+=Math.sin(i/AC.sampleRate*6.283*f)*Math.exp(-i/260)*.16}return q})();shot.m_cam=b;VSES.at('m_cam',clamp(.10+s*.035,.1,.6),.85+Math.random()*.3,w)},
 duman(x,y,z,k,r,vx=0,vz=0){const D=HSR.hav(),e=D.du[D.di=(D.di+1)%D.du.length];Object.assign(e,{x,y,z,vx,vz,t:0,k,r});e.o.material.color.set(r);e.o.visible=true},
 /* ---- çarpılan araç kütlesiyle savrulur: tekerler kilitli, lastik sürtünmesi yavaşlatır, duvara çarparsa yeniden ezilir ---- */
 it(o,jx,jz,cx,cz){const e=o.sv??=(HSR.sav.push(o),{x:0,z:0,r:0,t:0}),m=o.T.m;e.t=0;e.x+=jx/m;e.z+=jz/m;e.r=clamp(e.r+((cx-o.x)*jz-(cz-o.z)*jx)/(o.p.Iz||m*1.6),-5,5);if(!HSR.sav.includes(o))HSR.sav.push(o);o.kutu(0)},
 savTik(dt){for(const o of HSR.sav.slice()){const e=o.sv;if(!e||o===VHC.ak){HSR.sav.splice(HSR.sav.indexOf(o),1);o.sv=null;continue}const v=Math.hypot(e.x,e.z),mu=(skyI===3?4.2:6.6);if(v>.01){const yol=Math.abs((e.x*Math.sin(o.h)-e.z*Math.cos(o.h))/v),a=Math.min(v,mu*(1-.45*yol)*dt);e.x-=e.x/v*a;e.z-=e.z/v*a}e.r-=Math.sign(e.r)*Math.min(Math.abs(e.r),5.2*dt);o.x+=e.x*dt;o.z+=e.z*dt;o.h+=e.r*dt;e.t+=dt;
   for(const[X,Z,r]of VHC.DAI(o)){const w=o.w(X,Z),p=hit(w[0],w[2],r,o.p.y+.42,o);if(p){const d=Math.hypot(...p);if(d>1e-5){const nx=p[0]/d,nz=p[1]/d,vn=e.x*nx+e.z*nz;o.x+=nx*Math.min(d,.25);o.z+=nz*Math.min(d,.25);if(vn<0){e.x-=nx*vn*1.12;e.z-=nz*vn*1.12;e.r*=.6;if(-vn>1.6)HSR.zarar(o,-vn,X,Z,nx,nz)}}}
    for(const q of VHC.yk){if(q===o||q.tekne||Math.abs(q.p.y-o.p.y)>=2.2)continue;const out=TRF._o;out[0]=out[1]=0;if(!TRF.itOBB(out,w[0],w[2],r,q.x,q.z,q.h,q.iki?.32:q.W,q.L/2))continue;const d=Math.hypot(out[0],out[1]);if(d<1e-5)continue;const nx=out[0]/d,nz=out[1]/d,vn=e.x*nx+e.z*nz;o.x+=nx*Math.min(d,.25);o.z+=nz*Math.min(d,.25);if(vn<0){e.x-=nx*vn*1.1;e.z-=nz*vn*1.1;e.r*=.6}}}
   VPH.suspan(o,Math.min(dt,.033),o.T);if(Math.hypot(e.x,e.z)<.04&&Math.abs(e.r)<.03&&e.t>.5||e.t>8){HSR.sav.splice(HSR.sav.indexOf(o),1);o.sv=null;o.p.vy=o.p.vp=o.p.vr=0;o.kutu(1);if(o.i!==undefined)VHC.yaz_(o)}}},
 /* trafikteki aracı gerçek araca çevir: ezilebilsin, savrulabilsin */
 canla(c,dol_){if(c.tr)return null;if(VHC.A.filter(v=>v.kazali).length>=(TEL?2:4)){const e=VHC.A.filter(v=>v.kazali&&v!==VHC.ak&&!v.acik()).sort((a,b)=>Math.hypot(b.x-S.x,b.z-S.z)-Math.hypot(a.x-S.x,a.z-S.z))[0];if(!e)return null;HSR.sil(e)}
  const v=new Arac({id:'kaza'+(++HSR.s),tip:dol_?'minibus':['sedan','hatch','suv','ticari'][c.ty]||'sedan',x:c.gx,z:c.gz,h:c.hh,renk:'#'+c.c.getHexString(),ad:dol_?'Dolmuş':'Otomobil',sahip:'yabancı',hep:1});v.kazali=1;VHC.ekle(v);v.kutu(0);v.sin=3;VHC.modele(v);v.sv={x:Math.sin(c.hh)*c.cv,z:-Math.cos(c.hh)*c.cv,r:0,t:0};HSR.sav.push(v);c.r=null;VHC.yk.push(v);return v},
 sil(v){VHC.birak_(v);v.kutu(0);const i=VHC.A.indexOf(v);if(i>=0)VHC.A.splice(i,1);VHC.B.delete(v.id);const a=VHC.yk.indexOf(v);if(a>=0)VHC.yk.splice(a,1);const s=HSR.sav.indexOf(v);if(s>=0)HSR.sav.splice(s,1);for(const id of v.eId||[])ETK.sil(id)},
 tik(dt){HSR.tr=Math.max(0,HSR.tr-dt*1.7);HSR.savTik(dt);
  // motordan buhar, sonra kara duman
  for(const v of VHC.yk){if(v.tekne||v.iki||!v.M)continue;for(const[i,k]of[[2,v.kpt],[3,v.bgj]])if(k&&v.kh[i]<k*.75){v.kh[i]=k*(i===2?.45:.4)+(v===VHC.ak&&v.hiz()>6?Math.sin(clock*19+i)*.03:0)}
   if(v.hasar>42&&v.vurus.some(q=>q[2]<0)&&(v.motor||v.hasar>70)){v.dt_=(v.dt_||0)-dt;if(v.dt_<=0){const a=v.hasar>78,w=v.w((h2(clock*20|0,1)-.5)*.7,-v.L*.36,.95),s=Math.sin(v.h),c=Math.cos(v.h);v.dt_=a?.13:.22;HSR.duman(w[0],w[1],w[2],a?1.5:.9,a?'#2b2c2e':'#dfe3e6',(s*v.p.u)*.35+.3,(-c*v.p.u)*.35)}}}
  if((HSR.kt=(HSR.kt||0)-dt)<=0){HSR.kt=2;/* taksi ve kendi süren araç enkazda takılmasın: çekici kaldırır */if(VHC.oto&&VHC.ak&&VHC.ak.hiz()<.8){if((HSR.tk=(HSR.tk||0)+1)>2){HSR.tk=0;for(const v of VHC.A.filter(v=>v.kazali&&Math.hypot(v.x-VHC.ak.x,v.z-VHC.ak.z)<10))HSR.sil(v)}}else HSR.tk=0;for(const v of VHC.A)if(v.kazali&&v!==VHC.ak&&!v.acik())v.bk_=(v.bk_||0)+2;for(const v of VHC.A.filter(v=>v.kazali&&v.bk_>150&&Math.hypot(v.x-S.x,v.z-S.z)>45))HSR.sil(v);for(const v of VHC.A.filter(v=>v.kazali&&v!==VHC.ak&&!v.acik()))if(Math.hypot(v.x-S.x,v.z-S.z)>140)HSR.sil(v)}
  const D=HSR.D;if(!D)return;const o=D.o;let n=0;D.L=D.L.filter(e=>(e.t-=dt)>0);for(const e of D.L){if(!e.d){e.vy-=9.8*dt;e.x+=e.vx*dt;e.y+=e.vy*dt;e.z+=e.vz*dt;e.rx+=e.w*dt;e.ry+=e.w*.7*dt;if(e.vy<0){const g=ground(e.x,e.z,e.y+.6)+e.b[1]*.5+.004;if(e.y<=g){e.y=g;if(e.vy<-1){e.vy*=-.28;e.vx*=.6;e.vz*=.6;e.w*=.5}else{e.vy=0;const f=Math.exp(-dt*7);e.vx*=f;e.vz*=f;e.rx=0;e.rz=0;if(Math.hypot(e.vx,e.vz)<.08)e.d=1}}}}const k=Math.min(1,e.t);o.position.set(e.x,e.y,e.z);o.rotation.set(e.rx,e.ry,e.rz);o.scale.set(e.b[0]*k,e.b[1]*k,e.b[2]*k);o.updateMatrix();D.m.setMatrixAt(n,o.matrix);D.m.setColorAt(n++,D.c.set(e.r))}D.m.count=n;if(n){D.m.instanceMatrix.needsUpdate=true;D.m.instanceColor.needsUpdate=true}
  D.kv=D.kv.filter(e=>(e.t-=dt)>0);D.km.visible=D.kv.length>0;if(D.kv.length){const P=D.km.geometry.attributes.position;D.kv.forEach((e,i)=>{e.vy-=9.8*dt;e.x+=e.vx*dt;e.y+=e.vy*dt;e.z+=e.vz*dt;P.setXYZ(i*2,e.x,e.y,e.z);P.setXYZ(i*2+1,e.x-e.vx*.028,e.y-e.vy*.028,e.z-e.vz*.028)});P.needsUpdate=true;D.km.geometry.setDrawRange(0,D.kv.length*2)}
  for(const e of D.du){if(!e.o.visible)continue;e.t+=dt;const u=e.t/2.6;if(u>=1){e.o.visible=false;continue}const f=Math.exp(-dt*1.2);e.vx*=f;e.vz*=f;e.x+=(e.vx+.25)*dt;e.z+=e.vz*dt;e.y+=(1.25-u*.5)*dt;e.o.position.set(e.x,e.y,e.z);e.o.scale.setScalar(.35+u*1.9*e.k);e.o.material.opacity=.55*Math.min(1,u*8)*(1-u)}},
 sars(c){const t=HSR.tr*HSR.tr;if(t<.002)return;const q=clock;c.position.x+=Math.sin(q*61)*t*.11;c.position.y+=Math.sin(q*73+1)*t*.10;c.position.z+=Math.sin(q*67+2)*t*.11;c.rotateZ(Math.sin(q*53)*t*.035)}};
VHC.zarar=HSR.zarar;VHC.ez=HSR.ez;
/* ezilen burun kısalır: çarpışma daireleri de geri çekilir */
{const D0=VHC.DAI;VHC.DAI=v=>{if(v.dai)return v.dai;const L_=D0(v);if(v.iki||!v.vurus.length)return L_;for(const q of L_){let e=0;for(const[x,,z,nx,nz,s]of v.vurus)if(Math.abs(nz)>.7&&Math.sign(z)===Math.sign(q[1])&&Math.abs(q[1])>v.L*.3&&(Math.abs(x)<.2||Math.sign(x)===Math.sign(q[0])))e=Math.min(.42,e+HSR.derin(v,s,z,0)*.7);q[1]-=Math.sign(q[1])*e}return v.dai=L_};
 const m0=VHC.modele;VHC.modele=v=>{const y=!v.M,M=m0.call(VHC,v);if(y&&!v.iki&&!v.tekne)HSR.kur_(v);return M};
 const c0=VHC.ciz;VHC.ciz=(v,dt)=>{c0.call(VHC,v,dt);const z=v.M?.tz;if(z&&!v.iki)for(let i=0;i<2;i++){const d=v.M.te[i].d;d.position.z=v.M.S.wf+z[i];d.rotation.y+=(i?1:-1)*z[i]*1.1+(v.rot||0)*.6;d.rotation.z=(i?-1:1)*z[i]*.7}};
 const o0=VHC.onar;VHC.onar=v=>{v.camB=0;v.rot=0;v.kpt=v.bgj=0;v.kop={};v.dai=null;v.kh[2]=v.kh[3]=0;const r=o0.call(VHC,v);if(v.M?.icH){const p=HSR.ana(v.M).geometry.attributes.position;p.array.set(v.M.icH);p.needsUpdate=true;v.M.tz=[0,0]}HSR.kur_(v);return r};
 /* esneklik hıza bağlı: hafif vuruşta sekme, ağır kazada enerji sacda kalır */
 const g0=VHC.girdi;VHC.girdi=v=>{const g=g0.call(VHC,v);if(v.rot&&!v.tekne)g.dir=clamp((g.dir||0)+v.rot*2.2,-1,1);return g}}
