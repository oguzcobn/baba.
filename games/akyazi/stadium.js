const T=THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.2,500)
const renderer=new T.WebGLRenderer({antialias:true})
$('arena').append(renderer.domElement)
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
scene.background=new T.Color(0x749bc1)
scene.fog=new T.FogExp2(0x9eb7d0,.0028)
scene.add(new T.HemisphereLight(0xfffaff,0x8595ac,1))
const sun=new T.DirectionalLight(0xffedcf,.65)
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
const blocks=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),150000),obj=new T.Object3D()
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
const crowdColors=['#79213c','#59142d','#ae2452','#60b6e7','#327da8','#172238','#f6e8cd']
for(let side=0;side<4;side++){
 const angle=side*Math.PI/2,cos=Math.cos(angle),sin=Math.sin(angle)
 const L=side%2?40:59,D=side%2?59:40
 function part(x,y,z,w,h,d,color){block(x*cos+z*sin,y,-x*sin+z*cos,w,h,d,color,angle)}
 for(let r=0;r<46;r++){
 const upper=r>=23,z=D+r*.78+(upper?3:0),y=1+r*.48+(upper?4:0),len=L+z-D
 part(0,y-.5,z,len*2,1,.82,r%8<4?'#711433':'#407eae')
 for(let x=-len;x<len;x+=.72){
 if(Math.abs(x%16)<1)continue
 const h=.55+Math.random()*.55
 part(x,y+h/2,z,.57,h,.46,crowdColors[Math.floor(Math.random()*7)])
 part(x,y+h+.1,z,.29,.29,.3,Math.random()<.6?'#302737':'#c48e78')
 }
 }
 part(0,13.5,D+19,2*L+38,4.5,3,'#162333')
 for(let x=-L-18;x<L+18;x+=3)part(x,13.5,D+17.4,.17,3,.2,'#afbbca')
 for(const y of [12,15])part(0,y,D+17.3,L*2+37,.42,.35,'#77cfff')
 part(0,28,D+39,2*L+78,6,1,'#354058')
 part(0,32,D+22,2*L+78,.5,36,'#e4e8eb')
 for(let x=-L-10;x<L+10;x+=5){
 part(x,31,D+22,.35,1.8,36,'#8597a6')
 part(x,30,D+5,4.6,.65,1,'white')
 }
 const board=mesh(new T.PlaneGeometry(L*2,1.35),0xffffff,0,.78,0,1,1,1)
 board.position.set((D-2)*sin,.78,(D-2)*cos);board.rotation.y=angle+Math.PI
 board.material.map=surface(4096,48,c=>{
 c.fillStyle='#711330';c.fillRect(0,0,4096,48);c.font='bold 34px Arial'
 for(let i=0;i<12;i++){c.fillStyle=i%2?'#8adfff':'white';c.fillText(i%2?'1967  ★  1967':'TRABZONSPOR',i*342,36)}
 })
}
blocks.count=count;scene.add(blocks)
const formation=[[-51,0],[-30,-24],[-33,-9],[-33,9],[-30,24],[-16,-9],[-16,9],[0,-22],[0,22],[2,3],[13,0]]
const players=Array.from({length:22},(_,i)=>{
 const group=new T.Group();scene.add(group)
 const kit=mesh(cube,0xffffff,0,1.21,0,.68,.8,.43,group)
 mesh(sphere,i%3?0xd59b76:0x81543d,0,1.82,0,.24,.26,.24,group)
 mesh(cube,0x192137,0,.76,0,.6,.31,.41,group)
 const legs=[-1,1].map(k=>mesh(cube,0xffffff,k*.17,.34,0,.2,.68,.22,group))
 mesh(sphere,0x215437,0,.02,0,.7,.02,.45,group)
 return {group,legs,kit}
})
const ball=mesh(sphere,0xffffff,0,.36,0,.37,.37,.37)
function resize(){
 const {clientWidth:w,clientHeight:h}=$('arena')
 if(!w||!h)return
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
}
new ResizeObserver(resize).observe($('arena'));resize()
let last=performance.now(),previousView
function frame(now){
 requestAnimationFrame(frame)
 tick(Math.max(0,Math.min(.25,(now-last)/1000)));last=now
 if(!s.match)return
 const m=s.match,[dir,goal,lane]=m?.events[m.done]||[1,false,0]
 const t=elapsed%5/5
 const path=[[0,0],[18,lane],[28,-lane*.4],[41,lane*.35],[goal?54:51,Math.sign(lane)*2]]
 const n=Math.floor(t*4),u=t*4-n
 const x=dir*(path[n][0]*(1-u)+path[n+1][0]*u),z=path[n][1]*(1-u)+path[n+1][1]*u
 ball.position.set(x,.4+Math.sin(Math.PI*u)*(n===3?1.5:.55),z)
 players.forEach(({group,kit,legs},i)=>{
 const k=i%11,side=i<11?1:-1,[a,b]=formation[k],attack=side===dir
 kit.material.color.set(!k?'#ffd337':(side===1)===home()?'#a50841':'#f5f7ff')
 let px=side*a+x*.58,pz=b+z*.23
 if(!k){px=side*(-51+Math.max(0,side*x)*.1);pz=z*.18}
 if(k===10&&attack){px=x-dir; pz=z+.5}
 if(k===2&&!attack){px=x+dir*3;pz=z-2}
 group.position.set(px,0,pz);group.rotation.y=dir*1.57
 legs.forEach((l,j)=>l.rotation.x=Math.sin(elapsed*9+j*Math.PI)*.65)
 })
 const view=[cam,elapsed,s.w,camera.aspect,renderer.domElement.width].join()
 if(view===previousView)return
 previousView=view
 const zoom=Math.max(1,1.65/camera.aspect)
 if(cam===0)camera.position.set(0,Math.min(29,26*zoom),53)
 if(cam===1)camera.position.set(x*.72,20,34+z*.3)
 if(cam===2)camera.position.set(-58,15,0)
 camera.lookAt(cam===1?x:x*.35,0,cam===1?z:z*.4)
 renderer.render(scene,camera)
}
requestAnimationFrame(frame)
