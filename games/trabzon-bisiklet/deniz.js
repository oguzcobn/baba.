'use strict';
/* ---- Karadeniz: Gerstner dalgaları, tayftan üretilmiş ayrıntı dokusu, akıntı, kıyı kırılması; gemiler ve balıkçılar ---- */
const SY0=.35,GEM=[],DZ={};
const HS=(u,v)=>P(41.008-(v-448)/29026,39.735+(u-714)/21903),SGT=(u,v)=>P(41.006-(v-448)/29026,39.63+(u-714)/21903);
// dalga boyu, genlik, yön° (doğudan güneye), evre — rüzgâr batı-kuzeybatıdan
const WV=[[71,.33,57,0],[47,.25,39,1.7],[31,.185,71,4.1],[21.5,.12,28,2.6],[14.3,.078,84,5.2],[9.1,.045,50,.9]].map(([l,a,d,f])=>({l,a,k:2*Math.PI/l,w:Math.sqrt(9.81*2*Math.PI/l),x:Math.cos(d*Math.PI/180),z:Math.sin(d*Math.PI/180),f}));
const n_f=v=>v.toFixed(5);
const DLG=`uniform sampler2D kiyi;uniform float wv;
vec4 kiy(vec2 p){if(p.y>5e4)return vec4(9.,0.,0.,250.);vec2 q=((p-vec2(${n_f(GX)},${n_f(GZ)}))/${n_f(G)}+.5)/vec2(${n_f(NX)},${n_f(NZ)});vec4 a=texture2D(kiyi,q);float o=smoothstep(0.,250.,${n_f(GZ)}-p.y+60.);return mix(a,vec4(20.,0.,0.,250.),o);}
float gz_(vec4 K){return smoothstep(.0,5.5,K.x)*(1.-.9*K.y);}
vec3 dalga(vec2 p,float D,float m,float f0,float f1,out vec2 sl,out float J){vec3 o=vec3(0.);sl=vec2(0.);J=0.;float f,a,c,s;
${WV.map(w=>` f=${n_f(w.k)}*(p.x*${n_f(w.x)}+p.y*${n_f(w.z)})-${n_f(w.w)}*t+${n_f(w.f)};a=${n_f(w.a)}*m*wv*(1.-smoothstep(${n_f(w.l)}*f0,${n_f(w.l)}*f1,D));c=cos(f);s=sin(f);o+=vec3(${n_f(w.x)}*c*a*.75,s*a,${n_f(w.z)}*c*a*.75);sl+=vec2(${n_f(w.x)},${n_f(w.z)})*(${n_f(w.k)}*a*c);J+=${n_f(w.k)}*a*s;`).join('\n')}
 return o;}`;
const dalgaY=(x,z,t,m)=>{let y=0;const g=m*U.wv.value;for(const w of WV)y+=w.a*g*Math.sin(w.k*(x*w.x+z*w.z)-w.w*t+w.f);return y};
/* ayrıntı dokusu: 256² döşenebilir deniz yüzeyi (Phillips benzeri tayf + ters FFT): eğim x,z · yükseklik · köpük */
function denizDoku(){const N=256,re=new Float32Array(N*N),im=new Float32Array(N*N);let sd=7;const r=()=>(sd=(sd*16807)%2147483647)/2147483647,ga=()=>Math.sqrt(-2*Math.log(r()+1e-9))*Math.cos(6.28318*r());
 const F=()=>[new Float32Array(N*N),new Float32Array(N*N)],h=F(),sx=F(),sz=F();for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=i<N/2?i:i-N,b=j<N/2?j:j-N,k=Math.hypot(a,b);if(k<2.5||k>100)continue;const c=(a*.62+b*.78)/k,A=Math.exp(-14/(k*k))/Math.pow(k,1.85)*(.16+.84*c*c)*(c<0?.45:1),q=j*N+i,x=ga()*A,y=ga()*A;h[0][q]=x;h[1][q]=y;sx[0][q]=-y*a;sx[1][q]=x*a;sz[0][q]=-y*b;sz[1][q]=x*b}
 const fft=(x,y,o,s)=>{for(let i=1,j=0;i<N;i++){let b=N>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){const a=o+i*s,c=o+j*s;let v=x[a];x[a]=x[c];x[c]=v;v=y[a];y[a]=y[c];y[c]=v}}for(let l=2;l<=N;l<<=1){const an=6.283185307/l,wr=Math.cos(an),wi=Math.sin(an);for(let i=0;i<N;i+=l){let cr=1,ci=0;for(let k=0;k<l/2;k++){const a=o+(i+k)*s,b=o+(i+k+l/2)*s,ur=x[b]*cr-y[b]*ci,ui=x[b]*ci+y[b]*cr;x[b]=x[a]-ur;y[b]=y[a]-ui;x[a]+=ur;y[a]+=ui;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}};
 const inv=([x,y])=>{for(let j=0;j<N;j++)fft(x,y,j*N,1);for(let i=0;i<N;i++)fft(x,y,i,N);return x},H_=inv(h),X=inv(sx),Z=inv(sz),rms=a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length),rh=rms(H_),rs=Math.hypot(rms(X),rms(Z)),D=new Uint8Array(N*N*4),q8=v=>clamp(Math.round(v*127.5+127.5),0,255);
 for(let i=0;i<N*N;i++){D[i*4]=q8(X[i]/rs/3.2);D[i*4+1]=q8(Z[i]/rs/3.2);D[i*4+2]=q8(H_[i]/rh/3.2);const j=(i/N|0),x=i%N,cu=(4*H_[i]-H_[j*N+(x+1)%N]-H_[j*N+(x+N-1)%N]-H_[((j+1)%N)*N+x]-H_[((j+N-1)%N)*N+x])/rh;D[i*4+3]=clamp((H_[i]/rh*.45+cu*1.6)*70+100,0,255)}
 const t=new THREE.DataTexture(D,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=TEL?4:8;t.needsUpdate=true;return t}
/* kıyı dokusu: derinlik (m) · korunaklılık · dere bulanıklığı · kıyıya uzaklık (m) */
function kiyiDoku(){const D=new Uint16Array(NX*NZ*4),S=new Float32Array(NX*NZ),Hf=THREE.DataUtils.toHalfFloat,RV=[[HS(1195,597),1,520],[SGT(748,398),.62,300]],RY=[[0,-1],[.5,-.866],[-.5,-.866],[.866,-.5],[-.866,-.5],[-.26,-.966],[.26,-.966]];
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const k=j*NX+i,d=SD[k];if(d>=0||d<-420)continue;let n=0,w=0;RY.forEach(([a,b],q)=>{const g=q<3||q>4?1:.6;w+=g;for(let s=1;s<=(q<3||q>4?22:16);s++){const x=Math.round(i+a*s),z=Math.round(j+b*s);if(z<0||x<0||x>=NX)break;if(SD[z*NX+x]>-3){n+=g;break}}});S[k]=sm(.25,.95,n/w)}
 for(let q=0;q<2;q++){const T=S.slice();for(let j=1;j<NZ-1;j++)for(let i=1;i<NX-1;i++){const k=j*NX+i;if(SD[k]<0){let a=0,n=0;for(const o of[0,1,-1,NX,-NX])if(SD[k+o]<0){a+=T[k+o];n++}S[k]=a/n}}}
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const k=j*NX+i,x=GX+i*G,z=GZ+j*G;let b=0;for(const[p,g,l]of RV){const a=x-p[0],o=p[1]-z,r=110+Math.max(0,a)*.28;b=Math.max(b,g*Math.exp(-(((o-40-Math.max(0,a)*.12)/r)**2))*(a<0?Math.exp(-((a/95)**2)):Math.exp(-a/l)))}
  D[k*4]=Hf(clamp(SY0-H[k],-4,20));D[k*4+1]=Hf(S[k]);D[k*4+2]=Hf(b);D[k*4+3]=Hf(clamp(-SD[k],-60,250))}
 DZ.sak=S;const t=new THREE.DataTexture(D,NX,NZ,THREE.RGBAFormat,THREE.HalfFloatType);t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t}
