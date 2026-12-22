// Sparse 1 m grid. Optional Stage 18 also scores bearings in a copy of the garden.
import {RAY_ANGLES} from './MotorCore.js';
const cell=(x,z)=>Math.floor(x+14)+28*Math.floor(z+14);
export class Survey {
 constructor(history=[],curious=false,world=null,replay=null,lab=null,memory=null){this.memory=world?memory:null;this.lab=lab;this.lastTrial=-100;this.replay=world?replay:null;this.world=world;this.options=[];this.curious=curious;this.avoid=[];this.tick=0;this.gain=0;this.goal=null;this.reached=0;this.visits=new Map(history);this.current=null;this.target=null;this.age=0;this.start=this.visits.size;this.turn=0}
 next(p,yaw,rays,blocked){
  this.tick++;
  const k=cell(p.x,p.z);
  if(k!==this.current){this.current=k;this.gain+=1/Math.sqrt(1+(this.visits.get(k)||0));this.visits.set(k,(this.visits.get(k)||0)+1)}
  const continuing=this.target&&!blocked&&++this.age<42&&Math.hypot(p.x-this.target.x,p.z-this.target.z)>.65;
  if(this.pending && (++this.pending.age>=10||!continuing)){
   this.replay?.record(this.options,p,!!blocked);
   this.memory?.record(this.pending,p,!!blocked);
   this.world.learn(this.pending,p,!!blocked);
   this.pending=null;
  }
  if(continuing)return this.target;
  this.options=[];
  if(this.lab){
   this.lab.current=null;
   if(this.tick-this.lastTrial>=15){
    this.lab.trial(p,yaw,rays);
    if(this.lab.current)this.lastTrial=this.tick;
   }
  }
  if(this.curious){
   this.avoid=this.avoid.filter(a=>a.until>this.tick);
   if(this.goal && this.target){
    if(Math.hypot(p.x-this.target.x,p.z-this.target.z)<=.65)this.reached++;
    else this.avoid.push({...this.target,until:this.tick+75});
   }
   this.goal=null;
  }
  this.age=0;let best=-Infinity;this.target=null;
  for(let i=0;i<9;i++){
   const angle=yaw+RAY_ANGLES[i], dx=Math.sin(angle),dz=Math.cos(angle);
   let score=-Math.abs(RAY_ANGLES[i])*.13;
   const along=new Set();
   for(let d=.5;d<=Math.min(5,rays[i]-.65);d+=.5){
    const x=p.x+d*dx,z=p.z+d*dz;
    if(Math.max(Math.abs(x),Math.abs(z))>12.85)break;
    const idx=cell(x,z);
    if(!along.has(idx)){score+=this.visits.has(idx)?-.3:1;along.add(idx)}
    let value=score+d*.15-(blocked&&Math.abs(RAY_ANGLES[i])<.6?4:0);
    if(d<1.5)continue;
    let unknown=0,total=0;
    if(this.curious){
     // Estimate the unexplored neighbourhood, without treating it as traversable.
     for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){
      if(Math.max(Math.abs(x+u),Math.abs(z+v))>13.2)continue;
      total++;
      if(!this.visits.has(cell(x+u,z+v)))unknown++;
     }
     if(this.avoid.some(a=>Math.hypot(a.x-x,a.z-z)<1.35))continue;
     const margin=Math.min(rays[i],rays[i-1]??8,rays[i+1]??8)-d;
     value-=Math.max(0,1.25-margin)*.65;
     value+=.08*unknown+.7/Math.sqrt(1+(this.visits.get(idx)||0));
    }
    if(this.lab)value+=this.lab.adjustment(i);
    if(this.world){
     const margin=Math.min(rays[i],rays[i-1]??8,rays[i+1]??8)-d;
     const forecast=this.world.predict(p,angle,RAY_ANGLES[i],d,margin);
     value+=.45*(forecast.progress-forecast.prior)-2.5*forecast.risk;
     if(this.memory){
      forecast.memoryKey=forecast.key+i;
      forecast.recalled=this.memory.recall(forecast.memoryKey);
      value-=forecast.recalled.cost;
     }
     if(this.training==='safety')value-=1.6*forecast.risk+.65*Math.max(0,1.6-margin);
     if(this.training==='coverage')value+=.65/Math.sqrt(1+(this.visits.get(idx)||0))+.18*score;
     if(this.training==='prediction'){
      const b=this.world.bins[forecast.key];
      value-=1.5*((b?.error??0)+1)/((b?.n??0)+4);
     }
     const raw=value;
     if(this.replay)value-=this.replay.cost(forecast.key);
     this.options.push({forecast,value,raw,i,x,z});
    }
    if(value>best){
     this.target={x,z};best=value;
     if(this.curious)this.goal={unknown,total,distance:d,x,z};
    }
   }
  }
  if(this.options.length){
   this.options.sort((a,b)=>b.value-a.value);
   this.pending=this.options[0].forecast;
   if(this.memory)this.memory.last=this.pending.recalled;
   this.alternative=this.options.find(o=>Math.abs(o.i-this.options[0].i)>=2);
  }else this.alternative=null;
  if(!this.target){this.target={x:p.x-2.5*Math.sin(yaw),z:p.z-2.5*Math.cos(yaw)};this.age=30}
  if(this.curious&&!this.goal){
   // A short turning target stays inside the garden.
   this.target.x=Math.max(-12.85,Math.min(12.85,this.target.x));
   this.target.z=Math.max(-12.85,Math.min(12.85,this.target.z));
  }
  return this.target
 }
 forecastText(){
  if(!this.world)return 'Dünya modelini açıp keşfi başlatabilirsin.';
  const a=this.options[0]?.forecast;
  if(!a)return 'Uygun bir rota arıyorum.';
  if(!this.pending)return 'İlk ölçüm tamamlandı. Hedefe doğru ilerliyorum.';
  return this.options.length+' hedefi karşılaştırdım. Seçilen yönde ilk saniye içinde yaklaşık '+a.progress.toFixed(1).replace('.',',')+' m ilerleme bekliyorum. Benzer hareket sayısı '+a.n+'.';
 }
 explain(finished=false){
  if(!this.curious)return 'Klasik keşif açık. Merak modunu bir sonraki turdan önce seçebilirsin.';
  const g=this.goal;
  if(finished)return 'Turda '+(this.visits.size-this.start)+' yeni hücreye girdim ve '+this.reached+' hedefe ulaştım. Yenilik puanı '+this.gain.toFixed(1).replace('.',',')+'.';
  const reason=g?'Hedef çevresindeki '+g.total+' hücrenin '+g.unknown+' tanesi hedefi seçtiğimde yeniydi.':'Yeni yön arıyorum.';
  return reason+' '+(this.avoid.length?'Ulaşamadığım hedefleri geçici olarak atlıyorum. ':'')+'Ulaştığım hedef sayısı '+this.reached+'. Yenilik puanı '+this.gain.toFixed(1).replace('.',',')+'.';
 }
}
