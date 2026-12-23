const fs=require('node:fs');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {test}=require('node:test');

test('Match3D – forma ve şort: ivme, dönüş, yağmur, sabit dikişler',async()=>{
 const root=path.resolve(__dirname,'../../..');
 const entry=pathToFileURL(path.join(root,'js/match3d.js'));
 const src=fs.readFileSync(entry,'utf8').replace('return { supported, preload','return { clothStep, newCloth, supported, preload');
 const win={}, document={currentScript:{src:entry.href},createElement:()=>({getContext:()=>({
   createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData:()=>{}
 })})};
 const get=async url=>new Response(fs.readFileSync(new URL(url)));
 class Image {set src(url){assert.ok(fs.existsSync(new URL(url)));this.onload()}}
 new Function('window','document','fetch','Image','requestAnimationFrame',src)(win,document,get,Image,()=>{});
 const M=win.Match3D,A=await M.preload(),T=await import(new URL('vendor/three.module.min.js',entry));
 function sprint(g,hz,wet=false){
   const mesh=new T.Mesh(g), state=M.newCloth(mesh);
   for(let i=0;i<=hz;i++) M.clothStep(state,1/hz,0,8,0,3*i/hz,0,wet,i===0);
   assert.ok(state.weights[1]<-.1);
   return state;
 }
 for(const body of A.bodies) for(const g of [body.kit,body.kitgk]){
   const dry=sprint(g,60),wet=sprint(g,60,true);
   assert.ok(wet.weights[0]<dry.weights[0]);
   for(const hz of [15,30,90,120]){
     const state=sprint(g,hz);
     assert.ok(Math.abs(state.weights[1]-dry.weights[1])<.01);
   }
   const idle=new T.Mesh(g), moving=new T.Mesh(g);
   assert.deepEqual(idle.morphTargetInfluences,[0,0,0,0]);
   moving.morphTargetInfluences=dry.weights;
   const a=new T.Vector3(),b=new T.Vector3(), seams=new Map();
   let shirt=0,shorts=0;
   for(let i=0;i<g.attributes.position.count;i++){
     idle.getVertexPosition(i,a);moving.getVertexPosition(i,b);
     const distance=a.distanceTo(b), uv=g.attributes.uv.getY(i);
     assert.ok(distance<.04);
     if(a.y>1.4||a.y<.57||uv<.158||(uv>.405 && Math.abs(a.x)>=.111))assert.equal(distance,0);
     if(uv>.405)shirt=Math.max(shirt,distance);
     else shorts=Math.max(shorts,distance);
     const key=a.toArray().join(',');
     if(seams.has(key))assert.ok(b.distanceTo(seams.get(key))<.00001);
     else seams.set(key,b.clone());
   }
   assert.ok(shirt>.012 && shorts>.008);
   const before=dry.weights.slice();
   M.clothStep(dry,0,0,0,0,0,0,false,false);
   assert.deepEqual(dry.weights,before);
   for(let j=0;j<8;j++)M.clothStep(dry,1/60,0,8-j-1,.1*j,0,0,false,false);
   assert.ok(dry.weights[1]>0 && Math.abs(dry.weights[2])>.02);
   for(let j=0;j<90;j++)M.clothStep(dry,1/60,0,0,.7,0,0,false,false);
   assert.ok(dry.weights.every(v=>Math.abs(v)<.0001));
   for(let j=0;j<200;j++){
     M.clothStep(dry,.12,8*Math.sin(j),8*Math.cos(j),j,j/10,j%2,false,false);
     const [o,z,x,r]=dry.weights;
     assert.ok(o>=Math.hypot(z,x)+Math.abs(r)-1e-7 && o<.7);
   }
   M.clothStep(dry,.01,0,0,0,0,0,false,true);
   assert.deepEqual(dry.weights,[0,0,0,0]);
 }
});

test('Match3D – iki oyuncunun kumaş hareketi tekrar tamponu sarıldığında korunur',()=>{
 const src=fs.readFileSync(path.resolve(__dirname,'../../../js/match3d.js'),'utf8');
 const code=src.slice(src.indexOf('const RN = 300'),src.indexOf('const show = (a, v)'));
 const actors=[1,-1].map(()=>({g:{visible:true,position:{x:1,y:0,z:2,set(){}}},
   out:new Float32Array(99),yaw:.4,tilt:0,cloth:{weights:[0,0,0,0],s:new Float32Array(8)}}));
 const replay=new Function('ALL',`
   const CLOTH=4,SIM=8,B={x:0,y:0,z:0},NB=24,lerp=(a,b,t)=>a+(b-a)*t;
   const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=()=>{},show=()=>{},spin=()=>{},apply=()=>{};
   ${code}
   return {record,playRec};
 `)(actors);
 for(let j=0;j<=300;j++){
   actors.forEach((a,i)=>a.cloth.weights=[.45,(i?1:-1)*(j%2)*.2,.06,-.1]);
   replay.record(j/32);
 }
 replay.playRec(299.5/32);
 for(const [i,a] of actors.entries()){
   const expected=[.45,i ? .1:-.1,.06,-.1];
   assert.ok(a.cloth.weights.every((v,k)=>Math.abs(v-expected[k])<1e-6));
 }
});