const sakin=(x,z)=>{const i=Math.round((x-GX)/G),j=Math.round((z-GZ)/G);return i<0||j<0||i>=NX||j>=NZ?0:DZ.sak[j*NX+i]};

function denizYap(scene){
 U.wv={value:.8};U.kiyi={value:kiyiDoku()};U.dtx={value:denizDoku()};
 // kamerayı izleyen, uzaklaştıkça seyrelen halka ağı
 const NS=TEL?116:176,q=TEL?1.062:1.041,P_=[0,0,0],I=[];let r=.9,n=0;while(r<8900){for(let i=0;i<NS;i++){const a=(i+(n&1)*.5)/NS*6.283185;P_.push(Math.cos(a)*r,0,Math.sin(a)*r)}n++;r=r*q+.25}for(let i=0;i<NS;i++)I.push(0,1+(i+1)%NS,1+i);for(let k=1;k<n;k++)for(let i=0;i<NS;i++){const a=1+(k-1)*NS,b=1+k*NS,o=(k-1)&1,j=(i+1)%NS;if(o)I.push(a+i,b+j,b+i,a+i,a+j,b+j);else I.push(a+i,a+j,b+i,a+j,b+j,b+i)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P_,3));g.setIndex(I);
 const m=new THREE.ShaderMaterial({uniforms:U,side:THREE.DoubleSide,vertexShader:`uniform float t;varying vec3 w;varying vec2 q0;${DLG}
 void main(){vec4 p=modelMatrix*vec4(position,1.);q0=p.xz;vec2 s;float J;float D=distance(p.xyz,cameraPosition);vec4 K=kiy(p.xz);p.xyz+=dalga(p.xz,D,gz_(K),5.,13.,s,J);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:SKG+GL_+`varying vec3 w;varying vec2 q0;uniform vec3 deep,fc,dc;uniform float ssa,t,fd,si;uniform sampler2D dtx;${DLG}
 float y_(vec2 v){return texture2D(dtx,mat2(.5,.87,-.87,.5)*v*.083+.37).z;}
 vec2 dn(vec2 a){return mat2(.8,.6,-.6,.8)*a;}
 void main(){vec3 e=cameraPosition-w;float D=length(e);e/=D;vec2 p=q0,ak=vec2(.42,.05)*t;vec4 K=kiy(p);float dep=K.x,ko=1.-.86*K.y,m=gz_(K);
  // akıntı: doğuya süzülen pürüzsüz ve pürüzlü şeritler
  vec2 a_=p-ak*2.6;float yv=y_(a_*.0011+4.),sr=y_(vec2(a_.x*.0010+yv*1.6,a_.y*.0062+yv*3.));float ru=mix(.42,1.18,smoothstep(.30,.62,sr))*ko*mix(.6,1.1,clamp(wv,0.,1.5));
  vec2 bs;float J;vec3 o=dalga(p,D,m,24.,80.,bs,J);
  vec2 b_=p-ak,c_=dn(b_),d_=dn(c_);
  vec4 A=texture2D(dtx,b_/113.-t*vec2(.026,.030)),B=texture2D(dtx,c_/37.-t*vec2(.050,.022)),C=texture2D(dtx,d_/13.7-t*vec2(.060,-.052)),E=texture2D(dtx,b_/5.1+t*vec2(.11,-.13)),F0=texture2D(dtx,c_/430.-t*.0055);
  mat2 I1=mat2(.8,-.6,.6,.8);vec2 s1=(A.xy-.5)*2.,s2=I1*((B.xy-.5)*2.),s3=I1*(I1*((C.xy-.5)*2.)),s4=(E.xy-.5)*2.,s5=I1*((F0.xy-.5)*2.);
  float nr=1.-smoothstep(25.,170.,D);vec2 sl=bs+(s1*.20+s2*.26+s3*.24+s4*.20*nr+s5*.10)*ru*mix(1.,.62,smoothstep(40.,900.,D));
  vec3 N=normalize(vec3(-sl.x,1.,-sl.y));float n0=dot(N,e),ns=.5*(n0+sqrt(n0*n0+.0036+.012*smoothstep(20.,400.,D)));N=normalize(N+e*(ns-n0));float nv=max(ns,.02);
  float s0=(.0014+.024*smoothstep(10.,700.,D))*ru*ru+.0004,sg=sqrt(s0);
  float F=.02+.98*pow(max(0.,1.-nv),5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
  vec3 r=reflect(-e,N);r.y=abs(r.y)+sg*.55;r=normalize(r);vec3 R=min(gokL(r,clamp(log2(sg*900.),2.,6.5)),vec3(2.2));
  float L_=skK*1.45;vec3 L=vec3(L_)*skT+dc*si*.105*max(sd.y,.12);
  // renk: açıkta koyu mavi-yeşil, kıyıya doğru turkuaz, dere ağzında bulanık
  float ge=y_(p*.0016-ak*.002);vec3 dc_=deep*mix(vec3(.78,.86,.95),vec3(1.15,1.16,1.05),ge);
  vec3 sig=vec3(.022,.118,.112)*L,c=mix(dc_,sig,exp(-max(dep,0.)*.30)*.85);
  vec3 dip=mix(vec3(.13,.115,.085),vec3(.25,.225,.165),n_(p*1.7)*.6+n_(p*6.)*.4)*L;c=mix(c,dip*vec3(.62,.95,.86),exp(-max(dep,0.)*1.5)*.8);
  float bu=K.z*(.55+.75*y_(vec2(p.x*.004-t*.006,p.y*.011)));c=mix(c,vec3(.105,.098,.055)*L,clamp(bu,0.,.9));
  float te=max(o.y/max(wv,.2)+.25,0.)*m;c+=vec3(.010,.085,.070)*L*te*te*(.55+1.6*pow(max(dot(-e,normalize(vec3(sd.x,.12,sd.z))),0.),3.))*(1.-smoothstep(120.,700.,D));
  // Beer-Lambert transmission through thin backlit crests. No extra texture reads.
  float crest=smoothstep(.05,.24,J*m+.042*(A.w+B.w-.8));
  float lightPath=mix(3.1,.34,crest)/max(.32,abs(dot(N,sd)));
  vec3 through=exp(-vec3(1.48,.39,.26)*lightPath);
  float forwardScatter=pow(max(0.,dot(-e,sd)),6.);
  float daylight=smoothstep(.005,.22,sd.y);
  float clearWater=1.-clamp(bu,0.,1.);
  c+=through*dc*si*(.024+.16*forwardScatter)*daylight*clearWater*crest*(1.-smoothstep(70.,550.,D));
  c=mix(c,R,F);
  // güneş pırıltısı: eğim dağılımından
  vec3 h=normalize(e+sd);float cz=max(h.y,.05);vec2 hs=vec2(-h.x,-h.z)/cz-sl;float va=s0+.0011,pr=exp(-dot(hs,hs)/(2.*va))/(6.2832*va);float Fh=.02+.98*pow(1.-max(dot(e,h),0.),5.);c+=dc*si*min(pr*Fh/(4.*max(nv,.12)*cz*cz*cz*cz)*max(sd.y,.05)*.55,14.);
  // köpük: tepelerde kırılan dalga, akıntı çizgileri, kıyıda kırılan sıralar
  float dn_=E.w*.5+C.w*.5,ga=smoothstep(.38,.78,y_(p*.006-ak*.05-t*.012));float tk=smoothstep(.10,.20,J*m+(A.w-.42)*.34*ru+(B.w-.4)*.10)*ga*smoothstep(.55,1.2,wv);
  float kp=tk*smoothstep(.30,.62,dn_+tk*.18)*(1.-.6*smoothstep(200.,2200.,D));
  float cz_=1.-abs(2.*y_(vec2(a_.x*.0024+yv*2.,a_.y*.021+yv*7.))-1.);kp+=smoothstep(.955,.995,cz_)*smoothstep(.40,.72,dn_)*.24*(1.-smoothstep(80.,1300.,D))*ko;
  float di=K.w-5.+(n_(p*.045)-.5)*9.,ph=di/15.+t*.155+y_(p*.013)*1.5+(dn_-.45)*.16+(B.w-.4)*.10,fr=fract(ph),en=(1.-K.y)*(.45+.6*wv);
  float ki=(1.-smoothstep(10.,46.,di))*smoothstep(0.,.035,fr)*exp(-fr*mix(11.,5.5,(1.-smoothstep(8.,40.,di))))*smoothstep(.25,.55,n_(p*.03+floor(ph)*7.)+.25);kp+=ki*smoothstep(.30,.66,dn_+ki*.30)*1.05*en;
  float su=(1.-smoothstep(.05,.85,dep-.28*sin(t*.97+y_(p*.02)*9.)));kp+=su*smoothstep(.28,.6,dn_+su*.12)*.8*(.35+.65*en);
  kp=clamp(kp,0.,1.);c=mix(c,vec3(.80,.84,.85)*L*.95,kp*.9);
  vec3 X=1.-exp(-fd*D*vec3(.80,1.,1.24));float fs=max(dot(-e,sd),0.);gl_FragColor=vec4(mix(c,fc+dc*si*(.085*pow(fs,6.)+.02*fs),X),1.-.55*ssa);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=1;o.position.y=SY0;scene.add(o);return o}

/* ---- tekneler ---- */
class Tek extends Build{constructor(){super(0,0,0);this.I=[]}
 add(g,col,x=0,y=0,z=0,ry=0){const a=this.C.length;super.add(g,col,x,y,z,ry);const q=rgb(col);for(let i=a;i<this.C.length;i+=3){this.C.d[i]=q[0];this.C.d[i+1]=q[1];this.C.d[i+2]=q[2]}return this}
 cub(p,q,t,c){const d=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],h=Math.hypot(d[0],d[2]),l=Math.hypot(h,d[1]);return this.add(new THREE.BoxGeometry(l,t,t).rotateZ(Math.atan2(d[1],h)).rotateY(-Math.atan2(d[2],d[0])),c,(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2)}
 /* gövde: boy, en, fribord, su çekimi, baş/kıç yükselmesi, baş eğimi; bantlar [oran,renk] */
 govde(o){const{L,B,F,T,bs=0,ks=0,eg=.05,dol=2.4,kic=.8,bant,gv='#8a5a34',par=0}=o,n=26,st=[];
  for(let i=0;i<=n;i++){const s=-1+2*i/n,p=sm(.0,1,(s-.28)/.72)*0+Math.max(0,(s-.28)/.72),a=Math.max(0,(-s-.62)/.38);st.push({s,wl:B/2*Math.max(.012,1-Math.pow(p,dol*.8))*(1-(1-kic)*1.5*a*a),gu:B/2*Math.max(.02,1-Math.pow(p,dol*1.7))*(1-(1-kic)*.7*a*a),y:F+(s>0?bs*Math.pow(s,2.6):ks*s*s),x:s*L/2,r:eg*L*Math.pow(Math.max(0,(s-.45)/.55),1.4)})}
  const pt=(e,f,side)=>{const y=f<0?f*T:f*e.y,k=f<0?1+f*.22:0,hb=f<0?e.wl*k:lerp(e.wl,e.gu,Math.pow(f,.8));return[e.x+e.r*Math.max(0,f*1+.15),y,hb*side]};
  const sv=[[-1,-.02],...bant.map((b,i)=>[i?bant[i-1][0]:-.02,b[0]])],cl=[o.alt||'#7d2a22',...bant.map(b=>b[1])];
  sv.forEach(([f0,f1],q)=>{for(const side of[-1,1]){const V=[],I=[];for(const e of st)V.push(...pt(e,f0,side),...pt(e,f1,side));for(let i=0;i<n;i++){const a=i*2;side>0?I.push(a,a+2,a+3,a,a+3,a+1):I.push(a,a+3,a+2,a,a+1,a+3)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setIndex(I);g.computeVertexNormals();this.add(g,cl[q])}
   const A=[pt(st[0],f0,-1),pt(st[0],f1,-1),pt(st[0],f1,1),pt(st[0],f0,1)],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...A[0],...A[2],...A[1],...A[0],...A[3],...A[2]],3));g.computeVertexNormals();this.add(g,cl[q])});
  const V=[],I=[];for(const e of st){const a=pt(e,1,-1),b=pt(e,1,1);V.push(a[0],a[1]-par,a[2]*.985,b[0],b[1]-par,b[2]*.985)}for(let i=0;i<n;i++){const a=i*2;I.push(a,a+1,a+3,a,a+3,a+2)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setIndex(I);g.computeVertexNormals();this.add(g,gv);
  if(par){for(const side of[-1,1]){const U_=[],J=[];for(const e of st){const a=pt(e,1,side);U_.push(a[0],a[1],a[2]*.97,a[0],a[1]-par,a[2]*.97)}for(let i=0;i<n;i++){const a=i*2;J.push(a,a+1,a+3,a,a+3,a+2)}const w=new THREE.BufferGeometry();w.setAttribute('position',new THREE.Float32BufferAttribute(U_,3));w.setIndex(J);w.computeVertexNormals();this.add(w,o.ic||'#d9d4c6')}for(let i=0;i<n;i++)for(const side of[-1,1])this.cub(pt(st[i],1,side),pt(st[i+1],1,side),o.kup||.12,o.kc||'#5a3a22')}
  this.st=st;this.pt=pt;return this}
 isik(x,y,z,c='#fff2d0'){this.I.push([x,y,z,c]);return this}
 adam(x,y,z,c='#e2762b',a=0){const q=(u,v)=>[x+Math.cos(a)*u-Math.sin(a)*v,z+Math.sin(a)*u+Math.cos(a)*v];for(const s of[-.1,.1]){const p=q(0,s);this.box(.15,.8,.14,'#2c3a44',p[0],y,p[1],-a)}this.box(.26,.62,.44,c,x,y+.78,z,-a);for(const s of[-1,1]){const p=q(0,s*.25),r=q(.42,s*.2);this.cub([p[0],y+1.32,p[1]],[r[0],y+1.05,r[1]],.11,c)}return this.add(new THREE.SphereGeometry(.125,8,6),'#c99474',x,y+1.55,z).add(new THREE.SphereGeometry(.135,8,4,0,6.3,0,1.5),'#2b4a66',x,y+1.57,z)}
 bitir(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.C,3));DZ.mat??=SM_({vertexColors:true,side:THREE.DoubleSide,roughness:.52,metalness:.05});const o=new THREE.Mesh(g,DZ.mat);o.castShadow=o.receiveShadow=true;
  if(this.I.length){const c=[],p=[];for(const[x,y,z,k]of this.I){p.push(x,y,z);c.push(...rgb(k).map(v=>v*1.6))}const h=new THREE.BufferGeometry();h.setAttribute('position',new THREE.Float32BufferAttribute(p,3));h.setAttribute('color',new THREE.Float32BufferAttribute(c,3));DZ.nokta??=new THREE.PointsMaterial({size:4.5,sizeAttenuation:false,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,map:cvs(32,32,k=>{const a=k.createRadialGradient(16,16,0,16,16,16);a.addColorStop(0,'#fff');a.addColorStop(.3,'rgba(255,255,255,.55)');a.addColorStop(1,'rgba(255,255,255,0)');k.fillStyle=a;k.fillRect(0,0,32,32)})});const s=new THREE.Points(h,DZ.nokta);s.visible=false;o.add(s);o.userData.isik=s}
  return o}}
