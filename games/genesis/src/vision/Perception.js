// RGB only. No mesh IDs, physics coordinates or semantic masks.
function band(r,g,b){
 const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
 if(hi<40||d/hi<.42)return 0;
 const h=((hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360;
 return (h<36||h>350)&&d/hi>.55?1:h>=195&&h<247?2:h>=263&&h<327?3:0
}
export function blobs(rgb,w,h){
 const mask=new Uint8Array(w*h),queue=new Int32Array(w*h),list=[];
 for(let i=0;i<mask.length;i++)mask[i]=band(rgb[4*i],rgb[4*i+1],rgb[4*i+2]);
 for(let i=0;i<mask.length;i++){
  const k=mask[i];if(!k)continue;
  let n=1,l=w,t=h,r=0,b=0,sx=0,sy=0,s2=0;
  queue[0]=i;mask[i]=0;
  function add(j){if(mask[j]===k){queue[n++]=j;mask[j]=0}}
  for(let j=0;j<n;j++){
   const a=queue[j],x=a%w,y=Math.floor(a/w);
   sx+=x;sy+=y;s2+=x*x+y*y;
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
   if(x)add(a-1);if(x+1<w)add(a+1);add(a-w);add(a+w)
  }
  const W=r-l+1,H=b-t+1,ratio=Math.min(W,H)/Math.max(W,H),fill=n/(W*H);
  if(n<20||n>w*h*.42||ratio<.48||fill<.48)continue;
  const x=sx/n,y=sy/n,compact=(s2/n-x*x-y*y+1/6)/n;
  const shape=ratio>.8&&fill>.65&&fill<.90&&compact<.165?'yuvarlak':fill>.82||compact>.165?'köşeli':'belirsiz';
  list.push({color:['','Turuncu','Mavi','Mor'][k],shape,x,y,l,t,W,H,ratio,fill,n})
 }
 return list.sort((a,b)=>b.n-a.n).slice(0,8)
}
export class Eye{
 constructor(memory=[]){this.memory=memory;this.tracks=[];this.serial=0}
 teach(o,label){
  const name=label.trim().slice(0,30);if(!name||!o)return;
  this.memory.push({color:o.color,shape:o.shape,ratio:o.ratio,fill:o.fill,name});
  this.memory=this.memory.slice(-60)
 }
 see(rgb,w,h,now){
  const pool=this.tracks.filter(p=>now-p.time<700);
  const seen=blobs(rgb,w,h);
  for(const o of seen){
   let best=.25;
   for(const e of this.memory.slice().reverse()){
    if(o.color!==e.color||e.shape!==o.shape)continue;
    const cost=Math.hypot(o.ratio-e.ratio,o.fill-e.fill);
    if(cost<best){best=cost;o.name=e.name}
   }
   let cost=Infinity,idx=-1;
   pool.forEach((p,i)=>{
    const dt=(now-p.time)/1000;
    const dist=Math.hypot(o.x-p.x-p.vx*dt,o.y-p.y-p.vy*dt);
    const score=dist+8*Math.abs(Math.log(o.n/p.n));
    if(p.color===o.color&&score<cost&&score<Math.max(31,o.W)){cost=score;idx=i}
   });
   let p=idx<0?null:pool.splice(idx,1)[0],dt=p?Math.max(.01,(now-p.time)/1000):1;
   o.id=p?p.id:++this.serial;o.vx=p?.vx*.4+.6*(o.x-p?.x)/dt||0;o.vy=p?.vy*.4+.6*(o.y-p?.y)/dt||0;o.time=now;
   o.trail=[...(p?.trail||[]).slice(-7),[o.x,o.y]]
  }
  this.tracks=[...seen,...pool];return seen
 }
}
