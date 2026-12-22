// Rebuild a separate route cost from the last 128 real transitions.
// Replaying a sample never increments World16 observation counts.
const validPoint=p=>p&&[p.x,p.z].every(v=>Number.isFinite(v)&&Math.abs(v)<=10);
const validRoute=p=>validPoint(p)&&/^[012][01][01]$/.test(p.key)&&Number.isFinite(p.value);
export class Replay17 {
 constructor(rows=[]){
  this.rows=Array.isArray(rows)?rows.slice(-128).filter(r=>validRoute(r?.chosen)&&(!r.alt||validRoute(r.alt))&&validPoint(r.actual)&&typeof r.blocked==='boolean'):[];
  this.review();
 }
 record(options,p,blocked){
  const first=options[0];
  const route=o=>({key:o.forecast.key,x:o.forecast.x-o.forecast.x0,z:o.forecast.z-o.forecast.z0,value:o.raw});
  const alt=options.find(o=>Math.abs(o.i-first.i)>=2);
  const actual={x:p.x-first.forecast.x0,z:p.z-first.forecast.z0};
  if(!validPoint(actual)||Math.hypot(actual.x,actual.z)>3)return;
  this.rows.push({chosen:route(first),alt:alt?route(alt):null,actual,blocked});
  if(this.rows.length>128)this.rows.shift();
 }
 cost(key){
  const b=this.groups[key];
  return b?b.loss/(b.n+4):0;
 }
 review(){
  this.groups={};this.reconsidered=0;this.compared=0;this.failures=0;
  const priority=[];
  for(const r of this.rows){
   const error=Math.hypot(r.chosen.x-r.actual.x,r.chosen.z-r.actual.z);
   const loss=Math.min(1.5,Math.max(0,error-.25))+(r.blocked?1.5:0);
   if(r.blocked)this.failures++;
   const b=this.groups[r.chosen.key]??={n:0,loss:0};
   b.n++;b.loss+=loss;
   priority.push({r,loss,error});
  }
  this.items=priority.sort((a,b)=>b.loss-a.loss||b.error-a.error);
  for(const item of this.items){
   const {chosen,alt}=item.r;
   if(!alt)continue;
   this.compared++;
   const score=o=>o.value-this.cost(o.key);
   item.switch=score(alt)>score(chosen);
   if(item.switch)this.reconsidered++;
  }
  this.index=0;
 }
 report(){
  return this.items.length?this.items.length+' hareket incelendi. '+this.failures+' harekette engelle karşılaştım. '+this.compared+' karşılaştırmada '+this.reconsidered+' kez alternatif rota daha yüksek puan aldı.':'İlk keşif turu bittikten sonra tamamlanan hareketler burada görünür.';
 }
 draw(canvas,label){
  const item=this.items[this.index];
  const c=canvas.getContext('2d');c.clearRect(0,0,240,132);
  if(!item){label.textContent='';return}
  const {r,error}=item;
  for(const radius of [25,50]){
   c.beginPath();c.arc(120,66,radius,0,Math.PI*2);c.strokeStyle='#294354';c.stroke();
  }
  const line=(p,color,dash)=>{
   const x=120+p.x*25,y=66+p.z*25;
   c.strokeStyle=c.fillStyle=color;c.setLineDash(dash);c.lineWidth=2;
   c.beginPath();c.moveTo(120,66);c.lineTo(x,y);c.stroke();
   c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fill();
  };
  if(r.alt)line(r.alt,'#b29eff',[3,3]);
  line(r.chosen,'#75cbff',[5,2]);line(r.actual,'#70e6cc',[]);
  label.textContent=(this.index+1)+' / '+this.items.length+' · '+Math.round(error*100)+' cm hata'+(r.blocked?' · Engel':'')+' · '+(!r.alt?'Alternatif yok':item.switch?'Alternatif önde':'İlk seçim önde');
 }
}
