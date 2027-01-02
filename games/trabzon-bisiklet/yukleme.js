'use strict';
/* Math.hypot taşma korumalıdır ve kare kökten yaklaşık 10 kat yavaştır; oyundaki uzaklıklar o korumayı gerektirmez (şehir kurulurken milyonlarca kez çağrılır) */
{const h=Math.hypot;Math.hypot=function(a,b,c,d){return c===undefined?b===undefined?h.apply(Math,arguments):Math.sqrt(a*a+b*b):d===undefined?Math.sqrt(a*a+b*b+c*c):h.apply(Math,arguments)}}
/* ==== Yükleme ekranı ve parça parça kurulum ====
   Eskiden şehir tek seferde kuruluyor, tarayıcı o sürede kilitleniyordu. Artık kurulum küçük parçalara bölünür: her parçadan sonra
   nefes()/adim() tarayıcıya ekranı çizecek süre bırakır. Slaytlar yalnız opacity/transform canlandırmasıdır; ekran kartında yürür,
   ana iş parçacığı meşgulken de akar. Bütün dosyalar inip ilk kareler perde arkasında çizilmeden düğme açılmaz. */
const VSUR_=82;/* index.html'deki VSUR ile aynı olmalı: eski sayfa yeni dosyalarla karışırsa oyun kendini onarır */
const YUKLE={
 /* ---- kendini onarma: saklanan eski dosyalar silinir, hepsi sunucudan yeniden alınır, sayfa bir kez daha açılır. Kayıtlara dokunmaz ---- */
 onr(){return +(new URLSearchParams(location.search).get('onr'))||0},
 async onar(ne){if(YUKLE.kt)return;const n=YUKLE.onr();console.warn('onarım',n,ne);if(n>=2||window.TEST||navigator.onLine===false)return YUKLE.hata(navigator.onLine===false?'İnternet bağlantısı yok. Bağlanınca yeniden dene.':'Oyun açılamadı. Yeniden denemek çoğu zaman düzeltir.',ne);YUKLE.kt=1;const y=YUKLE.$('yyz');if(y)y.textContent='Yeni sürüm hazırlanıyor…';
  const sur=(p,ms)=>Promise.race([p,new Promise(o=>setTimeout(o,ms))]),u=new URL(location.href),kok=new URL('./',u).pathname;
  try{if(window.caches)await sur((async()=>{for(const k of await caches.keys()){const c=await caches.open(k);for(const q of await c.keys()){const p=new URL(q.url).pathname;if(p.startsWith(kok)&&/\.(js|css|html)$|\/$/.test(p))await c.delete(q)}}})(),6000)}catch(e){}
  try{await sur((async()=>{const t=await fetch('index.html?y='+Date.now(),{cache:'reload'}).then(r=>r.ok?r.text():''),L=[...t.matchAll(/<script[^>]*src="([^"]+\.js[^"]*)"/g)].map(m=>m[1]).filter(a=>!a.startsWith('..'));let i=0;const is=async()=>{while(i<L.length){const a=L[i++];try{const r=await fetch(a,{cache:'reload'});await r.arrayBuffer()}catch(e){}if(y)y.textContent='Yeni sürüm iniyor · %'+Math.round(i/L.length*100)}};await Promise.all([is(),is(),is(),is(),is(),is()])})(),45000)}catch(e){}
  u.searchParams.set('onr',n+1);u.searchParams.set('y',Date.now());location.replace(u.href)},o:0,t:0,bek:0,son:0,sn:performance.now(),uz:[],bs:[],ad:'',
 $:q=>document.getElementById(q),
 ilk(){
  /* inen dosyaları say: oyun açıldıktan sonra yüklenip takılma yapmasın */
  try{const f=window.fetch,w=function(u,...a){const p=f.call(this,u,...a);if(/^(https?:)?\/\//.test(String(u?.url||u)))return p;YUKLE.bek++;const b=()=>{YUKLE.bek--;YUKLE.son=performance.now()};
   return p.then(r=>{let k=0;const s=()=>{if(!k){k=1;b()}};for(const m of['json','arrayBuffer','text','blob']){const g=r[m]?.bind(r);if(g)r[m]=()=>g().finally(s)}setTimeout(s,15000);if(!r.ok)s();return r},e=>{b();throw e})};const d=Object.getOwnPropertyDescriptor(window,'fetch');if(!d||d.writable)window.fetch=w;else if(d.configurable)Object.defineProperty(window,'fetch',{value:w,configurable:true,writable:true})}catch(e){}
  /* her slaytın kendi hikâyesi: sıra ve süre slaytlarla aynı */
  const ip=['Yol denize paralel uzar, dalga sesi motora karışır. Trabzonlu yönünü tabeladan değil, Karadeniz’den bilir.',
   'Bir şehir önce meydanından tanınır. Çınarların altında çaylar tazelenir; burada kimse yabancı kalmaz, en fazla tanışmamıştır.',
   'Denize bakan bu taşlar on üçüncü yüzyıldan beri ayakta. İmparatorlar geçti, dualar değişti; Ayasofya rüzgârı dinlemeyi hiç bırakmadı.',
   'Akşam olur, Uzun Sokak’ın ışıkları yanar. “Bir tur atalım” diye çıkılır, bin selamdan sonra eve dönülür.',
   'Semaver kaynar, şehir ayağının altına serilir. Boztepe’de güneş batarken konuşulmaz; çay soğumadan susulur.',
   'İki keşiş bir rüyanın peşinden gelmiş, diye anlatılır. Sarp kayaya bir manastır asmışlar; Sümela o gün bugündür sisin içinden vadiyi seyreder.',
   'Dağ bir adım arkada, deniz bir adım önde. Arada kalan yere sığmış bir şehir: dar, dik ve inatçı.',
   'Güneş denize iner, pencereler tek tek yanar. Her ışığın altında bir sofra, her sofrada bir hikâye vardır.'];
  YUKLE.$('yip').innerHTML=ip.map((t,i)=>'<span style="animation-delay:'+(i*9)+'s">'+t+'</span>').join('')},
 /* betikler sırayla çalışır; her birinden sonra ekran çizilir: ilk saniyeden slayt görünür */
 async betikler(){
  /* üst üste üç açılış yarıda kapandıysa (telefon belleği) kendiliğinden döngüye girme: oyuncuya söyle, isterse en hafif kipte yeniden dene */
  if(!window.TEST&&matchMedia('(pointer:coarse)').matches)try{if(+localStorage.getItem('tb_acilis')>=3){localStorage.setItem('tb_acilis',2);return YUKLE.hata('Telefonun belleği oyuna yetmedi, sayfa her seferinde kapandı. Diğer sekmeleri ve açık uygulamaları kapatıp yeniden dene; oyun en hafif ayarla açılacak.')}}catch(e){}
  const L=[...document.querySelectorAll('script[type=vira]')];for(const e of L){const l=document.createElement('link');l.rel='preload';l.as='script';l.href=e.getAttribute('src');document.head.append(l)}
  const im=document.querySelector('#ysl img');if(im&&!window.TEST)await Promise.race([im.decode().catch(()=>{}),new Promise(r=>setTimeout(r,2500))]);await YUKLE.birak();
  /* 3B yoksa ya da bir dosya inmezse oyuncu %14'te bekletilmez: ne olduğu yazılır, yeniden denenir */
  if(!window.TEST){let v;try{const c=document.createElement('canvas');v=c.getContext('webgl2')||c.getContext('webgl');v?.getExtension('WEBGL_lose_context')?.loseContext()}catch(e){}if(!v)return YUKLE.hata('3B görüntü açılamadı. Tarayıcını kapatıp yeniden aç; olmazsa başka tarayıcıda ya da güncel bir telefonda dene.');
   /* sayfa ile dosyaların sürümü tutmuyorsa hiç başlamadan onar */if(window.VSUR!==VSUR_)return YUKLE.onar('sürüm '+window.VSUR+'/'+VSUR_);
   /* bir dosya çalışırken bozulursa hemen onarılır. Öbür hatalar kurulumu durdurmaz: yalnız ilerleme de kesilirse (12 sn) onarılır */
   addEventListener('error',YUKLE.yk=e=>{if(YUKLE.ms||YUKLE.kt||!e.error)return;const m=String(e.message),f=String(e.filename||'').split('/').pop();if(/webgl|context lost/i.test(m))return YUKLE.hata('3B görüntü açılamadı. Açık sekmeleri kapatıp yeniden dene.',m);YUKLE.sh=m+' @'+f+':'+e.lineno;YUKLE.sht=performance.now();if(YUKLE.bt&&f&&YUKLE.bt.split('?')[0]===f.split('?')[0])YUKLE.onar(YUKLE.sh)});YUKLE.nobet=setInterval(()=>{if(YUKLE.ms||YUKLE.kt)return clearInterval(YUKLE.nobet);const k=YUKLE.o.toFixed(3);if(k!==YUKLE.nk){YUKLE.nk=k;YUKLE.nt=performance.now()}else if(YUKLE.sh&&performance.now()-YUKLE.sht>12000&&performance.now()-YUKLE.nt>12000&&!document.hidden)YUKLE.onar(YUKLE.sh);else if(performance.now()-YUKLE.nt>60000&&!document.hidden){YUKLE.nt=performance.now();YUKLE.$('yyz').textContent='Bağlantı yavaş, beklemeye devam et · %'+Math.round(YUKLE.o*100)}},3000)}
  for(let i=0;i<L.length;i++){YUKLE.yaz('Şehir indiriliyor',.01+.13*i/L.length);const t=performance.now(),u=L[i].getAttribute('src');let tam=0;for(let d=0;d<4&&!tam;d++){if(d){YUKLE.$('yyz').textContent='Bağlantı koptu, yeniden deneniyor…';await new Promise(r=>setTimeout(r,900*d*d))}tam=await new Promise(r=>{const s=document.createElement('script');s.src=u+(d?(u.includes('?')?'&':'?')+'d='+d:'');s.async=false;YUKLE.bt=u.split('/').pop();s.onload=()=>{YUKLE.bt='';r(1)};s.onerror=()=>{s.remove();r(0)};document.body.append(s)})}if(!tam){console.error('betik inmedi',u);return YUKLE.hata('İnternet bağlantısı koptu; şehrin bir parçası inmedi.')}if(YUKLE.kt)return;YUKLE.bs.push([L[i].getAttribute('src'),Math.round(performance.now()-t)]);if(YUKLE.dol())await YUKLE.birak()}},
 yaz(ad,k){if(k<YUKLE.o)k=YUKLE.o;YUKLE.o=k;const c=YUKLE.$('ycu'),y=YUKLE.$('yyz');if(!c)return;c.style.transform='scaleX('+k.toFixed(3)+')';y.textContent=ad+' · %'+Math.round(k*100);YUKLE.$('yuk').setAttribute('aria-valuenow',Math.round(k*100))},
 /* ekran bir kez çizilsin, sonra sürsün; gizli sekmede rAF gelmez, süre dolunca yine sürer */
 birak(){return new Promise(r=>{let k=0;const g=()=>{if(k)return;k=1;YUKLE.sn=performance.now();r()};requestAnimationFrame(()=>setTimeout(g,0));setTimeout(g,120)})},
 async adim(ad,k){YUKLE.yaz(ad,k);YUKLE.uz.push([ad,Math.round(performance.now())]);await YUKLE.birak()},
 dol(){return performance.now()-YUKLE.sn>40},
 async nefes(k,ad){if(!YUKLE.dol())return;if(k)YUKLE.yaz(ad||YUKLE.$('yyz').textContent.split(' · ')[0],k);await YUKLE.birak()},
 /* perde arkasında ısınma: dosyalar insin, başlangıç yerinin çevresi ve şehre süzülüş bir kez çizilsin */
 async isit(){
  /* telefonda en dolu an: görünen slayt dışındakiler bellekten çıkar */if(TEL){const a=[...document.querySelectorAll('#ysl img')];if(a.length>1){const g=e=>{let o=1;for(let p=e;p&&p.id!=='ysl';p=p.parentElement)o*=+getComputedStyle(p).opacity;return o},b=a.reduce((x,y)=>g(y)>g(x)?y:x);for(const e of a){let p=e;while(p.parentElement&&p.parentElement.id!=='ysl')p=p.parentElement;if(e===b){p.style.animation='none';p.style.opacity=1;e.style.opacity=1}else{e.removeAttribute('srcset');e.src='';p.remove()}}}}
  if(!window.TEST){const t0=performance.now();
   while(performance.now()-t0<25000&&(YUKLE.bek>0||performance.now()-YUKLE.son<500)){YUKLE.yaz('Karakterler geliyor',Math.min(.91,.86+(performance.now()-t0)/25000*.05));await new Promise(r=>setTimeout(r,120))}
   try{
    const bak=async(p,l)=>{cam.position.set(...p);cam.lookAt(...l);cam.updateMatrixWorld();sky.position.copy(cam.position);vis(1);ciz();await YUKLE.birak()};
    /* yavaş cihazda uzamasın: en çok 14 saniye */const t1=performance.now(),gec=()=>performance.now()-t1>14000,h=S.h;S.mode='ride';
    /* kaza parçaları ve ayrıntılı araçlar da bir kez çizilir: ilk çarpmada oyun takılmasın */
    if(!(TEL&&HFF.k)){const D=HSR.hav(),G=[],x=S.x+Math.sin(h)*7,z=S.z-Math.cos(h)*7,y=ground(x,z);D.m.count=1;D.m.setMatrixAt(0,new THREE.Matrix4().makeTranslation(x,y+.5,z));D.km.visible=true;const d=D.du[0].o;d.visible=true;d.position.set(x,y+1,z);
     for(const tip of TEL?['sedan']:['sedan','klasik','spor','pikap']){if(gec())break;YUKLE.yaz('Trafik hazırlanıyor',.92);const v=new Arac({id:'isin_'+tip,tip,x,z,h,renk:'#8c8f94'}),M=vArac(v);M.G.position.set(x,y,z);scene.add(M.G);G.push(M.G);await bak([S.x,S.y+2.2,S.z],[x,y+.8,z]);M.G.visible=false}
     for(const g of G)scene.remove(g);D.m.count=0;D.km.visible=d.visible=false}
    S.mode='dive';for(const k of TEL&&HFF.k?[.8]:[.15,.5,.8]){if(gec())break;YUKLE.yaz('Meydan’a varılıyor',.92+k*.03);await bak([lerp(-300,S.x,k),lerp(330,S.y+3,k),lerp(-1500,S.z,k)],[S.x,S.y+2,S.z])}
    S.mode='ride';for(let i=0;i<(TEL?4:8);i++){if(gec())break;const a=h+i*Math.PI*2/(TEL?4:8);YUKLE.yaz('Meydan’a varılıyor',.95+i*.004);await bak([S.x-Math.sin(a)*5,S.y+2.4,S.z+Math.cos(a)*5],[S.x+Math.sin(a)*20,S.y+2,S.z-Math.cos(a)*20])}
    for(let i=0;i<14&&!gec();i++){frame(1/60);await YUKLE.birak()}
   }catch(e){console.warn('ısınma',e)}
   S.mode='intro';camera(0,clock)}
  if(YUKLE.kt)return;YUKLE.ms=Math.round(performance.now());if(YUKLE.onr())try{const u=new URL(location.href);u.searchParams.delete('onr');u.searchParams.delete('y');history.replaceState(history.state,'',u)}catch(e){}YUKLE.yaz('Hazır',1);YUKLE.$('start').classList.add('hazir');const g=YUKLE.$('go');g.disabled=false;g.textContent='Oyna';g.focus?.({preventScroll:true})},
 hata(s,kod){if(YUKLE.kt)return;YUKLE.kt=1;const g=YUKLE.$('go'),p=YUKLE.$('yip');YUKLE.$('start').classList.add('hazir');if(p){p.innerHTML='';const e=document.createElement('span');e.style.cssText='animation:none;opacity:1';e.setAttribute('role','alert');e.textContent=s||'Oyun açılamadı. Yeniden denemek çoğu zaman düzeltir.';p.append(e);if(kod){const k=document.createElement('small');k.style.cssText='display:block;opacity:.65;font-size:12px;margin-top:6px;user-select:text;-webkit-user-select:text';k.textContent='Hata: '+String(kod).slice(0,140);e.append(k)}}g.disabled=false;g.textContent='Yeniden dene';g.onclick=()=>{if(!kod)return location.reload();const u=new URL(location.href);u.searchParams.delete('onr');history.replaceState(null,'',u);YUKLE.kt=0;g.disabled=true;YUKLE.onar(kod)}},
 /* oyun başlayınca slaytlar bellekten çıkar */
 kapat(){if(YUKLE.vd){YUKLE.vd.pause();YUKLE.vd.removeAttribute('src');YUKLE.vd.load()}YUKLE.$('ysl')?.remove();YUKLE.$('yip')?.remove()}};
YUKLE.ilk();
