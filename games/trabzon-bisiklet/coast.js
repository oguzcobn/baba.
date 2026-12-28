// VİRA — Trabzon. One Blender mesh, immutable dense GLB accessors.
const ViraCoast=(()=>{
 function geometry(buffer){
  const view=new DataView(buffer),n=view.getUint32(12,true);
  if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2)throw Error('GLB');
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)));
  const p=doc.meshes[0].primitives[0],g=new THREE.BufferGeometry();
  function attr(i){
   const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],k={SCALAR:1,VEC2:2,VEC3:3}[a.type];
   const Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
   if(!Type||!k||v.byteStride||a.sparse)throw Error('Unsupported basket layout');
   return new THREE.BufferAttribute(new Type(buffer,28+n+(v.byteOffset||0)+(a.byteOffset||0),a.count*k),k);
  }
  for(const [key,name] of Object.entries({POSITION:'position',NORMAL:'normal',COLOR_0:'color',TEXCOORD_0:'uv'}))
    g.setAttribute(name,attr(p.attributes[key]));
  g.setIndex(attr(p.indices));g.computeBoundingSphere();return g;
 }
 function basket(parent,old){
  fetch('basket.glb').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(data=>{
   const mesh=new THREE.Mesh(geometry(data),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.64}));
   mesh.castShadow=mesh.receiveShadow=true;
   const lod=new THREE.LOD(),far=new THREE.Group();
   lod.position.copy(old[0].position);
   for(const o of old){o.position.sub(lod.position);far.add(o)}
   lod.addLevel(mesh,0);lod.addLevel(far,9,.14);parent.add(lod);
  }).catch(e=>console.warn('VİRA basket fallback',e));
 }
 const vert=`
 attribute vec3 speed;
 attribute float born;
 uniform float time;
 varying float opacity;
 void main(){
  float age=max(time-born,0.);
  vec3 v=position+speed*age;
  v.y-=4.905*age*age;
  vec4 eye=modelViewMatrix*vec4(v,1.);
  opacity=(1.-smoothstep(.12,.36,age))*smoothstep(-.02,.025,v.y-position.y);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(8./max(.5,-eye.z),1.,4.);
 }`;
 const frag=`
 varying float opacity;
 void main(){
  vec2 uv=2.*gl_PointCoord-1.;
  float mask=1.-smoothstep(.18,1.,dot(uv,uv));
  gl_FragColor=vec4(.55,.72,.85,.52*opacity*mask);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;
 function spray(scene,wheel,count){
  const geo=new THREE.BufferGeometry(),origin=new THREE.Vector3();
  const buf=(k,size)=>{const a=new THREE.BufferAttribute(new Float32Array(count*size),size).setUsage(THREE.DynamicDrawUsage);geo.setAttribute(k,a);return a};
  const pos=buf('position',3),speed=buf('speed',3),born=buf('born',1);born.array.fill(-100);
  const time={value:0},obj=new THREE.Points(geo,new THREE.ShaderMaterial({uniforms:{time},vertexShader:vert,fragmentShader:frag,transparent:true,depthWrite:false}));
  obj.frustumCulled=false;obj.visible=false;scene.add(obj);
  let cursor=0,carry=0,last=-100;
  return function(t,dt,rain,v,angle){
   time.value=t;
   if(rain&&v>1.6&&dt>0){
    wheel.getWorldPosition(origin);
    carry+=Math.min(dt,.06)*Math.min(165,v*13);
    const s=Math.sin(angle),c=Math.cos(angle);
    while(carry>=1){
     carry--;cursor=(cursor+1)%count;
     const side=(Math.random()-.5)*1.65,back=Math.random()*.8;
     pos.setXYZ(cursor,origin.x-.11*s,origin.y-.326,origin.z+.11*c);
     speed.setXYZ(cursor,c*side-s*back,(.5+Math.random()*1.55)*Math.min(1,v*.14),s*side+c*back);
     born.setX(cursor,t);last=t;
    }
    if(last===t)pos.needsUpdate=speed.needsUpdate=born.needsUpdate=true;
   }
   obj.visible=t-last<.37;
  };
 }
 return {basket,spray,geometry};
})();
