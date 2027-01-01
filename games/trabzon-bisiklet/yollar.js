/* Mahalle arası merdivenler ve yol kaplamaları.
   MRV: © OpenStreetMap katkıcıları (ODbL), highway=steps, 17 m'den uzun olanlar. Birim: 1e-5 derece; [enlem-40.99, boylam-39.69, ...] */
const MRV=[[1116,3456,1114,3436],[882,3801,875,3814,866,3831,856,3849],[658,3656,653,3671,643,3693,636,3702,624,3716,599,3742],[1090,4357,1104,4352,1121,4347],[199,6935,211,6894,222,6852],[682,7313,694,7314,709,7316],[883,6905,879,6888,869,6892],[573,7028,575,6987],[1149,4400,1151,4437],
[793,863,792,853,785,849,776,846,767,836],[1687,4518,1673,4504],[685,1052,669,1057,658,1063,645,1075,615,1103,591,1121,585,1129],[1053,2777,1052,2777,1040,2778,1010,2779],[1403,2851,1405,2860,1407,2873],[1386,2850,1383,2858,1380,2869],[1623,1307,1640,1295],[879,572,887,572,887,594],[794,4914,785,4857,818,4866],
[1495,3152,1495,3146,1507,3144,1512,3144],[793,6973,795,6976,804,6979,814,6979],[781,7749,794,7746,803,7743],[1768,1582,1764,1572,1761,1563],[1651,1868,1666,1858],[1762,2129,1767,2132,1777,2133,1776,2120],[1793,2225,1794,2246],[1823,2225,1823,2248],[1754,2209,1770,2213],[369,7727,373,7726,390,7723,397,7726,411,7724,424,7723,437,7719],
[1675,1937,1675,1925,1681,1910],[1739,4392,1746,4380,1752,4371],[693,7215,701,7221,704,7235],[811,6997,811,7015,811,7038,810,7044,805,7044],[1034,7011,1036,7013,1028,7036],[622,7075,609,7093],[600,7665,625,7688],[1504,1434,1452,1454],[538,3671,559,3650,577,3633],
[750,3901,750,3896,747,3888,742,3881,737,3876,729,3871,722,3868,719,3863,714,3846,711,3833],[1080,3482,1088,3522],[1724,4187,1732,4191,1742,4193],[179,7451,180,7423],[483,6683,482,6694,484,6700,483,6705,481,6713,481,6724,481,6732,481,6739,482,6751,486,6766],[327,6812,324,6865],[160,6576,164,6567,178,6555,186,6542,192,6533,198,6530,217,6511],
[1174,1828,1169,1825,1163,1816,1161,1817],[908,4163,889,4161],[927,3790,909,3811],[1389,2791,1342,2758,1339,2754],[1400,2765,1418,2721],[1466,2839,1467,2841,1468,2844,1473,2848,1482,2853,1484,2857],[1498,2798,1498,2793,1499,2789,1500,2785,1502,2781,1505,2778,1512,2772,1516,2766],[1565,2837,1570,2863],[1656,1319,1636,1335],[1431,4267,1435,4270,1443,4277,1452,4296],[1557,4410,1569,4410,1580,4409],[825,6571,829,6598],[1629,2686,1654,2683]];
const YOL={M:[],h:new Map(),w:2.3,
 /* kaplama cinsi. Adı bilinenler haritadan ve belediye haberlerinden; gerisi eğime göre tahmin */
 cins(){const ad=/Kalcıoğlu|Fatih Camii Sok|Zağnos Cad|Tabakhane|Mimar Sinan Cad|Mısırlıoğlu|Hüsamoğlu|Sanayi Çarşısı|Sarrafoğlu/,bz=/Sarayatik|Çifte Hamam|Kemeraltı|Mahmutgol/,say=YOL.say={},BZ=[[41.00557,39.72070,41.00461,39.72110],[41.00770,39.72350,41.00745,39.72425]].map(q=>[...P(q[0],q[1]),...P(q[2],q[3])]).map(q=>[q[0]-6,q[1]-6,q[2]+6,q[3]+6]),AD=NAMES.map(q=>[...T(q[0],q[1],q[2]),q[3]]);
  RD.forEach((r,i)=>{if(r.t==='bridge'||r.t==='walk'||r.t==='main'||r.tex==='park')return;let n=String(r.nm||r.n||'');const o=r.p[r.p.length>>1];for(const[a,b,c,d]of BZ)if(o[0]>a&&o[0]<c&&o[1]>b&&o[1]<d)n='Sarayatik';if(!n||/sokak$/.test(n)||n==='Cadde')for(const q of AD)if(ad.test(q[2])&&r.p.some(p=>Math.hypot(p[0]-q[0],p[1]-q[1])<9))n=q[2];if(bz.test(n))r.yz='bazalt';else if(ad.test(n))r.yz='cobble';
   else if(r.t==='lane'&&!r.tex){let s=0;for(let k=1;k<r.p.length;k++)s+=Math.abs(hAt(...r.p[k])-hAt(...r.p[k-1]));const e=s/((r.p.length-1)*r.st||1),q=h2(i,771);r.yz=e>.105?(q<.78?'beton':undefined):e>.06?(q<.22?'beton':q<.42?'kilit':undefined):q<.24?'kilit':q<.32?'beton':undefined;}
   const k=r.yz||r.tex||r.t;say[k]=(say[k]||0)+Math.round((r.p.length-1)*r.st)})},
 /* dokular: 4 m x 4 m; yanal (u) yolun enine */
 doku(t){return cvs(512,512,(g,w)=>{const R=(a,b)=>h2(a*7+t.length*131,b+17),leke=(n,c,r0,r1)=>{for(let i=0;i<n;i++){const x=R(i,1)*w,y=R(i,2)*w,r=r0+R(i,3)*(r1-r0);for(const dx of[0,-w,w])for(const dy of[0,-w,w]){const X=x+dx,Y=y+dy;if(X<-r||X>w+r||Y<-r||Y>w+r)continue;const q=g.createRadialGradient(X,Y,0,X,Y,r);q.addColorStop(0,c);q.addColorStop(1,c.replace(/[\d.]+\)$/,'0)'));g.fillStyle=q;g.fillRect(X-r,Y-r,r*2,r*2)}}},
   kum=(n,a,b,o)=>{for(let i=0;i<n;i++){const v=a+R(i,5)*(b-a)|0;g.fillStyle=`rgba(${v},${v-2},${v-7},${o})`;g.fillRect(R(i,6)*w,R(i,7)*w,1+R(i,8)*2,1+R(i,9)*2)}};
  if(t==='beton'){g.fillStyle='#8f8c84';g.fillRect(0,0,w,w);leke(26,'rgba(70,67,60,.22)',30,120);leke(16,'rgba(176,172,160,.22)',20,90);kum(9000,80,190,.28);
   // tırmıklı beton: yokuşta lastik tutsun diye enine yivler
   for(let y=4;y<w;y+=9){g.strokeStyle=`rgba(48,46,42,${.30+R(y,4)*.16})`;g.lineWidth=2;g.beginPath();for(let x=0;x<=w;x+=16)g.lineTo(x,y+Math.sin(x*.0245+y)*1.3);g.stroke();g.fillStyle='rgba(205,201,190,.16)';g.fillRect(0,y+2,w,2)}
   g.fillStyle='rgba(38,36,33,.75)';g.fillRect(0,0,w,3);return}
  if(t==='kilit'){g.fillStyle='#55534e';g.fillRect(0,0,w,w);const a=25.6,b=12.8;for(let j=0;j<40;j++)for(let i=0;i<20;i++){const x=i*a+(j%2)*b,y=j*b,v=(R(i%20,j)-.5)*30,k=R(i+3,j*3)>.93?-22:0;g.fillStyle=`rgb(${142+v+k},${139+v+k},${131+v+k})`;for(const d of[0,-w]){g.beginPath();g.moveTo(x+d+1,y+1);g.lineTo(x+d+a*.5,y+3);g.lineTo(x+d+a-1,y+1);g.lineTo(x+d+a-1,y+b-2);g.lineTo(x+d+a*.5,y+b);g.lineTo(x+d+1,y+b-2);g.fill()}}leke(22,'rgba(44,42,38,.24)',18,80);leke(9,'rgba(62,80,46,.22)',10,40);kum(4000,60,190,.2);return}
  // doğal bazalt: 50 x 20 cm uzun taş
  if(t==='bazalt'){g.fillStyle='#34353a';g.fillRect(0,0,w,w);for(let j=0;j<20;j++)for(let i=-1;i<8;i++){const v=84+R(i&7,j)*34|0;g.fillStyle=`rgb(${v},${v+1},${v+4})`;g.fillRect(i*64+(j%2)*32+1.5,j*25.6+1.5,61,22.6)}kum(9000,50,150,.22);leke(12,'rgba(24,25,28,.25)',20,70);return}
  // merdiven betonu
  g.fillStyle='#a5a197';g.fillRect(0,0,w,w);leke(24,'rgba(84,80,70,.26)',24,110);leke(9,'rgba(74,88,56,.24)',14,60);kum(11000,90,215,.25);for(let i=0;i<7;i++){let x=R(i,21)*w,y=R(i,22)*w,a=R(i,23)*6.28;g.strokeStyle='rgba(50,47,42,.45)';g.lineWidth=1.2;g.beginPath();g.moveTo(x,y);for(let k=0;k<12;k++){a+=(R(i,30+k)-.5);x+=Math.cos(a)*13;y+=Math.sin(a)*13;g.lineTo(x,y)}g.stroke()}})},
 mal(RM){for(const t of['beton','kilit','bazalt'])RM[t]=roadMat(YOL.doku(t),-2.6,1);YOL.mer=MKIND('yol',{map:YOL.doku('mer'),side:THREE.DoubleSide})},
 /* kavşak köşesi: ara sokakta dökme beton, ana yolda kilitli taş; bordürsüz, dört yana döşenir (4 m) */
 kose(q){return cvs(512,512,(g,w)=>{let sd=q?71:43;const R=()=>(sd=(sd*1103515245+12345)&2147483647)/2147483647;g.fillStyle=q?'#65635e':'#98958c';g.fillRect(0,0,w,w);if(q){const a=w/20,b=w/40;for(let r=0;r<40;r++)for(let c=-1;c<20;c++){const v=(R()-.5)*22;g.fillStyle=`rgb(${150+v},${149+v},${143+v})`;g.fillRect(c*a+(r%2)*a/2+1,r*b+1,a-2,b-2)}}else{g.fillStyle='rgba(52,50,46,.45)';for(const y of[0,w/2]){g.fillRect(0,y,w,2);g.fillRect(y,0,2,w)}}for(let i=0;i<12000;i++){const v=100+R()*100;g.fillStyle=`rgba(${v},${v-2},${v-7},.25)`;g.fillRect(R()*w,R()*w,2,2)}})},
 /* kaldırım kaplaması: ara sokakta dökme beton, ana yolda sarı kabartmalı şerit */
 kald(tip){return cvs(512,1024,(g,w,h)=>{const m=w/2.42;let sd=tip==='lane'?31:59;const R=()=>(sd=(sd*1103515245+12345)&2147483647)/2147483647;
  if(tip==='lane'){g.fillStyle='#98958c';g.fillRect(0,0,w,h);for(let i=0;i<15000;i++){const v=100+R()*100;g.fillStyle=`rgba(${v},${v-2},${v-7},.25)`;g.fillRect(R()*w,R()*h,2,2)}g.fillStyle='rgba(52,50,46,.6)';for(let y=0;y<h;y+=h/2)g.fillRect(.3*m,y,w,3);
   for(let i=0;i<9;i++){let x=(.4+R()*1.8)*m,y=R()*h,a=R()*6.28;g.strokeStyle='rgba(54,51,46,.5)';g.lineWidth=1.4;g.beginPath();g.moveTo(x,y);for(let k=0;k<10;k++){a+=(R()-.5)*1.2;x+=Math.cos(a)*16;y+=Math.sin(a)*16;g.lineTo(x,y)}g.stroke()}
   for(let i=0;i<4;i++){g.fillStyle='rgba(122,119,111,.75)';g.fillRect((.5+R())*m,R()*h*.85,(.3+R()*.5)*m,60+R()*90)}}
  else{g.fillStyle='#65635e';g.fillRect(0,0,w,h);const a=.2*m,b=.1*h/4.8,sat=Math.round(h/b),B=h/sat;for(let r=0;r<sat;r++)for(let c=-1;c<13;c++){const v=(R()-.5)*22,e=r%12<1;g.fillStyle=e?`rgb(${128+v},${84+v*.7},${76+v*.6})`:`rgb(${150+v},${149+v},${143+v})`;g.fillRect(.4*m+c*a+(r%2)*a/2+1,r*B+1,a-2,B-2)}
   // hissedilebilir yüzey
   g.fillStyle='#94803f';g.fillRect(1.2*m,0,.4*m,h);for(let k=0;k<4;k++){g.fillStyle='rgba(176,154,84,.85)';g.fillRect((1.235+k*.095)*m,0,.045*m,h);g.fillStyle='rgba(80,64,18,.5)';g.fillRect((1.28+k*.095)*m,0,.012*m,h)}g.fillStyle='rgba(70,58,20,.7)';for(let y=0;y<h;y+=h/12)g.fillRect(1.2*m,y,.4*m,2)}
  // bordür: yan yüz ve üst
  g.fillStyle=tip==='lane'?'#8d8a82':'#aaa79e';g.fillRect(0,0,.4*m,h);for(let i=0;i<7000;i++){const v=100+R()*105;g.fillStyle=`rgba(${v},${v-2},${v-8},.32)`;g.fillRect(R()*.4*m,R()*h,2,2)}g.fillStyle='rgba(58,54,48,.5)';g.fillRect(0,0,.06*m,h);g.fillStyle='rgba(48,46,43,.8)';if(tip!=='lane')g.fillRect(.4*m-2,0,3,h);for(let y=0;y<h;y+=h/(tip==='lane'?5:10))g.fillRect(0,y,.4*m,3);
  for(let i=0;i<50;i++){const x=(.1+R()*2.2)*m,y=R()*h,r=8+R()*34,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(40,38,34,.22)');q.addColorStop(1,'rgba(40,38,34,0)');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)}})},
 /* merdiven hatları: yola değen uçları kaldırıma kadar kısalır */
 hazir(){for(const a of MRV){const q=[];for(let i=0;i<a.length;i+=2)q.push(P(40.99+a[i]*1e-5,39.69+a[i+1]*1e-5));
   const D=.25,s=[];for(let i=1;i<q.length;i++){const l=Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]),n=Math.max(1,Math.round(l/D));for(let k=i>1?1:0;k<=n;k++)s.push([lerp(q[i-1][0],q[i][0],k/n),lerp(q[i-1][1],q[i][1],k/n)])}
   const yolda=(x,z)=>{const g=roadGap(x,z);return g.ri>=0&&g.d<(SWW[RD[g.ri].t]||1)-.1};let en=[0,-1],b=-1;s.push(null);s.forEach((p,i)=>{const ok=p&&!yolda(...p)&&inland(...p)>5&&FREE(p[0],p[1],0)&&!hit(p[0],p[1],.9,hAt(...p)+1);if(ok&&b<0)b=i;if(!ok&&b>=0){if(i-b>en[1]-en[0])en=[b,i];b=-1}});const p=s.slice(en[0],en[1]);if(p.length*D<7)continue;
   YOL.M.push({p,D})}
  for(const m of YOL.M)m.p.forEach(([x,z],i)=>{for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const k=Math.floor(x/4+a)*65536+Math.floor(z/4+b);let l=YOL.h.get(k);if(!l)YOL.h.set(k,l=[]);l.push(m,i)}})},
 yak(x,z){const l=YOL.h.get(Math.floor(x/4)*65536+Math.floor(z/4));if(!l)return null;let d=1e9,M,I;for(let k=0;k<l.length;k+=2){const p=l[k].p[l[k+1]],e=(p[0]-x)**2+(p[1]-z)**2;if(e<d){d=e;M=l[k];I=l[k+1]}}return[Math.sqrt(d),M,I]},
 icinde(x,z,m=0){const e=YOL.yak(x,z);return!!e&&e[0]<YOL.w/2+m},
 y(x,z){if(!YOL.kur_)return null;const e=YOL.yak(x,z);if(!e||e[0]>YOL.w/2+.12||!e[1].Y)return null;return S.mode==='ride'&&!OYN.yaya()?e[1].L[e[2]]:e[1].Y[e[2]]},
 kur(scene){const kor=[],col=[[.16,.27,.36],[.20,.33,.24],[.40,.41,.42],[.36,.14,.12]];
  for(const[mi,m]of YOL.M.entries()){const{p,D}=m,n=p.length,hw=YOL.w/2,T=p.map((q,i)=>{const a=p[Math.max(0,i-2)],b=p[Math.min(n-1,i+2)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l]}),
    at=(i,u)=>[p[i][0]-T[i][1]*u,p[i][1]+T[i][0]*u];
   let L=p.map((q,i)=>Math.max(...[-hw,0,hw].map(u=>hAt(...at(i,u))))+.24);const uc=[0,n-1].map(i=>ground(...p[i],1e8)+.03);for(let k=0;k<6;k++)L=L.map((v,i)=>i&&i<n-1?(L[i-1]+2*v+L[i+1])/4:v);
   for(let i=0;i<n;i++){const e=Math.min(1,Math.min(i,n-1-i)/6);if(e<1)L[i]=lerp(uc[i<n/2?0:1],L[i],e)}
   // basamak: eğim %9'dan çoksa 17 cm'lik basamaklar, azsa eğimli beton yol
   const Y=new Float32Array(n);let y=L[0];Y[0]=y;const ne=Math.abs(L[n-1]-L[0])/(n*D)>.05;for(let i=1;i<n;i++){const f=L[i]-y,H=.17;if(ne&&Math.abs(f)>=H*.9)y+=Math.sign(f)*H*Math.max(1,Math.round(Math.abs(f)/H));else if(!ne)y=L[i];Y[i]=y}m.L=L;m.Y=Y;m.ne=ne;m.say=0;
   const P_=[],N_=[],U_=[],I_=[],V=(x,y,z,n,u,v)=>{P_.push(x,y,z);N_.push(...n);U_.push(u/4,v/4);return P_.length/3-1},Q=(a,b,c,d)=>I_.push(a,b,c,a,c,d);
   for(let i=0;i<n-1;){let j=i+1;if(ne)while(j<n-1&&Y[j]===Y[i])j++;const a=at(i,-hw),b=at(i,hw),c=at(j,-hw),d=at(j,hw),ya=Y[i],yb=ne?Y[i]:Y[j],v0=i*D,v1=j*D,up=[0,1,0],sl=[T[i][1],0,-T[i][0]],sr=[-T[i][1],0,T[i][0]];
    Q(V(a[0],ya,a[1],up,0,v0),V(b[0],ya,b[1],up,2.3,v0),V(d[0],yb,d[1],up,2.3,v1),V(c[0],yb,c[1],up,0,v1));
    for(const[q,r,nn]of[[a,c,sl],[b,d,sr]])Q(V(q[0],ya,q[1],nn,v0,0),V(r[0],yb,r[1],nn,v1,0),V(r[0],Math.min(ya,yb,hAt(...r))-.7,r[1],nn,v1,1.2),V(q[0],Math.min(ya,yb,hAt(...q))-.7,q[1],nn,v0,1.2));
    if(ne&&Y[j]!==Y[i]){m.say++;const y0=Y[i],y1=Y[j],s=y1>y0?-1:1,nn=[T[j][0]*s,0,T[j][1]*s];Q(V(c[0],y0,c[1],nn,0,0),V(d[0],y0,d[1],nn,2.3,0),V(d[0],y1,d[1],nn,2.3,.35),V(c[0],y1,c[1],nn,0,.35));
     }i=j}
   // iki yanda alçak beton küpeşte: basamak uçları toprağa çıplak bitmez
   for(const s of[-1,1])for(let i=0;i<n-1;i+=2){const j=Math.min(n-1,i+2),W=[hw-.02,hw+.18].map(u=>[at(i,s*u),at(j,s*u)]),h=ne?.16:.07,a=L[i]+h,b=L[j]+h,v0=i*D,v1=j*D,nx=[-T[i][1]*s,0,T[i][0]*s],ni=nx.map(v=>-v),dp=q=>Math.min(L[i],hAt(...q))-.8;
    Q(V(W[0][0][0],a,W[0][0][1],[0,1,0],0,v0),V(W[1][0][0],a,W[1][0][1],[0,1,0],.2,v0),V(W[1][1][0],b,W[1][1][1],[0,1,0],.2,v1),V(W[0][1][0],b,W[0][1][1],[0,1,0],0,v1));
    Q(V(W[0][0][0],a,W[0][0][1],ni,v0,0),V(W[0][1][0],b,W[0][1][1],ni,v1,0),V(W[0][1][0],b-.5,W[0][1][1],ni,v1,.5),V(W[0][0][0],a-.5,W[0][0][1],ni,v0,.5));
    Q(V(W[1][0][0],a,W[1][0][1],nx,v0,0),V(W[1][1][0],b,W[1][1][1],nx,v1,0),V(W[1][1][0],dp(W[1][1]),W[1][1][1],nx,v1,1.2),V(W[1][0][0],dp(W[1][0]),W[1][0][1],nx,v0,1.2))}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P_,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N_,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U_,2));g.setIndex(I_);const o=new THREE.Mesh(g,YOL.mer);o.receiveShadow=o.castShadow=true;const G=new THREE.Group();G.add(o);
   // korkuluk: boru direk, iki yatay boru; geniş dönüşte de hattı izler
   if(ne){const o0=p[0],e=new Build(o0[0],0,o0[1]),c=col[Math.floor(h2(mi,5)*4)],sd=h2(mi,9)<.5?-1:1,u=sd*(hw+.08),st=Math.round(1.75/D),k=[];for(let i=1;i<n-1;i+=st)k.push(i);if(k.at(-1)!==n-2)k.push(n-2);const pt=(i,h)=>{const q=at(i,u);return[q[0]-o0[0],L[i]+h,q[1]-o0[1]]};
     const F=[],K=[],bo=(a,b,r)=>{const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d),f=d.map(v=>v/l),s=Math.abs(f[1])>.9?[1,0,0]:[f[2],0,-f[0]],sl=Math.hypot(...s),x=s.map(v=>v/sl),y=[x[1]*f[2]-x[2]*f[1],x[2]*f[0]-x[0]*f[2],x[0]*f[1]-x[1]*f[0]];const R=5;for(let q=0;q<R;q++){const A=[q,q+1].map(z=>{const w=z/R*6.2832;return x.map((v,i)=>(v*Math.cos(w)+y[i]*Math.sin(w)))});const B=[[a,A[0]],[b,A[0]],[b,A[1]],[a,A[0]],[b,A[1]],[a,A[1]]];for(const[c_,n_]of B){F.push(...c_.map((v,i)=>v+n_[i]*r));K.push(...n_)}}};
     k.forEach((i,q)=>{bo(pt(i,-.3),pt(i,.94),.024);if(q)for(const h of[.52,.94])bo(pt(k[q-1],h),pt(i,h),.022)});
     const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(F,3));rg.setAttribute('normal',new THREE.Float32BufferAttribute(K,3));const r=new THREE.Mesh(rg,(YOL.km??={})[c.join()]??=new THREE.MeshStandardMaterial({color:new THREE.Color(...c),roughness:.55,metalness:.35,side:THREE.DoubleSide}));r.position.set(o0[0],0,o0[1]);r.castShadow=true;G.add(r);
     for(let q=1;q<k.length;q++){const a=at(k[q-1],u),b=at(k[q],u),dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,ym=Math.max(L[k[q-1]],L[k[q]]),yn=Math.min(L[k[q-1]],L[k[q]]);block((a[0]+b[0])/2,(a[1]+b[1])/2,l/2,.04,dx/l,dz/l,ym+.95,yn-.3)}}
   const c=p[n>>1];scene.add(G);DET.push([G,c[0],c[1],TEL?420:900])}
  YOL.kur_=1}};
