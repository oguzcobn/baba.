function avatar(c,robot,peer,active){
 const shell=peer?'#cdb5ff':'#ecfcff',light=peer?'#d5adff':'#70f7de';
 const rect=(x,y,w,h,r,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
 c.save();
 c.shadowColor='#001018aa';c.shadowBlur=8;c.shadowOffsetY=3;
 if(active){c.strokeStyle=light;c.lineWidth=1.4;c.beginPath();c.arc(0,1,24,0,Math.PI*2);c.stroke()}
 if(peer){
  rect(-9,5,18,16,7,'#8b74cc');rect(-6,8,12,11,5,'#29263b');
  rect(-3,10,6,6,3,'#68f5e5');
  for(const side of [-1,1]){
   rect(side*13-3,6,6,11,3,'#ad99ed');rect(side*6-4,19,8,5,2,'#a493d9');
  }
 }else rect(-10,6,20,13,6,shell);
 const mood=robot.expression?.pose()||{eye:1,asym:0,roll:0,nod:0};
 c.save();c.translate(0,mood.nod*15);c.rotate(mood.roll);
 if(peer){
  rect(-1,-22,2,10,1,'#b8a4ff');rect(-3,-24,6,6,3,'#68f5e5');
  for(const side of [-1,1]){
   c.save();c.translate(16*side,-4);c.rotate(side*(.38+mood.roll));
   rect(-3,-13,6,17,3,'#9c75ff');rect(-1,-11,2,8,1,'#8fffea');c.restore();
  }
  rect(-17,-13,34,22,7,'#b8a4ff');
  rect(-15,-11,30,18,6,'#252735');
 }else rect(-14,-14,28,24,10,shell);
 c.shadowBlur=0;c.shadowOffsetY=0;
 if(!peer){rect(-17,-7,4,11,2,light);rect(13,-7,4,11,2,light);}
 rect(-12,-10,24,16,7,'#0b1c2b');
 const dx=Math.sin(robot.yaw)*2;
 for(const x of [-6,3]){
  const h=7*(mood.eye+(x<0?mood.asym:-mood.asym));
  if(mood.kind==='happy'){
   c.beginPath();c.strokeStyle=light;c.lineWidth=2;c.arc(x+dx+1.5,-2,2.7,Math.PI,2*Math.PI);c.stroke();
  }else if(peer)rect(x+dx-1,-2.5-h/2,5,h,2.5,'#68f5e5');else rect(x+dx,-2.5-h/2,3,h,1.5,light);
 }
 if(mood.kind==='surprised'||mood.kind==='unsure'){
  c.fillStyle=light;c.font='bold 16px system-ui';c.fillText(mood.kind==='unsure'?'?':'!',17,-12);
 }
 c.restore();
 if(!peer)rect(-4,12,8,3,1.5,'#236677');
 c.restore();
}
export class Plan {
 constructor(app,mount,w,h){
  this.a=app;this.domElement=document.createElement('canvas');mount.append(this.domElement);this.setSize(w,h);
  this.flat=true;this.shadowMap={};
  document.querySelectorAll('[data-cam],#quality-select').forEach(b=>b.hidden=true);
  document.getElementById('read9').previousElementSibling.title='Yakın çevre haritası'
 }
 setSize(w,h){this.domElement.width=w;this.domElement.height=h}
 setPixelRatio(){}
 dispose(){}
 draw(c,w,h,close){
  const a=this.a,p=close&&a.pair?.which?a.pair.peer.position:a.robot.position,view=close?null:a.viewport21?.(),k=close?25:Math.max(4,Math.min(view?.height??h-220,view?.width??w-32)/29);
  const cx=view?.x??w/2,cy=view?.y??h/2;
  // Aşama 37: odaktaki karakter sahildeyse genel harita sahile kayar
  const fx=(a.pair?.which?a.pair.peer.position:a.robot.position).x,ox=close?0:fx>13.6?16.4:0;
  if(!close){this.scale21=k;this.cx=cx;this.cy=cy;this.ox37=ox;}c.fillStyle='#0b171e';c.fillRect(0,0,w,h);c.save();c.translate(cx,cy);c.scale(k,k);if(close)c.translate(-p.x,-p.z);else c.translate(-ox,0);
  const dot=(x,z,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,z,r,0,Math.PI*2);c.fill()};
  c.fillStyle='#173338';c.fillRect(-14,-14,28,28);
  c.fillStyle='#265052';
  for(let i=-14;i<=14;i++){c.fillRect(i,-14,.025,28);c.fillRect(-14,i,28,.025)}
  // Sahil: deniz, tahta yol, geçit, seyir terası ve üç gözlenebilir nesne
  c.fillStyle='#1d4a4c';c.fillRect(13,-30,60,26.4);c.fillStyle='#5e4a37';c.fillRect(15,-3.6,15,7.2);c.fillRect(13,-.85,4,1.7);
  c.fillStyle='#7c6146';c.fillRect(27.3,-1.8,2.6,3.6);
  c.fillStyle='#2f5fd0';c.fillRect(20.55,-5.28,1.9,.75);c.fillStyle='#7a3fd0';c.fillRect(18.55,2.15,.9,.9);dot(24.5,-3.45,.3,'#ff7a1a');
  c.fillStyle='#d8dde0';c.fillRect(15,-3.8,15,.06);c.fillRect(15,3.74,15,.06);
  for(const b of a.garden.walkableObstacles){
   c.fillStyle='#3c5556';if(b.type==='box')c.fillRect(b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ);
   else dot(b.x,b.z,b.r,'#3c5556')
  }
  dot(a.garden.chargerPos.x,a.garden.chargerPos.z,.8,'#51e1aa');
  // Aşama 30: laboratuvar kapısı (kırmızı=kapalı, yeşil=açık) ve izlenen rota
  c.fillStyle=a.garden.doorOpen?'#51e1aa':'#ff5a5a';c.fillRect(-8.55,-5.6,.3,2);
  if(a.route30?.length>1){c.strokeStyle='#ffe072';c.lineWidth=.09;c.setLineDash([.25,.18]);c.beginPath();c.moveTo(a.route30[0].x,a.route30[0].z);for(const q of a.route30.slice(1))c.lineTo(q.x,q.z);c.stroke();c.setLineDash([]);const e=a.route30.at(-1);dot(e.x,e.z,.18,'#ffe072')}
  c.fillStyle='#607774';c.fillRect(-4.5,-.1,9,.2);
  dot(a.env.currentGoal-4.5,0,.32,'#6cfdd8');
  for(const b of a.physics.getDynamicObjects()){
   if(b.tag.includes('ball'))dot(b.pos.x,b.pos.z,.24,'#ff7718');
   if(b.tag==='wooden_cube'){c.fillStyle=b.id.endsWith('4')?'#165bff':b.id.endsWith('6')?'#ab26ee':'#b99b79';c.fillRect(b.pos.x-.22,b.pos.z-.22,.44,.44)}
  }
  if(close){
   dot(p.x,p.z,.36,'white');
   const yaw=a.pair.which?a.pair.peer.yaw:a.robot.yaw;
   dot(p.x+.24*Math.sin(yaw),p.z+.24*Math.cos(yaw),.15,'#102329');
  }else{
   if(a.kamera){const g=a.kamera.pos;dot(g.x,g.z,.3,'#14202a');dot(g.x,g.z,.2,'#e9f0f0');dot(g.x,g.z,.09,'#0e322b')}
   for(const i of [1-a.pair.which,a.pair.which]){
    const robot=i?a.pair.peer:a.robot;
    c.save();c.translate(robot.position.x,robot.position.z);
    const scale=Math.min(1,k/15+.25);
    c.scale(scale/k,scale/k);avatar(c,robot,i,i===a.pair.which);c.restore();
   }
  }
  c.restore();
 }
 render(){this.draw(this.domElement.getContext('2d'),this.domElement.width,this.domElement.height,false)}
}
