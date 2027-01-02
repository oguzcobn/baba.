const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const P=vm.runInNewContext(fs.readFileSync('akicilik.js','utf8')+'\nAKIS60');
let k=0;
function frames(n,interval){for(let i=0;i<n;i++)k=P.sample(interval(i),k)}
frames(220,i=>i%12===0?33:16);assert.equal(k,1);assert.equal(P.p95,33);
P.reset();k=1;frames(755,()=>1000/60);assert.equal(k,0);
frames(202,()=>33);assert.equal(k,1);assert(P.lock>0);
frames(750,()=>1000/60);assert.equal(k,1);
frames(1000,()=>1000/60);assert.equal(k,0);
P.pause();P.sample(700,0);assert.equal(P.n,0);
const html=fs.readFileSync('index.html','utf8'),app=fs.readFileSync('app.js','utf8');
assert(html.includes('grafik-lab.js?v=83')&&html.indexOf('grafik-lab.js')<html.indexOf('app.js?v=83'));
assert(app.includes('AKIS60.sample(ms,kal)')&&app.includes('VIRA_LAB79.begin(ms)'));
console.log('OK v83 P95, cooldown, recovery, pause and script integration');