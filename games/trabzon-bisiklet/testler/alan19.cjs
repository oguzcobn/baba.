const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
vm.runInNewContext(fs.readFileSync('alan19.js','utf8')+`
let giris;
function place(...args){giris=args}
ALAN19.basla();
let [x,z,q]=giris;
assert(x>34 && q[0]<x && q[1]<z);
for(let i=0;i<43;i++){
 let [a,b]=ALAN19.w(i,0),[c,d]=ALAN19.w(i,-8.6);
 assert(Math.abs(Math.hypot(a-c,b-d)-8.6)<.0001);
 assert(Math.abs((q[0]-x)*(c-a)+(q[1]-z)*(d-b))<.001)
}
const S={mode:'ride',x,z},skyI=0;
ALAN19.cam={};ALAN19.son=0;ALAN19.tik();
ALAN19.son=-1;S.x=280;ALAN19.tik();
console.log('OK v19');
`,{assert,console})