/* yük gemileri: 0 dökme yük, 1 konteyner, 2 tanker, 3 koster */
function yukGemi(L,c,tip){const b=new Tek,k=L/150,B=L*(tip===3?.155:.152),F=L*(tip===1?.066:tip===2?.040:.052),T=L*.045,G1=tip===2?'#7a3a30':tip===1?'#6d2f2a':'#8a4336',BE='#e9ebe8',CM='#1d2a33';
 b.govde({L,B,F,T,bs:F*.42,ks:0,eg:.035,dol:tip===2?3.4:2.7,kic:.86,bant:[[.14,'#8c2f27'],[.17,'#e8e6df'],[1,c]],gv:G1});
 for(const s of[-1,1])b.cub([-L*.5,F+.9*k+.2,s*B*.47],[L*.27,F+.9*k+.2,s*B*.49],.12*k+.05,'#c9ccca');b.box(L*.1,F*.42,B*.5,c,L*.405,F*.98,0);b.cyl(.35*k+.1,.2*k,11*k,'#d8dad6',L*.42,F*1.4,0,7).box(.3,.3,4*k,'#d8dad6',L*.42,F*1.4+8*k,0);for(const s of[-1,1])b.box(2.2*k,2.4*k,.5,'#22282c',L*.425,F*.72,s*B*.21);
 // kaptan köşkü
 const x0=-L*.40,ks=tip===1?6:tip===3?3:5,w=L*.085,kh=2.75*Math.max(k,.62);for(let i=0;i<ks;i++){const f=1-i*.035;b.box(w*f,kh,B*(i?.80:.94)*f,BE,x0,F+i*kh,0);b.box(w*f+.12,kh*.30,B*(i?.74:.86)*f,CM,x0,F+i*kh+kh*.46,0);b.box(w*.86*f,kh*.30,B*(i?.80:.94)*f+.12,CM,x0,F+i*kh+kh*.46,0);b.box(w*f+1.1,.16,B*(i?.86:.98)*f,'#c5c9c8',x0,F+(i+1)*kh-.08,0)}
 const yk=F+ks*kh;b.box(w*.72,kh,B*1.02,BE,x0+w*.08,yk,0).box(w*.74,kh*.42,B*1.03,CM,x0+w*.08,yk+kh*.42,0).box(w*.8,.25,B*1.06,BE,x0+w*.08,yk+kh,0).cyl(.35*k+.12,.18,8*k+2,'#dfe1de',x0,yk+kh,0,7).box(.35,.35,5*k+1,'#eee',x0,yk+kh+5*k,0).add(new THREE.SphereGeometry(.9*k+.3,10,8),'#f4f4f2',x0-w*.2,yk+kh+1.2*k,B*.25);
 b.box(w*.62,6.2*k+1.5,B*.26,c,x0-w*.86,yk-kh*1.4,0).box(w*.64,1.6*k,B*.27,'#f0efe9',x0-w*.86,yk-kh*1.4+3.2*k,0).cyl(.8*k,.7*k,2*k,'#22282c',x0-w*.86,yk-kh*1.4+6.2*k+1.5,0,10);b.box(w*.7,F*.2,B*.7,BE,x0-w*.9,F,0);
 b.add(new THREE.CapsuleGeometry(1.35*k+.35,5.5*k+1,4,8).rotateZ(1.5708-.42),'#e0601f',-L*.478,F+5.6*k+1,B*.2);for(const s of[-1,1])b.add(new THREE.CapsuleGeometry(1.1*k+.3,4.5*k+1,4,8).rotateZ(1.5708),'#e0601f',x0-w*.3,F+kh*2.6,s*B*.475);
 const a0=-L*.335,a1=L*.335,U_=a1-a0;
 if(tip===1){const KC=['#a3372f','#1f5f93','#c9782c','#3f7a57','#8b9095','#d8d5cb','#6b3a63','#2b8a96','#b8432f'],cw=2.44,ch=2.6,cl=12.2,ny=Math.floor(B*.96/(cw+.06)),nx=Math.floor(U_/(cl+1.5));for(let i=0;i<nx;i++){const x=a0+cl/2+1+i*(U_/nx),mx=i>nx-3?3:L>140?6:4,by=2+(h2(i,L|0)*(mx-1)|0);for(let j=0;j<ny;j++){const n=Math.max(1,by-(h2(i*5+j,3)<.3?1:0));if(x>L*.24&&Math.abs(j-(ny-1)/2)>ny*.36)continue;for(let q=0;q<n;q++)if(q===n-1||j===0||j===ny-1||i===0||i===nx-1||h2(i,j)<.35)b.box(cl,ch-.06,cw,KC[h2(i*31+j*7,q*13+L)*9|0],x,F+1.4+q*ch,(j-(ny-1)/2)*(cw+.06))}b.box(.35,F*.5+ch*2,B*.96,'#59636a',x+cl/2+.55,F,0)}}
 else if(tip===2){for(const z of[-.9,-.3,.3,.9])b.cub([a0,F+1.2,z*1.3],[a1,F+1.2,z*1.3],.42,'#c9c6bd');for(let i=0;i<9;i++){const x=a0+U_*(i+.5)/9;b.box(.35,1.2,B*.8,'#b7b2a6',x,F,0);for(const s of[-1,1])b.cyl(.8,.8,1.1,'#c9c6bd',x+3,F,s*B*.28,10)}b.box(3,3,B*.7,'#b7b2a6',0,F,0).cyl(.35,.25,12*k+3,'#d9d6cc',4,F,0,8).cub([4,F+11*k+2,0],[-10*k,F+8*k+1,B*.3],.35,'#d9b23a')}
 else{const n=tip===3?2:5,hw=U_/n;for(let i=0;i<n;i++){const x=a0+hw*(i+.5);b.box(hw*.74,2.1*k+.8,B*.66,'#5f6a70',x,F,0).box(hw*.76,.5,B*.70,'#3f6f86',x,F+2.1*k+.8,0);for(let q=0;q<5;q++)b.box(.25,.35,B*.70,'#2f566a',x-hw*.3+q*hw*.15,F+2.1*k+1.3,0);if(i){const X=x-hw/2,h=15*k+3;b.cyl(1.5*k+.3,1.1*k+.25,h,'#d9a531',X,F,0,12).box(3*k+.6,2.6*k+.6,3*k+.6,'#e6e2d6',X,F+h,0);const yo=i%2?1:-1;b.cub([X,F+h+1,0],[X+yo*hw*.80,F+h*.62,B*.06*yo],.9*k+.15,'#d9a531').cub([X,F+h+3*k,0],[X+yo*hw*.80,F+h*.62+.6,B*.06*yo],.14,'#3a3f42')}}}
 b.isik(L*.42,F*1.4+10*k,0).isik(x0,yk+kh+7*k,0).isik(x0,yk+1,B*.52,'#35ff6a').isik(x0,yk+1,-B*.52,'#ff3a2a');for(let i=0;i<5;i++)b.isik(lerp(a0,a1,(i+.5)/5),F+4,0,'#ffd9a0');for(let i=0;i<3;i++)b.isik(x0+w*.6,F+kh*(i+.6),(i-1)*B*.25,'#ffe2b0');
 const o=b.bitir();o.userData.L=L;o.userData.B=B;return o}
