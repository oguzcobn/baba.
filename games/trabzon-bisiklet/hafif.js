'use strict';
/* ==== Telefon belleği ====
   iPhone bir sayfaya sınırlı bellek verir; aşılınca sayfa kapanır ("birçok kez sorun oluştu"). Burada yalnız dokunmatik cihazlarda:
   - büyük çizim dokuları yarı boya iner, ekran kartına gidince işlemci tarafındaki kopyası bırakılır
   - ağların renk ve yön bilgisi 12 bayt yerine 4 bayt tutulur, konum kopyası yüklendikten sonra bırakılır
   - oyun açılırken ya da oynanırken kapanmışsa sonraki açılış en hafif kipte olur (k=1, sonra 2) */
/* büyüyen kesirli dizi: sıradan dizinin sayı başına 8 bayt ve kopyalama yükü yerine 4 bayt */
class Dz{constructor(){this.d=new Float32Array(96);this.length=0}
 push(...a){let n=this.length;const m=n+a.length;if(m>this.d.length){const e=new Float32Array(Math.max(m,Math.ceil(this.d.length*1.6)));e.set(this.d);this.d=e}for(let i=0;i<a.length;i++)this.d[n++]=a[i];return this.length=n}
 al(){return this.d.slice(0,this.length)}
 [Symbol.iterator](){return this.d.subarray(0,this.length)[Symbol.iterator]()}}
