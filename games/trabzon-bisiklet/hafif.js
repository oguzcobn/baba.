'use strict';
/* ==== Telefon belleği ====
   iPhone bir sayfaya sınırlı bellek verir; aşılınca sayfa kapanır ("birçok kez sorun oluştu"). Burada yalnız dokunmatik cihazlarda:
   - büyük çizim dokuları yarı boya iner, ekran kartına gidince işlemci tarafındaki kopyası bırakılır
   - ağların renk ve yön bilgisi 12 bayt yerine 4 bayt tutulur, konum kopyası yüklendikten sonra bırakılır
   - oyun açılırken ya da oynanırken kapanmışsa sonraki açılış en hafif kipte olur (k=1, sonra 2) */
/* büyüyen kesirli dizi: sıradan dizinin sayı başına 8 bayt ve kopyalama yükü yerine 4 bayt */
class Dz{constructor(){this.d=new Float32Array(96);this.length=0}
 yer(m){if(m>this.d.length){const e=new Float32Array(Math.max(m,Math.ceil(this.d.length*1.6)));e.set(this.d);this.d=e}}
 push(...a){let n=this.length;this.yer(n+a.length);for(let i=0;i<a.length;i++)this.d[n++]=a[i];return this.length=n}
 /* diziyi tek seferde ekler: öğe öğe push'tan çok daha hızlı */
 ekle(a){const n=this.length;this.yer(n+a.length);this.d.set(a,n);return this.length=n+a.length}
 al(){return this.d.slice(0,this.length)}
 [Symbol.iterator](){return this.d.subarray(0,this.length)[Symbol.iterator]()}}
/* ==== Uzakta ufak parça ====
   Yapı ağları büyük parçadan küçüğe sıralanır. Uzaklaşınca ağın yalnız baş bölümü çizilir: ekranda bir pikselden ince kalan
   korkuluk, vida, mobilya gibi parçalar atlanır. Ağ tektir, yalnız çizim aralığı değişir; gölge de aynı aralığı kullanır. */
const UZL={E:[.06,.12,.25,.5,1,2,4],L:[],i:0,
 /* parçanın görünür iriliği: en uzun iki boyunun geometrik ortası (uzun ince çubuk küçük sayılır) */
 iri(a,b,c){const m=Math.max(a,b,c),n=Math.min(a,b,c);return Math.sqrt(m*Math.max(a+b+c-m-n,m*.004))},
 sirala(b){const B=b.B,n=B.length/2;b.B=[];if(n<12||b.P.length<9000||b.constructor!==Build)return null;let v=0;const Q=[];for(let i=0;i<n;i++){Q.push([v,B[i*2],B[i*2+1]]);v+=B[i*2]}if(v*3!==b.P.length)return null;Q.sort((p,q)=>q[2]-p[2]||p[0]-q[0]);
  for(const k of['P','N','C']){const s=b[k],d=new Float32Array(s.length);let o=0;for(const q of Q){d.set(s.d.subarray(q[0]*3,(q[0]+q[1])*3),o);o+=q[1]*3}s.d=d}
  return UZL.E.map(e=>{let t=0;for(const q of Q){if(q[2]<=e)break;t+=q[1]}return t})},
 ekle(o){for(const m of[o,...o.children]){const g=m.geometry,T=g.userData.T;if(!T)continue;const n=g.attributes.position.count;if(T[T.length-1]>n*.93)continue;if(!g.boundingSphere)g.computeBoundingSphere();UZL.L.push({m,T,n,s:null,k:-1})}},
 /* Faz 4: kamera yerinden oynamadıysa tam tur bittiğinde drawRange taraması atlanır */
 tik(){const L=UZL.L;if(!L.length)return;const c=cam.position,cx=c.x,cy=c.y,cz=c.z,K=1.25*2*Math.tan(cam.fov*Math.PI/360)/Math.max(300,innerHeight*(R.getPixelRatio()||1));
  if(UZL.n===0&&Math.abs(K-(UZL.K_||0))<1e-5){const dx=cx-(UZL.x??1e9),dy=cy-(UZL.y??1e9),dz=cz-(UZL.z??1e9);if(dx*dx+dy*dy+dz*dz<1)return}
  UZL.n=((UZL.n||0)+1)%12;if(UZL.n===0){UZL.x=cx;UZL.y=cy;UZL.z=cz;UZL.K_=K}
  const N=Math.ceil(L.length/12);
  for(let j=0;j<N;j++){const e=L[UZL.i=(UZL.i+1)%L.length],g=e.m.geometry;if(!g.boundingSphere)continue;if(!e.s){e.s=new THREE.Vector3;e.m.updateWorldMatrix(true,false)}
   const p=e.s.copy(g.boundingSphere.center).applyMatrix4(e.m.matrixWorld),dx=p.x-cx,dy=p.y-cy,dz=p.z-cz,s=(Math.sqrt(dx*dx+dy*dy+dz*dz)-g.boundingSphere.radius)*K;let k=-1;while(k+1<e.T.length&&s>UZL.E[k+1]*(k+1>e.k?1.06:.94))k++;if(k!==e.k){e.k=k;g.setDrawRange(0,k<0?Infinity:e.T[k])}}}};
