const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
const p=vm.runInNewContext(fs.readFileSync('akicilik.js','utf8')+'\nAKIS60');
let k=0;function run(fps,n){for(let i=0;i<n;i++)k=p.sample(1000/fps,k)}
run(60,600);assert.equal(k,0);
run(30,50);assert.equal(k,0);run(30,50);assert.equal(k,1);
run(30,900);assert.equal(k,4);
run(60,300);assert.equal(k,4);
run(60,5000);assert.equal(k,0);
p.pause();run(30,40);p.pause();run(30,40);assert.equal(k,0);
run(120,900);assert.equal(k,0);assert(Math.abs(p.fps-120)<.1);
console.log('OK v80: 30/60/120 Hz, cooldown, map pause');