const HFF={T:[],k:0,mb:0,sc:null,is:0,
 basla(){if(!TEL)return;let n=0;try{n=+localStorage.getItem('tb_acilis')||0;localStorage.setItem('tb_acilis',Math.min(n+1,3))}catch(e){}/* iPhone belleğini bildirmez: ilk açılış da orta kipte başlar */HFF.n=n;HFF.k=Math.min(Math.max(n,(navigator.deviceMemory||4)>=8?0:1),2);const m=/[?&]hafif=(\d)/.exec(location.search);if(m)HFF.k=+m[1];
  addEventListener('pagehide',HFF.temiz)},
 temiz(){try{localStorage.setItem('tb_acilis',0)}catch(e){}},
 /* sorunsuz geçen iki dakika: bir sonraki açılış bir basamak daha iyi olabilir */
 oyunda(){if(TEL)setTimeout(HFF.temiz,120000)},
 /* yüklenince kopyayı bırak; sonradan yeniden çizilen doku: t.din=1 */
 sal(t){if(!TEL)return t;HFF.T.push(t);t.onUpdate=()=>{if(t.din)return;const c=t.image;t.onUpdate=null;if(c&&c.getContext)c.width=c.height=1;else{t.source.data={width:c.width,height:c.height};HFF.birak(c)}};return t},
 /* ekran kartına giden resmin boyu: en büyük belleği dokular tutuyordu (550 MB). Orta kipte yarı, en hafif kipte daha da küçük */
 boy(t){const c=t.image,w=c?.width,h=c?.height;if(!TEL||!HFF.k||t.din||t.kck||!w||!h||t.isDataTexture||!(c.getContext||c instanceof HTMLImageElement||(window.ImageBitmap&&c instanceof ImageBitmap)))return;t.kck=1;const p=w*h,e=HFF.k>1?1:0;let s=1;if(w>2600)s=e?.5:.75;else if(p>9e5)s=e?.35:.5;else if(p>=1.2e5)s=e?.5:.7;if(s<1){const y=HFF.kucult(c,s);if(c.getContext&&!t.ortak)c.width=1;t.image=y}},
 /* çözülmüş resmi bırak */
 birak(im){if(TEL&&im?.removeAttribute&&!im.getContext)im.removeAttribute('src')},
 kucult(im,s){const c=document.createElement('canvas');c.width=im.width*s;c.height=im.height*s;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,0,0,c.width,c.height);HFF.birak(im);return c},
 /* cvs(): büyük çizim tam boyda ortak bir tuvale yapılır, yarısı saklanır */
 cvs(w,h,f){const b=w*h>3e5&&w*h<=5e6;if(!b)return null;const nes=HFF.is,o=nes?document.createElement('canvas'):HFF.sc??=document.createElement('canvas');HFF.is=1;o.width=w;o.height=h;f(o.getContext('2d'),w,h);if(!nes)HFF.is=0;const c=HFF.kucult(o,.5);c.getContext('2d').scale(.5,.5);if(nes)o.width=1;return c},
 /* renk ve normal: 32 bit kesirden 8 bite */

 /* geniş alana yayılan dev ağı karelere böl: yalnız kameranın gördüğü kareler çizilsin (parçalar ilk ağın çocuğudur, birlikte gizlenir) */
 bol(o){const g=o.geometry,p=g.attributes.position,n=p.count;if(n<45000||g.index)return o;g.computeBoundingSphere();const r=g.boundingSphere.radius;if(r<100)return o;const H=Math.max(TEL?190:150,r/9),A=p.array,K=new Map();for(let i=0;i<n;i+=3){const k=Math.floor((A[i*3]+A[i*3+3]+A[i*3+6])/3/H)*4096+Math.floor((A[i*3+2]+A[i*3+5]+A[i*3+8])/3/H);let l=K.get(k);if(!l)K.set(k,l=[]);l.push(i)}
  if(K.size<2)return o;let ilk=1;for(const l of K.values()){const y=new THREE.BufferGeometry();for(const ad in g.attributes){const a=g.attributes[ad],z=a.itemSize,e=new a.array.constructor(l.length*3*z);l.forEach((i,j)=>e.set(a.array.subarray(i*z,(i+3)*z),j*3*z));y.setAttribute(ad,new THREE.BufferAttribute(e,z,a.normalized))}if(ilk){ilk=0;o.geometry=y}else{const m=new THREE.Mesh(y,o.material);/* malzemesi sonradan değişirse parçalar da izlesin */for(const q of['material','castShadow','receiveShadow'])Object.defineProperty(m,q,{get:()=>o[q],set(){},configurable:true});o.add(m)}}return o},
 sik(g){if(!TEL)return g;for(const k of['normal','color']){const a=g.attributes[k];if(!a||a.isInterleavedBufferAttribute||!(a.array instanceof Float32Array)||a.itemSize!==3||a.usage!==THREE.StaticDrawUsage)continue;const s=a.array,n=a.count,nr=k==='normal',m=nr?127:255;let ok=1;if(!nr)for(let i=0;i<s.length;i++)if(s[i]>1.002){ok=0;break}if(!ok)continue;const d=nr?new Int8Array(n*4):new Uint8Array(n*4);for(let i=0;i<n;i++){for(let j=0;j<3;j++)d[i*4+j]=Math.round(Math.max(nr?-1:0,Math.min(1,s[i*3+j]))*m);d[i*4+3]=m}g.setAttribute(k,new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(d,4),3,0,true))}return g},
 bosalt(){if(!TEL)return;for(const t of HFF.T)if(t.onUpdate&&t.image?.getContext&&t.image.width>1&&!t.din)try{HFF.boy(t);R.initTexture(t)}catch(e){}HFF.T=HFF.T.filter(t=>t.onUpdate&&!t.image?.getContext)},
 /* ağları bir noktalık hedefe birer üçgen çizdirerek ekran kartına gönder; işlemci kopyaları böylece hemen boşalır */
 karta(G){const s=new THREE.Scene(),c=new THREE.Camera(),m=new THREE.MeshBasicMaterial(),o=new THREE.Mesh(G[0],m),t=new THREE.WebGLRenderTarget(1,1),e=R.shadowMap.enabled;if(!G.length)return;o.frustumCulled=false;s.add(o);R.shadowMap.enabled=false;R.setRenderTarget(t);for(const g of G){const d=g.drawRange.count;g.drawRange.count=3;o.geometry=g;R.render(s,c);g.drawRange.count=d}R.setRenderTarget(null);R.shadowMap.enabled=e;t.dispose();m.dispose()},
 /* kurulum bitti: duran ağlar sıkışır, dokular hemen karta gider */
 bitir(kok,haric){if(!TEL)return;const S_=new Set(),G=[];kok.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||S_.has(o.geometry))return;for(let p=o;p;p=p.parent)if(haric.includes(p))return;const g=o.geometry;S_.add(g);if(!g.attributes.position||g.attributes.position.count<900||g.isInstancedBufferGeometry)return;for(const k in g.attributes){const q=g.attributes[k].data||g.attributes[k];if(q.usage!==THREE.StaticDrawUsage||q.version)return}g.boundingSphere||g.computeBoundingSphere();HFF.sik(g);const b=function(){this.array=null};for(const k in g.attributes)(g.attributes[k].data||g.attributes[k]).onUpload(b);g.index?.onUpload(b);G.push(g)});HFF.karta(G);
  HFF.bosalt();HFF.T=[];if(HFF.sc){HFF.sc.width=1;HFF.sc=null}
  R.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();const d=document.createElement('div');d.id='kayip';d.innerHTML='<b>Görüntü belleği doldu</b><span>Oyun daha hafif ayarla yeniden açılacak.</span><button>Yeniden aç</button>';d.querySelector('button').onclick=()=>{removeEventListener('pagehide',HFF.temiz);location.reload()};document.body.append(d)})}};
HFF.basla();
