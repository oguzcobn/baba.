import { onay } from './Onay.js';
import {FollowMemory,gaps} from './FollowMemory.js';
import * as THREE from 'three';
import {NovaPeer} from './nova/NovaPeer.js';
import {ProceduralMotorController} from './robot/ProceduralMotorController.js';
import {Eye} from './vision/Perception.js';
const $=id=>document.getElementById(id),key='genesis.pair11',dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
import {copySamples} from './stage13/sharing.js';
export {copySamples};
export class Pair{
 constructor(a){
  this.a=a;this.peer=new NovaPeer(!!a.renderer.flat);const b=this.peer;
  b.position.set(-4,0,1.6);a.scene.add(b.root);
  a.physics.addKinematicBox(b.bodyId,new THREE.Vector3(-4,.36,1.6),new THREE.Vector3(.24,.36,.24),{tag:'robot'});
  this.motor=new ProceduralMotorController(b,a.physics,a.garden);
  this.eyes=[a.visor.eye,new Eye()];this.which=0;this.mode='wait';this.timer=0;this.good=0;this.bad=0;this.event='Tanışmaya hazır';this.seenCells=new Set();
  try{const data=JSON.parse(localStorage.getItem(key));if(data){
   this.good=data.good||0;this.bad=data.bad||0;this.eyes[1].memory=data.memory.slice(-60);
   $('auto11').checked=!!data.auto;
  }}catch{}
  $('auto11').onchange=()=>this.save();
  $('who11').onchange=()=>this.switch(Number($('who11').value));
  this.initLearning();
  this.render()
 }
 initLearning(){
  let saved;try{saved=JSON.parse(localStorage.getItem('genesis.follow12'))}catch{}
  this.learn=new FollowMemory(saved||{});
  $('on12').checked=this.learn.active;
  $('on12').onchange=()=>{this.learn.active=$('on12').checked;this.learn.clearWindow();this.storeLearning();this.render()};
  $('reset12').onclick=async()=>{
   if(await onay('Yalnızca GEN-02 takip deneyimleri silinsin mi?')){
    this.learn=new FollowMemory({active:$('on12').checked});this.storeLearning();this.render()
   }
  };
  $('export12').onclick=()=>{
   const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(this.learn.snapshot())],{type:'application/json'}));link.download='GENESIS-12-takip.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
  }
 }
 storeLearning(){
  try{localStorage.setItem('genesis.follow12',JSON.stringify(this.learn.snapshot()));this.volatile=false}catch{this.volatile=true}
 }
 report(){
  const L=this.learn,log=L.log.slice(-10);
  return log.length?L.count+' kayıt · Son '+log.length+' denemede sürenin %'+Math.round(100*log.reduce((s,x)=>s+x.coverage,0)/log.length)+' kadarı hedef aralıkta.':'Henüz kayıt yok. “Birlikte keşfet” ile başla.'
 }
 drawLearning(){
  const L=this.learn;
  $('bar12').value=L.t;
  $('progress12').textContent=(!L.active?'Öğrenme kapalı':this.mode!=='follow'?'Takip bekleniyor':L.arm===null?'Hareket bekleniyor':(L.ctx?'Hızlı':'Yavaş')+' · '+L.t.toFixed(1)+' / 3 sn')+(this.volatile?' · Geçici':'');
  $('recent12').textContent=this.report();
  if(this.renderCount===L.count)return;
  this.renderCount=L.count;
  $('arms12').innerHTML=gaps.map((g,i)=>'<tr><td>'+g.toFixed(2)+' m</td>'+L.stats.map(row=>'<td>'+(row[i].n?Math.round(100*row[i].avg)+' ('+row[i].n+')':'—')+'</td>').join('')+'</tr>').join('')
 }
 get d(){return dist(this.a.robot.position,this.peer.position)}
 get gap(){if(this.mode==="follow")return this.learn.gap;return Math.min(1.9,Math.max(.95,1.4+this.bad*.1-this.good*.05))}
 save(){
  try{localStorage.setItem(key,JSON.stringify({good:this.good,bad:this.bad,memory:this.eyes[1].memory,auto:$('auto11').checked}))}catch{this.event='Hafıza yalnızca bu oturumda'}
 }
 switch(i){
  const v=this.a.visor;this.which=i;v.eye=this.eyes[i];v.frozen=false;v.id=null;v.seen=[];v.setFreeze(false);v.next=0;v.failed=false;
  v.img.data.fill(0);v.paint();v.update(performance.now());
  $('who11').value=String(i);this.render();
 }
 exchange(){
  if(this.d>2.4)return 'Paylaşım için birbirimize 2,4 metreden yakın olmalıyız. “Yanına gel” komutunu dene.';
  const [u,v]=this.eyes.map(e=>e.memory);
  const x=copySamples(u,v),y=copySamples(v,u);
  if(!x.length&&!y.length)return 'Aktarılabilecek yeni örnek yok. Her karakter en fazla 60 örnek tutuyor.';
  this.good+=x.length+y.length;
  const dest=x.length?v:u;
  this.shared23?.(x.length?0:1,dest.at(-1));
  this.event=[x.length?'01 → 02 · '+x.join(', '):'',y.length?'02 → 01 · '+y.join(', '):''].filter(Boolean).join(' / ');
  this.a.visor.save();this.save();this.render();return this.event
 }
 command(q){
  if(['takip hafızası','ne kadar öğrendin','takip raporu'].includes(q))return this.report();
  if(q==='paylaş'||q==='bilgi paylaş')return this.exchange();
  if(q==='yanına gel'||q==='takip et'||q==='birlikte keşfet'||q==='gen-02 bekle'||(this.which&&['dur','bekle','keşfet'].includes(q))){
   this.learn.clearWindow();this.mode=q==='gen-02 bekle'||q==='dur'||q==='bekle'?'wait':q==='keşfet'?'roam':q==='yanına gel'?'meet':'follow';
   if(q==='birlikte keşfet'&&!this.a.motorLearning.test?.survey)$('go8').click();
   this.a.nav30?.[1]?.stop(null);this.timer=0;this.motor.setWaypoint(null);this.last=null;this.stuck=0;
   this.event=this.a.paused?'Simülasyon duraklatıldı. Devam yaz.':this.mode==='wait'?'GEN-02 bekliyor.':this.mode==='roam'?'GEN-02 yeni alan arıyor.':this.mode==='meet'?'GEN-02 buluşma noktasına gidiyor.':q==='birlikte keşfet'&&!this.a.motorLearning.test?.survey?'Keşif başlamadı. GEN-02 takipte.':'GEN-02, GEN-01’i takip ediyor.';
   this.render();return this.event
  }
  if(q==='mesafe'||q==='aranız ne kadar')return 'Aramızda '+this.d.toFixed(2)+' m var.';
  if(this.which&&/^(top|enerji|şarj|keşfi|etrafı|durdur)/.test(q))return 'Bu komut GEN-01 için. Benimle “Takip et”, “Keşfet”, “Bekle” veya “Paylaş” komutlarını deneyebilirsin.';
  if(this.which&&/^(yardım|merhaba|selam)$/.test(q))return 'Ben Ulaş Birinci, Trabzonluyum. “Takip et”, “Keşfet”, “Bekle”, “Bu nedir?” veya “Paylaş” yazabilirsin.'
 }
 render(){
  this.drawLearning();
  $('state11').textContent=['Bekliyor','Takip','Buluşma','Keşif','Yolda'][['wait','follow','meet','roam','nav'].indexOf(this.mode)]+' · '+this.d.toFixed(1)+' m';
  $('score11').textContent='Örnekler  '+this.eyes[0].memory.length+' / '+this.eyes[1].memory.length+' · Takip aralığı '+this.gap.toFixed(2)+' m';
  $('event11').textContent=this.event
 }
 update(dt){
  const p=this.peer.position,g=this.a.robot.position,m=this.motor;
  const speed=this.previous?dist(g,this.previous)/dt:0;
  if(!this.previous)this.previous=g.clone();else this.previous.copy(g);
  if(this.mode==='follow'){
   if(!this.learn.active)this.learn.ctx=+(speed>=1.15);
   if(this.learn.sample(dt,speed,this.d,this.stuck>=2||this.avoid>0))this.storeLearning()
  }
  this.peer.lookTarget.set(g.x,g.y+.6,g.z);
  if((this.timer-=dt)<=0){
   this.timer=.35;this.seenCells.add(Math.floor(p.x)+','+Math.floor(p.z));
   if($('auto11').checked&&this.d<=2.4)this.exchange();
   if(this.mode==='meet'&&this.d<1.9){this.mode='wait';this.event='Buluştuk. Örnek paylaşabiliriz.'}
   if(this.mode!=='nav'){ // Aşama 30: rota izlenirken ara hedefi Navigator verir
   const move=this.mode==='roam'||(this.mode!=='wait'&&this.d>this.gap+.15);
   if(move&&this.last&&dist(this.last,p)<.05)this.stuck++;else this.stuck=0;
   if(this.stuck>=3){this.bad++;this.save();this.stuck=0;this.avoid=4;this.event='Engel algılandı. Yeni yön deniyorum.'}
   this.last=p.clone();
   if(!move)m.setWaypoint(null);
   else if(this.avoid>0&&this.avoid<4){this.avoid--}
   else if(this.avoid===4||this.mode==='roam'||this.stuck===2){
    if(this.avoid===4)this.avoid=3;let best=-Infinity,point=null;
    for(let j=0;j<16;j++){
     const t=j*Math.PI/8,x=p.x+1.8*Math.sin(t),z=p.z+1.8*Math.cos(t);
     if(Math.max(Math.abs(x),Math.abs(z))>13)continue;
     const q=this.a.garden.resolveWalkablePosition(x,z,p.x,p.z);
     const score=(this.seenCells.has(Math.floor(x)+','+Math.floor(z))?0:3)+dist(q,p)-Math.abs(z)*.01-(dist(q,g)<1?8:0);
     if(score>best){best=score;point=new THREE.Vector3(q.x,0,q.z)}
    }m.setWaypoint(point)
   }else m.setWaypoint(g.clone().lerp(p,this.gap/this.d));
   }
   this.render()
  }
  if(this.mode==='follow'&&!this.avoid&&!(this.stuck>=2)){
   m.setWaypoint(this.d>this.gap+.15?g.clone().lerp(p,this.gap/this.d):null);
  }
  m.update(dt);
  if(this.d<.68){
   let v=p.clone().sub(g);v.y=0;if(v.lengthSq()<1e-6)v.set(0,0,1);
   const q=g.clone().addScaledVector(v.normalize(),.72);
   const next=this.a.garden.resolveWalkablePosition(q.x,q.z,p.x,p.z);
   p.set(next.x,next.y,next.z)
  }
 }
}
