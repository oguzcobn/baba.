'use strict';
/* ==== Boş parseller: harita verisinde bina izi eksik kalan, ama çevresi yapılı mahallelerde sokak cepheleri ve ada içleri
   apartmanla doldurulur. Park, orman, vadi, kıyı, okul, cami, meydan ve özel yapıların yeri boş kalır.
   Binaların yeri ve katı temsilîdir; yoğunluk çevredeki gerçek bina izlerinden okunur. ==== */
const DLG2={n:0,ic:0,
 /* çevredeki yapı yoğunluğu, 0-1 (50 m ızgara, gerçek bina izleri) */
 yog:(x,z)=>yapi(x,z),
 uygun(x,z){return !GNT.park(x,z,4)&&inland(x,z)>16&&!isGreen(x,z)&&ravine(x,z)<.28&&degDist(x,z)>17&&segDist(x,z,RW[0],RW[1])>170},
 bos(cx,cz,c,s,w,d,yol){const nu=Math.max(2,Math.ceil(w/3)),nv=Math.max(2,Math.ceil(d/3));for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const a=(i/nu-.5)*(w+.5),b=(j/nv-.5)*(d+.5),X=cx+a*c-b*s,Z=cz+a*s+b*c;/* ucuz sınamalar önce */if(hit(X,Z,.45,hAt(X,Z)+2))return 0;const g=roadGap(X,Z);if(g.ri>=0&&g.d<SWW[RD[g.ri].t]+(RD[g.ri].t==='walk'?.35:.55))return 0;if(inMey(X,Z)||!FREE(X,Z,1.2))return 0}
  const y=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>hAt(cx+i*w/2*c-j*d/2*s,cz+i*w/2*s+j*d/2*c));return Math.max(...y)-Math.min(...y)<7},
 kat(x,z,A,h){const dl=inland(x,z),md=Math.hypot(x-L.meydan.p[0],z-L.meydan.p[1]),old=x>-1500&&x<-150&&dl>150&&dl<1100;return md<420?4+(h*4|0):old?3+(h*3|0):dl>2300?3+(h*4|0):5+(h*4|0)},
 async kur(){const bn=(cx,cz,c,s,w,d,fr,h,yg)=>{const fl=DLG2.kat(cx,cz,w*d,h2(cx*1.3,cz*.7)),md=Math.hypot(cx-L.meydan.p[0],cz-L.meydan.p[1])<420;return building(cx,cz,c,s,w,d,fl,fr,h<(fl<5?.7:.35),{of:md&&h<.28,hip:h<.35,yg})!==false};
  // 1) sokak cepheleri
  for(const r of RD){if(YUKLE.dol())await YUKLE.nefes();if(r.t==="bridge"||r.tex==="park"||r.n==="Uzun Sokak"||r.p.length<5)continue;const st=r.st,N=(r.p.length-1)*st;for(const k of[-1,1]){let u=5;while(u<N-5){const h=h2(u*1.31+k*7,N*.17+r.p[0][0]*.01),w=10.5+h*7,m=u+w/2;if(m+w/2>N-3)break;const i=Math.min(r.p.length-2,m/st|0),p=r.p[i],t=r.tan[i],f=m-i*st,px=p[0]+t[0]*f,pz=p[1]+t[1]*f;
     const an=r.t==='main';if(DLG2.yog(px,pz)<(an?.17:.12)||!DLG2.uygun(px,pz)||an&&inland(px,pz)<90){u+=9;continue}
     let ok=0;for(const d of[12.5,10,8]){const o=r.w/2+SWW[r.t]+(an?2.6:.75)+d/2,cx=px-t[1]*k*o,cz=pz+t[0]*k*o;if(DLG2.uygun(cx,cz)&&DLG2.bos(cx,cz,t[0],t[1],w,d)){ok=bn(cx,cz,t[0],t[1],w,d,an||r.t==='walk'||r.t==='street'&&h<.62||h<.2?-k:0,h);if(ok)DLG2.n++;break}}u+=ok?w+(h<.72?.5:2.6):3.2}}}
  // 2) ada içleri: hâlâ boş kalan yerler, en yakın sokağın doğrultusunda
  const g=15;for(let zz=GZ+120;zz<GZ+NZ*G-300;zz+=g)for(let xx=GX+400;xx<GX+NX*G-500;xx+=g){if(YUKLE.dol())await YUKLE.nefes(.26+.04*(zz-GZ)/(NZ*G));const h=h2(xx*.7,zz*1.1),x=xx+(h-.5)*5,z=zz+(h2(zz,xx)-.5)*5;if(DLG2.yog(x,z)<(TEL?.55:.33)||!DLG2.uygun(x,z))continue;const R=roadGap(x,z);if(R.ri<0||R.d>46||h>.86)continue;const T=RD[R.ri].tan[Math.min(R.i,RD[R.ri].tan.length-1)];/* tek noktalık yol parçasının yönü yoktur: görünmez engel bırakırdı */if(!(Math.hypot(T[0],T[1])>.9))continue;for(const[w,d]of[[14,11],[11,9.5]])if(DLG2.bos(x,z,T[0],T[1],w,d)){if(bn(x,z,T[0],T[1],w,d,0,h))DLG2.ic++;break}}
  window.DLGN=[DLG2.n,DLG2.ic]}};
