'use strict';
(()=>{
const $=id=>document.getElementById(id);
const cast=[
 ['Berk',0,'#a67b60','#302720','#344053','#72805b','camera'],
 ['Zofia Kowalska',1,'#e8bca0','#b58143','#b6a186','#efe5cf','long'],
 ['Marcus “Dante” Brooks',2,'#77503b','#271f1d','#4a6152','#363d42','phones'],
 ['Clara Whitmore',3,'#dfad91','#88472f','#b78b5f','#98a890','long'],
 ['Sofia',4,'#be907a','#49372f','#b79570','#f4e7d4','long'],
 ['Marcus Vance',4,'#be9277','#483c35','#3d4144','#c8cdd0','tie'],
 ['Emre',5,'#c09a7c','#8a8275','#34495b','#9e9689','beard'],
 ['Claire',5,'#d1a589','#665147','#776859','#e0d3bf','long'],
 ['Arthur Miller',6,'#c89e82','#c4c1b6','#344455','#895950','vest'],
 ['Nathan Cole',7,'#cc9d83','#473b32','#464749','#55565a','knit']
];
let T,renderer,scene,camera,model,timer,spin=false,yaw=.22,pitch=.02,start,last,loading;
const studio=$('studio'),stage=$('stage');
cast.forEach(([name],i)=>$('cast').add(new Option(name,i)));
function material(color){return new T.MeshStandardMaterial({color,roughness:.82,metalness:.035})}
function shape(geometry,color,x,y,z,parent=model){
 const mesh=new T.Mesh(geometry,material(color));mesh.position.set(x,y,z);parent.add(mesh);return mesh
}
function oval(color,x,y,z,a,b,c,parent){const m=shape(new T.SphereGeometry(1,24,18),color,x,y,z,parent);m.scale.set(a,b,c);return m}
function box(color,x,y,z,a,b,c){return shape(new T.BoxGeometry(a,b,c),color,x,y,z)}
function limb(color,a,b,r1,r2){const v=new T.Vector3(...a),w=new T.Vector3(...b),d=w.clone().sub(v);const mesh=shape(new T.CylinderGeometry(r2,r1,d.length(),20),color,0,0,0);mesh.position.copy(v.addScaledVector(d,.5));mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return mesh}
function build(){
 if(!renderer)return;
 if(model){scene.remove(model);model.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
 model=new T.Group();scene.add(model);
 const [name,idx,skin,hair,coat,shirt,style]=cast[+$('cast').value];const long=style==='long',wide=long?.365:.42;
 const haircap=shape(new T.SphereGeometry(1,40,22,0,Math.PI*2,0,1.36),hair,0,2.96,-.018);haircap.scale.set(.267,.344,.243);
 oval(skin,0,2.92,0,.246,.322,.223);
 oval(skin,0,2.71,.017,.18,.135,.165);
 limb(skin,[0,2.46,0],[0,2.74,0],.12,.115);
 for(const side of [-1,1]){
 oval(skin,side*.246,2.91,0,.041,.076,.042);
 oval('#efe4cf',side*.093,2.967,.202,.055,.022,.012);
 oval('#493d30',side*.093,2.968,.214,.022,.021,.008);
 oval('#191c1c',side*.093,2.968,.222,.010,.012,.004);
 limb(hair,[side*.047,3.025,.207],[side*.144,3.034,.178],.014,.011);
 if(long){for(let i=0;i<5;i++){let a=.55+i*.33;oval(hair,side*.219*Math.sin(a),2.79,-.13+.17*Math.cos(a),.068,.326+.022*Math.sin(i*2),.082)}}
 }
 oval(skin,0,2.904,.213,.043,.074,.046);oval('#a5665d',0,2.793,.187,.062,.012,.012);
 if(style==='beard')oval(hair,0,2.725,.1,.169,.083,.096);
 if(style==='phones'){for(let i=0;i<22;i++){let angle=i*2.4;oval(hair,.22*Math.sin(angle),3.135+.06*Math.cos(i),.17*Math.cos(angle),.062,.117,.057)}}
 if(long)oval(hair,0,2.82,-.144,.23,.345,.109);
 // A lathed jacket profile gives the torso a continuous shoulder and waist silhouette.
 let outline=[[.30,1.30],[.34,1.36],[.30,1.64],[wide,2.24],[wide*.96,2.36],[.22,2.46],[.13,2.47]];
 let torso=shape(new T.LatheGeometry(outline.map(([x,y])=>new T.Vector2(x,y)),48),coat,0,0,0);torso.scale.z=.67;
 for(const s of [-1,1]){
 limb(coat,[s*(wide-.07),2.31,0],[s*(wide+.075),1.89,0],.132,.101);
 limb(coat,[s*(wide+.075),1.89,0],[s*(wide+.085),1.50,.058],.102,.079);
 oval(skin,s*(wide+.085),1.399,.071,.079,.132,.063);
 oval('#373e45',s*.155,1.36,-.01,.167,.19,.16);
 limb('#373e45',[s*.158,1.36,-.01],[s*.174,.76,.013],.156,.115);
 limb('#3d4449',[s*.174,.77,.013],[s*.185,.17,-.01],.119,.083);
 oval('#302e2e',s*.185,.12,.06,.115,.092,.207);
 limb(shirt,[s*.135,2.435,.077],[s*.049,2.20,.22],.049,.018);
 }
 for(let i=0;i<4;i++)oval('#756b58',.018,1.52+i*.155,.211+(i===3?.012:0),.013,.013,.011);
 if(style==='camera'){for(let s of [-1,1])limb('#312d28',[s*.165,2.448,.07],[s*.108,1.99,.272],.016,.016);box('#242b2d',0,1.943,.276,.31,.192,.14);box('#424b4c',-.06,2.05,.275,.107,.042,.09);limb('#171e21',[.025,1.94,.33],[.025,1.94,.428],.073,.072);oval('#4c7785',.025,1.94,.428,.052,.052,.009)}
 if(style==='phones'){let band=shape(new T.TorusGeometry(.254,.028,12,48,Math.PI), '#292e30',0,2.968,-.008);band.scale.y=1.18;for(let s of [-1,1])oval('#31383a',s*.254,2.96,0,.061,.095,.078)}
 if(style==='tie')limb('#414c59',[0,2.39,.13],[0,2.03,.234],.026,.041);
 if(style==='vest'){for(let s of [-1,1])for(let j=0;j<3;j++)oval(shirt,s*(wide+.07),1.65+j*.18,.004,.098,.05,.106)}
 $('bio').textContent=first.people[idx];draw()
}
function draw(){if(!renderer)return;const r=+$('zoom').value/10;camera.position.set(Math.sin(yaw)*r,1.7+Math.sin(pitch)*r,Math.cos(yaw)*r);camera.lookAt(0,1.70,0);renderer.render(scene,camera)}
function size(){if(!renderer||!studio.open)return;let w=stage.clientWidth,h=stage.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw()}
function auto(on){spin=on;cancelAnimationFrame(timer);$('autoSpin').textContent=on?'Dönüşü durdur':'Dönüşü başlat';last=0;function tick(t){if(!spin||!studio.open)return;if(last)yaw+=Math.min(t-last,50)*.0005;last=t;draw();timer=requestAnimationFrame(tick)}if(on)timer=requestAnimationFrame(tick)}
function load(){if(window.THREE)return Promise.resolve();if(!loading)loading=new Promise((ok,bad)=>{let s=document.createElement('script');s.src='./three.min.js';s.onload=ok;s.onerror=()=>{loading=null;s.remove();bad()};document.head.append(s)});return loading}
// Canvas projection uses the same mesh geometry on devices without WebGL.
function softwareRenderer(){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),point=new T.Vector3(),normal=new T.Vector3(),matrix=new T.Matrix4(),nm=new T.Matrix3(),sun=new T.Vector3(.46,.73,.5).normalize();
 return {domElement:canvas,setPixelRatio(){},setSize(w,h){canvas.width=w;canvas.height=h},render(world,cam){
 world.updateMatrixWorld(true);cam.updateMatrixWorld(true);const faces=[],width=canvas.width,height=canvas.height;
 world.traverse(mesh=>{if(!mesh.isMesh)return;const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,color=mesh.material.color,ids=g.index?.array;
 matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(mesh.matrixWorld);nm.getNormalMatrix(mesh.matrixWorld);
 const pts=[],light=[];for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i).applyMatrix4(matrix);pts.push([(point.x+1)*width/2,(1-point.y)*height/2,point.z]);normal.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();light.push(.65+.4*Math.max(0,normal.dot(sun)))}
 for(let i=0;i<(ids?.length||p.count);i+=3){let a=ids?ids[i]:i,b=ids?ids[i+1]:i+1,c=ids?ids[i+2]:i+2,A=pts[a],B=pts[b],C=pts[c];if((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])>=0)continue;let k=Math.round((light[a]+light[b]+light[c])*10)/30;faces.push([A,B,C,(A[2]+B[2]+C[2])/3,'rgb('+[color.r,color.g,color.b].map(v=>Math.min(255,Math.round(255*v*k))).join(',')+')'])}});
 faces.sort((a,b)=>b[3]-a[3]);ctx.clearRect(0,0,width,height);ctx.lineWidth=.5;for(const [a,b,c,,shade] of faces){ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();ctx.fillStyle=ctx.strokeStyle=shade;ctx.fill();ctx.stroke()}
 }}
}

