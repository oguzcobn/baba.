// Optional isolated Chromium smoke test; requires playwright and Chromium.
// This is not a full VİRA scene or a hardware benchmark.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const html=`<!doctype html><html><body><canvas id="c" width="64" height="64"></canvas><script src="/grafik-lab.js"></script><script>
const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2');
const renderer={domElement:canvas,capabilities:{isWebGL2:!!gl},getContext:()=>gl,info:{render:{calls:0,triangles:0},memory:{geometries:1,textures:2},autoReset:true,reset(){this.render.calls=0;this.render.triangles=0}}};
const lab=ViraGraphicsLab.create(renderer,()=>({profile:'Test',quality:'oto',tier:0,pixelRatio:1}));
let last=performance.now();function loop(t){const ms=t-last;last=t;requestAnimationFrame(loop);lab?.begin(ms);if(gl){gl.clearColor(.1,.2,.3,1);gl.clear(gl.COLOR_BUFFER_BIT)}renderer.info.render.calls++;renderer.info.render.triangles+=2;lab?.end(ms)}requestAnimationFrame(loop);
window.fixture={renderer,lab};
</script></body></html>`;
(async()=>{
 const srv=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;res.setHeader('Cache-Control','no-store');if(p==='/'){res.setHeader('Content-Type','text/html');res.end(html)}else if(['/grafik-lab.js','/grafik-metrik.js'].includes(p)){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(path.join(root,p.slice(1))))}else {res.statusCode=404;res.end()}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:600,height:800},acceptDownloads:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));const url='http://127.0.0.1:'+srv.address().port;
  await page.goto(url);assert.equal(await page.locator('#vira-graphics-lab').count(),0);
  await page.goto(url+'/?lab=1');await page.locator('[data-lab=toggle]').click();
  await page.waitForFunction(()=>window.fixture.lab.snapshot().samples>5);
  const d=await page.evaluate(()=>window.fixture.lab.snapshot());
  assert(d.fps>0&&d.frameIntervalMs.p95>0);assert.equal(d.last.calls,1);assert.equal(d.last.triangles,2);
  assert(await page.evaluate(()=>window.fixture.renderer.info.autoReset));
  await page.locator('[data-lab=capture]').click();
  await page.waitForFunction(()=>!document.querySelector('[data-lab=save]').disabled);
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-lab=save]').click()]);
  const png=fs.readFileSync(await download.path());assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
  await page.locator('[data-lab=ref]').setInputFiles({name:'reference.png',mimeType:'image/png',buffer:png});
  await page.locator('[data-lab=compare]').click();
  await page.waitForFunction(()=>document.querySelector('[data-lab=result]').textContent.includes('SSIM (blok): 1.0000'));
  const m=await page.evaluate(()=>window.fixture.lab.snapshot().qualityComparison);assert.equal(m.meanDeltaE00,0);assert.equal(m.ssim,1);assert.equal(m.identical,true);
  assert.equal(await page.locator('[data-lab=preview]').isVisible(),true);
  const [heat]=await Promise.all([page.waitForEvent('download'),page.locator('[data-lab=heat]').click()]);assert(fs.statSync(await heat.path()).size>0);
  const [json]=await Promise.all([page.waitForEvent('download'),page.locator('[data-lab=json]').click()]);assert(JSON.parse(fs.readFileSync(await json.path())).qualityComparison.identical);
  await page.locator('[data-lab=toggle]').click();assert.equal(await page.locator('[data-lab=body]').isVisible(),false);
  assert.equal(await page.evaluate(()=>window.fixture.renderer.info.autoReset),true);
  assert.deepEqual(errors,[]);
  console.log('OK v79 Chromium: opt-in, frame sample, autoReset restore, PNG, worker, identical metrics, heatmap and JSON export; no page errors');
 }finally{if(browser)await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
