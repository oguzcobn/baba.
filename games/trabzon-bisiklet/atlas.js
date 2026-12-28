// Keep geographic pins distinct from routable bicycle approaches.
for(const [id,n,s,lat,lon,road] of VIRA_POINTS){
 const m=P(lat,lon);
 if(L[id]||LM.some(l=>l.n===n&&Math.hypot(l.p[0]-m[0],l.p[1]-m[1])<65))continue;
 const l={id,n,s,m,p:road||m,r:0,geo:true};
 LM.push(l);L[id]=l;
}
const ATLAS={
 f:new Map(),active(){return !$('map').classList.contains('off')},
 open(){
  if(!this.ready)this.bind();
  $('bul').value='';this.selected=null;$('secim').hidden=true;
  $('mh').textContent=LM.filter(l=>seen.includes(l.id)).length+' / '+LM.length+' keşfedildi';
  this.list();this.center()
 },
 center(){this.x=S.x;this.z=S.z;this.k=.58;this.draw()},
 fit(){this.x=(mx0+mx1)/2;this.z=(mz0+mz1)/2;this.k=0;this.draw()},
 label(d){return d>=1000?(d/1000).toFixed(1).replace('.',',')+' km':Math.round(d)+' m'},
 list(){
  const key=t=>t.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i'),s=key($('bul').value.trim()),a=$('list');
  a.replaceChildren();const d=l=>Math.hypot((l.m||l.p)[0]-S.x,(l.m||l.p)[1]-S.z);
  for(const l of LM.filter(l=>key(l.n+' '+(l.s||'')).includes(s)).sort((a,b)=>d(a)-d(b))){
   const b=document.createElement('button'),n=document.createElement('b'),m=document.createElement('i');
   n.textContent=(seen.includes(l.id)?'✓ ':'')+l.n;m.textContent=this.label(d(l));n.append(m);b.append(n);b.dataset.id=l.id;b.onclick=()=>this.select(l,true);a.append(b)
  }
  if(!a.children.length)a.textContent='Eşleşen yer bulunamadı.'
 },
 select(l,focus){
  this.selected=l;const [x,z]=l.m||l.p;
  if(focus){this.x=x;this.z=z;this.k=Math.max(.75,this.k)}
  $('hedef').textContent=l.n;$('secim').hidden=false;$('git').hidden=!l.id;
  for(const b of $('list').children)b.setAttribute('aria-pressed',b.dataset.id===l.id);
  this.draw()
 },
 zoom(f,u=0,v=0){
  const k=clamp(this.k*f,this.min,4);
  this.x+=u*(1/this.k-1/k);this.z+=v*(1/this.k-1/k);this.k=k;this.draw()
 },
 bind(){
  this.ready=true;const c=$('big'),F=this.f,pt=e=>{const r=c.getBoundingClientRect();return [e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2]};
  $('art').onclick=()=>this.zoom(1.6);$('az').onclick=()=>this.zoom(1/1.6);$('ben').onclick=()=>this.center();$('tum').onclick=()=>this.fit();$('bul').oninput=()=>this.list();
  $('git').onclick=()=>{if(this.selected?.id)go(this.selected)};
  $('pin').onclick=()=>{const l=this.selected;GRV.isaret={n:l.n,p:[...l.p]};openMap(false);toast('Hedef işaretlendi',l.n)};
  c.onwheel=e=>{e.preventDefault();e.stopPropagation();this.zoom(Math.exp(-clamp(e.deltaY,-240,240)*.002),...pt(e))};
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);F.set(e.pointerId,pt(e));this.travel=F.size>1?99:0};
  const state=()=>{const [a,b=a]=F.values();return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))]};
  c.onpointermove=e=>{if(!F.has(e.pointerId))return;const [a,b,d]=state();F.set(e.pointerId,pt(e));const [x,z,h]=state();this.travel+=Math.hypot(a-x,b-z);this.x+=(a-x)/this.k;this.z+=(b-z)/this.k;this.zoom(h/d,x,z)};
  c.onlostpointercapture=c.onpointercancel=e=>F.delete(e.pointerId);
  c.onpointerup=e=>{if(!F.delete(e.pointerId)||this.travel>6)return;const [u,v]=pt(e),x=this.x+u/this.k,z=this.z+v/this.k;
   let near=null,D=19/this.k;for(const l of LM){const p=l.m||l.p,d=Math.hypot(p[0]-x,p[1]-z);if(d<D){near=l;D=d}}
   if(near||x>=mx0&&x<=mx1&&z>=mz0&&z<=mz1)this.select(near||{p:[x,z],n:'Özel hedef'})
  };
  new ResizeObserver(()=>{if(this.active())this.draw()}).observe(c)
 },
 draw(){
  const c=$('big'),w=c.clientWidth,h=c.clientHeight;if(!w||!h||!this.ready)return;
  const d=Math.min(2,devicePixelRatio);if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
  this.min=Math.min(w/(mx1-mx0),h/(mz1-mz0))*.97;const k=this.k=clamp(this.k,this.min,4);
  this.x=clamp(this.x,mx0,mx1);this.z=clamp(this.z,mz0,mz1);
  const g=c.getContext('2d'),X=x=>w/2+(x-this.x)*k,Y=z=>h/2+(z-this.z)*k;
  g.setTransform(d,0,0,d,0,0);g.fillStyle='#193549';g.fillRect(0,0,w,h);
  if(!this.tile){
   const t=this.tile=document.createElement('canvas');t.width=mw;t.height=mhh;
   const ctx=t.getContext('2d'),im=ctx.createImageData(mw,mhh);
   for(let j=0;j<mhh;j++)for(let i=0;i<mw;i++){
    const x=mx0+i/ms,z=mz0+j/ms,o=(j*mw+i)*4,v=inland(x,z),sea=v<0||golD(x,z)>0;
    const green=!sea&&isGreen(x,z),shade=sea?18*Math.exp(-Math.abs(v)*.006):clamp((hAt(x-25,z-25)-hAt(x+25,z+25))*.65,-17,17);
    im.data[o]=(sea?24:green?44:53)+shade;im.data[o+1]=(sea?76:green?85:68)+shade;im.data[o+2]=(sea?106:green?76:79)+shade;im.data[o+3]=255
   }
   ctx.putImageData(im,0,0);
   this.paths=['lane','walk','road','main','bridge'].map(type=>{
    const p=new Path2D();
    for(const r of RD)if((['lane','walk','main','bridge'].includes(r.t)?r.t:'road')===type)r.p.forEach(([x,z],i)=>i?p.lineTo(x,z):p.moveTo(x,z));
    return p
   })
  }
  g.drawImage(this.tile,X(mx0),Y(mz0),mw/ms*k,mhh/ms*k);
  g.save();g.translate(X(0),Y(0));g.scale(k,k);g.lineJoin=g.lineCap='round';
  // Cache the footprints actually built, including road setback adjustments.
  if(k>.28){
   if(!this.blocks){
    this.blocks=new Map();
    for(const q of VIRA_BLOCKS){
     const x=Math.floor(q[0]/256),y=Math.floor(q[1]/256),id=x+':'+y;
     if(!this.blocks.has(id))this.blocks.set(id,new Path2D());
     const path=this.blocks.get(id);
     path.moveTo(q[0],q[1]);for(let i=2;i<8;i+=2)path.lineTo(q[i],q[i+1]);path.closePath();
    }
   }
   g.save();g.globalAlpha=Math.min(1,(k-.28)*3);
   g.fillStyle='#71828a';g.strokeStyle='#273941';g.lineWidth=.65/k;
   for(let i=Math.floor((this.x-w/(2*k))/256)-1;i<=Math.floor((this.x+w/(2*k))/256)+1;i++)
    for(let j=Math.floor((this.z-h/(2*k))/256)-1;j<=Math.floor((this.z+h/(2*k))/256)+1;j++){
     const block=this.blocks.get(i+':'+j);if(block){g.fill(block);if(k>.8)g.stroke(block)}
    }
   g.restore();
  }
  for(const edge of [1,0])this.paths.forEach((p,i)=>{
   g.lineWidth=(Math.max([.9,1,1.4,2.1,2][i],[3,4,7,11,9][i]*k)+edge*1.7)/k;
   g.strokeStyle=edge?'#22333f':['#7c929f','#8cd5c8','#b7c8d0','#f7c975','#e8edf3'][i];g.stroke(p)
  });
  g.beginPath();g.moveTo(RW[0][0],RW[0][1]);g.lineTo(RW[1][0],RW[1][1]);g.strokeStyle='#96a6ae';g.lineWidth=28;g.stroke();g.restore();
  const dot=(x,y,r,col)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=col;g.fill();g.strokeStyle='white';g.lineWidth=1.7;g.stroke()};
  const text=(s,x,y)=>{g.lineWidth=4;g.lineJoin='round';g.strokeStyle='#112335';g.strokeText(s,x,y);g.fillStyle='white';g.fillText(s,x,y)};
  g.font='600 13px system-ui';const rects=[{x:X(S.x)-16,y:Y(S.z),end:X(S.x)+16},{x:0,y:34,end:305}];
  if(this.selected?.geo && k>.9){
   const l=this.selected,dist=Math.hypot(l.m[0]-l.p[0],l.m[1]-l.p[1]);
   if(dist*k>20){
    const px=X(l.p[0]),py=Y(l.p[1]);dot(px,py,5,'#00958e');
    const y=py+(l.p[1]<l.m[1]?-16:22);
    text('Bisiklet hedefi',px-45,y);
    rects.push({x:px-45,y,end:px+65});
   }
  }
  for(const l of [this.selected,...LM.filter(l=>l!==this.selected)].filter(Boolean)){
   const p=l.m||l.p,x=X(p[0]),y=Y(p[1]),sel=l===this.selected;if(x<0||x>w||y<0||y>h)continue;
   if(!sel&&rects.some(r=>x>r.x-10&&x<r.end&&Math.abs(y-r.y)<14))continue;
   const end=x+14+g.measureText(l.n).width,show=sel||k>.18&&end<w&&!rects.some(r=>Math.abs(y-r.y)<21&&x<r.end&&r.x<end);
   dot(x,y,sel?9:5,sel?'#ff7739':seen.includes(l.id)?'#007970':'#cf426c');if(show)text(l.n,sel&&end>w?Math.max(5,x-12-g.measureText(l.n).width):x+12,y+5);rects.push({x,y,end:show?end:x+8})
  }
  g.save();g.translate(X(S.x),Y(S.z));g.rotate(S.h);dot(0,0,13,'#103459');g.fillStyle='#76ffdf';g.beginPath();g.moveTo(0,-10);g.lineTo(8,8);g.lineTo(0,4);g.lineTo(-8,8);g.fill();g.restore();
  const len=[2000,1000,500,200,100,50,20,10].find(v=>v*k<105)||10;
  text('↑ K',w-38,32);text(this.label(len),18,h-16);g.fillStyle='#132639';g.fillRect(16,h-10,len*k,5);g.fillStyle='white';g.fillRect(16,h-9,len*k,2)
 }
};
addEventListener('keydown',e=>{if(!ATLAS.active())return;e.stopImmediatePropagation();if(e.code==='Escape'||e.code==='KeyM'&&e.target!==$('bul'))openMap(false)},true)
