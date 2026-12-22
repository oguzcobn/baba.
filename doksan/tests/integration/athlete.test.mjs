import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL,fileURLToPath} from 'node:url';
import path from 'node:path';
import {test} from 'node:test';

test('Match3D: MakeHuman body profiles, both kits and CMU animation clips',async()=>{
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
 const entry=pathToFileURL(path.join(root,'js/match3d.js'));
 const src=fs.readFileSync(entry,'utf8').replace('return { supported, preload','return { physique, sample, poses, hero:()=>POSE.hero, supported, preload');
 const win={}, document={currentScript:{src:entry.href},createElement:()=>({getContext:()=>({
   createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData:()=>{}
 })})};
 const get=async url=>new Response(fs.readFileSync(new URL(url)));
 class Image {set src(url){assert.ok(fs.existsSync(new URL(url)));this.onload()}}
 new Function('window','document','fetch','Image','requestAnimationFrame',src)(win,document,get,Image,()=>{});
 const M=win.Match3D,A=await M.preload(),T=await import(new URL('vendor/three.module.min.js',entry));
 M.poses();
 const {hdr,bodies,clips}=A;
 assert.equal(bodies.length,3);
 const raw=fs.readFileSync(path.join(root,'data/match3d/players.bin'));
 for(const [i,body] of bodies.entries()){
   assert.equal(M.physique({height:180,weight:[65,74,85][i]},9).body,body);
   for(const key of ['skin','skinA','kit','kitgk']){
     const g=body[key],pos=g.attributes.position;
     const [offset,count]=key==='skinA'?hdr.mesh.skin.posA:hdr.mesh[key].pos;
     const src=new Float32Array(raw.buffer,raw.byteOffset+offset,count);
     let max=0;
     for(let j=0;j<pos.count;j++){
       const d=new T.Vector3().fromBufferAttribute(pos,j).distanceTo(new T.Vector3().fromArray(src,3*j));
       assert.ok(d<.022);
       if(src[j*3+1]>1.5||src[j*3+1]<.115) assert.equal(d,0);
       max=Math.max(max,d);
     }
     assert.ok(max>.001 && g.lod[1][1]>0);
     assert.ok(g.index.array.every(n=>n<pos.count));
   }
 }
 const joints=hdr.joints.map(j=>new T.Vector3(...j)), bones=joints.map(()=>new T.Bone());
 bones.forEach((b,i)=>{if(i)bones[hdr.parents[i]].add(b)});
 const sk=new T.Skeleton(bones,joints.map(j=>new T.Matrix4().makeTranslation(-j.x,-j.y,-j.z)));
 const frames={hero:M.hero()};
 for(const [key,c] of Object.entries(clips)){
   const q=new Float32Array(99);M.sample(c,c.n*.35,false,q);frames[key]=q;
 }
 for(const [key,q] of Object.entries(frames)){
   bones.forEach((b,i)=>{
     if(i)b.position.subVectors(joints[i],joints[hdr.parents[i]]);
     else b.position.fromArray(q,96);
     b.quaternion.fromArray(q,4*i);
   });
   bones[0].updateMatrixWorld(true);
   for(const [i,body] of bodies.entries())for(const [part,g] of Object.entries(body)){
     const m=new T.SkinnedMesh(g);m.bind(sk,new T.Matrix4());
     const v=new T.Vector3();
     for(let j=0;j<g.attributes.position.count;j++){
       m.getVertexPosition(j,v);assert.ok(v.length()<3);
     }
   }
 }
});
