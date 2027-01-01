// Sahneleri açar: {ad, tel, js, kare, sor, hud}. parca = kaç işe bölünecek.
const fs=require('fs'),path=require('path'),http=require('http'),{chromium}=require('@playwright/test');
const J=JSON.parse(fs.readFileSync(__dirname+'/sahne.json','utf8')),P=+process.env.PARCA||0,C='vira-cikti';fs.mkdirSync(C,{recursive:true});
const ROOT=process.cwd(),T={js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',webp:'image/webp',jpg:'image/jpeg',png:'image/png',svg:'image/svg+xml',mp3:'audio/mpeg',mp4:'video/mp4',glb:'model/gltf-binary',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[f.split('.').pop()]||'application/octet-stream','cache-control':'max-age=999'});fs.createReadStream(f).pipe(r)});
const ILK=()=>{window.TEST=1;
 // ekran kartı belleği sayacı
 const B=window.__gpu={tex:0,buf:0,rb:0,tl:0,bd:0};const W=WebGL2RenderingContext.prototype,bp=(f,i)=>({[0x8058]:4,[0x8C43]:4,[0x881A]:8,[0x8814]:16,[0x8C3A]:4,[0x81A6]:4,[0x8CAC]:4,[0x88F0]:4,[0x822D]:2,[0x8229]:1,[0x8051]:4,[0x8C41]:4,[0x822E]:4,[0x822F]:4,[0x8230]:8}[i]||4);
 const bt=new WeakMap(),cur={},tb=new WeakMap();let un=0;const at=W.activeTexture;W.activeTexture=function(u){un=u;return at.call(this,u)};const b0=W.bindTexture;W.bindTexture=function(t,x){cur[un+':'+(t>=0x8515&&t<=0x851A?0x8513:t)]=x;return b0.call(this,t,x)};
 const say=(t,w,h,i,l)=>{const x=cur[un+':'+(t>=0x8515&&t<=0x851A?0x8513:t)];if(!x)return;let m=tb.get(x);if(!m)tb.set(x,m=new Map());const k=t+':'+l,n=w*h*bp(0,i);B.tex+=n-(m.get(k)||0);m.set(k,n)};
 const s2=W.texStorage2D;W.texStorage2D=function(t,l,i,w,h){let n=0;const c=t===0x8513?6:1;for(let k=0;k<l;k++)n+=Math.max(1,w>>k)*Math.max(1,h>>k);say(t,n*c,1,i,0);return s2.apply(this,arguments)};
 const t2=W.texImage2D;W.texImage2D=function(t,l,i,...a){if(a.length>=6)say(t,a[0],a[1],i,l);else{const e=a[2];if(e)say(t,e.width||e.videoWidth||0,e.height||0,i,l)}return t2.apply(this,arguments)};
 const dt=W.deleteTexture;W.deleteTexture=function(x){const m=x&&tb.get(x);if(m){for(const n of m.values())B.tex-=n;tb.delete(x)}return dt.call(this,x)};
 const bb={};const bB=W.bindBuffer;W.bindBuffer=function(t,x){bb[t]=x;return bB.call(this,t,x)};const bD=W.bufferData;W.bufferData=function(t,d,...r){const x=bb[t],n=typeof d==='number'?d:r.length>1&&r[2]?r[2]*d.BYTES_PER_ELEMENT:d?.byteLength||0;if(x){B.buf+=n-(bt.get(x)||0);bt.set(x,n)}return bD.call(this,t,d,...r)};const dB=W.deleteBuffer;W.deleteBuffer=function(x){if(x&&bt.has(x)){B.buf-=bt.get(x);bt.delete(x)}return dB.call(this,x)};
 let rb=null;const bR=W.bindRenderbuffer;W.bindRenderbuffer=function(t,x){rb=x;return bR.call(this,t,x)};const rn=(w,h,i,s)=>{if(!rb)return;const n=w*h*bp(0,i)*Math.max(1,s);B.rb+=n-(bt.get(rb)||0);bt.set(rb,n)};const r1=W.renderbufferStorage;W.renderbufferStorage=function(t,i,w,h){rn(w,h,i,1);return r1.apply(this,arguments)};const r2=W.renderbufferStorageMultisample;W.renderbufferStorageMultisample=function(t,s,i,w,h){rn(w,h,i,s);return r2.apply(this,arguments)};const dR=W.deleteRenderbuffer;W.deleteRenderbuffer=function(x){if(x&&bt.has(x)){B.rb-=bt.get(x);bt.delete(x)}return dR.call(this,x)}};
const YARD=()=>{
 // oyun içi yardımcılar: __k(n) n kare, __olc() sayımlar
 R.info.autoReset=false;window.__k=(n,dt=1/60)=>{for(let i=0;i<n;i++)frame(dt)};
 window.__sus=(n,dt=1/60)=>{const c=son.ciz;son.ciz=()=>{};const a=[];try{for(let i=0;i<n;i++){const t=performance.now();frame(dt);a.push(performance.now()-t)}}finally{son.ciz=c}a.sort((x,y)=>x-y);return{ort:+(a.reduce((x,y)=>x+y,0)/n).toFixed(2),p50:+a[n>>1].toFixed(2),p95:+a[n*.95|0].toFixed(2),max:+a[n-1].toFixed(1)}};
 window.__olc=()=>{R.info.reset();const t=performance.now();frame(1/60);R.getContext().finish();return{cagri:R.info.render.calls,ucgen:R.info.render.triangles,cizms:Math.round(performance.now()-t),prog:R.info.programs.length,geo:R.info.memory.geometries,doku:R.info.memory.textures,js:Math.round((performance.memory?.usedJSHeapSize||0)/1e6),gtex:Math.round(__gpu.tex/1e6),gbuf:Math.round(__gpu.buf/1e6),grb:Math.round(__gpu.rb/1e6),kal,pr,w:innerWidth,h:innerHeight}};
 window.__don=(id,h)=>{const l=LM.find(l=>l.id===id);go(l);S.mode='ride';S.k=1;S.dv=null;if(h!==undefined)S.h=h;};
 window.__bak=(x,y,z,a,b,c)=>{window.__km=camera;const o=cam;__sab=[x,y,z,a,b,c]};window.__sab=null;
 const g0=son.ciz.bind(son);son.ciz=(s,c)=>{if(__sab){c.position.set(...__sab.slice(0,3));c.lookAt(...__sab.slice(3));c.updateMatrixWorld()}return g0(s,c)}};
(async()=>{await new Promise(r=>srv.listen(8123,r));
 const L=J.sahne.filter((s,i)=>(s.p??i%J.parca)===P),G=[...new Set(L.map(s=>s.tel?1:0))],out=[];
 for(const tel of G){const b=await chromium.launch({args:['--use-angle=swiftshader','--use-gl=angle','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-precise-memory-info','--js-flags=--expose-gc']});
  const cx=await b.newContext(tel?{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true}:{viewport:{width:J.w||1280,height:J.h||720}});await cx.addInitScript(ILK);if(tel)await cx.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{get:()=>undefined}));
  const pg=await cx.newPage(),K=[];pg.on('console',m=>{if(['error','warning'].includes(m.type()))K.push(m.type()+': '+m.text().slice(0,300))});pg.on('pageerror',e=>K.push('HATA '+e.message+' '+(e.stack||'').split('\n').slice(1,4).join('|').slice(0,400)));pg.on('requestfailed',q=>K.push('istek '+q.url()));pg.on('response',r=>{if(r.status()>=400)K.push(r.status()+' '+r.url())});
  const t0=Date.now();await pg.goto('http://127.0.0.1:8123/games/trabzon-bisiklet/index.html'+(J.sorgu||''));let ok=1;
  await pg.waitForFunction(()=>document.getElementById('go')&&!document.getElementById('go').disabled,null,{timeout:900000,polling:1000}).catch(e=>{ok=0;K.push('AÇILMADI '+e.message)});
  const acilis={tel,sure:Date.now()-t0,ok};try{acilis.uz=await pg.evaluate(()=>YUKLE.uz);}catch(e){}
  await pg.evaluate(YARD);await pg.evaluate(()=>{YUKLE.kapat();document.getElementById('start').remove();document.getElementById('hud').classList.remove('off');S.mode='ride'});acilis.hata=K.splice(0);out.push(acilis);console.log(JSON.stringify(acilis));
  for(const s of L.filter(s=>(s.tel?1:0)===tel)){const r={ad:s.ad};const t=Date.now();try{
    r.sonuc=await pg.evaluate(async([js,kare])=>{const f=new Function('return (async()=>{'+js+'})()');const v=await eval('(async()=>{'+js+'\n})()');for(let i=0;i<kare;i++){frame(1/60);if(i%3===2)await new Promise(r=>setTimeout(r,0))}return v},[s.js||'',s.kare??6]);
    if(s.olc!==0)r.olc=await pg.evaluate(()=>__olc());
    if(s.hud)await pg.screenshot({path:C+'/'+s.ad+'.jpg',type:'jpeg',quality:82,timeout:120000});
    else if(s.shot!==0){const d=await pg.evaluate(()=>{frame(1/60);return document.getElementById('c').toDataURL('image/jpeg',.86)});fs.writeFileSync(C+'/'+s.ad+'.jpg',Buffer.from(d.split(',')[1],'base64'))}
   }catch(e){r.hata=String(e.message).slice(0,600)}r.sn=Math.round((Date.now()-t)/1000);r.konsol=[...new Set(K.splice(0))].slice(0,12);out.push(r);console.log(JSON.stringify(r));fs.writeFileSync(C+'/sonuc-'+P+'.json',JSON.stringify(out,null,1))}
  await b.close()}
 fs.writeFileSync(C+'/sonuc-'+P+'.json',JSON.stringify(out,null,1));srv.close();process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
