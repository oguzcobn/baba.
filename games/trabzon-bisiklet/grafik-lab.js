/* VİRA v79 opt-in Graphics Lab. Ordinary gameplay: no samples, GPU queries or UI.
   Open game URL with ?lab=1; not a claim of hardware performance. */
const ViraGraphicsLab=(()=>{
'use strict';
const enabled=typeof location!=='undefined'&&new URLSearchParams(location.search).get('lab')==='1';
function stats(v){
 if(!v.length)return null;
 const a=v.slice().sort((x,y)=>x-y),q=p=>a[Math.max(0,Math.ceil(a.length*p)-1)];
 return {mean:v.reduce((s,n)=>s+n,0)/v.length,p50:q(.5),p95:q(.95),p99:q(.99),max:a[a.length-1]};
}
function create(renderer,metadata){
 if(!enabled)return null;
 const canvas=renderer.domElement,gl=renderer.getContext();
 let ext=null;try{if(renderer.capabilities.isWebGL2)ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')}catch(e){}
 const samples=[],gpuSamples=[];
 let active=false,recording=false,paused=true,t0=0,query=null,running=false,frames=0,oldReset=true,capture=false,png=null,captureMeta=null,lastUpdate=0,worker=null,token=0,result=null;
 const el=document.createElement('aside');
 el.id='vira-graphics-lab';
 el.style.cssText='position:fixed;top:env(safe-area-inset-top,0px);right:env(safe-area-inset-right,0px);z-index:2147483000;width:min(340px,96vw);max-height:95vh;overflow:auto;background:#10171f;color:#f1f5f9;border:1px solid #52616d;border-radius:11px;padding:12px;box-sizing:border-box;font:13px/1.4 system-ui;box-shadow:0 8px 30px #0008;touch-action:pan-y;user-select:text';
 el.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong>VİRA · Graphics Lab</strong><button data-lab="toggle" type="button">Aç</button></div><div data-lab="body" hidden><p style="margin:9px 0 3px">Son 240 aktif oyun karesi</p><pre data-lab="stats" style="white-space:pre-wrap;margin:0 0 8px;font:12px/1.4 monospace">Ölçüm bekleniyor…</pre><div style="display:flex;gap:6px;flex-wrap:wrap"><button data-lab="reset" type="button">Sıfırla</button><button data-lab="json" type="button">JSON</button><button data-lab="capture" type="button">Kareyi yakala</button><button data-lab="save" type="button" disabled>PNG</button></div><hr><strong>Referans kalibrasyonu</strong><p style="margin:4px 0">Aynı kamera, pozlama ve çözünürlük. Dosyalar cihazda işlenir; yeniden boyutlandırılmaz.</p><label>Referans<br><input data-lab="ref" type="file" accept="image/png,image/jpeg,image/webp"></label><br><label>Render (isteğe bağlı, yoksa yakalanan kare)<br><input data-lab="render" type="file" accept="image/png,image/jpeg,image/webp"></label><div style="display:flex;gap:6px;margin-top:7px"><button data-lab="compare" type="button">Karşılaştır</button><button data-lab="heat" type="button" disabled>Fark haritası</button></div><pre data-lab="result" aria-live="polite" style="white-space:pre-wrap;font:12px/1.4 monospace">Henüz karşılaştırma yok.</pre><canvas data-lab="preview" hidden style="width:100%;height:auto;border-radius:5px"></canvas><small>SSIM: 8×8 blok, sRGB luma. ΔE00: sRGB/D65. GPU süresi yalnız timer query varsa ölçülür. Tanılama ölçüm ek yükü içerir.</small></div>';
 const $=k=>el.querySelector('[data-lab="'+k+'"]');
 for(const b of el.querySelectorAll('button'))b.style.cssText='padding:6px 9px;border-radius:6px;border:1px solid #607385;background:#263747;color:#fff;font:inherit;cursor:pointer';
 for(const i of el.querySelectorAll('input'))i.style.cssText='max-width:100%;margin:4px 0;color:inherit;font:inherit';
 el.addEventListener('pointerdown',e=>e.stopPropagation());
 el.addEventListener('click',e=>e.stopPropagation());
 el.addEventListener('keydown',e=>e.stopPropagation());
 el.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});
 document.body.append(el);
 function download(blob,name){
  const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);
 }
 function push(a,v){a.push(v);if(a.length>240)a.shift()}
 function discardQuery(){
  if(query){try{if(running)gl.endQuery(ext.TIME_ELAPSED_EXT);gl.deleteQuery(query)}catch(e){}}
  query=null;running=false;
 }
 function clear(){
  samples.length=0;gpuSamples.length=0;frames=0;discardQuery();paused=true;$('stats').textContent='Ölçüm bekleniyor…';
 }
 function snapshot(){
  const duration=stats(samples.map(x=>x.interval)),cpu=stats(samples.map(x=>x.cpu)),gpu=stats(gpuSamples);
  return {version:'vira-79',timestamp:new Date().toISOString(),...metadata(),samples:samples.length,gpuSamples:gpuSamples.length,
   fps:duration?1000/duration.mean:null,frameIntervalMs:duration,cpuFrameWallMs:cpu,gpuElapsedMs:gpu,
   last:samples[samples.length-1]||null,lastCapture:captureMeta,qualityComparison:result,
   caveat:'CPU frame wall time includes synchronous driver waits; GPU timer covers submitted commands in sampled frames. Counts include all render passes, not unique geometry.'};
 }
 const fmt=n=>n===null||n===undefined?'—':n.toFixed(2);
 function display(){
  const d=snapshot(),s=d.last||{};
  $('stats').textContent=['FPS (ort.): '+fmt(d.fps),'Kare ms P50 / P95 / P99: '+[d.frameIntervalMs?.p50,d.frameIntervalMs?.p95,d.frameIntervalMs?.p99].map(fmt).join(' / '),'CPU kare duvar ms P95: '+fmt(d.cpuFrameWallMs?.p95),
  'GPU ms ort. (örnekli): '+(ext?fmt(d.gpuElapsedMs?.mean)+' · n='+d.gpuSamples:'desteklenmiyor'),'Draw call / üçgen: '+(s.calls??'—')+' / '+(s.triangles?.toLocaleString('tr-TR')??'—'),
  'Geometri / doku adedi: '+(s.geometries??'—')+' / '+(s.textures??'—'),
  'Profil: '+d.profile+' · '+d.quality+' · kademe '+d.tier,'Çizim: '+canvas.width+'×'+canvas.height+' · DPR '+fmt(d.pixelRatio),'Kare örneği: '+d.samples].join('\n');
 }
 $('toggle').onclick=()=>{active=!active;$('body').hidden=!active;$('toggle').textContent=active?'Kapat':'Aç';if(active)clear();else{discardQuery();capture=false;paused=true}};
 $('reset').onclick=clear;
 $('json').onclick=()=>download(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}),'vira-graphics-lab.json');
 $('capture').onclick=()=>{capture=true;$('result').textContent='Sonraki oyun karesi bekleniyor…'};
 $('save').onclick=()=>{if(png)download(png,'vira-render.png')};
 async function decode(file){
  let bitmap=await createImageBitmap(file);
  try{
   const w=bitmap.width,h=bitmap.height;if(w<8||h<8||w*h>2073600)throw Error('Görüntü 8×8 ile 2.073.600 piksel arasında olmalı.');
   const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'});ctx.drawImage(bitmap,0,0);
   return {width:w,height:h,pixels:ctx.getImageData(0,0,w,h).data};
  }finally{bitmap.close()}
 }
 function invalidate(){
  token++;result=null;if(worker){worker.terminate();worker=null}$('result').textContent='Henüz karşılaştırma yok.';$('heat').disabled=true;$('preview').hidden=true;
 }
 $('ref').onchange=invalidate;$('render').onchange=invalidate;
 $('compare').onclick=async()=>{
  invalidate();
  const ref=$('ref').files[0],render=$('render').files[0]||png,id=token;
  if(!ref||!render){$('result').textContent='Referans ve render dosyası seçin veya oyun karesini yakalayın.';return}
  $('result').textContent='Karşılaştırılıyor…';
  try{
   const [a,b]=await Promise.all([decode(ref),decode(render)]);
   if(id!==token)return;
   if(a.width!==b.width||a.height!==b.height)throw Error('Çözünürlükler eşit olmalı; otomatik ölçekleme yapılmaz.');
   worker=new Worker('grafik-metrik.js?v=79');
   worker.onmessage=({data})=>{
    if(id!==token)return;worker.terminate();worker=null;
    if(data.error){$('result').textContent=data.error;return}
    result=data.result;const r=result;
    $('result').textContent=['ΔE00 ort.: '+fmt(r.meanDeltaE00),'ΔE00 P95: '+fmt(r.p95DeltaE00),'SSIM (blok): '+r.ssim.toFixed(4),'PSNR: '+(r.identical?'∞':fmt(r.psnr)+' dB'),r.width+'×'+r.height+' · '+r.pixels.toLocaleString('tr-TR')+' piksel','Bunlar hizalı görüntü farklarıdır; tek başına fotogerçekçilik kanıtı değildir.'].join('\n');
    const c=$('preview');c.width=r.width;c.height=r.height;c.getContext('2d').putImageData(new ImageData(data.heat,r.width,r.height),0,0);c.hidden=false;$('heat').disabled=false;
   };
   worker.onerror=()=>{if(id!==token)return;worker.terminate();worker=null;$('result').textContent='Karşılaştırma işçisi çalıştırılamadı.'};
   worker.postMessage({width:a.width,height:a.height,reference:a.pixels.buffer,render:b.pixels.buffer},[a.pixels.buffer,b.pixels.buffer]);
  }catch(e){if(id===token)$('result').textContent=e.message}
 };
 $('heat').onclick=()=>$('preview').toBlob(b=>{if(b)download(b,'vira-deltae00-heatmap.png')});
 function pause(){paused=true;discardQuery()}
 function begin(ms){
  if(!active)return;
  recording=!paused&&ms>0&&ms<1000;paused=false;
  if(query&&!running){try{
   if(gl.getParameter(ext.GPU_DISJOINT_EXT)){discardQuery();gpuSamples.length=0}
   else if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){const v=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;if(Number.isFinite(v)&&v>=0)push(gpuSamples,v);discardQuery()}
  }catch(e){discardQuery();ext=null}}
  if(recording&&ext&&!query&&frames%15===0&&!capture){try{query=gl.createQuery();if(query){gl.beginQuery(ext.TIME_ELAPSED_EXT,query);running=true}}catch(e){discardQuery();ext=null}}
  oldReset=renderer.info.autoReset;renderer.info.autoReset=false;renderer.info.reset();t0=performance.now();
 }
 function end(ms){
  if(!active)return;
  const wall=performance.now()-t0,info=renderer.info;
  if(running){try{gl.endQuery(ext.TIME_ELAPSED_EXT);running=false}catch(e){discardQuery();ext=null}}
  renderer.info.autoReset=oldReset;
  if(recording){push(samples,{interval:ms,cpu:wall,calls:info.render.calls,triangles:info.render.triangles,geometries:info.memory.geometries,textures:info.memory.textures});frames++}
  if(capture){capture=false;const meta={...metadata(),timestamp:new Date().toISOString()};try{canvas.toBlob(b=>{if(!b){$('result').textContent='Kare yakalanamadı.';return}png=b;captureMeta=meta;$('save').disabled=false;if(!$('render').files.length)invalidate();$('result').textContent='Render yakalandı. PNG olarak kaydedebilir veya karşılaştırabilirsiniz.'},'image/png')}catch(e){$('result').textContent='Kare yakalanamadı: '+e.message}}
  if(performance.now()-lastUpdate>500){lastUpdate=performance.now();display()}
 }
 return {get active(){return active},begin,end,pause,snapshot};
}
return {create,stats};
})();