/* balıkçılar: gırgır, taka, sandal */
function girgir(L,c,ag){const b=new Tek,B=L*.27,F=L*.075;b.govde({L,B,F,T:L*.07,bs:L*.105,ks:L*.012,eg:.075,dol:2.3,kic:.9,alt:'#7d2a22',bant:[[.30,'#f1f0ea'],[.52,c],[1,'#f4f3ee']],gv:'#7f6a4c',par:.9,kc:c,kup:.16,ic:'#cfd6d6'});const y=F-.6,x=L*.13;
 b.box(L*.23,2.5,B*.62,'#f4f3ee',x,y,0).box(L*.235,.75,B*.50,'#1f2c35',x,y+1.3,0).box(L*.2,.75,B*.625,'#1f2c35',x,y+1.3,0).box(L*.27,.16,B*.74,c,x,y+2.5,0);b.box(L*.14,2.3,B*.5,'#f4f3ee',x+L*.025,y+2.66,0).box(L*.143,.95,B*.44,'#1f2c35',x+L*.025,y+3.5,0).box(L*.12,.95,B*.505,'#1f2c35',x+L*.025,y+3.5,0).box(L*.18,.16,B*.62,c,x+L*.02,y+4.96,0);
 b.cyl(.16,.1,L*.24,'#e4e2da',x-L*.03,y+5,0,8).box(.14,.14,B*.5,'#e4e2da',x-L*.03,y+5+L*.17,0).box(1.5,.18,.26,'#ddd',x+L*.02,y+5.9,0);b.cyl(.55,.55,1.7,'#c9ccca',x+L*.06,y+5.1,B*.13,12).add(new THREE.SphereGeometry(.42,10,8),'#fff',x-L*.03,y+5.5,B*.2);
 // direk, vinç ve ağ makarası
 b.cyl(.24,.17,L*.25,'#e0b33a',-L*.07,y,0,8);const u=[-L*.24,y+L*.2,B*.1];b.cub([-L*.07,y+L*.12,0],u,.26,'#e0b33a').cub([-L*.07,y+L*.25,0],u,.05,'#333').cyl(.5,.5,.5,'#2a2f33',u[0],u[1]-.9,u[2],12);b.cub([-L*.07,y+L*.25,0],[L*.46,F+L*.11,0],.04,'#333').cub([-L*.07,y+L*.25,0],[-L*.48,F,0],.04,'#333');
 for(let i=0;i<8;i++){const r=.9+h2(i,3)*.7;b.add(new THREE.IcosahedronGeometry(r,1).scale(1.4,.62,1.2),i%3?'#4a3a34':'#39453f',-L*.30-h2(i,5)*L*.09,y+.35+h2(i,7)*.5,(h2(i,9)-.5)*B*.55)}for(let i=0;i<26;i++)b.add(new THREE.SphereGeometry(.16,6,5),'#e8a51e',-L*.27-h2(i,15)*L*.15,y+1.05+h2(i,17)*.35,(h2(i,19)-.5)*B*.6);
 if(!ag){b.cub([-L*.47,F+.6,0],[-L*.36,F+1.5,0],.5,'#d8d5cb');b.box(4.4,.8,1.7,'#2f6f9f',-L*.42,F+.6,0)}
 b.adam(-L*.18,y,-B*.22,'#e2762b',2.6).adam(-L*.14,y,B*.26,'#e8c02a',3.4).adam(-L*.36,y+.6,B*.1,'#e2762b',.4).adam(L*.33,F+L*.035,0,'#2f6fb5',0);
 b.isik(x-L*.03,y+5+L*.24,0).isik(x,y+4,B*.36,'#35ff6a').isik(x,y+4,-B*.36,'#ff3a2a').isik(-L*.1,y+L*.17,1,'#fff6df').isik(-L*.1,y+L*.17,-1,'#fff6df').isik(-L*.28,y+4,0,'#fff6df');const o=b.bitir();o.userData.L=L;o.userData.B=B;return o}
