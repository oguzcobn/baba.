// Age is measured in completed observations, not wall time.
const strength=r=>2**(-r.age/[32,128,256][r.kind]);
const priority=r=>strength(r)*(1+r.kind);
export class Memory19{
 constructor(data={}){
  this.rows=[];this.last=null;
  this.merged=0;this.forgotten=0;
  if(Array.isArray(data?.rows))for(const r of data.rows.slice(-64)){
   if(!r||typeof r.key!=='string'||!/^[0-2][01][01][0-8]$/.test(r.key)||
    ![0,1,2].includes(r.kind)||!Number.isInteger(r.age)||r.age<0||r.age>1024||
    !Number.isFinite(r.error)||r.error<0||r.error>10||strength(r)<.0625)continue;
   if(!this.rows.some(x=>x.key===r.key&&x.kind===r.kind))this.rows.push({key:r.key,kind:r.kind,error:r.error,age:r.age});
  }
 }
 record(a,p,blocked){
  const error=Math.hypot(p.x-a.x,p.z-a.z);
  if(!Number.isFinite(error)||Math.hypot(p.x-a.x0,p.z-a.z0)>3)return;
  const kind=blocked?2:error>=.6?1:0,key=a.memoryKey;
  for(const r of this.rows)r.age++;
  const n=this.rows.length;
  this.rows=this.rows.filter(r=>strength(r)>=.0625);
  this.forgotten+=n-this.rows.length;
  const match=this.rows.find(r=>r.key===key&&r.kind===kind);
  if(match){
   match.error=.75*match.error+.25*error;
   match.age=0;this.merged++;
  }else this.rows.push({key,kind,error,age:0});
  if(this.rows.length>64){
   this.rows.sort((a,b)=>priority(b)-priority(a));
   this.rows.pop();this.forgotten++;
  }
 }
 recall(key){
  let risk=0,count=0;
  for(const r of this.rows){
   const offset=Math.abs(Number(r.key[3])-Number(key[3]));
   if(r.key.slice(0,3)!==key.slice(0,3)||offset>1)continue;
   const w=strength(r)*(offset ? .4 : 1);
   count++;
   risk+=w*(r.kind===2?1.5:Math.max(0,r.error-.3));
  }
  return {count,cost:Math.min(.65,risk/4)};
 }
 report(){
  const important=this.rows.filter(r=>r.kind>0).length;
  const last=this.last?('Son hedef için '+this.last.count+' benzer kayıt bulundu. Puan indirimi '+this.last.cost.toFixed(2).replace('.',',')+'.'):'Henüz bu oturumda hedef seçmedim.';
  return this.rows.length+' / 64 kayıt · '+important+' önemli deneyim\n'+last+'\nBu oturumda '+this.merged+' tekrar birleştirildi, '+this.forgotten+' kayıt unutuldu.';
 }
}
