process.chdir(require('node:path').resolve(__dirname,'../../games/trabzon-bisiklet'));
const fs=require('node:fs'),assert=require('node:assert/strict');
const THREE=require('../../games/trabzon-bisiklet/vendor/three.min.js');
const Coast=new Function('THREE',fs.readFileSync('coast.js','utf8')+';return ViraCoast')(THREE);
const buf=fs.readFileSync('basket.glb');
const geo=Coast.geometry(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
const p=geo.attributes.position;
assert.equal(p.count,geo.attributes.color.count);
assert.equal(p.count,geo.attributes.uv.count);
assert(Math.max(...geo.index.array)<p.count);
assert(geo.boundingSphere.radius<.35);
console.log('Three',THREE.REVISION,'triangles',geo.index.count/3);
for(const hz of [24,60,120]){
 const scene=new THREE.Scene(),wheel=new THREE.Group(),bike=new THREE.Group();scene.add(bike);bike.add(wheel);wheel.position.set(0,.355,.5);
 const tick=Coast.spray(scene,wheel,72),o=scene.children[1];let total=0;
 for(let i=0;i<hz*12;i++){
  let t=i/hz,a=t*.45;bike.position.set(18*(1-Math.cos(a)),0,-18*Math.sin(a));bike.rotation.y=-a;
  tick(t,1/hz,t>=1&&t<10,8,a);
  if(t<1||t>10.4)assert(!o.visible);
  const {position,born}=o.geometry.attributes;
  for(let j=0;j<72;j++)if(Math.abs(born.getX(j)-t)<1e-6){
   const v=new THREE.Vector3().fromBufferAttribute(position,j);
   assert(v.distanceTo(bike.localToWorld(new THREE.Vector3(0,.029,.61)))<.00001);total++
  }
 }
 assert(Math.abs(total-936)<=1);console.log(hz,total);
}