function taka(L,c,c2,bos){const b=new Tek,B=L*.31,F=L*.075;b.govde({L,B,F,T:L*.055,bs:L*.14,ks:L*.055,eg:.05,dol:2.1,kic:.55,alt:'#8c2f27',bant:[[.45,c],[.62,c2],[1,c]],gv:'#9a6a3c',par:.42,kc:'#6b4326',kup:.11,ic:'#e6dcc2'});const y=F-.38;
 b.box(L*.2,1.55,B*.5,'#f4f1e6',-L*.16,y,0).box(L*.205,.5,B*.4,'#223039',-L*.16,y+.85,0).box(L*.16,.5,B*.505,'#223039',-L*.16,y+.85,0).box(L*.25,.1,B*.62,c2,-L*.16,y+1.55,0).cyl(.075,.05,L*.38,'#c9a26a',L*.08,y,0,7).cub([L*.08,y+L*.36,0],[L*.5,F+L*.15,0],.03,'#333').cub([L*.08,y+L*.36,0],[-L*.46,F+L*.06,0],.03,'#333');
 b.box(1,.42,.7,'#2b8a96',L*.18,y,B*.12).box(.9,.42,.7,'#e8a51e',L*.27,y,-B*.08).add(new THREE.IcosahedronGeometry(.6,1).scale(1.5,.55,1.1),'#4a3a34',L*.03,y+.15,-B*.14);for(const s of[-1,1])for(const u of[-.2,.12])b.add(new THREE.TorusGeometry(.26,.1,6,12),'#23282b',L*u,F*.75,s*B*.5);
 if(!bos)b.adam(L*.05,y,B*.2,'#e2762b',1.2).adam(-L*.34,y,0,'#355c7d',0);b.isik(L*.08,y+L*.37,0).isik(-L*.16,y+2,0,'#ffe2b0');const o=b.bitir();o.userData.L=L;o.userData.B=B;return o}
function sandal(c,n){const L=5.6,b=new Tek,B=1.9;b.govde({L,B,F:.55,T:.28,bs:.42,ks:.12,eg:.05,dol:2.1,kic:.72,alt:'#6b4326',bant:[[.6,c],[1,'#f4f1e6']],gv:'#a87c4e',par:.36,kc:'#6b4326',kup:.07,ic:'#cdb78c'});for(const x of[-1.3,.2,1.4])b.box(.28,.06,1.5,'#8a5a34',x,.42,0);b.box(.35,.6,.3,'#23282b',-L*.51,.35,0);b.adam(-.5,.2,0,n%2?'#e8c02a':'#355c7d',n%2?1.2:-1.4);if(n%3)b.adam(1,.2,0,'#e2762b',1.6);
 const s=n%2?1:-1;b.cub([-.45,1.3,s*.3],[-.2,2.5,s*2.9],.03,'#2b2f33').cub([-.2,2.5,s*2.9],[-.1,-.1,s*3.3],.008,'#dfe6ea');b.box(.5,.3,.4,'#2b8a96',.6,.2,.35).isik(.2,1.9,0,'#ffe2b0');const o=b.bitir();o.userData.L=L;o.userData.B=B;return o}