/* telefonda doku tuvalleri işlemcide çizilir: binlerce küçük benek ekran kartı tuvalinde saniyeler alıyor, sonuç zaten karta ayrıca yükleniyor */
const CPU2=TEL?{willReadFrequently:true}:undefined;
const HFF={T:[],k:0,mb:0,sc:null,is:0,
 basla(){if(!TEL)return;let n=0;try{n=+localStorage.getItem('tb_acilis')||0;localStorage.setItem('tb_acilis',Math.min(n+1,3))}catch(e){}/* iPhone belleğini bildirmez: ilk açılış da orta kipte başlar */HFF.n=n;HFF.k=Math.min(Math.max(n,(navigator.deviceMemory||4)>=8?0:1),2);
  /* bir kez yarıda kapandıysa o telefon için hafif kip kalıcıdır: sonraki açılış yeniden ağır kipi denemesin */
  try{let b=+localStorage.getItem('tb_taban')||0;if(n>0){b=2;localStorage.setItem('tb_taban',b)}HFF.k=Math.max(HFF.k,b)}catch(e){}const m=/[?&]hafif=(\d)/.exec(location.search);if(m)HFF.k=+m[1];
  addEventListener('pagehide',HFF.temiz)},
 temiz(){try{localStorage.setItem('tb_acilis',0)}catch(e){}},
 /* sorunsuz geçen iki dakika: bir sonraki açılış bir basamak daha iyi olabilir */
 oyunda(){if(TEL)setTimeout(HFF.temiz,120000)},
 /* yüklenince kopyayı bırak; sonradan yeniden çizilen doku: t.din=1 */
 sal(t){/* bilgisayarda da: kopyalar yaklaşık 1 GB tutuyordu */if(TEL)HFF.T.push(t);t.onUpdate=()=>{if(t.din)return;const c=t.image;t.onUpdate=null;if(c&&c.getContext)c.width=c.height=1;else if(TEL){t.source.data={width:c.width,height:c.height};HFF.birak(c)}};return t},
 /* ekran kartına giden resmin boyu: en büyük belleği dokular tutuyordu (550 MB). Orta kipte yarı, en hafif kipte daha da küçük */
 boy(t){const c=t.image,w=c?.width,h=c?.height;if(!TEL||!HFF.k||t.din||t.kck||!w||!h||t.isDataTexture||!(c.getContext||c instanceof HTMLImageElement||(window.ImageBitmap&&c instanceof ImageBitmap)))return;t.kck=1;const p=w*h,e=HFF.k>1?1:0;let s=1;if(w>2600)s=e?.5:.75;else if(p>9e5)s=e?.35:.5;else if(p>=1.2e5)s=e?.5:.7;if(s<1){const y=HFF.kucult(c,s);if(c.getContext&&!t.ortak)c.width=1;t.image=y}},
 /* çözülmüş resmi bırak */
 birak(im){if(TEL&&im?.removeAttribute&&!im.getContext)im.removeAttribute('src')},
 kucult(im,s){const c=document.createElement('canvas');c.width=im.width*s;c.height=im.height*s;const g=c.getContext('2d',CPU2);g.imageSmoothingQuality='high';g.drawImage(im,0,0,c.width,c.height);HFF.birak(im);return c},
 /* cvs(): büyük çizim tam boyda ortak bir tuvale yapılır, yarısı saklanır */
 cvs(w,h,f){const b=w*h>3e5&&w*h<=5e6;if(!b)return null;const nes=HFF.is,o=nes?document.createElement('canvas'):HFF.sc??=document.createElement('canvas');HFF.is=1;o.width=w;o.height=h;f(o.getContext('2d',CPU2),w,h);if(!nes)HFF.is=0;const c=HFF.kucult(o,.5);c.getContext('2d').scale(.5,.5);if(nes)o.width=1;return c},
 /* renk ve normal: 32 bit kesirden 8 bite */

 /* geniş alana yayılan dev ağı karelere böl: yalnız kameranın gördüğü kareler çizilsin (parçalar ilk ağın çocuğudur, birlikte gizlenir) */
 bol(o){const g=o.geometry,p=g.attributes.position,n=p.count;if(n<45000||g.index)return o;g.computeBoundingSphere();const r=g.boundingSphere.radius;if(r<100)return o;const H=Math.max(TEL?190:150,r/9),A=p.array,K=new Map();for(let i=0;i<n;i+=3){const k=Math.floor((A[i*3]+A[i*3+3]+A[i*3+6])/3/H)*4096+Math.floor((A[i*3+2]+A[i*3+5]+A[i*3+8])/3/H);let l=K.get(k);if(!l)K.set(k,l=[]);l.push(i)}
  if(K.size<2)return o;let ilk=1;for(const l of K.values()){const y=new THREE.BufferGeometry();for(const ad in g.attributes){const a=g.attributes[ad],/* sıkışmış renk ve yön köşe başına 4 bayttır */D=a.data,A=D?D.array:a.array,z=D?D.stride:a.itemSize,e=new A.constructor(l.length*3*z);l.forEach((i,j)=>e.set(A.subarray(i*z,(i+3)*z),j*3*z));y.setAttribute(ad,D?new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(e,z),a.itemSize,a.offset,a.normalized):new THREE.BufferAttribute(e,z,a.normalized))}if(g.userData.T)y.userData.T=g.userData.T.map(t=>{let n=0;while(n<l.length&&l[n]<t)n++;return n*3});if(ilk){ilk=0;o.geometry=y}else{const m=new THREE.Mesh(y,o.material);/* malzemesi sonradan değişirse parçalar da izlesin */for(const q of['material','castShadow','receiveShadow'])Object.defineProperty(m,q,{get:()=>o[q],set(){},configurable:true});o.add(m)}}return o},
 sik(g){if(!TEL)return g;for(const k of['normal','color']){const a=g.attributes[k];if(!a||a.isInterleavedBufferAttribute||!(a.array instanceof Float32Array)||a.itemSize!==3||a.usage!==THREE.StaticDrawUsage)continue;const s=a.array,n=a.count,nr=k==='normal',m=nr?127:255;let ok=1;if(!nr)for(let i=0;i<s.length;i++)if(s[i]>1.002){ok=0;break}if(!ok)continue;const d=nr?new Int8Array(n*4):new Uint8Array(n*4);for(let i=0;i<n;i++){for(let j=0;j<3;j++)d[i*4+j]=Math.round(Math.max(nr?-1:0,Math.min(1,s[i*3+j]))*m);d[i*4+3]=m}g.setAttribute(k,new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(d,4),3,0,true))}return g},
 /* dörtgenlerin iki üçgeni iki köşeyi ortak kullanır: 6 yerine 4 köşe sakla, sırayı dizine yaz. Görüntü birebir aynı kalır; çizim aralığı da değişmez */
 kaynak(g){if(!TEL||!HFF.k||g.index)return;const P=g.attributes.position,n=P.count;if(n%3||g.morphAttributes.position)return;const L=[],K=Object.keys(g.attributes),gor=new Set();for(const k of K){const a=g.attributes[k],b=a.data||a;if(!b.array||a.data&&(a.offset||b.stride!==4)||a.count!==n||gor.has(b))return;gor.add(b);L.push([k,a,b,a.data?4:a.itemSize])}
  const X=n>65535?new Uint32Array(n):new Uint16Array(n),Y=new Uint32Array(n);let m=0;const ayni=(i,j)=>{for(const q of L){const A=q[2].array,z=q[3];for(let c=0;c<z;c++)if(A[i*z+c]!==A[j*z+c])return false}return true};
  for(let i=0;i<n;i+=6){for(let j=i;j<Math.min(n,i+6);j++){let e=-1;if(j>=i+3)for(let q=i;q<i+3;q++)if(ayni(j,q)){e=X[q];break}if(e<0){e=m;Y[m++]=j}X[j]=e}}
  if(m>n*.86)return;const ix=m<65536?Uint16Array.from(X):X;for(const[k,a,b,z]of L){const A=b.array,d=new A.constructor(m*z);for(let i=0;i<m;i++){const j=Y[i]*z;for(let c=0;c<z;c++)d[i*z+c]=A[j+c]}g.setAttribute(k,a.data?new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(d,4),a.itemSize,0,a.normalized):new THREE.BufferAttribute(d,z,a.normalized))}g.setIndex(new THREE.BufferAttribute(ix,1));HFF.kz=(HFF.kz||0)+n-m},
 bosalt(){if(!TEL)return;for(const t of HFF.T)if(t.onUpdate&&t.image?.getContext&&t.image.width>1&&!t.din)try{HFF.boy(t);R.initTexture(t)}catch(e){}HFF.T=HFF.T.filter(t=>t.onUpdate&&!t.image?.getContext)},
 /* ağları bir noktalık hedefe birer üçgen çizdirerek ekran kartına gönder; işlemci kopyaları böylece hemen boşalır */
 karta(G){const s=new THREE.Scene(),c=new THREE.Camera(),m=new THREE.MeshBasicMaterial(),o=new THREE.Mesh(G[0],m),t=new THREE.WebGLRenderTarget(1,1),e=R.shadowMap.enabled;if(!G.length)return;o.frustumCulled=false;s.add(o);R.shadowMap.enabled=false;R.setRenderTarget(t);for(const g of G){const d=g.drawRange.count;g.drawRange.count=3;o.geometry=g;R.render(s,c);g.drawRange.count=d}R.setRenderTarget(null);R.shadowMap.enabled=e;t.dispose();m.dispose()},
 /* kurulum bitti: duran ağlar sıkışır, dokular hemen karta gider */
 /* sonradan kurulan bölge: ağlar ilk çizildiklerinde işlemci kopyaları bırakılır (telefonda tümü; bilgisayarda konum ve dizin kalır) */
 serbest(kok){const S_=new Set(),G=[],b=function(){this.array=null};kok.traverse(o=>{const g=o.geometry;if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||!g||S_.has(g)||g.isInstancedBufferGeometry)return;S_.add(g);if(!(g.attributes.position?.count>=(TEL?600:2000)))return;for(const k in g.attributes){const q=g.attributes[k].data||g.attributes[k];if(q.usage!==THREE.StaticDrawUsage||q.version)return}g.boundingSphere||g.computeBoundingSphere();if(TEL)HFF.sik(g);for(const k in g.attributes)if(TEL||k!=='position')(g.attributes[k].data||g.attributes[k]).onUpload(b);if(TEL)g.index?.onUpload(b);G.push(g)});if(TEL&&G.length)HFF.karta(G)},
 bitir(kok,haric){const S_=new Set(),G=[];kok.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||S_.has(o.geometry))return;for(let p=o;p;p=p.parent)if(haric.includes(p))return;const g=o.geometry;S_.add(g);if(!g.attributes.position||g.attributes.position.count<(TEL?900:2000)||g.isInstancedBufferGeometry)return;for(const k in g.attributes){const q=g.attributes[k].data||g.attributes[k];if(q.usage!==THREE.StaticDrawUsage||q.version)return}g.boundingSphere||g.computeBoundingSphere();if(TEL){HFF.sik(g);HFF.kaynak(g)}const b=function(){this.array=null};/* bilgisayarda konum ve dizin kalır: tırmanma ışını onları okur */for(const k in g.attributes)if(TEL||k!=='position')(g.attributes[k].data||g.attributes[k]).onUpload(b);if(TEL)g.index?.onUpload(b);G.push(g)});if(TEL)HFF.karta(G);/* bilgisayarda DERLE20 parça parça gönderir */
  HFF.bosalt();HFF.T=[];if(HFF.sc){HFF.sc.width=1;HFF.sc=null}
  R.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();const d=document.createElement('div');d.id='kayip';d.innerHTML='<b>Görüntü belleği doldu</b><span>Oyun daha hafif ayarla yeniden açılacak.</span><button>Yeniden aç</button>';d.querySelector('button').onclick=()=>{removeEventListener('pagehide',HFF.temiz);location.reload()};document.body.append(d)})}};
HFF.basla();
