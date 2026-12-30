const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const ctx={assert,clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),addEventListener(){}};
vm.runInNewContext(['atlas','kent'].map(f=>fs.readFileSync(f+'.js','utf8')).join('\n')+`
const S={mode:'ride',x:0,y:0,z:0},n={x:0,y:0,z:1,yer:{},tip:5,gor:true,der(){}},NPC={L:{memur:n},yk:[n]},ADM={5:1},EVM={},DRS={d:0,gor:()=>1,alcal:()=>0},KVG={},DLG_={},VHC={},hit=()=>null,OYN={yerde:()=>true,gecer:()=>true},VIRA={aranma:1},ETK={gorus:()=>visible},SEMT={uzak:()=>1,devriye:{kayip:0,t:0,tut:0,x:0,z:0,vx:0,vz:0},ifade(){done++}};
let visible=false,done=0;function viraRota(){return [[0,0]]}
for(let i=0;i<40;i++)KENT.polis(.05);assert.equal(done,0);
visible=true;VHC.ak={};for(let i=0;i<40;i++)KENT.polis(.05);assert.equal(done,0);
VHC.ak=null;for(let i=0;i<29;i++)KENT.polis(.05);assert.equal(done,0);
KENT.polis(.05);assert.equal(done,1);
for(const fps of [20,30,60,120]){
 const c={ax:0,az:0,x:100,z:0,cv:1.42,jx:0,jz:0,adim:0};
 for(let i=0;i<fps;i++){c.jx=0;const old=c.ax;KENT.adim(c,1/fps);assert(c.ax-old<=1.42/fps+1e-8)}
 assert(Math.abs(c.ax-1.42)<1e-7);assert(Math.abs(Math.sin(c.adim*Math.PI*2))<1e-7)
}
Object.assign(ATLAS,{k:1,min:.04,x:11,z:35,draw(){}});
ATLAS.zoom(2,30,60);assert.equal(ATLAS.x+30/ATLAS.k,41);assert.equal(ATLAS.z+60/ATLAS.k,95);
const per={a:[]},v={hiz:()=>8,x:0,z:0,L:4,W:1,h:0,p:{u:-8,y:0},yer:()=>[0,1.95]};
KENT.temas(v);assert(KENT.bekleyen.get(n).z>0);assert(Math.abs(v.p.u)<8);
`,ctx);console.log('OK v16');