function romorkor(){const L=27,b=new Tek,B=9.6,F=1.9;b.govde({L,B,F,T:3,bs:1.5,ks:.1,eg:.02,dol:3.4,kic:.9,bant:[[.5,'#1f2a30'],[1,'#b8432f']],gv:'#4f6a5f',par:.8,kc:'#23282b',kup:.5});b.box(9,2.7,5.6,'#f3efe2',2.6,1.2,0).box(9.1,.8,4.6,'#1f2c35',2.6,2.7,0).box(7.6,.8,5.7,'#1f2c35',2.6,2.7,0).box(4.6,2.4,4.4,'#f3efe2',3,3.9,0).box(4.7,1.2,4,'#1f2c35',3,4.8,0).box(4,1.2,4.5,'#1f2c35',3,4.8,0).box(5.3,.2,5,'#b8432f',3,6.3,0).cyl(.2,.1,6.5,'#eee',2.4,6.4,0,8).box(.2,.2,2.6,'#eee',2.4,10,0);for(const s of[-1,1])b.cyl(.6,.55,3.6,'#b8432f',-2.6,1.2,s*2,10).cyl(.62,.62,.7,'#23282b',-2.6,4.4,s*2,10);b.cyl(.7,.7,1.4,'#555',-7,1.1,0,12).box(2.2,1.2,2.4,'#6b7074',10,1.6,0);for(let i=0;i<8;i++)for(const s of[-1,1])b.add(new THREE.TorusGeometry(.5,.2,6,12),'#23282b',-10+i*2.7,1.1,s*B*.5);b.adam(-5,1.1,1.6,'#e8c02a',3);b.isik(2.4,12.6,0).isik(3,6,2.6,'#35ff6a').isik(3,6,-2.6,'#ff3a2a').isik(-4,6,0,'#fff6df');const o=b.bitir();o.userData.L=L;o.userData.B=B;return o}
/* dümen suyu: pruvadan açılan köpük kolları ve arkada kalan çalkantı */
function iz(scene,L,B,v,kap=0){const n=46,m=10,Lz=L*(L>60?4.2:6.5)+v*6,PP=[],UV=[],I=[];for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){PP.push(i/n,0,j/m*2-1);UV.push(i/n,j/m*2-1)}for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j;I.push(a,a+m+1,a+1,a+1,a+m+1,a+m+2)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(PP,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));g.setIndex(I);
 const mt=new THREE.ShaderMaterial({uniforms:Object.assign({},U,{L_:{value:new THREE.Vector4(L,B,Lz,kap)}}),transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:`uniform float t;uniform vec4 L_;varying vec3 w;varying vec3 q;${DLG}
 void main(){float s=position.x*L_.z,k=L_.w,gn=L_.y*.5+2.2+s*.27;vec2 c=abs(k)<1e-5?vec2(-s,0.):vec2(-sin(k*s)/k,(1.-cos(k*s))/k);vec2 nr=vec2(sin(k*s),cos(k*s));c+=nr*position.z*gn;c.x+=L_.x*.5;vec4 p=modelMatrix*vec4(c.x,0.,c.y,1.);q=vec3(s,position.z*gn,gn);float D=distance(p.xyz,cameraPosition),J;vec2 sl;p.y+=dalga(p.xz,D,gz_(kiy(p.xz)),5.,13.,sl,J).y+.07+D*.0007;w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:`uniform sampler2D dtx;uniform vec4 L_;uniform float t,fd,skK,si;uniform vec3 dc,skT,sd;varying vec3 w,q;void main(){float s=q.x,a=abs(q.y),e=s/L_.z;float n1=texture2D(dtx,w.xz/9.+t*.01).w,n2=texture2D(dtx,w.xz/3.1-t*.02).w,n=n1*.55+n2*.45;float ka=L_.y*.5+.5+s*.175,kw=.32+s*.022;float kol=exp(-pow((a-ka)/kw,2.))*exp(-e*4.2);float ar=smoothstep(L_.x*.9,L_.x*1.02,s)*exp(-pow(a/(L_.y*.42+s*.012),4.))*exp(-(s-L_.x)/(L_.z*.42));float gv=(1.-smoothstep(L_.x*.95,L_.x*1.05,s))*exp(-pow((a-L_.y*.5)/(.5+L_.y*.05),2.))*.8;float f=kol*.85+ar*.8+gv*.55;f*=smoothstep(.30,.74,n+f*.24)*smoothstep(q.z,q.z*.93,a);float D=distance(w,cameraPosition);f*=exp(-fd*D*1.2)*(1.-smoothstep(.85,1.,e));if(f<.01)discard;vec3 L=vec3(skK*1.45)*skT+dc*si*.105*max(sd.y,.12);gl_FragColor=vec4(vec3(.80,.85,.86)*L,clamp(f,0.,.88));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});const o=new THREE.Mesh(g,mt);o.frustumCulled=false;o.renderOrder=2;scene.add(o);return o}

