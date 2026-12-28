const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
vm.runInNewContext(fs.readFileSync('kent.js','utf8')+`
const RC=40,rk=(x,z)=>Math.floor(x/RC)*4096+Math.floor(z/RC);
const RD=[{n:'Uzun Sokak',p:[[-15,0],[15,0]],w:5},{n:'Gazipaşa Caddesi',p:[[0,-15],[0,15]],w:8},{n:'Ara sokak',p:[[-15,6],[15,6]],w:4}];
const RH=new Map();
RD.forEach((r,i)=>{const k=rk(...r.p[0]);if(!RH.has(k))RH.set(k,[]);RH.get(k).push([...r.p[0],i,0])});
assert.equal(REHBER.konum(0,0,0),'Gazipaşa Caddesi');
assert.equal(REHBER.konum(0,0,Math.PI/2),'Uzun Sokak');
assert.equal(REHBER.konum(10,6,Math.PI/2),'');
assert.equal(REHBER.konum(50,60,0),'');
let txt=[];
REHBER.yaz({fillRect(){},strokeRect(){},measureText:t=>({width:34*t.length}),fillText:t=>txt.push(t)},'Köseoğlu Caddesi');
assert.equal(txt.join(' '),'KÖSEOĞLU CADDESİ');
function hiz(e,fps=60,gaz=1,fren=0,v=0){
 for(let i=0;i<fps*12;i++)v=clamp(v+YOKUS.ivme(v,gaz,fren,Math.atan(e))/fps,0,19);
 return v*3.6
}
assert(hiz(-.15)>hiz(0)&&hiz(0)>hiz(.10)&&hiz(.10)>hiz(.20)&&hiz(.30)>0);
assert(hiz(-.15,60,0)>20);assert.equal(hiz(-.30,60,0,1,12),0);
assert(Math.abs(hiz(.15,30)-hiz(.15,120))<.1);
console.log('OK v18',[-.15,0,.1,.15,.2].map(e=>hiz(e).toFixed(1)));
`,{assert,console,clamp:(v,a,b)=>Math.min(b,Math.max(a,v))})
