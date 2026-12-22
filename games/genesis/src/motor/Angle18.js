import {NavSim} from './MotorCore.js';
const angles=[-Math.PI/4,0,Math.PI/4];
const names=['−45°','0°','+45°'];
const sector=i=>i<3?0:i>5?2:1;
// Fixed intervention: a 3 m waypoint with one of three relative bearings.
// Every arm starts from rest in a separate copy of the 2D garden.
export class Angle18 {
 constructor(policy,layout,history=[]){
  this.policy=policy;this.layout=layout;
  this.history=Array.isArray(history)?history.filter(row=>row&&/^[012][01]$/.test(row.key)&&Array.isArray(row.arms)&&row.arms.length===3&&row.arms.every(a=>a&&Number.isFinite(a.gain)&&Math.abs(a.gain)<=4&&Number.isInteger(a.hits)&&a.hits>=0&&a.hits<=15)).slice(-80):[];
  this.current=null;this.count=0;
 }
 arm(p,yaw,turn){
  const target={x:p.x+3*Math.sin(yaw+turn),z:p.z+3*Math.cos(yaw+turn)};
  const sim=new NavSim(this.layout);
  sim._init(this.layout.obstacles,p,yaw,target,90,false,7);
  for(let t=0;t<15;t++){
   const u=this.policy.act(sim.observe(),null,true).u;
   sim.step(u);
  }
  return {gain:3-Math.hypot(sim.x-target.x,sim.z-target.z),hits:sim.ep.coll};
 }
 trial(p,yaw,rays){
  this.current=null;
  if(Math.min(rays[3],rays[4],rays[5])>4)return;
  const gap=rays[1]-rays[7];
  const key=String(gap<-.8?0:gap>.8?2:1)+Number(rays[4]<2);
  const arms=angles.map(turn=>this.arm(p,yaw,turn));
  const prior=this.history.filter(row=>row.key===key);
  const utility=a=>a.gain-(a.hits?1.5:0);
  const scores=arms.map((a,i)=>{
   const weight=Math.min(.3,prior.length*.04);
   const avg=prior.reduce((sum,r)=>sum+utility(r.arms[i]),0)/Math.max(1,prior.length);
   return (1-weight)*utility(a)+weight*avg;
  });
  this.current={arms,scores,similar:prior.length};
  this.history.push({key,arms});if(this.history.length>80)this.history.shift();
  this.count++;
 }
 adjustment(i){
  if(!this.current)return 0;
  const {arms,scores}=this.current;
  if(!arms[sector(i)].hits||arms.every(a=>a.hits))return 0;
  const clear=Math.max(...scores.filter((_,j)=>!arms[j].hits));
  return Math.min(0,.4*(scores[sector(i)]-clear));
 }
 report(){
  const row=this.current||this.history.at(-1);
  if(!row)return 'Ön sensörler 4 m içinde engel gördüğünde üç açı sınanacak.';
  const best=Math.max(...row.arms.map(a=>a.gain-(a.hits?1.5:0)));
  const winners=names.filter((_,i)=>best-(row.arms[i].gain-(row.arms[i].hits?1.5:0))<.01);
  return 'Son 2B deney · '+(winners.length===3?'Belirgin fark yok':'Önde olan açı '+winners.join(' ve '))+'\n'+row.arms.map((a,i)=>names[i]+'   '+a.gain.toFixed(2).replace('.',',')+' m   ·   '+a.hits+' çarpışmalı adım').join('\n')+'\nKayıtlı deney sayısı '+this.history.length;
 }
}
