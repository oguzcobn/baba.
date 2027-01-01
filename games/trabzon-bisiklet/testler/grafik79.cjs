const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {lab,deltaE00,compare}=require('../grafik-metrik.js');
// Sharma, Wu & Dalal supplementary CIEDE2000 test pairs (rounded reference values).
for(const [l1,l2,expected] of [
 [[50,2.6772,-79.7751],[50,0,-82.7485],2.0425],
 [[50,3.1571,-77.2803],[50,0,-82.7485],2.8615],
 [[50,2.8361,-74.0200],[50,0,-82.7485],3.4412],
 [[50,-1.3802,-84.2814],[50,0,-82.7485],1.0000],
 [[50,0,0],[50,-1,2],2.3669],
 [[50,2.49,-.001],[50,-2.49,.0009],7.1792],
 [[50,2.49,-.001],[50,-2.49,.0011],7.2195]
]){
 assert(Math.abs(deltaE00(l1,l2)-expected)<.00012);
 assert(Math.abs(deltaE00(l2,l1)-expected)<.00012);
}
assert.deepEqual(lab(0,0,0),[0,0,0]);assert(Math.abs(lab(255,255,255)[0]-100)<.00002);
const px=(r,g,b,n=64)=>new Uint8ClampedArray(Array.from({length:n},()=>[r,g,b,255]).flat());
let a=px(53,110,181),b=px(53,110,181),r=compare(a,b,8,8);
assert.equal(r.result.meanDeltaE00,0);assert.equal(r.result.p95DeltaE00,0);assert.equal(r.result.ssim,1);assert.equal(r.result.psnr,null);assert(r.result.identical);assert.equal(r.heat[3],255);
b=px(63,120,191);r=compare(a,b,8,8);
assert(Math.abs(r.result.psnr-20*Math.log10(25.5))<1e-10);assert(r.result.ssim<1&&r.result.ssim>0);assert(r.result.meanDeltaE00>0);
assert.equal(compare(px(10,20,30,81),px(10,20,30,81),9,9).result.ssim,1);
b[3]=0;assert.throws(()=>compare(a,b,8,8),/Şeffaf/);assert.throws(()=>compare(a,b,9,8),/çözünürlükte/);
vm.runInNewContext(fs.readFileSync('akicilik.js','utf8')+`
const P=PROFIL20,kos=(n,ms,mob=false,hf=0)=>{for(let i=0;i<n;i++)P.olc(ms,mob,hf,8,8)};
P.sifirla();kos(120,40);assert.equal(P.p,2);
kos(144*12,1000/144);assert.equal(P.p,0);assert.equal(P.dr,1);
P.sifirla();kos(300,1000/60,true);assert.equal(P.p,3);kos(30*60,33,true);assert.equal(P.p,5);
kos(60*60,1000/60,true);assert.equal(P.p,5); // mobile thermal cooldown persists
P.t=P.kilit;kos(60*6,1000/60,true);assert.equal(P.p,4);
P.sifirla();kos(60,25);P.ara();assert.equal(P.hn,0);assert.equal(P.p,-1);
kos(120,1000/144);assert.equal(P.p,0);kos(30,12);P.ara();assert.equal(P.wn,0);assert.equal(P.wt,0);assert.equal(P.p,0);assert.equal(P.dr,1);
`,{assert});
console.log('OK v79 CIEDE2000 (7 çift), SSIM/PSNR, opaklık, profil toparlanması ve termal kilit');