/* kıyıdan d metre açıkta nokta */
const acik=(x,d)=>{let z=700;while(z>GZ+20&&inland(x,z)>-d)z-=6;return[x,z]};
function denizKur(scene){
 const ekle=(m,o)=>{scene.add(m);const L=m.userData.L,B=m.userData.B;GEM.push(Object.assign({m,L,B,f:GEM.length*1.7},o));return GEM[GEM.length-1]};
 const yol=(m,o)=>{const e=ekle(m,o);e.iz=iz(scene,e.L,e.B,o.v||3,o.el?Math.sign(o.w)*2/(o.el[2]+o.el[3]):0);return e},dur=(m,p,a)=>ekle(m,{p,a});
 // açıktan geçen yük gemileri
 [[182,'#1f3f63',1,-2550,8.2,1,.40],[168,'#4a1d1c',0,-3350,-6.4,1,.62],[142,'#26323a',2,-4300,-6,1,.30],[88,'#2d5b46',3,-1950,5.2,1,.66],[205,'#2f6b57',1,-5400,8.8,1,.75],[118,'#5a2a22',0,-2950,6,1,.18]].forEach(([L,c,t,z,v,k,f])=>yol(yukGemi(L,c,t),{h:[-15500,8500,z],v,o:f}));
 // demirde bekleyenler (yönleri rüzgâra göre)
 dur(yukGemi(150,'#37474f',1),P(41.0230,39.7300),-2.45);dur(yukGemi(112,'#3d1420',0),P(41.0190,39.7010),-2.6);dur(yukGemi(96,'#2d6b46',3),P(41.0165,39.7640),-2.35);dur(yukGemi(128,'#3a4f6b',0),P(41.0245,39.7480),-2.5);dur(yukGemi(92,'#5b4a3a',3),P(41.0205,39.6480),-2.55);
 // liman römorkörü ve kılavuz
 yol(romorkor(),{el:[...HS(1120,400),420,130],w:.011,v:3.4});
 // gırgırlar: biri ağ çeviriyor, diğerleri yolda
 const ag=P(41.0142,39.6480);DZ.ag=ag;yol(girgir(31,'#1f5f93',1),{el:[...ag,62,62],w:.013,v:1});dur(sandal('#e8a51e',0),[ag[0]-20,ag[1]+58],.4);
 yol(girgir(28,'#2f7a57'),{el:[...HS(1050,250),760,230],w:-.0072,v:4.4});yol(girgir(33,'#a3372f'),{el:[...P(41.0208,39.6120),480,150],w:.0085,v:4.4});yol(girgir(26,'#2b7f96'),{el:[...P(41.0166,39.7060),520,170],w:.0095,v:4});
 // takalar kıyıya yakın dolaşır
 const TR=[['#2b8a96','#e8a51e'],['#a3372f','#f1ead6'],['#2f6f9f','#f1ead6'],['#3f7a57','#e8c02a'],['#c9782c','#2b4a66']];[[-60,330,120,46],[-3050,300,150,50],[-7300,330,170,55],[-9750,300,140,46],[2900,330,160,52]].forEach(([x,d,a,b],i)=>yol(taka(10.5+i%3,...TR[i]),{el:[...acik(x,d),a,b],w:(i%2?-1:1)*2.3/(a*.75),v:2.3}));
 // olta ve ağ balıkçıları: akıntıda salınan sandallar
 [[-420,120],[-560,175],[-120,110],[-3250,130],[-2700,170],[-6900,150],[-7600,120],[-9500,135],[-9900,180],[-10300,125],[3400,140]].forEach(([x,d],i)=>{const p=acik(x,d);if(p[1]>GZ+30)dur(sandal(['#2f6f9f','#a3372f','#3f7a57','#e8a51e','#2b8a96'][i%5],i),p,-.6+h2(i,3)*1.4);if(i%2===0){DZ.sm??=[];for(let q=0;q<9;q++)DZ.sm.push([p[0]+9+q*4.2,p[1]+3+Math.sin(q*.6)*3,.13])}});
 // 100. Yıl Balıkçı Limanı ve Söğütlü barınağı: bağlı tekneler
 let k=0;const bag=(f,l)=>l.forEach(([u,v,a,t])=>{const p=f(u,v);if(inland(...p)>-7)return;const i=k++;dur(t?girgir(24+i%3*3,['#1f5f93','#a3372f','#2f7a57'][i%3]):taka(8.5+i%4,...TR[i%5]),p,a)});
 bag(HS,[...Array.from({length:7},(_,i)=>[1293+i*3.1,556+i*.3,1.45,0]),...Array.from({length:5},(_,i)=>[1330+i*8,560,.05,1]),...Array.from({length:8},(_,i)=>[1318+i*6.5,590+i*2.4,-1.3,i%4===3?1:0])]);bag(SGT,Array.from({length:7},(_,i)=>[402+i*8,253+i%2*2,1.5+i%2*.1,i===5?1:0]));
 // ağ çemberi ve şamandıralar
 {const l=[...(DZ.sm||[])];for(let i=0;i<120;i++){const a=i/120*6.283;l.push([ag[0]+Math.cos(a)*62,ag[1]+Math.sin(a)*62,.2])}const g=new THREE.SphereGeometry(1,8,6),o=new THREE.InstancedMesh(g,SM_({color:'#e8a51e',roughness:.5}),l.length);o.frustumCulled=false;scene.add(o);DZ.top=o;DZ.tl=l}
 // martılar
 {const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([.18,0,0,-.16,0,0,.02,.34,.62, .02,.34,.62,-.16,0,0,-.14,.34,.6, .02,.34,.62,-.14,.34,.6,-.2,.18,1.18, .18,0,0,.02,.34,-.62,-.16,0,0, .02,.34,-.62,-.14,.34,-.6,-.16,0,0, .02,.34,-.62,-.2,.18,-1.18,-.14,.34,-.6, .34,0,0,-.4,0,.09,-.4,0,-.09, .34,0,0,-.3,-.12,0,-.4,0,.09, .34,0,0,-.4,0,-.09,-.3,-.12,0],3));g.computeVertexNormals();const n=TEL?34:60,o=new THREE.InstancedMesh(g,SM_({color:'#f2f2ee',side:THREE.DoubleSide,roughness:.8}),n);o.frustumCulled=false;scene.add(o);DZ.mar=o;const C=[ag,HS(1340,560),[...acik(-60,150)],GEM.find(e=>e.el&&e.L===28)];DZ.ml=Array.from({length:n},(_,i)=>({c:C[i%4],r:14+h2(i,1)*48,h:5+h2(i,2)*20,w:(.16+h2(i,3)*.16)*(h2(i,4)<.5?-1:1),f:h2(i,5)*6.28,g:h2(i,6)*6}))}
 // balıkçı limanı mendireği: kaya dolgu
 {const M=[[1268,596],[1276,565],[1288,541],[1310,535],[1350,537],[1394,543]].map(q=>HS(...q));if(M.some(p=>inland(...p)<2)){const b=new Build(0,0,0);for(let i=1;i<M.length;i++){const a=M[i-1],e=M[i],l=Math.hypot(e[0]-a[0],e[1]-a[1]),r=Math.atan2(e[1]-a[1],e[0]-a[0]);b.box(l+3,5,5,'#a9a498',(a[0]+e[0])/2,-2,(a[1]+e[1])/2,-r)}b.done(scene);}}
 scene.traverse(o=>{if(o.userData.isik)(DZ.is??=[]).push(o.userData.isik)})}
const _dz=typeof THREE==='undefined'?null:new THREE.Object3D;
function denizTik(t){if(!GEM.length)return;const cx=cam.position.x,cz=cam.position.z;water.position.set(cx,SY0,cz);if(cz>15e3){if(DZ.top)DZ.top.visible=false;if(DZ.mar)DZ.mar.visible=false;return}
 const gc=G_.gece.value>.4,tk=(DZ._f=(DZ._f||0)+1);if(DZ.gc!==gc){DZ.gc=gc;for(let i=0;i<DZ.is.length;i++)DZ.is[i].visible=gc}
 for(let i=0;i<GEM.length;i++){const e=GEM[i];if(e.sur){e.m.visible=true;continue}let x,z,a;if(e.h){const l=e.h[1]-e.h[0],s=((e.o*l+e.v*t)%l+l)%l;x=e.h[0]+s;z=e.h[2]+Math.sin(x*.0006+e.f)*90;a=Math.atan2(Math.cos(x*.0006+e.f)*.054*Math.sign(e.v),Math.sign(e.v))}
  else if(e.el){const q=e.f+t*e.w,s=Math.sign(e.w);x=e.el[0]+Math.cos(q)*e.el[2];z=e.el[1]+Math.sin(q)*e.el[3];a=Math.atan2(Math.cos(q)*e.el[3]*s,-Math.sin(q)*e.el[2]*s)}else{x=e.p[0];z=e.p[1];a=e.a+Math.sin(t*.05+e.f)*(e.L>60?.05:.09)}
  e.x=x;e.z=z;e.yon=a;const dx=x-cx,dz=z-cz,d2=dx*dx+dz*dz,mD=e.L>60?8800:e.L>20?4200:2300,g=d2<mD*mD;e.m.visible=g;if(e.iz){const iD=e.L>60?6500:2600;e.iz.visible=g&&d2<iD*iD}if(!g)continue;
  if(d2>1440000&&((tk+i)&1)&&e._ok)continue;e._ok=1;
  const m=1-.9*sakin(x,z),c=Math.cos(a),s=Math.sin(a),l=e.L*.38,b=e.B*.42,bu=e.L>60?.22:1,y0=dalgaY(x+c*l,z+s*l,t,m),y1=dalgaY(x-c*l,z-s*l,t,m),y2=dalgaY(x-s*b,z+c*b,t,m),y3=dalgaY(x+s*b,z-c*b,t,m);
  e.m.position.set(x,SY0+(y0+y1+y2+y3)/4*bu,z);e.m.rotation.set(0,-a,0);e.m.rotateZ(Math.atan2(y0-y1,2*l)*(e.L>60?.5:.85));e.m.rotateX(clamp(Math.atan2(y3-y2,2*b)*(e.L>60?.25:.6),-.22,.22)*-1+Math.sin(t*(e.L>60?.5:1.15)+e.f)*(e.L>60?.008:.03)*m);if(e.iz){e.iz.position.set(x,SY0,z);e.iz.rotation.y=-a}}
 let yk=(DZ.ag[0]-cx)**2+(DZ.ag[1]-cz)**2<1960000;if(!yk){for(let i=0;i<DZ.tl.length;i+=9){const q=DZ.tl[i];if(Math.abs(q[0]-cx)<850&&Math.abs(q[1]-cz)<850){yk=true;break}}}
 DZ.top.visible=yk;if(yk&&((tk&1)===0||!DZ._top)){DZ._top=1;for(let i=0;i<DZ.tl.length;i++){const q=DZ.tl[i],m=1-.9*sakin(q[0],q[1]);_dz.position.set(q[0],SY0+dalgaY(q[0],q[1],t,m)+q[2]*.3,q[1]);_dz.rotation.set(0,0,0);_dz.scale.setScalar(q[2]);_dz.updateMatrix();DZ.top.setMatrixAt(i,_dz.matrix)}DZ.top.instanceMatrix.needsUpdate=true}
 let mY=false;for(let i=0;i<4&&i<DZ.ml.length;i++){const q=DZ.ml[i],c=q.c.el?[q.c.x,q.c.z]:q.c,dx=c[0]-cx,dz=c[1]-cz;if(dx*dx+dz*dz<3240000){mY=true;break}}
 DZ.mar.visible=mY;if(mY&&((tk&1)===0||!DZ._mar)){DZ._mar=1;for(let i=0;i<DZ.ml.length;i++){const q=DZ.ml[i],c=q.c.el?q.c:q.c,cx_=q.c.el?c.x:c[0],cz_=q.c.el?c.z:c[1],a=q.f+t*q.w,r=q.r*(1+.25*Math.sin(t*.11+q.g)),s=Math.sign(q.w),fl=Math.sin(t*(6+q.g*.4)+q.f)*sm(-.2,.4,Math.sin(t*.5+q.g))+.35;_dz.position.set(cx_+Math.cos(a)*r,q.h+Math.sin(t*.4+q.g)*2.5,cz_+Math.sin(a)*r);_dz.rotation.set(0,-Math.atan2(Math.cos(a)*s,-Math.sin(a)*s),0);_dz.rotateX(s*.35);_dz.scale.set(1,fl,1);_dz.updateMatrix();DZ.mar.setMatrixAt(i,_dz.matrix)}DZ.mar.instanceMatrix.needsUpdate=true}}

