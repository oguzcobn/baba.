// Predict displacement in a frame aligned with the proposed waypoint.
// One observation ends after 10 control ticks or at an earlier waypoint change.
export class World16 {
 constructor(data={}){
  this.bins={};this.n=0;this.error=0;this.base=0;
  for(const [key,v] of Object.entries(data?.bins||{})){
   if(!/^[012][01][01]$/.test(key)||!v|| !Number.isSafeInteger(v.n)||v.n<1||v.n>1e9)continue;
   if(!['forward','side','hits','error','base'].every(k=>Number.isFinite(v[k])&&Math.abs(v[k])<=10*v.n)||v.hits<0||v.hits>v.n||v.error<0||v.base<0)continue;
   this.bins[key]={...v};this.n+=v.n;this.error+=v.error;this.base+=v.base;
  }
 }
 predict(p,angle,turn,d,margin){
  const sign=turn<0?-1:1,dx=Math.sin(angle),dz=Math.cos(angle);
  const key=[Math.abs(turn)<.3?0:Math.abs(turn)<.8?1:2,+(d>=3),+(margin<.9)].join('');
  const b=this.bins[key]||{n:0,forward:0,side:0,hits:0};
  const prior=Math.min(1.8,d-.45),f=(b.forward+4*prior)/(4+b.n),l=b.side*sign/(4+b.n);
  const risk=(b.hits+(margin<.9 ? .8 : .2))/(b.n+4);
  return {key,dx,dz,sign,x0:p.x,z0:p.z,x:p.x+f*dx+l*dz,z:p.z+f*dz-l*dx,
   prior,risk,n:b.n,progress:f,age:0};
 }
 learn(a,p,blocked){
  const x=p.x-a.x0,z=p.z-a.z0;
  const forward=x*a.dx+z*a.dz,side=(x*a.dz-z*a.dx)*a.sign;
  if(!Number.isFinite(forward+side)||Math.hypot(x,z)>3)return;
  const error=Math.hypot(p.x-a.x,p.z-a.z),base=Math.hypot(forward-a.prior,side);
  const b=this.bins[a.key]??={n:0,forward:0,side:0,hits:0,error:0,base:0};
  b.n++;b.forward+=forward;b.side+=side;b.hits+=Number(blocked);b.error+=error;b.base+=base;
  this.n++;this.error+=error;this.base+=base;this.last=error;
 }
 report(){
  return this.n?this.n+' hareket · Ortalama konum hatası '+(this.error/this.n).toFixed(2).replace('.',',')+' m'+(this.last===undefined?'':' · Son hata '+this.last.toFixed(2).replace('.',',')+' m'):'Henüz ölçülmüş hareket yok. İlk tahminler sabit hız varsayımına dayanıyor.';
 }
}
