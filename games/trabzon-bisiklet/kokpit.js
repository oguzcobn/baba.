'use strict';
/* ==== Kokpit (v73): sürücünün gözünden araç içi, direksiyon ve onu tutan eller ====
   Eller: parmaklar simidin gerçek yüzeyine değene kadar boğum boğum bükülür (KPT.coz); simit dönünce el onunla döner,
   kolun yetmediği yerde öbür el tutarken bu el bırakır, simidin dışından dolaşır ve yeniden kavrar (KPT.eller).
   İç mekân yalnız oyuncunun bindiği araçta kurulur; ölçüler ve düzen temsilîdir, marka yoktur. */
const KPT={C:{},RR:.0155,DON:4.2,
 /* simidin görünen açısı: tekerle aynı oranda, eller yetişebilsin diye en çok ~7 rad/sn */
 psi(v,dt){if(v.psT===clock)return v.psi;const h=-(v.p.dir||0)/v.T.dir*KPT.DON;if(v.psi===undefined){v.psi=h;v.psv=0}v.psT=clock;const d=Math.min(dt||0,.05);if(d>0){const e=v.psi;v.psi+=clamp((h-v.psi)*(1-Math.exp(-d*16)),-7*d,7*d);v.psv=lerp(v.psv||0,(v.psi-e)/d,.35)}return v.psi},
 /* ---- kavrama çözümü: simit düzleminde (z sürücüye), sağ el saat 3, sol el saat 9 ---- */
 coz(k,R){const id=k+R.toFixed(3);if(KPT.C[id])return KPT.C[id];const B=ANI.R.b,s=k==='L_'?-1:1,rr=KPT.RR,bp=n=>B[k+n].bp;
  const d=_v(-.20,.30,-.93).normalize(),p=_v(-1,-.02,.21).normalize(),e=ANI.yonQ(k,[[d.x,d.y,d.z],[p.x,p.y,p.z],[0,0,0]]),q=e.q,ax=e.ax,D=_v(d.x*s,d.y,d.z),A=_v(p.x*s,p.y,p.z);
  // simit ekseni avuçta, parmak köklerinin hemen önünden geçer
  const G=_v(s*R,0,0),orta=bp('Finger2').clone().add(bp('Finger3')).multiplyScalar(.5).sub(bp('Hand')).applyQuaternion(q),el=G.clone().addScaledVector(A,-(rr+.0135)).addScaledVector(D,-.004).sub(orta);
  const uz=X=>Math.hypot(Math.hypot(X.x,X.y)-R,X.z),seg=(a,b)=>{let m=9;for(let i=1;i<=6;i++)m=Math.min(m,uz(_v().lerpVectors(a,b,i/6)));return m},T=[];
  for(let f=1;f<5;f++){const n=['','1','2'].map(j=>bp('Finger'+f+j)),v=[n[1].clone().sub(n[0]),n[2].clone().sub(n[1])];v.push(v[1].clone().multiplyScalar(f===4?.95:.90));let J=n[0].clone().sub(bp('Hand')).applyQuaternion(q).add(el),t0=0;const th=[];
   v.forEach((w,j)=>{const c=rr+[.0092,.0080,.0072][j]*(f===4?.88:1),en=[1.25,1.72,1.05][j];let t=t0+(j?.02:-.12),son=t;const uc=t=>w.clone().applyQuaternion(q).applyAxisAngle(ax,t).add(J);for(;t<=t0+en;t+=.02){if(seg(J,uc(t))<c)break;son=t}th.push(son);J=uc(son);t0=son});T.push(th)}
  // başparmak: simidin sürücüye bakan yüzünde, içe ve yukarı uzanır; küçük rastgele adımlarla en iyi üç yön aranır
  const n=['','1','2'].map(j=>bp('Finger0'+j)),b=[n[1].clone().sub(n[0]),n[2].clone().sub(n[1])];b.push(b[1].clone().multiplyScalar(.88));const b0=b.map(w=>w.clone().applyQuaternion(q)),J0=n[0].clone().sub(bp('Hand')).applyQuaternion(q).add(el),L_=b.map(w=>w.length());let r=7;const rn=()=>(r=(r*16807)%2147483647)/2147483647-.5;
  const nk=(yay,h)=>{const a=(s>0?0:Math.PI)+s*yay/R,q=R+Math.cos(h)*(rr+.0095);return _v(Math.cos(a)*q,Math.sin(a)*q,Math.sin(h)*(rr+.0095))},H1=nk(.030,1.75),H2=nk(.053,2.15);
  const puan=U=>{let J=J0,c=0;const P=[];U.forEach((u,j)=>{const K=J.clone().addScaledVector(u,L_[j]),m=seg(J,K),g=rr+[.012,.0105,.0092][j];c+=m<g?(g-m)*(g-m)*9e4:0;const o=(j?U[j-1]:b0[0].clone().normalize()).dot(u),e=Math.cos([.75,.80,.95][j]);c+=o<e?(e-o)*(e-o)*40:0;J=K;P.push(K)});return c+P[1].distanceToSquared(H1)*2500+P[2].distanceToSquared(H2)*1800};
  let U=b0.map(w=>w.clone().normalize()),en=puan(U);
  /* aynı arama, nesne üretmeden: araca her binişte ve her şoförde 60–100 ms takılma yapıyordu */
  {const S_=Math.sqrt,X=new Float64Array(9),Y=new Float64Array(9),B0=b0[0].clone().normalize(),gk=[.012,.0105,.0092].map(v=>rr+v),ek=[.75,.80,.95].map(Math.cos);U.forEach((u,j)=>u.toArray(X,j*3));
   const pu=()=>{let x=J0.x,y=J0.y,z=J0.z,c=0,ox=B0.x,oy=B0.y,oz=B0.z,hx=0,hy=0,hz=0;for(let j=0;j<3;j++){const a=Y[j*3],b=Y[j*3+1],d=Y[j*3+2],l=L_[j],kx=x+a*l,ky=y+b*l,kz=z+d*l;let m=9;for(let i=1;i<7;i++){const t=i/6,px=x+(kx-x)*t,py=y+(ky-y)*t,pz=z+(kz-z)*t,w=S_(px*px+py*py)-R,e=S_(w*w+pz*pz);if(e<m)m=e}if(m<gk[j])c+=(gk[j]-m)*(gk[j]-m)*9e4;const o=ox*a+oy*b+oz*d;if(o<ek[j])c+=(ek[j]-o)*(ek[j]-o)*40;ox=a;oy=b;oz=d;x=kx;y=ky;z=kz;if(j===1){hx=x-H1.x;hy=y-H1.y;hz=z-H1.z}}const ux=x-H2.x,uy=y-H2.y,uw=z-H2.z;return c+(hx*hx+hy*hy+hz*hz)*2500+(ux*ux+uy*uy+uw*uw)*1800};
   for(let i=0;i<2600;i++){const k=1-i/2600,a=.5*k*S_(k)+.01;for(let j=0;j<9;j+=3){const x=X[j]+rn()*a,y=X[j+1]+rn()*a,z=X[j+2]+rn()*a,l=1/(S_(x*x+y*y+z*z)||1);Y[j]=x*l;Y[j+1]=y*l;Y[j+2]=z*l}const c=pu();if(c<en){en=c;X.set(Y)}}U.forEach((u,j)=>u.fromArray(X,j*3))}
  const bq=U.map((u,j)=>_q().setFromUnitVectors(b0[j].clone().normalize(),u).multiply(q));
  return KPT.C[id]={el,q,ax,T,bq,s,en}},
 _r:new THREE.Quaternion(),_t:new THREE.Quaternion(),
 /* eli simidin g açısına koy. ac: parmak açıklığı 0..1, uz: simitten uzaklık (m) */
 koy(o,ic,k,g,ac,uz,w=1){const C=KPT.coz(k,ic.R),D=g-(C.s>0?0:Math.PI),r=KPT._r.setFromAxisAngle(_v(0,0,1),D),t=KPT._t.setFromAxisAngle(_v(1,0,0),-ic.eg).multiply(r);const H=C.el.clone();if(uz){H.x+=C.s*uz*.75;H.z+=uz}H.applyQuaternion(t).add(ic.dm);
  const E={q:{}};E.h=t.clone().multiply(C.q);for(let f=1;f<5;f++)['','1','2'].forEach((j,i)=>{const a=C.T[f-1][i]*(1-ac*(.55+.12*i));E.q['Finger'+f+j]=t.clone().multiply(_q().setFromAxisAngle(C.ax,a).multiply(C.q))});['','1','2'].forEach((j,i)=>E.q['Finger0'+j]=t.clone().multiply(C.bq[i].clone().slerp(C.q,ac*.5)));KPT.uygula(o,k,H,E,C.s,w)},
 uygula(o,k,H,E,s,w){const B=ANI.R.b;let P=ANI.zincir(o);{/* kol yetmezse omuz öne uzanır */const S_=P[k+'UpperArm'],l=B[k+'Forearm'].bp.distanceTo(B[k+'UpperArm'].bp)+B[k+'Hand'].bp.distanceTo(B[k+'Forearm'].bp),c=k+'Clavicle';for(let i=0;i<3;i++){const ek=S_.distanceTo(H)-l*.965;if(ek<=0||!o.q[c])break;const a=_v().subVectors(S_,P[c]),b=_v().subVectors(H,S_).normalize().multiplyScalar(Math.min(ek,.03)*1.2*w).add(a);o.q[c].premultiply(_q().setFromUnitVectors(a.normalize(),b.normalize()));P=ANI.zincir(o)}KPT.eks=S_.distanceTo(H)-l*.998}const T=P[k+'Hand'].clone().lerp(H,w);ANI.ik(o,k+'UpperArm',k+'Forearm',k+'Hand',T,_v(s*.72,-1,.12));o.q[k+'Hand'].slerp(E.h,w);
  /* bilek burkulmasın: elin dönüşünün bir bölümünü önkol üstlenir */const on=o.q[k+'Forearm'],e=_v().subVectors(B[k+'Hand'].bp,B[k+'Forearm'].bp).normalize(),f=on.clone().invert().multiply(o.q[k+'Hand']),z=_q().set(0,0,0,1),c=f.x*e.x+f.y*e.y+f.z*e.z,m=Math.hypot(c,f.w)||1;z.set(e.x*c/m,e.y*c/m,e.z*c/m,f.w/m);if(z.w<0)z.set(-z.x,-z.y,-z.z,-z.w);on.multiply(_q().slerp(z,.55));
  for(const n in E.q)if(o.q[k+n])o.q[k+n].slerp(E.q[n],w)},
 /* simit kolları (simide göre açı): el bunların üstüne basmaz */
 bos(ic,a){for(let i=0;i<3;i++)for(const A of ic.kl||[0,Math.PI,-Math.PI/2]){const d=Math.atan2(Math.sin(a-A),Math.cos(a-A));if(Math.abs(d)<.37)a+=(d<0?-1:1)*.375-d}return a},
 N:.32,
 /* sağ elin rahat aralığı -0.80..1.25 rad (saat 5–12.30); sol el aynadaki hâli */
 eller(o,v,dt){const ic=v.M.ic,ps=KPT.psi(v,dt),hz=v.psv||0;ic.dn.rotation.z=ps;const E=v.el??={L_:{a:KPT.bos(ic,Math.PI-KPT.N-ps),t:1,g:0},R_:{a:KPT.bos(ic,KPT.N-ps),t:1,g:0},dn:0};E.dn=Math.abs(hz)<.25?E.dn+(dt||0):0;
  for(const k of['R_','L_']){const e=E[k],d=E[k==='R_'?'L_':'R_'],s=k==='R_'?1:-1,yr=g=>s>0?g:Math.PI-g,sar=x=>Math.atan2(Math.sin(x-.45),Math.cos(x-.45))+.45,g=sar(yr(e.a+ps)),yn=hz*s;
   if(e.t>=1&&d.t>=1&&!e.vt){let h=null;if(g<-.80&&yn<=.3)h=yn<-.3?1.05:KPT.N;else if(g>1.25&&yn>=-.3)h=yn>.3?-.40:KPT.N;else if(g<-1.1||g>1.55)h=KPT.N;else if(E.dn>.55&&Math.abs(g-KPT.N)>.40)h=KPT.N;
    if(h!==null){/* öbür elin üstüne basma */const oG=sar(yr(d.a+ps));if(Math.abs(oG-h)<.62)h=oG+(h>oG?.62:-.62);e.t=0;e.T=clamp(.34-Math.abs(hz)*.018,.20,.34);e.g0=g;e.a1=KPT.bos(ic,yr(h)-ps-hz*e.T*.5)}}
   let G=g,ac=0,uz=0;if(e.t<1){e.t=Math.min(1,e.t+(dt||0)/e.T);const u=sm(.12,.88,e.t),g1=sar(yr(e.a1+ps));G=lerp(e.g0,g1,u);ac=sm(0,.24,e.t)*(1-sm(.74,1,e.t));uz=.058*Math.sin(Math.PI*clamp(e.t,0,1));if(e.t>=1){e.a=e.a1;G=g1}}
   // elle vites: sağ el topuza gider
   if(s>0){const vt=v.man&&v.p.vg>.02&&Math.abs(v.p.u)>1?1:0;if(vt)e.vs=.42;else e.vs=Math.max(0,(e.vs||0)-(dt||0));e.vk=(e.vk||0)+((e.vs>0?1:0)-(e.vk||0))*Math.min(1,(dt||0)*9);e.vt=e.vk>.03}
   if(e.vt&&s>0){const w=sm(0,1,e.vk);KPT.koy(o,ic,k,yr(G),Math.sin(w*Math.PI)*.8,.05*Math.sin(w*Math.PI),1);const t=ic.tp||_v(.02,ic.fl+.43,ic.hz-.29);ANI.el(o,k,_v(t.x+.012,t.y+.052,t.z+.078),w,_v(.8,-1,.1),KPT.TP)}else KPT.koy(o,ic,k,yr(G),ac,uz)}},
 TP:[[-.22,-.42,-.88],[-.10,-1,.30],[.42,1.05,1.5]],
 /* kesit süpürme: P(x) = [[z,y],...]; x boyunca yumuşak yüzey */
 kesit(P,x0,x1,n){const m=P(x0).length,p=[],ix=[];for(let i=0;i<=n;i++){const x=lerp(x0,x1,i/n);for(const[z,y]of P(x))p.push(x,y,z)}for(let i=0;i<n;i++)for(let j=0;j<m-1;j++){const a=i*m+j,b=a+m;ix.push(a,a+1,b,b,a+1,b+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g},
 egr(L_,n){return new THREE.CatmullRomCurve3(L_.map(([z,y])=>_v(0,y,z)),false,'centripetal').getPoints(n).map(q=>[q.z,q.y])},
 yk(w,h,r){const s=new THREE.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,Math.PI*1.5);return s},
 plk(w,h,d,r,b=.003){return new THREE.ExtrudeGeometry(KPT.yk(w-b*2,h-b*2,r),{depth:Math.max(.001,d-b*2),bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:5}).translate(0,0,b)},
 /* oyuncunun aracı: sade iç mekânın yerine ayrıntılısı geçer (ezilmiş araçta sade kalır) */
 tik(dt){const v=VHC.ak,M=v?.M;if(!M||v.iki||v.tekne||v.T.oto)return;if(M.ic.det){if(M.ic.sus)KBN.susTik(M.ic.sus,v.p,dt||.016);return}if(M.icH)return;const e=M.ic,n=vIc(v,M.S,M.sl,M.HT,1);M.g.add(n.g);e.g.visible=false;for(const q of M.kapi)for(const c of q.children)if(c.userData.kdi)c.visible=false;M.ic0=e;M.ic=n;
  /* dış aynaların camı kapıyla birlikte döner */const A=M.S.ayn;if(A)for(const j of[0,1]){const s=j?1:-1,K=M.kapi[j],m=new THREE.Mesh(new THREE.PlaneGeometry(.166,.096),AYNA.mat(2+j,.166,.096));m.position.set(s*A[0]-K.position.x,A[1]-K.position.y,A[2]+.0358-K.position.z);K.add(m);n.ay.push(m.material);n.ayP[2+j]=[s*A[0],A[1],A[2]+.10]}
  vGosterge(v);v.nvt=0}};