/* ==== Akan dere ve dağ akarsuyu gölgelendiricisi (dalga, yansıma, köpük, güneş parıltısı) ==== */
function dereMat(spd=1.15){
 DZ._dm??={};if(DZ._dm[spd])return DZ._dm[spd];
 const u=Object.assign({},U,{spd:{value:spd}});
 return DZ._dm[spd]=new THREE.ShaderMaterial({uniforms:u,vertexColors:true,transparent:true,depthWrite:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
  vertexShader:`uniform float t,spd;varying vec3 vW,vC;varying vec2 vU;
  void main(){vU=uv;vC=color;vec3 p=position;float r=(sin(uv.y*1.25-t*3.6*spd+uv.x*5.2)+.6*sin(uv.y*2.7-t*5.4*spd-uv.x*3.7))*.024*color.g;p.y+=r;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:SKG+GL_+`uniform float t,spd,fd,si;uniform vec3 fc,dc;uniform sampler2D dtx;varying vec3 vW,vC;varying vec2 vU;
  void main(){
   vec3 V=cameraPosition-vW;float D=length(V);V/=max(D,1e-4);
   float flow=t*spd;
   vec2 u1=vec2(vU.x*.38,vU.y*.095-flow*.34);
   vec2 u2=vec2(vU.x*.85+sin(vU.y*.22-flow*1.2)*.06,vU.y*.24-flow*.78);
   vec2 u3=vec2(vU.x*1.75-cos(vU.y*.35-flow*1.6)*.05,vU.y*.58-flow*1.32);
   vec4 A=texture2D(dtx,u1),B=texture2D(dtx,u2),C=texture2D(dtx,u3);
   vec2 sl=((A.xy-.5)*.46+(B.xy-.5)*.42+(C.xy-.5)*.26)*(1.+vC.r*.95);
   vec3 N=normalize(vec3(-sl.x,1.,-sl.y));
   float nv=max(dot(N,V),.04);
   float F=.03+.97*pow(1.-nv,4.2);
   vec3 R=reflect(-V,N);R.y=abs(R.y)+.12;R=normalize(R);
   vec3 skyR=min(gokL(R,2.8),vec3(2.1));
   vec3 L=vec3(skK*1.4)*skT+dc*si*.12*max(sd.y,.15);
   /* clear mountain stream: shallow emerald bank to deep turquoise center */
   float mid=clamp(vC.g,0.,1.);
   vec3 col=mix(vec3(.09,.22,.19),vec3(.032,.13,.15),mid)*L;
   col=mix(col,skyR,F*.86);
   /* sun glint */
   vec3 H=normalize(V+sd);float spec=pow(max(dot(N,H),0.),140.)*max(sd.y,.08);
   col+=dc*si*spec*2.4;
   /* stream rapids and shore whitewater foam */
   float kiyiF=smoothstep(.26,.04,min(vU.x,1.-vU.x))*smoothstep(.35,.72,B.w*.6+C.w*.5);
   float akis=smoothstep(.54,.84,B.w*.55+C.w*.55)*(.28+vC.r*1.15);
   float kop=clamp(kiyiF*.65+akis*(.45+vC.r*.85),0.,1.);
   col=mix(col,vec3(.88,.93,.95)*L*1.05,kop*.82);
   vec3 X=1.-exp(-fd*D*vec3(.80,1.,1.24));
   col=mix(col,fc+dc*si*.04,X);
   float alp=smoothstep(0.,.18,mid)*mix(.76,.94,clamp(F+kop*.5,0.,1.));
   if(alp<.02)discard;
   gl_FragColor=vec4(col,alp);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
}

/* ==== Birleşik su yüzeyi ve akıntı sorgusu (deniz, göl, tüm dereler) ==== */
function suSeviye(x,z){
 if(z>5e4){
  if(!MCK||!MCK.ok)return null;
  if(MCK.ustu&&MCK.ustu(x,z)!==null)return null;
  if(MCK.kopru&&MCK.kopru(x,z)!==null)return null;
  if(MCK.D8&&MCK.dn){const e=MCK.dn(x,z);if(e&&e[2]<1&&Math.abs(e[1])<12.4)return null}
  if(MCK.suBilgi){const s=MCK.suBilgi(x,z);if(s)return s}
  if(MCK.D?.gol&&typeof HDN!=='undefined'){
   const Z=z-MCZ;for(const g of MCK.D.gol)if(HDN.uz(g.p,x,Z)[0]<.35)return{y:g.y,fx:0,fz:0,kind:'gol'};
  }
  if(MCK.deniz&&MCK.H&&MCK.h(x,z)<SY0+.15){
   const wy=SY0+dalgaY(x,z,U.t.value,.28);return{y:wy,fx:.14,fz:.03,kind:'deniz'};
  }
  return null;
 }
 if(z>2e4){
  return typeof suDereBilgi==='function'?suDereBilgi(x,z):null;
 }
 if(typeof mkY==='function'&&mkY(x,z)!==null)return null;
 if(typeof inIsk==='function'&&inIsk(x,z))return null;
 if(typeof LIMY==='function'&&LIMY(x,z))return null;
 if(typeof bzY==='function'&&bzY(x,z)!==null)return null;
 if(typeof KNB!=='undefined'&&KNB.ust&&KNB.ust(x,z,S.y+1)!==null)return null;
 if(typeof GNT!=='undefined'&&GNT.ust&&GNT.ust(x,z,S.y+1)!==null)return null;
 if(typeof VYD!=='undefined'&&VYD.ust&&VYD.ust(x,z,S.y+1)!==null)return null;
 if(typeof golD==='function'&&golD(x,z)>-.2)return{y:LY,fx:0,fz:0,kind:'gol'};
 if(typeof inland==='function'&&inland(x,z)<.8){
  const m=.35*(1-.7*sakin(x,z));
  return{y:SY0+dalgaY(x,z,U.t.value,m),fx:.16,fz:.02,kind:'deniz'};
 }
 return null;
}
