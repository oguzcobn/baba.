import {ackLine} from './Share35.js';
// Local, event-driven dialogue. No commands or movement are issued here. Aşama 27: anı yazımı yalnız mountSocial içindeki learn27 ile, cevap anında yapılır.
import {nextDialogue} from './Curiosity27.js';
const meters=d=>d.toFixed(1).replace('.',',')+' m';
const line=(who,mood,text)=>({who,mood,text});
const label=e=>String(e.name).slice(0,30);
export class Social23 {
 constructor(now=0){
  this.next=now+5000;this.pending=null;this.last=new Map();this.intro=false;this.recent=null;
 }
 interrupt(now){
  this.pending=null;this.next=now+13000;
 }
 shared(from,sample,now){
  this.recent={from,sample,until:now+45000};
 }
 choose(s,now,manual){
  const ready=(id,delay)=>manual||now-(this.last.get(id)??-Infinity)>=delay;
  if(s.stuck&&ready('help',60000))return ['help',line(1,'unsure','GEN-01, yolumu bir engel kapattı. Bana hangi tarafta olduğunu söyler misin?'),
   v=>line(0,'curious','Sana göre '+v.direction+' kalıyorum. Aramızda '+meters(v.d)+' var.')];
  const r=this.recent;
  if(r&&r.until>now&&s.share&&s.d<=2.4&&ready('share',30000)){
   const {sample,from}=r;
   const known=v=>v.memories.every(mem=>mem.some(e=>e.name===sample.name&&e.color===sample.color&&e.shape===sample.shape));
   if(known(s)){
    this.recent=null;
    return ['share',line(1-from,'curious','Az önce paylaştığın örneği nasıl tanıyorsun?'),
     v=>v.share&&v.d<=2.4&&known(v)?line(from,'happy','“'+label(sample)+'” diye öğrendim. Rengi '+sample.color.toLocaleLowerCase('tr')+', şekli '+sample.shape+'.'):null];
   }
  }
  if(this.intro&&s.web&&ready('web',30000)){
   const r=s.web.take();
   if(r){
    const excerpt=r.summary.split(/(?<=[.!?])\s/)[0];
    return ['web',line(1-r.who,'curious','“'+r.title+'” konusunda ne buldun?'),()=>line(r.who,'happy',(r.crossref?'Crossref’te buldum. ':'Vikipedi’den okudum. ')+(excerpt.length>165?excerpt.slice(0,162)+'…':excerpt))];
   }
  }
  if(s.follow&&s.d>2.4&&ready('distance',50000))
   return ['distance',line(1,'unsure','GEN-01, aramız açıldı. Ne kadar geride kaldım?'),
    v=>line(0,'calm','Şu an aramızda '+meters(v.d)+' var.'+(v.d<=2.4?' Yeniden yaklaştık.':''))];
  if(s.survey&&s.cells>0&&ready('map',42000)){
   const cells=s.cells;
   return ['map',line(1,'curious','Bu turda kaç yeni yer buldun?'),
    v=>line(0,'happy',v.survey?'Şimdiye kadar '+v.cells+' yeni hücreyi haritaya ekledim.':'Sorduğunda '+cells+' yeni hücre bulmuştum.')];
  }
  if(s.follow&&s.coverage!=null&&ready('learn',60000))
   return ['learn',line(0,'curious','Ulaş, son takip denemende mesafeyi koruyabildin mi?'),
    v=>v.coverage==null?null:line(1,v.coverage>=.7?'happy':'unsure','Son ölçümde sürenin %'+Math.round(v.coverage*100)+' kadarında hedef aralıktaydım.')];
  if(this.intro&&s.atlas&&ready('world',50000)){
   const i=this.topic??0,g=s.atlas.groups[i%s.atlas.groups.length];this.topic=i+1;
   return ['world',line(i%2,'curious',g.name+' hakkında ne biliyorsun?'),()=>line(1-i%2,'happy',g.fact)];
  }
  if(this.intro&&s.persona&&!this.personaDone){
   this.personaDone=true;const y=s.persona.young(1)?1:0;
   return ['persona',line(y,'happy',s.persona.intro(y)),()=>line(1-y,'calm',s.persona.intro(1-y))];
  }
  if(this.intro&&s.dialog27&&ready('chat27',0)){
   const d=s.dialog27(this.turn27=(this.turn27||0)+1);
   if(d)return ['chat27',line(d.asker,'curious',d.question),v=>{const r=d.answer(v);v.learn27?.(r,d);return line(1-d.asker,r.wish?'unsure':'happy',r.text)}];
  }
  if(!this.intro||manual){
   this.intro=true;
   return ['hello',line(0,'curious','Ulaş, beni duyuyor musun? Aramızdaki mesafeyi ölçebilir misin?'),
    v=>line(1,'happy','Buradayım, hemşehrim! Aramızda '+meters(v.d)+' var. Birlikte keşfe hazırım.')];
  }
  return null;
 }
 tick(now,s,{busy=false,paused=false,manual=false}={}){
  if(paused||busy||(!manual&&now<this.next))return null;
  if(this.pending){
   const reply=this.pending;this.pending=null;this.next=now+(s.gap??18000);
   return now<=reply.expiry?reply.answer(s):null;
  }
  const pair=this.choose(s,now,manual);
  if(!pair){this.next=now+750;return null}
  const [key,question,answer]=pair;
  this.last.set(key,now);this.pending={answer,expiry:now+20000};
  this.next=now+3000;
  return question;
 }
}
export function mountSocial(a,say){
 const $=id=>document.getElementById(id),input=$('say10'),toggle=$('social23'),button=$('start23'),status=$('status23');
 const chat=new Social23(performance.now()),p=a.pair,tempo=$('tempo27'),ages=$('ages27'),why=$('why27');
 const savePersona=()=>{try{localStorage.setItem('genesis.persona.27',JSON.stringify({ages:a.persona27.ages,gap:Number(tempo.value)}))}catch{}};
 try{const sv=JSON.parse(localStorage.getItem('genesis.persona.27')||'null');if(sv&&[5000,18000].includes(sv.gap))tempo.value=String(sv.gap)}catch{}
 if(a.persona27)ages.value=a.persona27.ages.join(',');
 tempo.onchange=()=>{savePersona();chat.next=Math.min(chat.next,performance.now()+1500)};
 ages.onchange=()=>{if(a.persona27){a.persona27.ages=ages.value.split(',').map(Number);chat.personaDone=false}savePersona()};
 try{toggle.checked=localStorage.getItem('genesis.social23')!=='off'}catch{}
 function read(){
  const dx=a.robot.position.x-p.peer.position.x,dz=a.robot.position.z-p.peer.position.z;
  const rad=Math.atan2(dx,dz)-p.peer.yaw;
  const direction=Math.abs(Math.sin(rad))>.7?(Math.sin(rad)>0?'sağında':'solunda'):(Math.cos(rad)>0?'önünde':'arkanda');
  const coverage=p.learn.log.at(-1)?.coverage;
  return {web:a.research23,atlas:a.atlas,d:p.d,direction,stuck:p.avoid>0||p.stuck>=2,follow:p.mode==='follow',share:$('auto11').checked,
   survey:!!a.motorLearning.test?.survey,cells:a.motorLearning.map.visits.size-a.motorLearning.map.start,
   coverage:Number.isFinite(coverage)?coverage:null,memories:p.eyes.map(e=>e.memory),
   persona:a.persona27,gap:Number(tempo.value)||5000,learn27,energy:a.sensors.energy,ballDist:ballDist(),
   dialog27:a.curiosity27&&a.persona27?(turn)=>nextDialogue(a.curiosity27,a.persona27,turn%2,dialogState(),Date.now()):null};
 }
 function ballDist(){
  const balls=[a.garden.experimentBallId,...a.garden.extraBallIds].map(id=>a.physics.getBodyState(id)).filter(b=>b&&b.pos.y<.35);
  return [a.robot,p.peer].map(body=>balls.length?Math.min(...balls.map(b=>Math.hypot(b.pos.x-body.position.x,b.pos.z-body.position.z))):NaN);
 }
 // Aşama 27: karşılıklı soru-cevabın kullandığı yerel durum (ağ yok)
 function dialogState(){
  const rows=a.memory24?.rows||[],journals=[0,1].map(w=>rows.filter(r=>r.who===w));
  const atlasTopics=(a.atlas?.groups||[]).map(g=>g.topic);
  return {atlas:a.atlas,journals,lastExperiment:a.experiments25?.rows.at(-1)||null,
   unknownTopics:who=>atlasTopics.filter(t=>!journals[who].some(r=>r.title.toLocaleLowerCase('tr')===t.toLocaleLowerCase('tr')||r.topic.toLocaleLowerCase('tr')===t.toLocaleLowerCase('tr'))).slice(0,6)};
 }
 function learn27(r,d){
  // Aşama 35: anlatım ancak dinleyen onaylayınca aktarım sayılır; araya girilirse yazılmaz
  const commit=(first)=>{
   if(r?.learn&&a.memory24){a.memory24.note(r.learn.who,'Dünya',r.learn.title,r.learn.summary,{topic:r.learn.topic||r.learn.title})}
   if(r?.learn&&a.facts28){const m=/^(GEN-01|Ulaş) anlattı: (.*)$/.exec(r.learn.summary);if(m)a.facts28.add({who:r.learn.who,subject:r.learn.title,predicate:'tanım',value:m[2].slice(0,300),origin:'aktarım',source:{type:m[1],first}})}};
  if(r?.learn){const m=/^(GEN-01|Ulaş) anlattı: (.*)$/.exec(r.learn.summary),L=a.share35;
   if(!L||!m)commit(r.learn.first||'bilinmiyor');
   else{const from=m[1]==='Ulaş'?1:0,first=L.firstSourceOf(from,r.learn.title,r.learn.first||m[1]),T=L.begin(from,r.learn.who,r.learn.title,m[2],first);
    setTimeout(()=>{if(a.paused){L.interrupt('simülasyon duraklatıldı');return}const rec=L.ack(T.id);if(!rec)return;commit(rec.first);a.record36?.('aktarım',rec.topic);
     a.event22?.('happy',ackLine(r.learn.who,rec,L.done.length),r.learn.who)},2600)}}
  if(r?.wish)a.curiosity27?.wish(r.wish.who,r.wish.topic);
  why.textContent=(d.asker?'Ulaş':'GEN-01')+' neden sordu: '+d.why+(r?.learn?' Yeni bilgi anı defterine yazıldı.':r?.wish?' Yanıt bilinmiyordu; araştırma listesine eklendi.':'');
 }
 const cancel=()=>{chat.interrupt(performance.now());a.stopSocialBubble?.();a.share35?.interrupt('kullanıcı araya girdi')};
 input.addEventListener('input',cancel);
 input.addEventListener('focus',cancel);
 $('who11').addEventListener('change',cancel);
 $('clear10').addEventListener('click',cancel);
 toggle.onchange=()=>{
  cancel();try{localStorage.setItem('genesis.social23',toggle.checked?'on':'off')}catch{}
  if(toggle.checked)chat.next=performance.now()+1200;
 };
 p.shared23=(from,sample)=>chat.shared(from,sample,performance.now());
 a.interrupt23=cancel;
 let last=0;
 function pulse(manual=false){
  const now=performance.now();
  if(!manual&&now-last<200)return;
  last=now;
  a.research23?.pulse(now);
  const busy=!!input.value.trim()||document.activeElement?.matches('.research23 input[type=text],.research23 form input')||document.hidden||!!document.querySelector('dialog[open]');
  const allowed=toggle.checked||!!chat.pending||manual;
  if(a.paused||busy||a.bubbleBusy()||!allowed){
   status.textContent=a.paused?'Simülasyon duraklatıldı':busy?'Seni bekliyorlar':!allowed?'Otomatik sohbet kapalı':'Konuşma sürüyor';
   button.disabled=a.paused||busy||a.bubbleBusy()||!!chat.pending;return;
  }
  const msg=chat.tick(now,read(),{manual});
  if(msg)say(msg);
  button.disabled=!!msg||!!chat.pending;
  status.textContent=msg||chat.pending?'Konuşma sürüyor':toggle.checked?'Yeni bir olay bekleniyor':'Otomatik sohbet kapalı';
 }
 button.onclick=()=>pulse(true);
 a.pulse23=()=>pulse(false);
}
