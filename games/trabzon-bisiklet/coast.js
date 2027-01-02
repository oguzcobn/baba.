// Vira — Trabzon. Basket segmentation with 3D item physics + surface-aware tire spray.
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

 /* Split basket.glb into the wicker shell and individual centered product meshes (oranges + bread loaves) */
 function subGeo(src,tris,ox,oy,oz){
  const pos=src.attributes.position,nrm=src.attributes.normal,col=src.attributes.color,uv=src.attributes.uv;
  const idx=src.index.array,map=new Map(),verts=[],outIdx=[];
  for(let k=0;k<tris.length;k++){
   const t=tris[k]*3;
   for(let j=0;j<3;j++){
    const v=idx[t+j];
    let nv=map.get(v);
    if(nv===undefined){nv=verts.length;map.set(v,nv);verts.push(v)}
    outIdx.push(nv);
   }
  }
  const n=verts.length,P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3),U=uv?new Float32Array(n*2):null;
  for(let i=0;i<n;i++){
   const v=verts[i];
   P[i*3]=pos.getX(v)-ox;P[i*3+1]=pos.getY(v)-oy;P[i*3+2]=pos.getZ(v)-oz;
   if(nrm){N[i*3]=nrm.getX(v);N[i*3+1]=nrm.getY(v);N[i*3+2]=nrm.getZ(v)}
   if(col){C[i*3]=col.getX(v);C[i*3+1]=col.getY(v);C[i*3+2]=col.getZ(v)}
   if(uv){U[i*2]=uv.getX(v);U[i*2+1]=uv.getY(v)}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(P,3));
  if(nrm)g.setAttribute('normal',new THREE.BufferAttribute(N,3));
  if(col)g.setAttribute('color',new THREE.BufferAttribute(C,3));
  if(uv)g.setAttribute('uv',new THREE.BufferAttribute(U,2));
  g.setIndex(n>65535?new THREE.Uint32BufferAttribute(outIdx,1):new THREE.Uint16BufferAttribute(outIdx,1));
  g.computeBoundingSphere();
  return g;
 }

 function segmentBasket(geo){
  const pos=geo.attributes.position,col=geo.attributes.color,idx=geo.index.array;
  const vCount=pos.count,triCount=idx.length/3;
  const par=new Int32Array(vCount);
  for(let i=0;i<vCount;i++)par[i]=i;
  const find=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x]}return x};
  const unite=(a,b)=>{a=find(a);b=find(b);if(a!==b)par[b]=a};
  for(let t=0;t<triCount;t++){
   const a=idx[t*3],b=idx[t*3+1],c=idx[t*3+2];
   unite(a,b);unite(b,c);
  }
  const comps=new Map();
  for(let t=0;t<triCount;t++){
   const r=find(idx[t*3]);
   let c=comps.get(r);
   if(!c){c={tris:[],minX:1e9,maxX:-1e9,minY:1e9,maxY:-1e9,minZ:1e9,maxZ:-1e9,r:0,g:0,b:0,n:0};comps.set(r,c)}
   c.tris.push(t);
  }
  for(let v=0;v<vCount;v++){
   const c=comps.get(find(v));
   if(!c)continue;
   const x=pos.getX(v),y=pos.getY(v),z=pos.getZ(v);
   if(x<c.minX)c.minX=x;if(x>c.maxX)c.maxX=x;
   if(y<c.minY)c.minY=y;if(y>c.maxY)c.maxY=y;
   if(z<c.minZ)c.minZ=z;if(z>c.maxZ)c.maxZ=z;
   if(col){c.r+=col.getX(v);c.g+=col.getY(v);c.b+=col.getZ(v)}
   c.n++;
  }
  const bodies=[],details=[],shellTris=[];
  for(const c of comps.values()){
   c.cx=(c.minX+c.maxX)*.5;c.cy=(c.minY+c.maxY)*.5;c.cz=(c.minZ+c.maxZ)*.5;
   const dy=c.maxY-c.minY;
   if(c.maxY>.135&&c.minY>.035&&dy>.05){
    c.allTris=c.tris.slice();
    bodies.push(c);
   }else if(c.minY>.115){
    details.push(c);
   }else{
    for(let i=0;i<c.tris.length;i++)shellTris.push(c.tris[i]);
   }
  }
  if(!bodies.length)return null;
  for(const d of details){
   let best=null,bestD=1e9;
   for(const b of bodies){
    const dx=d.cx-b.cx,dy=d.cy-b.cy,dz=d.cz-b.cz,dd=dx*dx+dy*dy+dz*dz;
    if(dd<bestD){bestD=dd;best=b}
   }
   if(best&&bestD<.018){
    for(let i=0;i<d.tris.length;i++)best.allTris.push(d.tris[i]);
   }else{
    for(let i=0;i<d.tris.length;i++)shellTris.push(d.tris[i]);
   }
  }
  const shellGeo=subGeo(geo,shellTris,0,0,0);
  const items=bodies.map((b,i)=>{
   const rX=(b.maxX-b.minX)*.5,rY=(b.maxY-b.minY)*.5,rZ=(b.maxZ-b.minZ)*.5;
   const ar=b.n?b.r/b.n:0,ag=b.n?b.g/b.n:0;
   const isOrange=(b.maxX-b.minX)<.105&&ar>.65&&ag<.40;
   return {
    geo:subGeo(geo,b.allTris,b.cx,b.cy,b.cz),
    cx:b.cx,cy:b.cy,cz:b.cz,rX,rY,rZ,rC:isOrange?Math.max(rX,rZ)*.92:(rX+rZ)*.45,
    isOrange,mass:isOrange?.24:.44,rest:isOrange?.38:.24,ph:i*1.73+.6,
    ox:0,oy:0,oz:0,vx:0,vy:0,vz:0,rx:0,ry:0,rz:0,wx:0,wy:0,wz:0
   };
  });
  return {shellGeo,items};
 }

 const BASK={
  lod:null,rig:null,items:[],farItems:[],
  init:0,pW:new THREE.Vector3(),vW:new THREE.Vector3(),aW:new THREE.Vector3(),
  tV:new THREE.Vector3(),tA:new THREE.Vector3(),tG:new THREE.Vector3(),qW:new THREE.Quaternion(),qI:new THREE.Quaternion(),
  prevBar:0,prevH:0,rigY:0,rigVy:0,rigRx:0,rigVrx:0,rigRz:0,rigVrz:0,tm:0
 };

 function basket(parent,old){
  fetch('basket.glb').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(data=>{
   const fullGeo=geometry(data),mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.64});
   const lod=new THREE.LOD(),far=new THREE.Group();
   lod.position.copy(old[0].position);
   for(const o of old){o.position.sub(lod.position);far.add(o)}
   BASK.farItems=old.slice(1).map((o,i)=>({o,x:o.position.x,y:o.position.y,z:o.position.z,ph:i*2.1+.4}));
   const seg=segmentBasket(fullGeo);
   if(seg){
    const rig=new THREE.Group();
    const shell=new THREE.Mesh(seg.shellGeo,mat);
    shell.castShadow=shell.receiveShadow=true;
    rig.add(shell);
    for(const it of seg.items){
     const m=new THREE.Mesh(it.geo,mat);
     m.castShadow=m.receiveShadow=true;
     m.position.set(it.cx,it.cy,it.cz);
     rig.add(m);
     it.mesh=m;
    }
    lod.addLevel(rig,0);lod.addLevel(far,9,.14);parent.add(lod);
    BASK.lod=lod;BASK.rig=rig;BASK.items=seg.items;BASK.init=0;
    fullGeo.dispose();
   }else{
    const mesh=new THREE.Mesh(fullGeo,mat);
    mesh.castShadow=mesh.receiveShadow=true;
    lod.addLevel(mesh,0);lod.addLevel(far,9,.14);parent.add(lod);
   }
  }).catch(e=>console.warn('Vira basket fallback',e));
 }

 function basketTick(dt,S,bike,bar){
  const rig=BASK.rig,lod=BASK.lod;
  if(!rig||!lod||dt<=0)return;
  dt=Math.min(dt,.045);BASK.tm+=dt;
  if(bike)bike.updateMatrixWorld(true);
  const curW=BASK.tV;
  lod.getWorldPosition(curW);
  lod.getWorldQuaternion(BASK.qW);
  const barY=bar?bar.rotation.y:0,head=S?S.h||0:0;
  if(!BASK.init||curW.distanceToSquared(BASK.pW)>9){
   BASK.pW.copy(curW);BASK.vW.set(0,0,0);BASK.aW.set(0,0,0);
   BASK.prevBar=barY;BASK.prevH=head;BASK.init=1;
   BASK.rigY=BASK.rigVy=BASK.rigRx=BASK.rigVrx=BASK.rigRz=BASK.rigVrz=0;
   for(const it of BASK.items){it.ox=it.oy=it.oz=it.vx=it.vy=it.vz=it.rx=it.ry=it.rz=it.wx=it.wy=it.wz=0;it.mesh.position.set(it.cx,it.cy,it.cz);it.mesh.rotation.set(0,0,0)}
   rig.position.set(0,0,0);rig.rotation.set(0,0,0);
   return;
  }
  const invDt=1/dt;
  const vx=(curW.x-BASK.pW.x)*invDt,vy=(curW.y-BASK.pW.y)*invDt,vz=(curW.z-BASK.pW.z)*invDt;
  let ax=(vx-BASK.vW.x)*invDt,ay=(vy-BASK.vW.y)*invDt,az=(vz-BASK.vW.z)*invDt;
  BASK.pW.copy(curW);BASK.vW.set(vx,vy,vz);
  const aLen=Math.hypot(ax,ay,az);
  if(aLen>26){const k=26/aLen;ax*=k;ay*=k;az*=k}
  const smA=1-Math.exp(-dt*18);
  BASK.aW.x+=(ax-BASK.aW.x)*smA;BASK.aW.y+=(ay-BASK.aW.y)*smA;BASK.aW.z+=(az-BASK.aW.z)*smA;

  /* Steering & turning whip + surface micro-bump impulse */
  let dH=head-BASK.prevH;dH=Math.atan2(Math.sin(dH),Math.cos(dH));BASK.prevH=head;
  const dBar=(barY-BASK.prevBar)*invDt;BASK.prevBar=barY;
  const spd=S?Math.abs(S.v||0):0;
  const steerKick=Math.max(-14,Math.min(14,dBar*1.9+(dH*invDt)*Math.min(spd,14)*.45));
  const bumpImp=S&&S.bumpImp?S.bumpImp:0;
  const pedBob=S&&S.gas&&spd>.4?Math.sin((S.ped||0)*2)*Math.min(1,spd*.22)*.95:0;

  /* Transform inertial acceleration (-aW) and gravity (0,-9.81,0) into basket local space */
  BASK.qI.copy(BASK.qW).invert();
  const aL=BASK.tA.set(-BASK.aW.x,-BASK.aW.y,-BASK.aW.z).applyQuaternion(BASK.qI);
  const gL=BASK.tG.set(0,-9.81,0).applyQuaternion(BASK.qI);
  aL.x+=steerKick;
  aL.y+=pedBob+bumpImp;

  /* Compliant handlebar strap flex for the basket itself */
  BASK.rigVy+=(aL.y*.018-BASK.rigY*160-BASK.rigVy*15)*dt;
  BASK.rigY=Math.max(-.018,Math.min(.018,BASK.rigY+BASK.rigVy*dt));
  BASK.rigVrx+=(aL.z*.26-BASK.rigRx*120-BASK.rigVrx*12)*dt;
  BASK.rigRx=Math.max(-.11,Math.min(.11,BASK.rigRx+BASK.rigVrx*dt));
  BASK.rigVrz+=(-aL.x*.22-BASK.rigRz*115-BASK.rigVrz*12)*dt;
  BASK.rigRz=Math.max(-.11,Math.min(.11,BASK.rigRz+BASK.rigVrz*dt));
  rig.position.set(0,BASK.rigY,0);
  rig.rotation.set(BASK.rigRx,0,BASK.rigRz);

  /* 2 substeps for crisp collisions, rolling, and wicker containment */
  const items=BASK.items,n=items.length,sub=2,h=dt/sub;
  const roughBoost=S&&(S.zemin==='camur'?1.45:S.zemin==='toprak'?1.25:S.zemin==='cimen'?1.15:S.zemin==='tas'?1.10:1)||1;
  for(let s=0;s<sub;s++){
   for(let i=0;i<n;i++){
    const it=items[i];
    const jitter=bumpImp>.25?Math.sin(BASK.tm*23+it.ph)*bumpImp*.28:0;
    const cradle=it.isOrange?7.5:15;
    const fx=aL.x*1.12+gL.x*.92-it.ox*cradle+jitter*.35;
    const fy=aL.y*1.08+gL.y+Math.abs(jitter)*roughBoost;
    const fz=aL.z*1.12+gL.z*.92-it.oz*cradle-jitter*.3;

    it.vx+=fx*h;it.vy+=fy*h;it.vz+=fz*h;
    const damp=Math.exp(-h*1.1);
    it.vx*=damp;it.vy*=damp;it.vz*=damp;
    it.ox+=it.vx*h;it.oy+=it.vy*h;it.oz+=it.vz*h;

    /* Floor bounce & friction */
    if(it.oy<0){
     it.oy=0;
     if(it.vy<-.16){
      const imp=-it.vy;
      it.vy=imp*it.rest;
      it.wx+=(Math.sin(BASK.tm*19+it.ph))*imp*5.5;
      it.wz+=(Math.cos(BASK.tm*17+it.ph))*imp*5.5;
     }else{
      it.vy=0;
     }
     const fD=Math.exp(-h*(it.isOrange?3.2:7.8));
     it.vx*=fD;it.vz*=fD;
    }
    if(it.oy>.135){it.oy=.135;if(it.vy>0)it.vy*=-.25}

    /* Tapered elliptical wicker interior wall containment */
    const px=it.cx+it.ox,py=it.cy+it.oy,pz=it.cz+it.oz;
    const rxW=.150+py*.135,rzW=.106+py*.095;
    const axW=Math.max(.022,rxW-it.rX*.84),azW=Math.max(.018,rzW-it.rZ*.84);
    const nx=px/axW,nz=pz/azW,e2=nx*nx+nz*nz;
    if(e2>1){
     const inv=1/Math.sqrt(e2);
     const clX=px*inv,clZ=pz*inv;
     it.ox=clX-it.cx;it.oz=clZ-it.cz;
     let gnx=nx/axW,gnz=nz/azW;
     const gl=Math.hypot(gnx,gnz)||1;gnx/=gl;gnz/=gl;
     const vn=it.vx*gnx+it.vz*gnz;
     if(vn>0){
      const imp=(1+.38)*vn;
      it.vx-=imp*gnx;it.vz-=imp*gnz;
      it.wy+=(it.vx*gnz-it.vz*gnx)*6;
      if(it.isOrange){it.wx-=gnz*vn*10;it.wz+=gnx*vn*10}
     }
    }
   }

   /* Pairwise soft item-to-item collisions */
   for(let i=0;i<n;i++){
    const A=items[i];
    for(let j=i+1;j<n;j++){
     const B=items[j];
     const dx=(B.cx+B.ox)-(A.cx+A.ox),dy=(B.cy+B.oy)-(A.cy+A.oy),dz=(B.cz+B.oz)-(A.cz+A.oz);
     const minD=(A.rC+B.rC)*.88;
     const d2=dx*dx+dy*dy+dz*dz;
     if(d2<minD*minD&&d2>1e-8){
      const d=Math.sqrt(d2),ov=minD-d,nx=dx/d,ny=dy/d,nz=dz/d;
      const totM=A.mass+B.mass,wA=B.mass/totM,wB=A.mass/totM;
      A.ox-=nx*ov*wA;A.oy=Math.max(0,A.oy-ny*ov*wA);A.oz-=nz*ov*wA;
      B.ox+=nx*ov*wB;B.oy=Math.max(0,B.oy+ny*ov*wB);B.oz+=nz*ov*wB;
      const rvn=(B.vx-A.vx)*nx+(B.vy-A.vy)*ny+(B.vz-A.vz)*nz;
      if(rvn<0){
       const jImp=-(1+.34)*rvn;
       A.vx-=jImp*nx*wA;A.vy-=jImp*ny*wA;A.vz-=jImp*nz*wA;
       B.vx+=jImp*nx*wB;B.vy+=jImp*ny*wB;B.vz+=jImp*nz*wB;
       A.wy+=jImp*4;B.wy-=jImp*4;
      }
     }
    }
   }

   /* Rotational response: oranges truly roll; bread loaves rock and pitch */
   for(let i=0;i<n;i++){
    const it=items[i];
    if(it.isOrange){
     const invR=1/Math.max(.032,it.rX);
     if(it.oy<.014){
      const twx=it.vz*invR,twz=-it.vx*invR;
      const blend=1-Math.exp(-h*14);
      it.wx+=(twx-it.wx)*blend;
      it.wz+=(twz-it.wz)*blend;
     }
     const aD=Math.exp(-h*2.4);
     it.wx*=aD;it.wy*=Math.exp(-h*4.2);it.wz*=aD;
     it.rx+=it.wx*h;it.ry+=it.wy*h;it.rz+=it.wz*h;
    }else{
     it.wx+=(aL.z*2.9+gL.z*1.1-it.rx*46-it.wx*7.5)*h;
     it.wz+=(-aL.x*2.9-gL.x*1.1-it.rz*46-it.wz*7.5)*h;
     it.wy+=(steerKick*.45-it.ry*28-it.wy*6.5)*h;
     it.rx=Math.max(-.28,Math.min(.28,it.rx+it.wx*h));
     it.ry=Math.max(-.22,Math.min(.22,it.ry+it.wy*h));
     it.rz=Math.max(-.28,Math.min(.28,it.rz+it.wz*h));
    }
   }
  }

  for(let i=0;i<n;i++){
   const it=items[i];
   it.mesh.position.set(it.cx+it.ox,it.cy+it.oy,it.cz+it.oz);
   it.mesh.rotation.set(it.rx,it.ry,it.rz);
  }
  for(let i=0;i<BASK.farItems.length;i++){
   const f=BASK.farItems[i];
   f.o.position.set(f.x+BASK.rigRz*.12,f.y+BASK.rigY*1.4+Math.abs(Math.sin(BASK.tm*14+f.ph))*Math.min(.02,bumpImp*.002),f.z-BASK.rigRx*.12);
   f.o.rotation.set(BASK.rigRx*1.4,0,BASK.rigRz*1.4);
  }
 }

 const vert=`
 attribute vec3 speed;
 attribute vec3 col;
 attribute float born;
 attribute float sz;
 uniform float time;
 varying float opacity;
 varying vec3 vCol;
 void main(){
  float age=max(time-born,0.);
  vec3 v=position+speed*age;
  v.y-=4.905*age*age;
  vec4 eye=modelViewMatrix*vec4(v,1.);
  opacity=(1.-smoothstep(.12,.40,age))*smoothstep(-.02,.025,v.y-position.y);
  vCol=col;
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp((8.5*sz)/max(.5,-eye.z),1.,7.5);
 }`;
 const frag=`
 varying float opacity;
 varying vec3 vCol;
 void main(){
  vec2 uv=2.*gl_PointCoord-1.;
  float mask=1.-smoothstep(.18,1.,dot(uv,uv));
  gl_FragColor=vec4(vCol,.68*opacity*mask);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;
 function spray(scene,wheel,count){
  const geo=new THREE.BufferGeometry(),origin=new THREE.Vector3();
  const buf=(k,size)=>{const a=new THREE.BufferAttribute(new Float32Array(count*size),size).setUsage(THREE.DynamicDrawUsage);geo.setAttribute(k,a);return a};
  const pos=buf('position',3),speed=buf('speed',3),col=buf('col',3),born=buf('born',1),sz=buf('sz',1);born.array.fill(-100);sz.array.fill(1);
  const time={value:0},obj=new THREE.Points(geo,new THREE.ShaderMaterial({uniforms:{time},vertexShader:vert,fragmentShader:frag,transparent:true,depthWrite:false}));
  obj.frustumCulled=false;obj.visible=false;scene.add(obj);
  let cursor=0,carry=0,last=-100;
  return function(t,dt,active,v,angle,surf,wet){
   time.value=t;
   const off=surf==='camur'||surf==='toprak'||surf==='cimen';
   const w=wet??(active?1:0);
   const on=active&&(off||w>.22)&&v>1.35&&dt>0;
   if(on){
    wheel.getWorldPosition(origin);
    const rate=surf==='camur'?18:surf==='toprak'?12:surf==='cimen'?11:13*w;
    carry+=Math.min(dt,.06)*Math.min(180,v*rate);
    const s=Math.sin(angle),c=Math.cos(angle);
    while(carry>=1){
     carry--;cursor=(cursor+1)%count;
     const side=(Math.random()-.5)*(surf==='camur'?2.0:1.65),back=Math.random()*(surf==='camur'?1.1:.8);
     const rnd=Math.random();
     pos.setXYZ(cursor,origin.x-.11*s,origin.y-.326,origin.z+.11*c);
     const lift=(surf==='camur'?.7+rnd*1.85:surf==='cimen'?.55+rnd*1.4:.5+rnd*1.55)*Math.min(1,v*.14);
     speed.setXYZ(cursor,c*side-s*back,lift,s*side+c*back);
     if(surf==='camur'){col.setXYZ(cursor,.17+rnd*.06,.11+rnd*.04,.06+rnd*.025);sz.setX(cursor,1.55+rnd*.95)}
     else if(surf==='toprak'){col.setXYZ(cursor,.46+rnd*.10,.36+rnd*.08,.22+rnd*.06);sz.setX(cursor,1.1+rnd*.75)}
     else if(surf==='cimen'){const dw=1-w*.25;col.setXYZ(cursor,(.22+rnd*.12)*dw,(.46+rnd*.14)*dw,(.15+rnd*.07)*dw);sz.setX(cursor,1.05+rnd*.7)}
     else{col.setXYZ(cursor,.55,.72,.85);sz.setX(cursor,.95+rnd*.4)}
     born.setX(cursor,t);last=t;
    }
    if(last===t)pos.needsUpdate=speed.needsUpdate=col.needsUpdate=born.needsUpdate=sz.needsUpdate=true;
   }
   obj.visible=t-last<.42;
  };
 }
 return {basket,basketTick,spray,geometry};
})();
