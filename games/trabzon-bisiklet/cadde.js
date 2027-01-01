'use strict';
/* ==== Kahramanmaraş Caddesi (MRS): Mumcular Sokak – Meydan arası 1,3 km.
   Yol ekseni, 300'ü aşkın bina parseli, ara sokaklar, dolmuş durakları ve sur izi haritadan (cadde_veri.js). Cumhuriyet Caddesi – Meydan arası yaya: dökme agrega zemin,
   ortada acil araç geçidi, iki yanda ağaç; zemin kat cepheleri tuğla ya da ahşap kaplı (belediye duyurularına göre). Kat sayısı, renk, tabela ve eşya yeri temsilîdir; gerçek işletme adı yoktur. ==== */
const MRS={
 W:[[-1092,6.4],[-700,7.4],[-560,7],[-394,8.6]], // araç yolu genişliği: [x sınırı, m]
 en(x){for(const[a,w]of MRS.W)if(x<a)return w;return 7},
 on(x,z){const R=CDV.R;let m=1e9;if(x<-1370||x>-10||z<-260||z>40)return 1e9;for(let i=1;i<R.length;i++){const d=segDist(x,z,R[i-1],R[i]);if(d<m)m=d}return m},
 ic(P,x,z){let c=false;for(let n=P.length,i=0,j=n-2;i<n;j=i,i+=2)if((P[i+1]>z)!==(P[j+1]>z)&&x<(P[j]-P[i])*(z-P[i+1])/(P[j+1]-P[i+1])+P[i])c=!c;return c},
 uz(P,x,z){let m=1e9;for(let n=P.length,i=0,j=n-2;i<n;j=i,i+=2){const ax=P[j],az=P[j+1],dx=P[i]-ax,dz=P[i+1]-az,px=x-ax,pz=z-az;let t=(px*dx+pz*dz)/(dx*dx+dz*dz);t=t<0?0:t>1?1:t;const u=px-dx*t,v=pz-dz*t,d=u*u+v*v;if(d<m)m=d}m=Math.sqrt(m);return MRS.ic(P,x,z)?-m:m},
 /* oyunda ayrıca modellenmiş yerler: bu parseller elle yapılmış binaya bırakılır */
 OZ:[[-605,-113,3],[-197,-101,3],[-147,-68,8],[-77,-57,8],[-80,-76,6],[-278,-85,5],[-973,-200,3],[-508.6,-107.1,8],[-250.1,-117.4,4],[-909,-190,3]],
 plat(){const Z=MRS.OZ;CDV.B=CDV.B.filter(b=>!Z.some(([x,z,r])=>MRS.uz(b[0],x,z)<(r>3?1:.5))&&!Object.values(YPL.B).some(y=>{const P=b[0];let n=0;for(let i=0;i<P.length;i+=2)n+=y.p.d(P[i],P[i+1])>.8;return n>1||y.bl.some(([a,c,e,f])=>MRS.ic(P,...y.p.W((a+c)/2,(e+f)/2)))}));
  const kutu=CDV.B.map(([P])=>{const w=[];for(let i=0;i<P.length;i+=2)w.push([P[i],P[i+1]]);w.bb=[Math.min(...w.map(q=>q[0])),Math.min(...w.map(q=>q[1])),Math.max(...w.map(q=>q[0])),Math.max(...w.map(q=>q[1]))];SHQ.push(w);return w});
  const yak=(x,z,m)=>kutu.some((w,i)=>x>w.bb[0]-m&&x<w.bb[2]+m&&z>w.bb[1]-m&&z<w.bb[3]+m&&MRS.uz(CDV.B[i][0],x,z)<m);
  OSM.blds=OSM.blds.filter(b=>Z.some(([x,z,r])=>r>3&&Math.hypot(b[0]-x,b[1]-z)<14)||!(MRS.on(b[0],b[1])<34||yak(b[0],b[1],Math.min(b[2],b[3])/2+.6)));
  /* yollar: caddenin kopuk parçaları kalkar, tek eksen gelir */
  const R=CDV.R,O=[],kes=(r,f)=>{let c=[];const bit=()=>{let L=0;for(let i=1;i<c.length;i++)L+=Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]);if(L>12){const e=r.slice();e[2]=c;O.push(e)}c=[]};const P=r[2];P.forEach((q,i)=>{if(i){const a=P[i-1],n=Math.ceil(Math.hypot(q[0]-a[0],q[1]-a[1])/3);for(let k=1;k<n;k++){const m=[lerp(a[0],q[0],k/n),lerp(a[1],q[1],k/n)];if(f(m)){if(c.length&&k>1)c.push([lerp(a[0],q[0],(k-1)/n),lerp(a[1],q[1],(k-1)/n)]);bit();c.kes=1}else if(c.kes&&!c.length)c.push(m)}}if(f(q)){bit();c.kes=1}else c.push(q)});bit()};
  for(const r of OSM.roads){const p=r[2];if(!p.some(q=>MRS.on(...q)<48)){O.push(r);continue}const n=p.filter(q=>MRS.on(...q)<10).length/p.length;
   if(r[3]==='Kahramanmaraş Caddesi'||r[0]===1&&!r[3]&&n>.6)continue;
   if(r[0]===1&&!r[3]){kes(r,q=>q[0]>-1318&&q[0]<-1100&&MRS.on(...q)<10||q[0]>-410&&q[0]<-330&&q[1]>-141&&q[1]<-100);continue}
   const bin=q=>CDV.B.some(b=>MRS.uz(b[0],...q)<.4);if(r[3]){r[0]===0?kes(r,bin):O.push(r);continue}
   kes(r,q=>MRS.on(...q)<46||bin(q))}
  for(const r of O)if(r[0]===1&&!r[3]&&Math.hypot(r[2].at(-1)[0]+404,r[2].at(-1)[1]+396)<30)r[2].unshift([-395.6,-134]);
  for(const r of O)if(!r[3]&&r[0]===1&&r[2].some(q=>Math.hypot(q[0]+2409,q[1]-45)<20)&&r[2][0][0]>-1400)r[2].unshift(R[0]);
  let c=[R[0]];for(let i=1;i<R.length&&R[i-1][0]<-396;i++){c.push(R[i]);const w=MRS.en(R[i-1][0]+1),s=i+1<R.length&&R[i][0]<-396?MRS.en(R[i][0]+1):0;if(s!==w){O.push([1,w,c,'Kahramanmaraş Caddesi',w]);c=[R[i]]}}
  O.push([1,7,[...R.filter(q=>q[0]>-397),[-31,-52]],'Kahramanmaraş Caddesi']);
  for(const[t,w,p,ad]of CDV.Y){const m=p.length>>1,o=[(p[m-1][0]+p[m][0])/2,(p[m-1][1]+p[m][1])/2];if(O.some(r=>r[2].some((q,i)=>i&&segDist(...o,r[2][i-1],q)<4)))continue;kes([t,w,p,ad,w],q=>CDV.B.some(b=>MRS.uz(b[0],...q)<.1))}
  /* son süzgeç: hiçbir sokak parselin içinden geçmez */{const S=O.splice(0),bin=q=>MRS.on(...q)<75&&CDV.B.some(b=>MRS.uz(b[0],...q)<.2);for(const r of S)r[0]===0&&r[2].some(q=>q[0]>-1420&&q[0]<20&&q[1]>-420&&q[1]<120)?kes(r,bin):O.push(r)}
  OSM.roads=O},
 yol(RD){for(const r of RD)if(r.nm==='Kahramanmaraş Caddesi'&&r.t!=='walk'){const x=r.p[r.p.length>>1][0];/* PTT önü bugün de bazalt arnavut kaldırımı (Commons fotoğrafı) */if(x>-690){r.asf=0;r.tex='cobble';r.sira=1}else r.asf=1;r.t='street';r.c=1;r.kk=1;r.ow=-1;r.tyn=1;r.mrs=1}else if(r.nm==='Kahramanmaraş Caddesi')r.mrs=2;
  for(const r of RD){const q=r.p[r.p.length>>1];if(r.t!=='main'&&q[0]>-770&&q[0]<-390&&q[1]>-215&&q[1]<30){r.kk=1;if(r.t==='lane'||r.sira)r.sira=1}}
  return RD.flatMap(r=>{if(r.t==='main'||r.t==='bridge'||r.mrs||r.ow)return[r];const f=q=>MRS.on(...q)<75&&CDV.B.some(b=>MRS.uz(b[0],...q)<0);if(!r.p.some(f))return[r];const O=[];let c=[];for(const q of[...r.p,null])if(!q||f(q)){if(c.length>2)O.push({...r,p:c});c=[]}else c.push(q);return O})},
 /* zemin rengi için yapı yoğunluğu */
 yog:()=>CDV.B.map(([P])=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<P.length;i+=2){x0=Math.min(x0,P[i]);x1=Math.max(x1,P[i]);z0=Math.min(z0,P[i+1]);z1=Math.max(z1,P[i+1])}return[(x0+x1)/2,(z0+z1)/2,(x1-x0)*2.5,z1-z0]}),
 kaba:(x,z)=>MRS.on(x,z)<14,
 REN:['#e8dfcd','#d9d6cc','#d9c48d','#8fa0a8','#c9b698','#efe9dc','#a9adab','#cf9a80','#e3dcd0','#b7a58c'],
 /* fotoğrafta görülen yapılar: [x, z, renk, kat, cam cephe] */
 FOTO:[[-657,-150,'#c79f82',5,0],[-540,-115,'#8d9092',3,1],[-564,-121,'#cf8a78',7,0],[-683,-129,'#e9dfca',6,0],[-638,-116,'#d3a184',5,0],[-395,-208,'#ece4d2',6,0]],
 /* parselleri şehrin parça sistemine basar: aynı cephe dokusu, gerçek taban şekli */
 bina(){let n=0;for(const b of CDV.B){const[P,E,fl0,ad]=b,fl=b[2]=(MRS.FOTO.find(f=>MRS.uz(P,f[0],f[1])<1)||[])[3]||fl0,N=P.length/2,q=[];for(let i=0;i<N;i++)q.push([P[2*i],P[2*i+1]]);const hs=q.map(p=>hAt(...p)),lo=Math.min(...hs),cx=q.reduce((s,p)=>s+p[0],0)/N,cz=q.reduce((s,p)=>s+p[1],0)/N;
   let ref=hAt(cx,cz),kc=E.search(/[co]/);if(kc>=0){const A=q[kc],B=q[(kc+1)%N],l=Math.hypot(B[0]-A[0],B[1]-A[1]);ref=hAt((A[0]+B[0])/2+(B[1]-A[1])/l*3,(A[1]+B[1])/2-(B[0]-A[0])/l*3)}
   const yg=ref+.3,top=yg+fl*3+.8,base=lo-1.5,C=chunk(cx,cz),h=h2(cx*.7,cz*1.3),ft=MRS.FOTO.find(f=>MRS.uz(P,f[0],f[1])<1),of=ft?!!ft[4]:!!ad||kc>=0&&h>.86,m=of?C.w2:C.w,col=rgb(ft?ft[2]:MRS.REN[h*97%10|0]),uo=(h*53%8|0)/8;b.yg=yg;b.top=top;b.q=q;b.h=h;
   for(let k=0;k<N;k++){const A=q[k],B=q[(k+1)%N],l=Math.hypot(B[0]-A[0],B[1]-A[1]);if(l<.25)continue;const nx=(B[1]-A[1])/l,nz=-(B[0]-A[0])/l,t=E[k],kor=t==='d'||t==='k'&&l<5||l<1.9,U=Math.max(1,Math.round(l/3.2))/8,ky=top-.8,duz=[uo,.992,uo+U,.992,uo+U,.997,uo,.997];
    const gm=Math.max(hs[k],hs[(k+1)%N],hAt((A[0]+B[0])/2,(A[1]+B[1])/2)),ys=kor?ky-.1:clamp(yg+3*Math.ceil((gm-yg-.75)/3),base+.1,ky-.1);
    quad(m,[B[0],base,B[1]],[A[0],base,A[1]],[A[0],ys,A[1]],[B[0],ys,B[1]],[nx,0,nz],col.map(v=>v*.86),duz,.62);if(!kor){quad(m,[B[0],ys,B[1]],[A[0],ys,A[1]],[A[0],ky,A[1]],[B[0],ky,B[1]],[nx,0,nz],col,[uo,(ys-yg)/24,uo+U,(ys-yg)/24,uo+U,(ky-yg)/24,uo,(ky-yg)/24],.9);if(!of&&fl>1&&l>3)BREC.push([B[0],B[1],A[0],A[1],yg,fl,nx,nz,uo*8,U*8,col,t==='c'||t==='s'?1:0])}
    quad(m,[B[0],ky,B[1]],[A[0],ky,A[1]],[A[0],top,A[1]],[B[0],top,B[1]],[nx,0,nz],col,duz);
    // parapet içi ve harpuşta
    quad(C.r,[A[0],top-.75,A[1]],[B[0],top-.75,B[1]],[B[0],top,B[1]],[A[0],top,A[1]],[-nx,0,-nz],[.42,.40,.37],[0,0,0,0,0,0,0,0]);
    block((A[0]+B[0])/2-nx*.35,(A[1]+B[1])/2-nz*.35,l/2,.35,(B[0]-A[0])/l,(B[1]-A[1])/l,top);
    if(t==='c'||t==='s'){const nb=Math.max(1,Math.round(l/(t==='c'?4.6:5.6)));for(let i=0;i<nb;i++){if(t==='s'&&h2(cx+i,k)<.35)continue;const a=[lerp(A[0],B[0],i/nb)+nx*.12,lerp(A[1],B[1],i/nb)+nz*.12],c=[lerp(A[0],B[0],(i+1)/nb)+nx*.12,lerp(A[1],B[1],(i+1)/nb)+nz*.12],ya=hAt(...a)+.2,yb=hAt(...c)+.2,yt=Math.max(ya,yb)+(t==='c'?2.75:3.4),w=h2(cx*3+i*7,cz+k)*16|0,u=(w%4)/4,v=1-((w>>2)+1)/4,vh=t==='c'?.17:.249;
      quad(C.s,[c[0],yb,c[1]],[a[0],ya,a[1]],[a[0],yt,a[1]],[c[0],yt,c[1]],[nx,0,nz],WHITE,[u,v,u+.25,v,u+.25,v+vh,u,v+vh]);quad(C.r,[c[0],yb-2.4,c[1]],[a[0],ya-2.4,a[1]],[a[0],ya+.02,a[1]],[c[0],yb+.02,c[1]],[nx,0,nz],[.5,.48,.45],[0,0,0,0,0,0,0,0])}}}
   const al=Math.abs(q.reduce((s,p,i)=>{const n=q[(i+1)%N];return s+p[0]*n[1]-n[0]*p[1]},0))/2,kir=N===4&&!of&&al<420&&h*173%1<.62&&!ad;
   if(kir){/* kırma kiremit çatı, saçaklı */const Q=q.map(p=>{const l=Math.hypot(p[0]-cx,p[1]-cz);return[p[0]+(p[0]-cx)/l*.75,p[1]+(p[1]-cz)/l*.75]}),L=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),o=L(Q[0],Q[1])+L(Q[2],Q[3])>=L(Q[1],Q[2])+L(Q[3],Q[0])?0:1,F=[0,1,2,3].map(i=>Q[(i+o)%4]),d=(L(F[1],F[2])+L(F[3],F[0]))/4,m1=[(F[3][0]+F[0][0])/2,(F[3][1]+F[0][1])/2],m2=[(F[1][0]+F[2][0])/2,(F[1][1]+F[2][1])/2],l=L(m1,m2)||1,f=Math.min(.48,d/l),rh=Math.min(3,d*.5),a=[lerp(m1[0],m2[0],f),top+rh,lerp(m1[1],m2[1],f)],c=[lerp(m2[0],m1[0],f),top+rh,lerp(m2[1],m1[1],f)],rc=ROOF[h*71%8|0],y=top+.02,Y=(A,B,C_,D_)=>{const e=L(A,B)/3.6,dx=(B[0]-A[0])/e/3.6,dz=(B[1]-A[1])/e/3.6,s=Math.hypot(d,rh)/3.6,nr=[dz*rh,d,-dx*rh],nl=Math.hypot(...nr),u=P_=>((P_[0]-A[0])*dx+(P_[2]-A[1])*dz)/3.6;quad(C.rt,[B[0],y,B[1]],[A[0],y,A[1]],D_,C_,nr.map(v=>v/nl),rc,[e,0,0,0,u(D_),s,u(C_),s])};
    Y(F[0],F[1],c,a);Y(F[1],F[2],c,c);Y(F[2],F[3],a,c);Y(F[3],F[0],a,a);for(let k=0;k<4;k++){const A=Q[k],B=Q[(k+1)%4],l=L(A,B);quad(C.r,[B[0],top-.2,B[1]],[A[0],top-.2,A[1]],[A[0],top+.03,A[1]],[B[0],top+.03,B[1]],[(B[1]-A[1])/l,0,-(B[0]-A[0])/l],[.72,.69,.62],[0,0,0,0,0,0,0,0])}quad(C.r,[Q[0][0],top-.02,Q[0][1]],[Q[1][0],top-.02,Q[1][1]],[Q[2][0],top-.02,Q[2][1]],[Q[3][0],top-.02,Q[3][1]],[0,-1,0],[.55,.52,.46],[0,0,0,0,0,0,0,0])}
   // düz çatı: gerçek parsel çokgeni
   else{const V=q.map(p=>new THREE.Vector2(p[0],p[1])),rc=FLATR[h*31%3|0],R=C.r,o=R.p.length/3;for(const p of q){R.p.push(p[0],top-.75,p[1]);R.n.push(0,1,0);R.c.push(...rc);R.u.push(0,0)}for(const[a,c,d]of THREE.ShapeUtils.triangulateShape(V,[])){const s=(q[c][0]-q[a][0])*(q[d][1]-q[a][1])-(q[c][1]-q[a][1])*(q[d][0]-q[a][0]);R.i.push(o+a,...(s>0?[o+d,o+c]:[o+c,o+d]))}}
   {let rx=cx,rz=cz;if(!kir&&MRS.uz(P,cx,cz)<-3){const A=q[0],B=q[1],l=Math.hypot(B[0]-A[0],B[1]-A[1])||1;catiEsya(C,rx,rz,(B[0]-A[0])/l,(B[1]-A[1])/l,7,6,top,false,{})}}n++;NB++}MRS.n=n},
 /* yaya bölümünün iki sıra ağacı: belediyenin verdiği sayı 118 */
 dizi(){if(MRS.A)return MRS.A;const R=[...CDV.R.filter(q=>q[0]>-392&&q[0]<-52)],S=[];let L=0;for(let i=1;i<R.length;i++){const a=R[i-1],b=R[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);S.push([a,b,l,L]);L+=l}
  const at=s=>{const g=S.find(g=>s<=g[3]+g[2])||S.at(-1),t=(s-g[3])/g[2],c=(g[1][0]-g[0][0])/g[2],e=(g[1][1]-g[0][1])/g[2];return[lerp(g[0][0],g[1][0],t),lerp(g[0][1],g[1][1],t),c,e]},O=[];MRS.at=at;MRS.L=L;
  for(let i=0,s=3;s<L-2&&O.length<118;i++,s+=5.4)for(const k of[-1,1]){const[x,z,c,e]=at(s),X=x-e*k*3.35,Z=z+c*k*3.35;if(CDV.Y.some(([,w,p])=>p.some((q,j)=>j&&segDist(X,Z,p[j-1],q)<w/2+1.1))||hit(X,Z,1,hAt(X,Z)+1.5))continue;O.push([X,Z,c,e,k,i])}return MRS.A=O},
 lm(){LM.push({id:'maras_bati',n:'Kahramanmaraş Caddesi (Mumcular Sokak)',s:'Rotanın batı ucu: buradan Meydan’a 1,3 km.',p:CDV.R[2],r:0},{id:'maras_yaya',n:'Kahramanmaraş Caddesi yaya bölümü',s:'2022’de trafiğe kapatıldı; dökme agrega zemin ve iki sıra ağaç.',p:[-388,-132],r:0});
  for(const[x,z]of MRS.dizi())AGX.push([x,hAt(x,z)+.25,z,AGW[2]*(.47+.12*h2(x,z)),h2(z,x),2]);for(const[x,z]of[[-11,-11.5],[11,-12],[11.5,3]].map(q=>YPL.B.milli.p.W(...q)))if(roadGap(x,z).d>1)AGX.push([x,hAt(x,z)-.1,z,AGW[0]*1.05,h2(x,z),0])},
 agrega(){return cvs(TEL?512:1024,TEL?512:1024,(g,w)=>{g.fillStyle='#9b958a';g.fillRect(0,0,w,w);const n=TEL?9000:30000,R=['#c9c2b3','#7b766d','#b3a48c','#5f5c57','#d8d3c8','#a08468','#8f9396'];for(let i=0;i<n;i++){g.fillStyle=R[h2(i,3)*7|0];const r=(.9+h2(i,5)*2.4)*w/1024;g.beginPath();g.ellipse(h2(i,1)*w,h2(i,2)*w,r*1.25,r,h2(i,4)*3,0,7);g.fill()}
   // enine 4 m = doku boyu: ortadaki geçidi ayıran ince derz ve anolar
   g.fillStyle='rgba(58,55,50,.55)';g.fillRect(0,w*.5-1,w,3);g.fillRect(w*.5-1,0,2,w)})},
 /* sıra dizili bazalt parke: uzun taşlar yola dik, sırası kaçık */
 parke(){const w=TEL?512:1024;return cvs(w,w,g=>{g.fillStyle='#2f2f2e';g.fillRect(0,0,w,w);const R=26,C=15,h=w/R,e=w/C;for(let j=0;j<R;j++)for(let i=-1;i<C;i++){const v=92+h2(i+3,j)*52|0,a=h2(j,i)*.16,x=(i+(j%2)*.5+a*.4)*e,y=j*h;const G=g.createLinearGradient(0,y,0,y+h);G.addColorStop(0,`rgb(${v+16},${v+16},${v+17})`);G.addColorStop(1,`rgb(${v-20},${v-20},${v-18})`);g.fillStyle=G;g.beginPath();g.roundRect(x+e*.05,y+h*.08,e*(.88-a*.5),h*.82,h*.24);g.fill();if(i===-1){g.beginPath();g.roundRect(x+w+e*.05,y+h*.08,e*(.88-a*.5),h*.82,h*.24);g.fill()}}
   for(let i=0;i<7000;i++){const v=40+h2(i,1)*150|0;g.fillStyle=`rgba(${v},${v},${v},.16)`;g.fillRect(h2(i,2)*w,h2(i,3)*w,2,2)}})},
 /* kaldırım: 10 cm'lik koyu karolar, 1,2 m'de bir beyaz şerit (Tabakhane Sokak fotoğrafları: Robot8A, Panoramax, CC BY-SA). d: bordürsüz önkaldırım */
 /* kavşak köşesi: aynı karo, beyaz şeritsiz */
 kose(){return MRS.kaldirim(2)},
 kaldirim(d){const w=512;return cvs(w,w,g=>{const M=d?4:4.8,k=w/M*.1,X0=d?0:.09*w,en=d?k:(w-X0)/22;g.fillStyle='#55585a';g.fillRect(0,0,w,w);for(let y=0,j=0;y<w;y+=k,j++)for(let x=X0,i=0;x<w;x+=en,i++){const v=108+h2(i,j)*26|0;g.fillStyle=`rgb(${v},${v+3},${v+6})`;g.fillRect(x+.7,y+.7,en-1.4,k-1.4)}
   const B=d===2?[]:d?[.0,.333,.666]:[0,.25,.5,.75];for(const b of B)for(let x=X0,i=0;x<w;x+=en*2,i++){const v=205+h2(i,b*9)*26|0;g.fillStyle=`rgb(${v},${v-3},${v-10})`;g.fillRect(x+.8,b*w+.8,en*2-1.6,k*1.15)}
   if(!d){g.fillStyle='#8f8d86';g.fillRect(0,0,X0,w);g.fillStyle='rgba(40,40,38,.5)';for(let y=0;y<w;y+=w/6)g.fillRect(0,y,X0,2)}for(let i=0;i<5000;i++){const v=60+h2(i,1)*110|0;g.fillStyle=`rgba(${v},${v},${v},.14)`;g.fillRect(h2(i,2)*w,h2(i,3)*w,2,2)}})},
 /* dükkân cepheleri, tabelalar, yaya bölümü eşyası, duraklar, sur, pazar */
 kur(sc){const K=new Map(),yer=(x,z)=>{const k=Math.floor(x/110);let g=K.get(k);if(!g){const X=(k+.5)*110;K.set(k,g={x:X,z:-110,b:new Build(X,0,-110,0),sg:mb()})}return g},
   HV=['GİYİM','KUYUMCU','AYAKKABI','ÇANTA','GÖZLÜK','TELEFON','KİTAP KIRTASİYE','TUHAFİYE','ÇEYİZ','SAATÇİ','KURUYEMİŞ','LOKANTA','PİDE','DÖNER','TATLICI','KAHVE','ÇAY EVİ','BERBER','KUAFÖR','TERZİ','EMLAK','SİGORTA','ELEKTRİK','HIRDAVAT','NALBUR','MOBİLYA','HALI PERDE','ÇİÇEKÇİ','BAHARAT','ŞARKÜTERİ','MANAV','KASAP','OYUNCAK','SPOR GİYİM','HASIR BİLEZİK','PEYNİR TEREYAĞI'],T=[...new Set([...HV,...CDV.P.map(p=>p[2]),...CDV.B.filter(b=>b[3]).map(b=>b[3])])],SU=4,SA=Math.ceil(T.length/SU),
   ZR=['#1f2a33','#6b1a24','#17472f','#1b3f6b','#f1ece0','#3a2a1e','#e6e2d8','#8a5a1c'],AT=cvs(2048>>(TEL?1:0),SA*84>>(TEL?1:0),(g,w,h)=>T.forEach((t,i)=>{const W=w/SU,H=h/SA,x=i%SU*W,y=(i/SU|0)*H,z=ZR[h2(i,9)*8|0],ak=z==='#f1ece0'||z==='#e6e2d8';g.fillStyle=/ECZANE/.test(t)?'#f4f4f0':z;g.fillRect(x,y,W,H);g.fillStyle=/ECZANE/.test(t)?'#c4161c':ak?'#2b2620':'#f6f1e4';g.textAlign='center';g.textBaseline='middle';let f=H*.56;g.font=`700 ${f}px Archivo,Arial,sans-serif`;const e=g.measureText(t).width;if(e>W*.88){f*=W*.88/e;g.font=`700 ${f}px Archivo,Arial,sans-serif`}g.fillText(t,x+W/2,y+H*.53);g.strokeStyle=ak?'rgba(0,0,0,.25)':'rgba(255,255,255,.22)';g.lineWidth=2;g.strokeRect(x+4,y+4,W-8,H-8)})),
   SM=SM_({map:AT,vertexColors:true,roughness:.5,emissive:'#ffffff',emissiveMap:AT,emissiveIntensity:0});SM.gE=.7;ICM.push(SM);
  const lv=(g,A,B,y0,y1,nx,nz,o,t)=>{const i=T.indexOf(t),u=i%SU/SU,v=1-((i/SU|0)+1)/SA,p=(q,y)=>[q[0]+nx*o-g.x,y,q[1]+nz*o-g.z];quad(g.sg,p(B,y0),p(A,y0),p(A,y1),p(B,y1),[nx,0,nz],WHITE,[u+.002,v+.001,u+1/SU-.002,v+.001,u+1/SU-.002,v+1/SA-.001,u+.002,v+1/SA-.001])};
  let nd=0;for(const b of CDV.B){const{q,yg,h}=b;if(!q)continue;const E=b[1],N=q.length,ya_=q[0][0]>-396,kap=ya_?(h*211%1<.5?['#87614c','#9a7058']:['#7a5535','#8f6841']):h<.35?['#5b5e60','#74787a']:h<.7?['#cfc8ba','#bdb5a6']:['#6d5a48','#806b56'];
   for(let k=0;k<N;k++){const A=q[k],B=q[(k+1)%N],l=Math.hypot(B[0]-A[0],B[1]-A[1]),t=E[k];if(l<2.2||!'cos'.includes(t)&&!(t==='a'&&l>5))continue;const nx=(B[1]-A[1])/l,nz=-(B[0]-A[0])/l,cx=(A[0]+B[0])/2,cz=(A[1]+B[1])/2,g=yer(cx,cz),r=-Math.atan2(B[1]-A[1],B[0]-A[0])+Math.PI,J=(w,hh,d,c,s,y,o)=>g.b.box(w,hh,d,c,lerp(A[0],B[0],s/l)+nx*o-g.x,y,lerp(A[1],B[1],s/l)+nz*o-g.z,r);
    // çatı kornişi, kat silmesi, yağmur borusu
    J(l+.3,.22,.5,'#d9d2c4',l/2,b.top-.12,.05);if(t==='c'||t==='o'){J(l,.14,.2,'#d5cec0',l/2,yg+3*b[2]-.1,.06);J(.11,b.top-yg-3,.11,'#c9c5bb',.18,yg+3.4,.1)}
    if(t==='o'){const y=yg+3.3;lv(g,[lerp(A[0],B[0],.5-Math.min(.42,6/l)),lerp(A[1],B[1],.5-Math.min(.42,6/l))],[lerp(A[0],B[0],.5+Math.min(.42,6/l)),lerp(A[1],B[1],.5+Math.min(.42,6/l))],y,y+Math.min(1.1,l*.05+.5),nx,nz,.32,b[3]);J(Math.min(l*.5,9),.25,2.4,'#b9b4a8',l/2,yg+2.95,1.2);for(const s of[-1,1])J(.24,3.2,.24,'#a9a498',l/2+s*Math.min(l*.22,4),yg-.25,2.1);continue}
    if(t!=='c')continue;
    const nb=Math.max(1,Math.round(l/4.6)),w=l/nb;for(let i=0;i<nb;i++){const s=(i+.5)*w,m=[lerp(A[0],B[0],s/l),lerp(A[1],B[1],s/l)],a=[lerp(A[0],B[0],i/nb),lerp(A[1],B[1],i/nb)],c=[lerp(A[0],B[0],(i+1)/nb),lerp(A[1],B[1],(i+1)/nb)],y0=Math.min(hAt(...a),hAt(...c))+.12,yt=Math.max(hAt(...a),hAt(...c))+.2+2.72,hh=h2(m[0],m[1]);let ad=null,d=7;for(const p of CDV.P){const e=Math.hypot(p[0]-m[0]-nx*-4,p[1]-m[1]-nz*-4);if(e<d){d=e;ad=p[2]}}ad??=HV[h2(m[0]*3,m[1])*HV.length|0];
      // payeler, eşik, tabela kasası, üst silme
      for(const e of i?[w/2]:[-w/2,w/2]){const S=clamp(s+e,.2,l-.2);J(.42,yt-y0+1.5,.34,kap[0],S,y0-.4,.16);J(.5,.16,.42,'#cfc8ba',S,yt+.98,.18);J(.5,.3,.42,'#8d877b',S,y0-.05,.18);if(!TEL)for(let v=0;v<6;v++)J(.44,.025,.36,kap[1],S,y0+.55+v*.42,.16)}
      J(w-.4,.2,.3,'#6f6b64',s,y0-.1,.14);J(w,.95,.26,kap[1],s,yt,.13);J(w+.06,.12,.46,'#cfc8ba',s,yt+.95,.2);
      lv(g,[lerp(a[0],c[0],.07),lerp(a[1],c[1],.07)],[lerp(a[0],c[0],.93),lerp(a[1],c[1],.93)],yt+.14,yt+.82,nx,nz,.275,ad);
      // doğrama
      J(.07,yt-y0-.1,.1,'#2b2f31',s-w*.18,y0+.1,.16);J(.07,yt-y0-.1,.1,'#2b2f31',s+w*.18,y0+.1,.16);J(w-.4,.07,.1,'#2b2f31',s,y0+2.25,.16);
      if(hh<.34){const cc=['#8f2430','#24543a','#c9a24a','#27486e'][hh*47%4|0];for(let v=0;v<5;v++)J(w-.5,.05,.32,v%2?'#efe9da':cc,s,yt-.02-v*.09,.42+v*.27)}
      nd++}
    // klima dış üniteleri
    for(let f=1;f<b[2];f++)if(h2(cx+f,cz)<.5){const s=.8+h2(cz,f)*(l-1.6);J(.82,.56,.32,'#e4e3dd',s,yg+3*f+.12,.2);J(.5,.4,.03,'#565b5e',s+.08,yg+3*f+.2,.37)}}}
  MRS.nd=nd;
  // ---- yaya bölümü: tuğla saksılar, banklar, direkler
  const D=MRS.dizi();D.forEach(([x,z,c,e,k,i],n)=>{const g=yer(x,z),y=ground(x,z),r=-Math.atan2(e,c),J=(w,h_,d,cl,u,yy,v)=>g.b.box(w,h_,d,cl,x+c*u-e*v-g.x,y+yy,z+e*u+c*v-g.z,r);
    J(1.5,.46,1.5,'#87614c',0,-.12,0);J(1.64,.08,1.64,'#b9b2a4',0,.34,0);J(1.3,.05,1.3,'#4a3a29',0,.39,0);block(x,z,.8,.8,c,e,y+.44);
    if(i%2===0){J(1.7,.07,.5,'#8f6841',1.95,.42,0);J(.09,.42,.44,'#3a3f42',1.3,0,0);J(.09,.42,.44,'#3a3f42',2.6,0,0);block(x+c*1.95,z+e*1.95,.85,.26,c,e,y+.5)}
    if(i%4===1&&k===(i%8===1?1:-1)){const u=-2.1;g.b.cyl(.09,.06,4.6,'#2f3437',x+c*u-g.x,y,z+e*u-g.z,8);J(.9,.07,.16,'#2f3437',u,4.55,-k*.35);g.b.cyl(.17,.17,.2,'#f4ead0',x+c*u+e*k*.7-g.x,y+4.38,z+e*u-c*k*.7-g.z,8);g.b.cyl(.24,.2,.8,'#5c6164',x+c*1.35-g.x,y,z+e*1.35-g.z,10)}});
  // ---- dolmuş durakları
  for(const[x0,z0,t]of CDV.D){let bi=null,m=1e9;for(const r of RD)if(r.mrs===1)r.p.forEach((q,i)=>{const d=Math.hypot(q[0]-x0,q[1]-z0);if(d<m){m=d;bi=[r,i]}});if(!bi)continue;const[r,i]=bi,q=r.p[i],tn=r.tan[i],s=Math.sign((x0-q[0])*-tn[1]+(z0-q[1])*tn[0])||1,o=s*(r.w/2+1.15),x=q[0]-tn[1]*o,z=q[1]+tn[0]*o,y=ground(x,z),g=yer(x,z),a=-Math.atan2(tn[1],tn[0]),J=(w,h_,d,cl,u,yy,v)=>g.b.box(w,h_,d,cl,x+tn[0]*u-tn[1]*v-g.x,y+yy,z+tn[1]*u+tn[0]*v-g.z,a);
    g.b.cyl(.045,.045,2.9,'#7d858a',x-g.x,y,z-g.z,8);const M=SM_({map:cvs(256,192,c=>{c.fillStyle='#1553a6';c.fillRect(0,0,256,192);c.fillStyle='#fff';c.font='700 76px Arial';c.textAlign='center';c.fillText('D',128,78);let f=30;c.font=`700 ${f}px Arial`;const e=c.measureText(t).width;if(e>236){f*=236/e;c.font=`700 ${f}px Arial`}c.fillText(t,128,122);c.font='600 22px Arial';c.fillText('DOLMUŞ DURAĞI',128,160)}),side:2,roughness:.5}),p=new THREE.Mesh(new THREE.PlaneGeometry(.92,.69),M);p.position.set(x,y+2.55,z);p.rotation.y=a+Math.PI/2;sc.add(p);DET.push([p,x,z,120]);block(x,z,.06,.06,1,0,y+2.8);
    // küçük saydam sundurma: kaldırım genişse
    const X=x+tn[0]*3-tn[1]*s*.9,Z=z+tn[1]*3+tn[0]*s*.9;if(!hit(X,Z,1.3,y+1)&&roadGap(X,Z).d>.9){J(3,.08,1.3,'#4b5256',3,2.4,s*.8);for(const u of[1.6,4.4])J(.07,2.4,.07,'#4b5256',u,0,s*1.35);J(2.4,.06,.36,'#8f6841',3,.44,s*1.15);J(2.8,1.5,.03,'#9fb9c2',3,.6,s*1.38);block(X-tn[1]*s*.5,Z+tn[0]*s*.5,1.45,.06,tn[0],tn[1],y+2.4)}}
  // ---- Aşağı Hisar surları
  const SB=new Map();for(const L of CDV.S)for(let j=1;j<L.length;j++){const a=L[j-1],b=L[j],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(l/5)),c=(b[0]-a[0])/l,e=(b[1]-a[1])/l;for(let i=0;i<n;i++){const u=(i+.5)/n,x=lerp(a[0],b[0],u),z=lerp(a[1],b[1],u);if(z<-233&&x<-1140||roadGap(x,z).d<1.4||hit(x,z,.8,hAt(x,z)+2)||[-1,1].some(k=>roadGap(x+c*k*l/n/2,z+e*k*l/n/2).d<.6))continue;const k=Math.floor(x/110);let B=SB.get(k);if(!B)SB.set(k,B=[new Build((k+.5)*110,0,-60,0),(k+.5)*110]);const y=Math.min(hAt(x-c*2,z-e*2),hAt(x+c*2,z+e*2)),H=5.4+h2(i,j)*.5,r=-Math.atan2(e,c),w=l/n+.05;B[0].box(w,H+1.5,1.7,'#948b7b',x-B[1],y-1.5,z+60,r).box(w,.22,1.95,'#827a6c',x-B[1],y+H,z+60,r);for(let q=0;q<2;q++)B[0].box(w*.27,.95,.6,'#8d8474',x+c*w*(q*.5-.25)-B[1],y+H+.2,z+e*w*(q*.5-.25)+60,r);block(x,z,w/2,.85,c,e,y+H)}}
  for(const[k,[B,x]]of SB){const o=B.done(sc);o.material=MKIND('lm',{vertexColors:true});o.castShadow=true;DET.push([o,x,-60,520])}
  // ---- Sebze ve Meyve Pazarı: çelik direkli, kemer örtülü açık pazar
  {const Z=CDV.Z,A=Z[0],B=Z[1],l=Math.hypot(B[0]-A[0],B[1]-A[1]),c=(B[0]-A[0])/l,e=(B[1]-A[1])/l,g=yer((A[0]+B[0])/2,A[1]),ZP_=Z.flat(),RN=['#c9562f','#d9a531','#4f8a3a','#8c2f3d','#e0c24a','#6d9a4a','#b7382e'],y0=ground(A[0]+c*l/2-e*9,A[1]+e*l/2+c*9),r=-Math.atan2(e,c);let s=0;
   for(let u=5;u<l-3;u+=9){const x=A[0]+c*u,z=A[1]+e*u;for(let v=5;v<24;v+=9){const X=x-e*v,W=z+c*v;if(!MRS.ic(ZP_,X,W)||hit(X,W,3,y0+2))continue;const y=ground(X,W);for(const[p,q]of[[-4.3,-4.3],[4.3,-4.3],[-4.3,4.3],[4.3,4.3]]){const a=X+c*p-e*q,b=W+e*p+c*q;g.b.cyl(.09,.09,y0+4-ground(a,b)+.2,'#6f7a80',a-g.x,ground(a,b)-.1,b-g.z,8);block(a,b,.1,.1,1,0,y+4)}
     g.b.add(new THREE.CylinderGeometry(6.4,6.4,8.8,14,1,true,-.74,1.48).rotateX(-Math.PI/2).scale(1,.62,1),s%2?'#e9e6dc':'#d7e0dc',X-g.x,y0+4-6.4*.62*.74,W-g.z,r);
     for(const q of[-2.2,2.2]){const a=X-e*q,b=W+c*q;g.b.box(7.6,.8,1.5,'#7a5c3c',a-g.x,ground(a,b),b-g.z,r);block(a,b,3.8,.75,c,e,ground(a,b)+.85);for(let k=0;k<7;k++){const f=-3.2+k*1.07;g.b.box(.95,.2,1.3,'#a98754',a+c*f-g.x,ground(a,b)+.8,b+e*f-g.z,r);for(let m=0;m<(TEL?4:9);m++)g.b.add(new THREE.IcosahedronGeometry(.12,0),RN[(s+k)%7],a+c*(f-.3+m%3*.3)-e*(-.4+(m/3|0)*.4)-g.x,ground(a,b)+1.06,b+e*(f-.3+m%3*.3)+c*(-.4+(m/3|0)*.4)-g.z)}}s++}}MRS.tez=s}
  const m1=MKIND('duz',{vertexColors:true,side:2});for(const g of K.values()){const o=g.b.done(sc);o.material=m1;o.castShadow=true;o.receiveShadow=true;DET.push([o,g.x,g.z,330]);if(g.sg.i.length){const s=mesh(g.sg,SM);s.position.set(g.x,0,g.z);sc.add(s);DET.push([s,g.x,g.z,260])}}}
};
