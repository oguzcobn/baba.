'use strict';
/* ==== Yol düzeni (TYN): tek yönlü caddeler, araca kapalı çarşı sokakları, bulvarın adı ve genişliği.
   Yön okları ve yaya yolları OpenStreetMap haritasından okundu (© OpenStreetMap katkıcıları, ODbL); nokta sırası gidiş yönüdür. Levha ve ok sıklığı temsilîdir. ==== */
const TYN={
 /* [ad, tür: o tek yön · y yaya · c çift yön, genişlik (0: olduğu gibi), x,z …] */
 L:[['Kahramanmaraş Caddesi','o',9,[-1316,-168,-1426,-172,-1529,-162,-1623,-150,-1717,-138]],
  ['İnönü Caddesi','o',9,[-1670,71,-1609,38,-1515,28,-1435,22,-1351,23,-1276,33,-1196,57,-1093,59,-1064,67,-990,72,-917,68,-882,64]],
  ['Tabakhane Köprüsü Yolu','o',8.5,[-878,35,-789,42,-750,8,-691,3,-677,-9]],
  ['','o',0,[-20,-74,28,-73,93,-64,147,-67,169,-71]],
  ['','o',0,[169,-86,127,-92,59,-96,-10,-105]],
  ['İç Sokak','o',0,[-406,197,-371,180,-320,178,-293,173]],
  ['Aldıkaçtı Sokak','o',0,[-494,166,-460,187,-419,199]],
  ['Zeytin Sokak','o',0,[-78,119,-105,98,-146,93,-214,98,-276,119]],
  ['Özgür Caddesi','o',0,[-337,269,-310,228,-290,194,-288,146,-290,71]],
  ['Muhittin Camii Sokak','o',0,[-532,148,-552,113,-574,79,-598,60]],
  ['','y',0,[-655,-176,-672,-229,-677,-293]],
  ['Çarşı Camii Sokak','y',0,[-740,-322,-691,-305,-623,-300,-574,-293,-525,-273,-476,-249,-427,-225,-393,-195]],
  ['Yavuz Selim Bulvarı','c',13,[-1863,324,-1807,276,-1751,229,-1694,183,-1644,142,-1599,114,-1548,98,-1492,92,-1435,99,-1368,122,-1300,152,-1244,183,-1193,215,-1148,242,-1097,251,-1052,242,-1002,220,-956,203,-902,209,-858,216,-829,229,-789,238,-745,238,-701,230,-657,215,-618,199,-574,180,-535,162,-476,135,-417,104,-419,98,-351,82,-283,65,-214,50,-160,41,-105,44,-51,50,18,67,79,98,106,132,117,166,127,214,147,262]],
  ['Cumhuriyet Caddesi','c',0,[-395,-83,-392,-225,-386,-362]],
  ['Gazipaşa Caddesi','c',0,[-31,-78,-17,-225,-7,-313]]],
 /* haritadaki parçayı oyundaki yola eşle; yolun yalnız o bölümü ayrılır */
 yolKur(RD){for(const[ad,tur,w,a]of TYN.L){const Q=[];for(let i=0;i<a.length;i+=2)Q.push([a[i],a[i+1]]);const X0=Math.min(...Q.map(q=>q[0]))-14,X1=Math.max(...Q.map(q=>q[0]))+14,Z0=Math.min(...Q.map(q=>q[1]))-14,Z1=Math.max(...Q.map(q=>q[1]))+14;
   const yak=(x,z)=>{let m=1e9,t=null;for(let i=1;i<Q.length;i++){const A=Q[i-1],B=Q[i],dx=B[0]-A[0],dz=B[1]-A[1],l=Math.hypot(dx,dz)||1,u=clamp(((x-A[0])*dx+(z-A[1])*dz)/(l*l),-.02,1.02),d=Math.hypot(x-A[0]-dx*u,z-A[1]-dz*u);if(d<m){m=d;t=[dx/l,dz/l]}}return[m,t]},O=[];
   for(const r of RD){if(r.t==='bridge'||r.t==='walk'||r.t==='main'||r.kan||!r.p.some(q=>q[0]>X0&&q[0]<X1&&q[1]>Z0&&q[1]<Z1)){O.push(r);continue}
    const n=r.p.length,s=r.p.map((q,i)=>{if(q[0]<X0||q[0]>X1||q[1]<Z0||q[1]>Z1)return 0;const[m,t]=yak(...q);if(m>12)return 0;const A=r.p[Math.max(0,i-1)],B=r.p[Math.min(n-1,i+1)],l=Math.hypot(B[0]-A[0],B[1]-A[1])||1,c=((B[0]-A[0])*t[0]+(B[1]-A[1])*t[1])/l;return Math.abs(c)>.72?Math.sign(c):0});
    /* tek noktalık boşluklar kapanır */for(let i=1;i<n-1;i++)if(!s[i]&&s[i-1]&&s[i-1]===s[i+1])s[i]=s[i-1];
    const P=[];let i=0;while(i<n){let j=i;while(j+1<n&&s[j+1]===s[i])j++;P.push([i,j,s[i]]);i=j+1}
    for(let k=0;k<P.length;k++)if(P[k][2]&&P[k][1]-P[k][0]<3)P[k][2]=0;for(let k=1;k<P.length;)if(P[k][2]===P[k-1][2]){P[k-1][1]=P[k][1];P.splice(k,1)}else k++;
    if(P.length===1&&!P[0][2]){O.push(r);continue}
    P.forEach(([a_,b_,y],k)=>{const p=r.p.slice(Math.max(0,a_-(k&&y?1:0)),Math.min(n,b_+1+(k<P.length-1&&(y||P[k+1][2]&&0)?1:0))).map(q=>[...q]);if(p.length<2)return;const o={...r,p};if(y){if(ad){o.n=ad;o.nm=1}if(w)o.w=Math.max(w,o.w>13?13:o.w);if(w>=8.5&&o.t==='lane')o.t='street',o.c=1;if(tur==='o')o.ow=y;if(tur==='y'){o.yaya=1;o.tex='cobble'}else if(w>=8.5)o.asf=1;o.tyn=1}O.push(o)})}
   RD=O}return RD},
 lev(cz){return cvs(256,256,g=>cz(g))},
 kur(sc){const J=[],E=[],G2=[],Y=[],B=[],yer=(r,i,o)=>{const q=r.p[i],t=r.tan[i];return[q[0]-t[1]*o,q[1]+t[0]*o]};
  for(const r of RD){if(!r.ow&&!r.yaya)continue;const n=r.p.length-1,L=n*r.st,d=r.ow||1,h=i=>Math.atan2(r.tan[i][0]*d,-r.tan[i][1]*d);if(L<18)continue;
   if(r.ow){const ad=Math.max(1,Math.round(L/42));for(let k=0;k<ad;k++){const i=clamp(Math.round((k+.5)/ad*n),1,n-1);for(const o of r.w>=8.4?[-r.w/4,r.w/4]:[0]){const[x,z]=yer(r,i,o);if(roadGap(x,z,RD.indexOf(r)).d<1)continue;J.push([x,ground(x,z)+.022,z,h(i),i,r])}}
    const a=d>0?Math.min(2,n):Math.max(n-2,0),b=d>0?Math.max(n-2,0):Math.min(2,n);for(const s of[-1,1]){const u=yer(r,a,s*(r.w/2+.75)),v=yer(r,b,s*(r.w/2+.75));if(roadGap(...u).d>.3&&!hit(u[0],u[1],.2,hAt(...u)+1))E.push([u[0],ground(...u),u[1],h(a)]);if(roadGap(...v).d>.3&&!hit(v[0],v[1],.2,hAt(...v)+1))G2.push([v[0],ground(...v),v[1],h(b)+Math.PI])}}
   else for(const[i,s]of[[Math.min(1,n),1],[n-1,-1]]){const u=yer(r,i,r.w/2+.5);if(!hit(u[0],u[1],.2,hAt(...u)+1))Y.push([u[0],ground(...u),u[1],Math.atan2(r.tan[i][0]*s,-r.tan[i][1]*s)]);for(let o=-r.w/2+.55;o<=r.w/2-.5;o+=1.15){const[x,z]=yer(r,i,o);B.push([x,ground(x,z),z,0]);block(x,z,.07,.07,1,0,ground(x,z)+.9)}}}
  const dz=(g,m,A,D)=>{const K=new Map();for(const e of A){const k=Math.floor(e[0]/120)+'_'+Math.floor(e[2]/120);(K.get(k)||K.set(k,[]).get(k)).push(e)}for(const q of K.values()){const c=q[0],im=new THREE.InstancedMesh(g,m,q.length),M=new THREE.Matrix4(),R=new THREE.Quaternion();q.forEach((e,i)=>im.setMatrixAt(i,M.compose(_v(e[0]-c[0],e[1],e[2]-c[2]),R.setFromAxisAngle(_v(0,1,0),-e[3]),_v(1,1,1))));im.position.set(c[0],0,c[2]);im.castShadow=D>150;im.receiveShadow=true;im.computeBoundingSphere();sc.add(im);DET.push([im,c[0],c[2],D])}};
  /* yol üstü ok: 4 m, eğime göre dört noktası zemine oturur */if(J.length){const V=[],U=[],I=[];for(const[x,,z,h]of J){const f=[Math.sin(h),-Math.cos(h)],s=[Math.cos(h),Math.sin(h)],b=V.length/3;for(const[k,l]of[[-2,-.55],[-2,.55],[0,-.55],[0,.55],[2,-.55],[2,.55]]){const X=x+f[0]*k+s[0]*l,Z=z+f[1]*k+s[1]*l;V.push(X,ground(X,Z)+.03,Z);U.push(l/1.1+.5,k/4+.5)}I.push(b,b+1,b+2,b+1,b+3,b+2,b+2,b+3,b+4,b+3,b+5,b+4)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();const t=cvs(128,512,g=>{g.clearRect(0,0,128,512);g.fillStyle='#e6e3d8';g.fillRect(52,150,24,350);g.beginPath();g.moveTo(64,12);g.lineTo(116,175);g.lineTo(12,175);g.fill();g.globalCompositeOperation='destination-out';for(let i=0;i<420;i++){g.fillStyle=`rgba(0,0,0,${h2(i,3)*.5})`;g.fillRect(h2(i,1)*128,h2(i,2)*512,1+h2(i,4)*5,1+h2(i,5)*5)}});t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;const m=new THREE.Mesh(g,SM_({map:t,transparent:true,depthWrite:false,roughness:.8,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-8}));m.receiveShadow=true;sc.add(m);TYN.ok=J.length}
  const dir=joinG([bx(.06,2.75,.06,0,1.375,0,'#8d949a')]),dm=SM_({vertexColors:true,roughness:.45,metalness:.4});dz(dir,dm,[...E,...G2,...Y],220);
  const lv=(sh,cz)=>[sh.translate(0,2.45,.045),SM_({map:TYN.lev(cz),roughness:.5,side:THREE.DoubleSide})],yuv=()=>new THREE.CircleGeometry(.33,28);
  /* tek yön: mavi dikdörtgen, yukarı ok · girilmez: kırmızı daire · yaya bölgesi */
  dz(...lv(new THREE.PlaneGeometry(.56,.56),g=>{g.fillStyle='#1553a6';g.fillRect(0,0,256,256);g.strokeStyle='#fff';g.lineWidth=8;g.strokeRect(10,10,236,236);g.fillStyle='#fff';g.fillRect(108,96,40,130);g.beginPath();g.moveTo(128,26);g.lineTo(196,112);g.lineTo(60,112);g.fill()}),E,220);
  dz(...lv(yuv(),g=>{g.fillStyle='#fff';g.fillRect(0,0,256,256);g.fillStyle='#c4161c';g.beginPath();g.arc(128,128,121,0,7);g.fill();g.fillStyle='#fff';g.fillRect(38,104,180,48)}),G2,220);
  dz(...lv(yuv(),g=>{g.fillStyle='#fff';g.fillRect(0,0,256,256);g.fillStyle='#1553a6';g.beginPath();g.arc(128,128,121,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(128,62,19,0,7);g.fill();g.lineWidth=22;g.lineCap='round';g.strokeStyle='#fff';g.beginPath();g.moveTo(128,92);g.lineTo(124,146);g.lineTo(152,206);g.moveTo(124,146);g.lineTo(96,206);g.stroke();g.lineWidth=13;g.beginPath();g.moveTo(128,98);g.lineTo(160,136);g.moveTo(128,98);g.lineTo(94,134);g.stroke()}),Y,220);
  /* babalar: araç geçmez, yaya ve bisiklet geçer */dz(joinG([bx(.13,.85,.13,0,.42,0,'#3a3f44'),bx(.17,.06,.17,0,.87,0,'#24282b'),bx(.135,.07,.135,0,.70,0,'#d9d9d2')]),dm,B,200);TYN.say=[J.length,E.length,G2.length,Y.length,B.length]}
};
