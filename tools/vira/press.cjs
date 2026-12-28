const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
const browser=await chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-gpu-watchdog']});
const page=await browser.newPage({viewport:{width:1920,height:1080}});
page.on('pageerror',e=>console.log('ERROR',e.message.slice(0,240)));
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))});
await page.addInitScript(()=>window.TEST=true);
await page.goto('http://127.0.0.1:4173/games/trabzon-bisiklet/',{timeout:240000,waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>!document.getElementById('go').disabled,null,{timeout:300000});
await page.waitForTimeout(6500);
await page.evaluate(()=>{S.mode='ride';$('start').classList.add('off');kalite(0);son.ms=0;R.setPixelRatio(1);R.setSize(1920,1080,false);});
for(const [name,id,sun,x,y,z,fov] of [
 ['Meydan','start',0,1.85,1.36,3.6,46],
 ['Aksam','start',1,-2.2,1.02,-3.45,45],
 ['Yagmur','start',3,-1.1,1.15,3.5,46],
 ['Gece','start',2,1.65,1.2,3.5,47],
 ['Ganita','ganita',1,2.2,1.5,4.2,52],
 ['Ayasofya','ayasofya',0,-2,1.34,3.8,48],
 ['Kostaki','geo_way_391984327',0,0,0,0,54],
 ['Boztepe','boztepe',1,0,0,0,53],
 ['Trabzon','meydan',0,0,0,0,56]
]){
try{
await page.evaluate(async ({id,sun})=>{setSky(sun);if(id==='start')ALAN19.basla();else place(...L[id].p,L[id].m||L[id].p);OYN.yerles();S.v=3;S.ped=1.25;ride(.016);vis(1)},{id,sun});
await page.waitForTimeout(2200);
let data=await page.evaluate(({id,x,y,z,fov})=>{
 cam.fov=fov;cam.updateProjectionMatrix();
 const base=V3(S.x,S.y,S.z);
 const target=base.clone().add(V3(0,1.12,0));
 const pos=base.clone().add(V3(x,y,z).applyAxisAngle(V3(0,1,0),-S.h));
 if(id==='meydan'){pos.set(230,178,-380);target.set(-220,25,340)}
 if(id==='boztepe'){pos.set(S.x,S.y+40,S.z);target.set(-450,30,-600)}
 if(id==='geo_way_391984327'){pos.set(-304,hAt(-304,14)+6,14);target.set(-332,hAt(-332,-1)+6,-1)}
 cam.position.copy(pos);cam.lookAt(target);cam.updateMatrixWorld();sky.position.copy(pos);denizTik(clock);gunes(S.x,S.y,S.z);sun.shadow.needsUpdate=true;vis(1);ciz();ciz();
 return R.domElement.toDataURL('image/jpeg',.96).split(',')[1]
},{id,x,y,z,fov});
fs.writeFileSync('out/'+name+'.jpg',Buffer.from(data,'base64'));console.log(name,data.length)
}catch(e){console.log('shot error',e.message.slice(0,390))}
}
await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})