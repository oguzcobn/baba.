const touring=!document.getElementById("desk")
const T=THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.2,2500)
const renderer=new T.WebGLRenderer({antialias:true})
$('arena').append(renderer.domElement)
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
scene.background=new T.Color(0x88b4d4)
scene.fog=new T.FogExp2(0xabc7dc,.0016)
scene.add(new T.HemisphereLight(0xfffaff,0x8595ac,.78))
const sun=new T.DirectionalLight(0xffedcf,.48)
sun.position.set(-30,60,40);scene.add(sun)
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,12,9)
function mesh(geo,color,x,y,z,w,h,d,parent=scene){
 const o=new T.Mesh(geo,new T.MeshLambertMaterial({color}))
 o.scale.set(w,h,d);o.position.set(x,y,z);parent.add(o);return o
}
function surface(w,h,paint){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 paint(canvas.getContext('2d'))
 const map=new T.CanvasTexture(canvas);map.anisotropy=8;return map
}
const pitch=mesh(new T.PlaneGeometry(119,80),0xffffff,0,0,0,1,1,1)
pitch.rotation.x=-Math.PI/2
pitch.material.map=surface(2380,1600,c=>{
 c.fillStyle='#287047';c.fillRect(0,0,2380,1600)
 c.translate(1190,800);c.scale(20,20)
 for(let i=0;i<18;i++){c.fillStyle=i%2?'#398c4b':'#429752';c.fillRect(i*105/18-52.5,-34,105/18+.02,68)}
 for(let i=0;i<130000;i++){c.fillStyle=Math.random()<.5?'#fff1':'#0001';c.fillRect(Math.random()*105-52.5,Math.random()*68-34,.08,.06)}
 c.lineWidth=.16;c.strokeStyle=c.fillStyle='#fff'
 c.strokeRect(-52.5,-34,105,68);c.fillRect(-.08,-34,.16,68)
 function arc(x,y,r,a=0,b=6.29){c.beginPath();c.arc(x,y,r,a,b);c.stroke()}
 arc(0,0,9.15);arc(0,0,.17)
 for(let i=0;i<2;i++){c.rotate(Math.PI);c.strokeRect(-52.5,-20.16,16.5,40.32);c.strokeRect(-52.5,-9.16,5.5,18.32);arc(-41.5,0,.15);arc(-41.5,0,9.15,-.92,.92);arc(-52.5,-34,1,0,1.57);arc(-52.5,34,1,-1.57,0)}
})
const blocks=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),12000),obj=new T.Object3D()
let count=0
function block(x,y,z,w,h,d,color,angle=0){
 obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.y=angle;obj.updateMatrix()
 blocks.setMatrixAt(count,obj.matrix);blocks.setColorAt(count++,new T.Color(color))
}
for(const k of [-1,1]){
 for(const z of [-3.66,3.66]){
 block(k*52.5,1.22,z,.16,2.44,.16,'white')
 for(let j=0;j<10;j++)block(k*(52.5+j*.22),1.2,z,.03,2.4,.03,'white')
 }
 block(k*52.5,2.44,0,.16,.16,7.5,'white')
 for(let j=-18;j<=18;j++){block(k*54.5,1.2,j*.2,.03,2.4,.03,'white');block(k*53.5,2.4,j*.2,2,.03,.03,'white')}
 for(let j=0;j<=12;j++)block(k*54.5,j*.2,0,.03,.03,7.3,'white')
 for(const z of [-34,34]){block(k*52.5,.85,z,.07,1.7,.07,'white');block(k*52.5+.24,1.53,z,.5,.3,.08,'#ffce20')}
}
// Continuous rounded bowl, with a separate hospitality band between tiers.
const fans=surface(2048,512,c=>{
 c.fillStyle='#231428';c.fillRect(0,0,2048,512)
 for(let y=23;y>=0;y--)for(let x=0;x<156;x++){
  const a=x*13+Math.random()*4,b=y*21+Math.random()*6
  if(touring){
   c.fillStyle=x%39<3?'#aab1b9':y<3||y>20?'#7d2043':'#167abb'
   c.fillRect(x*13,y*21,12,19)
   c.fillStyle='#ffffff44';c.fillRect(x*13,y*21,12,3);continue
  }
  if(x%39<3){c.fillStyle='#848791';c.fillRect(a,b,14,17);continue}
  c.fillStyle=['#751234','#932348','#182539','#64b0e2','#461426','#acd6ed'][Math.floor(Math.random()*6)]
  c.beginPath();c.ellipse(a+6,b+9,6,10,0,0,Math.PI*2);c.fill()
  c.fillStyle=Math.random()<.55?'#241d20':'#c99474'
  c.beginPath();c.arc(a+6,b,3.6,0,Math.PI*2);c.fill()
 }
})
const ribbon=surface(2048,64,c=>{
 c.fillStyle='#70102c';c.fillRect(0,0,2048,64);c.font='bold 45px Arial'
 for(let i=0;i<4;i++){c.fillStyle='#fff';c.fillText('TRABZONSPOR',512*i+8,48);c.fillStyle='#88d4ff';c.fillText('1967',512*i+390,48)}
})
// Space the ribs along the perimeter rather than clustering them at the corners.
function rim(i,r,h){
 const angle=i*Math.PI/64
 const x=Math.cos(angle),z=Math.sin(angle)
 const a=59+r,b=40+r
 const exponent=r>35?4:8
 const scale=(Math.abs(x/a)**exponent+Math.abs(z/b)**exponent)**(-1/exponent)
 return new T.Vector3(x*scale,h,z*scale)
}
function ring(r,h,R,H,map,color=0xffffff){
 const geo=new T.BufferGeometry(),pts=[],uv=[],indices=[]
 let distance=0
 for(let i=0;i<=128;i++){
  const a=rim(i,r,h),b=rim(i,R,H)
  if(i)distance+=a.distanceTo(rim(i-1,r,h))
  pts.push(...a.toArray(),...b.toArray())
  const u=distance/(map===fans?82:42)
  uv.push(u,0,u,1)
  const j=i*2
  if(i)indices.push(j-2,j-1,j,j,j-1,j+1)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices)
 if(map)map.wrapS=T.RepeatWrapping
 scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({color,map:map||null,side:T.DoubleSide})))
}
ring(-2,0,-2,1.15,ribbon)
ring(0,0,0,2,null,0x243143)
ring(0,2,17,12,fans)
ring(17,12,17,16,null,0x152536)
ring(17,12,17,13,ribbon)
ring(17,16,38,30,fans,0xccccee)
ring(38,30,39,35,null,0x344152)
function beam(a,b,w,color){
 const vec=b.clone().sub(a)
 obj.position.copy(a).lerp(b,.5);obj.scale.set(w,w,vec.length())
 obj.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),vec.normalize())
 obj.updateMatrix();blocks.setMatrixAt(count,obj.matrix);blocks.setColorAt(count++,new T.Color(color))
}
const facets=[],tones=[]
function face(a,b,c,tint){
 for(const v of [a,b,c]){
  facets.push(v.x,v.y,v.z)
  tones.push(...new T.Color(tint).toArray())
 }
}
// Folded membrane and exposed lower V braces.
for(let i=0;i<128;i+=4){
 const a=rim(i,47,29),b=rim(i+4,47,29)
 const top=rim(i+2,40,40),tip=rim(i+2,53,23)
 const inside=rim(i,1,32),next=rim(i+4,1,32)
 const foot=rim(i+2,42,4),base=rim(i,43,14),end=rim(i+4,43,14)
 face(inside,top,a,0xf6f8fd);face(inside,next,top,0xf8faff);face(next,b,top,0xf4f7fb)
 face(a,top,tip,0xf9fbff);face(tip,top,b,0xe3ebf4)
 face(a,tip,base,0xc5cfd8);face(base,tip,end,0xb4c1cd);face(end,tip,b,0xe3edf5)
 for(const [u,v] of [[tip,a],[tip,b],[tip,top],[top,a],[top,b],[base,tip],[end,tip]])beam(u,v,.18,0x777e87)
 beam(foot,base,.98,0xe9e9ed);beam(foot,end,.98,0xe9e9ed)
 beam(foot,tip,.45,0x969fa9)
 beam(a,inside,.46,0xe5e8e9)
 beam(inside,next,.54,0xf6f9ff)
 const mid=rim(i+2,3,29)
 beam(inside,mid,.31,0xc6cdd4);beam(mid,next,.31,0xc6cdd4)
 beam(mid,top,.31,0xc6cdd4)
 for(let k=0;k<12;k++){
  const point=inside.clone().lerp(next,(k+.5)/12)
  beam(point.clone().setY(30.6),point.clone().setY(31.4),.52,0xffffff)
 }
}
const shell=new T.BufferGeometry()
shell.setAttribute('position',new T.Float32BufferAttribute(facets,3))
shell.setAttribute('color',new T.Float32BufferAttribute(tones,3));shell.computeVertexNormals()
scene.add(new T.Mesh(shell,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})))
ring(39,0,39,30,null,0x25303c)
ring(39,5,39,6,null,0x718194)
ring(39,11,39,12,null,0x798591)
for(let i=0;i<128;i++){
 const n=Math.ceil(rim(i,17,13).distanceTo(rim(i+1,17,13))/3)
 for(let k=0;k<n;k++){
  const p=rim(i,17,13).lerp(rim(i+1,17,13),k/n)
  beam(p,p.clone().setY(16),.14,0xa3b9cc)
 }
 const col=rim(i,40,0)
 beam(col,col.clone().setY(14),.6,0xbfc6cc)
}
// A blue lower tier with seat lettering across the east stand.
const seats=surface(3072,576,c=>{
 c.fillStyle='#1175ad';c.fillRect(0,0,3072,576)
 c.fillStyle='white';c.textAlign='center';c.font='900 310px Arial'
 c.fillText('TRABZONSPOR',1536,421,2780)
 for(let y=0;y<30;y++)for(let x=0;x<192;x++){
  const u=x*16,v=y*19.2
  if(x%32<2){c.fillStyle='#bfc0ba';c.fillRect(u,v,16,18);continue}
  c.fillStyle='#08182f99';c.fillRect(u,v,16,4);c.fillRect(u,v,2,20)
  if(Math.random()<(touring ? 0 : .7)){
   c.fillStyle=['#202536','#84203b','#3497d0','#2d4669'][Math.floor(Math.random()*4)]
   c.fillRect(u+2,v+5,12,14);c.fillStyle='#422f26';c.fillRect(u+5,v+1,6,6)
  }
 }
})
const east=mesh(new T.PlaneGeometry(94,19.8),0xffffff,0,7.16,-48.5,1,1,1)
east.rotation.x=-Math.atan(1.7);east.material.map=seats
for(const k of [-1,1]){
 const board=mesh(new T.PlaneGeometry(16,7),0xffffff,74*k,26,0,1,1,1)
 board.rotation.y=-k*Math.PI/2
 board.material.map=surface(768,336,c=>{
  c.fillStyle='#0c1934';c.fillRect(0,0,768,336);c.textAlign='center'
  c.fillStyle='#92dfff';c.font='bold 52px Arial';c.fillText('TRABZONSPOR',384,90)
  c.fillStyle='white';c.font='bold 118px Arial';c.fillText('1967',384,239)
 })
 const dugout=mesh(cube,0x63132e,k*15,1,36.4,13,2,2)
 block(k*15,2.1,36.4,13,.12,2.3,0xcdd6dd)
 for(let j=0;j<13;j++)block(k*15-6+j,1,35.3,.8,1.1,.5,0x30578a)
}
if(touring){
 const footprint=mesh(new T.PlaneGeometry(248,204),0xffffff,0,-.07,0,1,1,1)
 footprint.rotation.x=-Math.PI/2
 footprint.material=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:surface(512,512,c=>{
  c.filter='blur(9px)';c.fillStyle='#0c1422b0'
  c.beginPath();c.roundRect(22,20,453,450,113);c.fill()
 })})
 mesh(cube,0x20628c,0,-5,0,3000,1,3000)
 mesh(cube,0x8e9297,0,-2,34,328,3,310)
 mesh(cube,0xaca9a2,0,-.6,0,253,1,214)
 for(let i=-30;i<=30;i++){
  block(i*5,-.4,123,3,.05,.3,0xffffff)
  for(const k of [-1,1])block(k*139,-.4,i*3,.24,.05,2.8,0xffffff)
 }
 const hills=new T.PlaneGeometry(2100,800,180,64)
 hills.rotateX(-Math.PI/2)
 const vertices=hills.attributes.position
 for(let i=0;i<vertices.count;i++){
  const x=vertices.getX(i),z=vertices.getZ(i)+400
  const profile=90+31*Math.sin(x*.012)+17*Math.cos(x*.026+z*.014)+9*Math.cos(x*.058-z*.04)
  vertices.setY(i,(profile+Math.random()*6)*Math.min(1,z/335)-5)
 }
 hills.computeVertexNormals()
 const ridge=new T.Mesh(hills,new T.MeshLambertMaterial({color:0x365743}))
 ridge.position.z=660;scene.add(ridge)
 mesh(cube,0x496355,0,-6,476,2000,7,600)
 for(let i=0;i<450;i++){
  const h=6+Math.random()*28
  const bx=Math.random()*1300-650,bz=200+Math.random()*160
  block(bx,h/2-3,bz,12,h,14,i%3?0xbcb5a9:0xa1918a)
  block(bx,h-3,bz,13,.7,15,0x864c40)
  for(let level=1;level<h/4;level++)block(bx,level*4-4,bz-7.1,10,1.3,.1,0x516374)
 }
}
blocks.count=count;scene.add(blocks)
const V=(x,y,z)=>new T.Vector3(x,y,z)
const limbGeometry=new T.CylinderGeometry(.78,1,1,7)
function athlete(i){
 const group=new T.Group();scene.add(group)
 const keeper=i%11===0
 const body=mesh(sphere,0xffffff,0,1.22,0,.27,.38,.17,group)
 const shorts=mesh(sphere,0x162136,0,.92,0,.236,.2,.17,group)
 const skin=[0xd7a47d,0x77472e,0xb77752][i%3]
 mesh(sphere,skin,0,1.68,0,.117,.157,.128,group)
 mesh(sphere,0x231c1a,0,1.765,-.016,.121,.095,.129,group)
 mesh(sphere,skin,0,1.51,0,.085,.13,.086,group)
 const stripes=[-1,1].map(k=>mesh(sphere,0x69c7fb,k*.109,1.23,0,.055,.34,.171,group))
 const limbs=[-1,1].map(k=>{
  const bone=(color)=>mesh(limbGeometry,color,0,0,0,1,1,1,group)
  return {k,thigh:bone(0x1e2844),shin:bone(0xffffff),arm:bone(0xffffff),wrist:bone(skin),
   shoe:mesh(sphere,i%2?0xff912b:0x111522,0,0,0,.083,.066,.155,group),
   hand:mesh(sphere,keeper?0xffee88:skin,0,0,0,.062,.085,.061,group)}
 })
 const shadow=mesh(sphere,0x102015,0,.012,0,.38,.01,.65)
 shadow.material.transparent=true;shadow.material.opacity=.38
 function segment(o,a,b,r){
  const v=b.clone().sub(a)
  o.position.copy(a).lerp(b,.5);o.scale.set(r,v.length(),r)
  o.quaternion.setFromUnitVectors(V(0,1,0),v.normalize())
 }
 return (x,z,angle,stride,kick,dive,celebrate,jump)=>{
  const tsKit=(i<11)===home()
  const color=keeper?0xffba16:tsKit?0x951039:0xf7f8fc
  body.material.color.set(color);stripes.forEach(o=>o.visible=tsKit&&!keeper)
  group.rotation.order='YXZ';group.rotation.set(.09,angle,dive*1.55)
  group.position.set(x,jump+Math.abs(stride)*.045+Math.abs(dive)*.58,z)
  shadow.position.set(x,.012,z)
  for(const {k,arm,wrist,thigh,shin,shoe,hand} of limbs){
   arm.material.color.set(color)
   const swing=k*stride,hit=k===1?kick:0
   const hip=V(k*.122,.94,0),knee=V(k*.126,.52+.18*Math.abs(hit),.24*swing+.36*hit+.08)
   const foot=V(k*.13,.08+.19*Math.max(0,-swing)+.48*Math.abs(hit),.38*swing+.76*hit)
   segment(thigh,hip,knee,.108);segment(shin,knee,foot,.077)
   shoe.position.copy(foot);shoe.position.z+=.063
   const raise=Math.max(celebrate,Math.abs(dive))
   const shoulder=V(.217*k,1.39,0),elbow=V(k*(.32+.18*raise),1.11+.46*raise,-.19*swing)
   const palm=V(k*(.37+.35*raise),.91+.91*raise,.18-.32*swing)
   segment(arm,shoulder,elbow,.091);segment(wrist,elbow,palm,.072);hand.position.copy(palm)
  }
 }
}
const players=touring?[]:Array.from({length:22},(_,i)=>athlete(i))
const ball=mesh(sphere,0xffffff,0,.12,0,.128,.128,.128)
for(const k of [-1,1])for(const axis of ['x','y','z']){
 const patch=mesh(sphere,0x182432,0,0,0,.38,.38,.38,ball);patch.position[axis]=k*.69
}
const shade=mesh(sphere,0x254629,0,.018,0,.17,.015,.17)
function resize(){
 const {clientWidth:w,clientHeight:h}=$('arena')
 if(!w||!h)return
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
}
new ResizeObserver(resize).observe($('arena'));resize()
const unit=x=>Math.min(1,Math.max(0,x))
const blend=(a,b,t)=>a+(b-a)*unit(t)
let last=performance.now(),previousView
function frame(now){
 requestAnimationFrame(frame)
 tick(Math.max(0,Math.min(.25,(now-last)/1000)));last=now
 if(!s.match)return
 const view=[cam,elapsed,s.w,camera.aspect,renderer.domElement.width].join()
 if(view===previousView)return
 previousView=view
 const [d,,lane,,type]=s.match.events[s.match.done],t=elapsed
 const side=Math.sign(lane)||1,wide=side*(type===1?21:10+Math.abs(lane)*.35)
 const endZ=-side*(2.46+Math.abs(lane)*.044),height=.38+Math.abs(lane)*.091
 const hitX=[40,44,31][type],hitZ=side*[3,1,5][type]
 const passX=[25,41,21][type],passTime=2.15
 const shotTime=finishTime-(52.5-hitX)/23
 const pass=unit((t-passTime)/(shotTime-passTime)),shot=unit((t-shotTime)/(finishTime-shotTime))
 const head=type===1?1.94:.13
 let x=passX-5*(passTime-t),z=wide,y=.13+.057*Math.abs(Math.sin(t*9))
 if(t>=passTime){
  x=blend(passX,hitX,pass);z=blend(wide,hitZ,pass)
  y=blend(.13,head,pass)+(type===1?3.45:.35)*4*pass*(1-pass)
 }
 if(t>=shotTime){
  x=blend(hitX,52.5,shot);z=blend(hitZ,endZ,shot)
  y=blend(head,height,shot)+4.9*(finishTime-shotTime)**2*shot*(1-shot)
 }
 if(t>=finishTime){
  const v=t-finishTime
  x=52.5+Math.min(1.85,v*22)-.85*unit(v-.09)
  y=.13+(height-.13)*Math.abs(Math.cos(v*6))*Math.exp(-v*2)
 }
 ball.position.set(d*x,y,z);ball.rotation.z=-d*Math.min(4.8,t)*23;shade.position.set(d*x,.018,z)
 players.forEach((pose,i)=>{
  const k=i%11,attack=(i<11)===(d===1),forward=attack?d:-d
  let px=(attack?6:18)+k*2.1+t*(attack?2.3:1.6),pz=(k%4-1.5)*11+side*Math.sin(k+t)*2
  let kick=0,dive=0,joy=0,jump=0,angle=forward*Math.PI/2
  let stride=Math.sin(t*10+k)
  if(!k){
   px=attack?-48:50.8;pz=attack?0:side*(1-2.4*unit((t-shotTime-.1)/.5))
   dive=attack?0:d*side*unit((t-shotTime-.13)/.51)
   stride=0
  }else if(attack&&k===9){
   px=passX-.6+Math.min(0,t-passTime)*5+unit(t-passTime)*2;pz=wide
   angle=Math.atan2(d*(hitX-passX),hitZ-wide)
   kick=Math.exp(-120*(t-passTime)**2)
  }else if(attack&&k===10){
   px=hitX-.53+Math.min(0,t-shotTime)*4.5+unit((t-shotTime)/2)*5
   pz=hitZ+side*(Math.max(0,shotTime-t)*1.4+unit(t-finishTime)*4)
   angle=Math.atan2(d*(52.5-hitX),endZ-hitZ)
   if(type===1)jump=.33*Math.exp(-15*(t-shotTime)**2)
   else kick=Math.exp(-130*(t-shotTime)**2)-.68*Math.exp(-100*(t-shotTime+.2)**2)
   stride*=1-Math.abs(kick)
  }else if(!attack&&k===10){
   px=hitX-1.9+Math.min(0,t-shotTime)*4+unit(t-shotTime)*5;pz=hitZ+side*2.1
  }
  if(k&&attack)joy=unit((t-finishTime)*3)
  pose(d*px,pz,angle,stride,kick,dive,joy,jump)
 })
 const focus=blend(x,51,unit((t-shotTime+.45)*.9))
 if(cam===0)camera.position.set(0,23,53)
 if(cam===1)camera.position.set(d*(focus-10),11,side*(26+Math.max(0,side*z)*.62))
 if(cam===2)camera.position.set(d*57,4.7,-side*6)
 camera.fov=(cam===0?51:cam===1?38:59)+Math.max(0,1.6-camera.aspect)*16
 camera.updateProjectionMatrix()
 camera.lookAt(d*(cam===0?focus*.78:cam===2?x:focus),1,cam===1?z*.78:z)
 renderer.render(scene,camera)
}
if(!touring)requestAnimationFrame(frame)
else{
 ball.visible=shade.visible=false
 let selected=0,drag=null,rotation=0,zoom=1
 const presets=[[90,80,-203,15,48],[18,270,-80,0,52],[0,16,53,7,67],[0,1.8,31,10,77],[54,3,6,7,80]]
 const arena=$('arena')
 function renderPark(){
  const [x,y,z,h,fov]=presets[selected]
  camera.position.set(x,y,z)
  if(selected<2)camera.position.applyAxisAngle(V(0,1,0),rotation)
  camera.fov=Math.min(110,(fov+Math.max(0,1.7-camera.aspect)*38)*zoom)
  camera.updateProjectionMatrix();camera.lookAt(0,h,0)
  if(selected>=2)camera.rotateY(rotation)
  renderer.render(scene,camera)
 }
 const buttons=document.querySelectorAll('nav button')
 buttons.forEach((b,i)=>b.onclick=()=>{
  selected=i;rotation=0;zoom=1
  buttons.forEach(el=>el.classList.toggle('active',el===b));renderPark()
 })
 arena.onpointerdown=e=>{drag=e.clientX;arena.setPointerCapture(e.pointerId)}
 arena.onpointermove=e=>{
  if(drag===null)return
  rotation+=(e.clientX-drag)*.006;drag=e.clientX;renderPark()
 }
 arena.onlostpointercapture=()=>drag=null
 arena.onwheel=e=>{zoom=Math.min(1.45,Math.max(.45,zoom+e.deltaY*.001));renderPark()}
 new ResizeObserver(()=>{resize();renderPark()}).observe(arena)
 renderPark()
}