async function open(){studio.showModal();try{await load();T=window.THREE;if(!renderer){try{renderer=new T.WebGLRenderer({alpha:true,antialias:true})}catch{renderer=softwareRenderer()}renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputEncoding=T.sRGBEncoding;stage.replaceChildren(renderer.domElement);scene=new T.Scene();scene.add(new T.HemisphereLight(0xffefdc,0x83969c,1.1));let light=new T.DirectionalLight(0xffe5c3,1.6);light.position.set(3,5,4);scene.add(light);let rim=new T.DirectionalLight(0xabbfff,.85);rim.position.set(-3,3,-2);scene.add(rim);camera=new T.PerspectiveCamera(36,1,.1,50);shape(new T.CylinderGeometry(.85,.93,.12,72),'#4c5554',0,-.035,0,scene);new ResizeObserver(size).observe(stage)}
 build();size()}catch{stage.textContent='3B görünüm bu cihazda açılamadı. WebGL destekli bir tarayıcıyla deneyebilirsin.';$('bio').textContent=first.people[cast[+$('cast').value][1]]}}
$('launch').onclick=open;$('closeStudio').onclick=()=>studio.close();studio.onclose=()=>auto(false);$('cast').onchange=()=>{yaw=.22;if(renderer)build();else $('bio').textContent=first.people[cast[+$('cast').value][1]]};$('zoom').oninput=draw;
stage.onpointerdown=e=>{if(!renderer)return;start=[e.clientX,e.clientY];stage.setPointerCapture(e.pointerId);auto(false)};
stage.onpointermove=e=>{if(!start)return;yaw-=(e.clientX-start[0])*.012;pitch=Math.max(-.35,Math.min(.45,pitch+(e.clientY-start[1])*.006));start=[e.clientX,e.clientY];draw()};stage.onlostpointercapture=()=>start=null;
$('leftSpin').onclick=()=>{yaw-=Math.PI/6;draw()};$('rightSpin').onclick=()=>{yaw+=Math.PI/6;draw()};$('autoSpin').onclick=()=>auto(!spin)
})();
