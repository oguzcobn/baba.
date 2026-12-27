const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
vm.runInNewContext(fs.readFileSync('akicilik.js','utf8')+`
let k=0;const run=(count,ms,mob=false)=>{for(let i=0;i<count;i++)k=AKICI.olc(ms,k,mob)};
run(120,16.67);run(1,140);run(120,16.67);assert.equal(k,0);
run(65,45);assert(k>0);run(800,47);assert.equal(k,4);
run(1000,16.67);assert(k<4&&k>0);
AKICI.sifirla();k=1;run(300,33.33,true);assert.equal(k,1);
run(80,48,true);assert(k>1);run(1,8000,true);assert.equal(AKICI.say,0);
for(const mob of [true,false])for(const [w,h] of [[390,844],[844,390],[1280,720],[1920,1080],[3840,2160]]){
 let last=5;
 for(let i=0;i<=4;i++){let r=AKICI.oran(w,h,3,mob,0,i,'oto');assert(r<=last&&r>0);last=r;assert(w*h*r*r<=(mob?1150001:2100001))}
}
const cam={position:{x:0,z:0}},S={mode:'ride'},touch=false,kal=2,GQ='oto',o={layers:{mask:1},position:{lengthSq:()=>0}};
UZAK17.nesneler=[{o,x:2500,z:0,r:3}];UZAK17.tik();assert.equal(o.layers.mask,0);
cam.position.x=2450;UZAK17.tik();assert.equal(o.layers.mask,1);
cam.position.x=0;S.mode='fly';UZAK17.tik();assert.equal(o.layers.mask,1);
`,{assert});
console.log('OK v17')
