// Each arm is a following setpoint in metres. Only moving time counts.
export const gaps=[1.4,1.05,1.75,0.9];
export class FollowMemory{
 constructor(data={}){
  this.active=data.active!==false;
  this.stats=Array.from({length:2},(_,j)=>gaps.map((_,i)=>{
    const s=data.stats?.[j]?.[i];
    return s&&Number.isSafeInteger(s.n)&&s.n>0&&Number.isFinite(s.avg)&&s.avg>=0&&s.avg<=1?{n:s.n,avg:s.avg}:{n:0,avg:0}
  }));
  this.log=Array.isArray(data.log)?data.log.filter(x=>x&&gaps.includes(x.gap)&&Number.isFinite(x.reward)&&[0,1].includes(x.ctx)).slice(-500):[];
  this.clearWindow()
 }
 get count(){return this.stats.flat().reduce((n,s)=>n+s.n,0)}
 clearWindow(){this.arm=null;this.ctx=0;this.t=0;this.score=0;this.ok=0;this.idle=0}
 choose(c,explore=true){
  const row=this.stats[c],N=row.reduce((n,s)=>n+s.n,0);
  const values=row.map(s=>s.n?s.avg+(explore ? .28*Math.sqrt(Math.log(N+1)/s.n):0):explore?Infinity:-1);
  return values.indexOf(Math.max(...values))
 }
 get gap(){return gaps[this.arm??this.choose(this.ctx,false)]}
 sample(dt,speed,d,blocked){
  if(!this.active)return;
  if(speed<.22){if((this.idle+=dt)>1)this.clearWindow();return}
  this.idle=0;
  if(this.arm===null){this.ctx=+(speed>=1.15);this.arm=this.choose(this.ctx)}
  const w=Math.min(dt,3-this.t),ok=d>=.85&&d<=2.4;
  this.t+=w;this.ok+=ok?w:0;
  this.score+=w*(blocked?0:ok?1:Math.max(0,1-1.5*Math.abs(d-(d<.85?.85:2.4))));
  if(this.t<2.999999)return;
  const r=this.score/3,s=this.stats[this.ctx][this.arm];
  s.n++;s.avg+=(r-s.avg)/Math.min(s.n,20);
  const row={time:Date.now(),ctx:this.ctx,gap:this.gap,reward:r,coverage:this.ok/3};
  this.log.push(row);if(this.log.length>500)this.log.shift();
  this.arm=null;this.t=this.score=this.ok=0;
  return row
 }
 snapshot(){return {v:1,active:this.active,stats:this.stats,log:this.log}}
}
