import {mountSocial} from './Social23.js';
import {parseIntent} from './Intent38.js';
import {PLACES} from './Nav30.js';
import {concepts} from './vision/Concept21.js';
const key='genesis.talk.10';
const norm=s=>s.trim().toLocaleLowerCase('tr').replace(/[.!?,]+$/,'').replace(/\s+/g,' ');
// Aşama 38: önce yerel niyet çözümleme; anlaşılan kanonik komut asıl işleyiciye gider
export function answer(a,input,send){
 const I=parseIntent(input,PLACES.map(p=>p.name));
 if(I.who!=null&&a.pair&&I.who!==a.pair.which)a.pair.switch?.(I.who);
 if(I.ask)return I.ask;
 const q0=norm(input);
 if(I.cmd&&I.cmd!==q0){a.lastIntent38={from:input,cmd:I.cmd};const r=answer0(a,I.cmd,send);return r==null?r:`(Anladığım: “${I.cmd[0].toLocaleUpperCase('tr')+I.cmd.slice(1)}”) ${r}`}
 if(I.who!=null&&I.cmd==null&&!I.from.replace(/^(gen-?01|gen 01|ulaş|ulas)[, ]*|[, ]*(gen-?01|gen 01|ulaş|ulas)$/g,'').trim())return a.pair?.which?'Efendim? Buradayım!':'Dinliyorum.';
 return answer0(a,input,send);
}
function answer0(a,input,send){
 const q=norm(input),v=a.visor,o=v.selected(),m=a.motorLearning;
 const memo=a.memory24;
 if(/^(kaç yaşındasın|yaşın kaç)$/.test(q)&&a.persona27)return a.persona27.intro(a.pair.which);
 if(/^(neden (bunu )?sordun|neden merak ettin)$/.test(q))return document.getElementById('why27')?.textContent||'Henüz kendi aramızda bir soru sormadık.';
 // Aşama 28: köken alanlı bilgiler, öğretim beyanı ve çelişkiler
 if(a.facts28){
  const F=a.facts28,w=a.pair.which;
  if(/^(neler çelişiyor|çelişkiler|çelişki var mı)$/.test(q)){const cs=F.conflicts(w);return cs.length?cs.slice(0,3).map(c=>F.answer(w,c.subject,c.predicate)).join(' '):'Kayıtlarımda çelişen bilgi yok.'}
  const col=q.match(/^(.{2,30}?) (turuncu|mavi|mor)(dur|dür|dir|dır)?$/);
  let subj=col?col[1].replace(/^bu(nun)? /,''):'';if(/^(bu|o|şu)$/.test(subj))subj=o?.name||a.context26?.context(w).object||'';
  if(col&&subj){const c=F.add({who:w,subject:subj,predicate:'renk',value:col[2][0].toLocaleUpperCase('tr')+col[2].slice(1),origin:'öğretim',source:{type:'Oğuzhan'}});
   if(c){const cf=F.conflicts(w).find(x=>x.subject===c.subject&&x.predicate==='renk');return 'Not ettim: '+c.subject+' rengi '+c.value+' (kaynak: senin öğretimin).'+(cf?' Ama kayıtlarımla çelişiyor: '+F.answer(w,c.subject,'renk').replace(/^.*?renk: kayıtlar çelişiyor — /,''):'')}}
  const ab=q.match(/^(.{2,30}?) (hakkında ne biliyorsun|hakkında ne biliyoruz|ne renk|nasıl bir şey)$/);
  if(ab){const subj=ab[1].replace(/^(bu|o)(nun)? /,''),r=F.answer(w,subj,ab[2]==='ne renk'?'renk':null);if(r)return r}
 }
 const c26=a.context26?.answer(input,a.pair.which,{selected:o?.name});if(c26)return c26;
 if(memo){
  if(q==='neyi merak ediyorsun'||q==='ne araştıracaksın')return memo.question(a.pair.which);
  const recalled=memo.recall(a.pair.which,q);if(recalled)return recalled;
 }
 // Aşama 29: "X nerede?" önce karakterin kendi gözlemiyle; rehber bilgisi ayrıca ve etiketli verilir
 const wq=q.match(/^(.{1,30}?) (nerede|nerde)$/);
 if(wq&&a.space29){const w=a.pair.which;let obj=wq[1].replace(/^(en yakın )/,'');if(/^(o|onu|bu)$/.test(obj))obj=a.context26?.context(w).object||'';
  const objs=a.context26?.objectsIn(obj,w)||[],name=objs[0]||obj,own=name&&a.space29.where(w,name);
  if(own){a.context26?.setObject(w,name);return own}
  const guide=a.atlas?.answer(q,w);if(guide)return 'Kendi gözlem kaydım yok. Rehbere göre (sahne bilgisi, benim gözlemim değil): '+guide;
 }
 const fact=a.atlas?.answer(q,a.pair.which);if(fact)return fact;
 const query=q.match(/^(?:internette araştır|internette ara|araştır|araştırma yap) (.+)$/);
 if(query&&a.research23)return a.research23.ask(query[1]);
 if(q==='ne araştırdın'){const r=a.research23?.last;return r?r.title+' · '+r.summary.slice(0,220)+'… Kaynak Dünya bölümünde.':'Henüz çevrimiçi bir sonuç almadım.'}
 const face=a.face22?.(),personal=face?.respond(q);
 if(personal)return personal;
 if(q==="bu neye benziyor"||q==="hangi kategori"){
  const result=concepts(v.eye.memory,o);
  face?.react(result.name?'happy':'unsure');return result.answer;
 }
 if(q==="kavramların neler")return concepts(v.eye.memory).summary;
 const s13=a.stage13?.command(q);if(s13!==undefined)return s13;
 if(/^(seviyen ne|seviyeniz ne|seviye|ne kadar geliştin|ne kadar geliştiniz|bilincin var mı|bilinçli misin)\??$/.test(q)&&a.seviyeText)return /bilin/.test(q)?'Hayır. Bilincim yok; kurallar ve küçük öğrenme modelleriyle çalışan bir simülasyonum. '+a.seviyeText(a.pair.which):a.seviyeText(a.pair.which);
 if(a.day36&&/^(saat kaç|bugün ne yaptık|gün özeti|hava nasıl)$/.test(q)){const D=a.day36;if(/hava/.test(q))return `Hava ${D.weather.name}. Etkisi yalnız ışık`+(D.weather.outdoor?'.':' ve dışarı keşfin yerine dinlenme.');if(/saat/.test(q))return `Gün ${D.day}, saat ${D.clock()}: ${D.phase().name}.`+(a.life36.on?'':' (Günlük yaşam kapalı; saat durmuş.)');return D.summaries.at(-1)?.text||'Bugünün olayları: '+(Object.entries(D.counts).map(([k,v])=>v+' '+k).join(', ')||'henüz yok')+'.'}
 if(a.share35&&/^(aktarımlar|kim kime ne anlattı|bilgi aktarımları)$/.test(q))return a.share35.summary();
 if(a.kamera){if(/^((3b |oyun(un)? )?hız(ı|ın|ımız)?( nasıl| kaç| ne| ne durumda)?|fps|kamera ajanı|kam-?03|kare hızı( kaç)?)$/.test(q))return a.kamera.report();if(/^(kamera(ya)? (ol|geç)|kamera ajanına geç|kameradan bak)$/.test(q))return a.kamera.setView(true)?'KAM-03: Şimdi benim gözümden bakıyorsun.':'KAM-03: Bu tarayıcıda 3B kapalı; harita görünümünde kalıyoruz.';if(/^(kameradan çık|kamerayı bırak)$/.test(q)){a.kamera.setView(false);return 'KAM-03: Çekimi dışarıdan sürdürüyorum.'}}
 if(a.antrenman&&/^(antrenman( yap| başlat)?|kendi kendine çalış(ın)?)$/.test(q)){if(a.antrenman.running)return 'Antrenman zaten sürüyor.';setTimeout(()=>a.antrenman.start(),0);return 'Antrenman başlıyor: sırayla gerçek işler yapacağız; Seviye sekmesinden izleyebilirsin.'}
 if(a.antrenman&&/^antrenmanı? (durdur|bitir)$/.test(q)){a.antrenman.stop();return 'Antrenmanı durdurdum.'}
 if(a.ramp34){if(/^rampa deneyi( yap| başlat)?$/.test(q))return a.ramp34.start();if(/^rampa deneyini? (durdur|bitir)$/.test(q))return a.ramp34.stop();if(/^rampa deneyi(nin)? (sonucu|ne durumda)$/.test(q))return a.ramp34.lab?a.ramp34.lab.summary().text:'Henüz rampa deneyi yapılmadı. “Rampa deneyi yap” yazabilirsin.'}
 if(a.lastCmd&&(/ (git|al|kaldır|it|ittir|götür|taşı|getirin|götürün)$/.test(q))){a.lastCmd[a.pair.which]=q;if(!a.retrying)a.duyguChain[a.pair.which]=0}
 if(a.joint33cmd){const r=a.joint33cmd(a.pair.which,q);if(r)return r}
 if(a.obj32){const r=a.obj32(a.pair.which,q);if(r)return r}
 const social=a.pair.command(q);if(social!==undefined)return social;
 if(/^(elinde ne var|ne taşıyorsun)$/.test(q)&&a.hands32){const id=a.hands32.carrying(a.pair.which);return id?'Elimde '+(String(id).includes('cube')?'bir küp':'bir top')+' var.':'Elimde bir şey yok.'}
 if(/ git$/.test(q)&&a.go30){const r=a.go30(a.pair.which,q);if(r)return r}
 if(/^(ne yapıyorsun|hedefin ne|neden (şarja gidiyorsun|bekliyorsun|bunu yapıyorsun|bu hedef))$/.test(q)&&a.goals31)return (a.paused?'Simülasyon duraklatılmış; zaman donuk. ':'')+a.goals31.explain();
 if(/^(karar geçmişi|kararların)$/.test(q)&&a.goals31){const h=a.goals31.history(3);return h.length?h.join(' · '):'Henüz karar kaydım yok.'}
 if(/^(rota|neredesin|yol durumu)$/.test(q)&&a.nav30){const A=a.nav30[a.pair.which].active;if(!A)return 'Şu an bir rota izlemiyorum.';const P=a.nav30agents[a.pair.which].pos();let L=0,prev=P;for(const q of A.path.slice(A.idx)){L+=Math.hypot(q.x-prev.x,q.z-prev.z);prev=q}return A.name+' hedefine gidiyorum; rotada yaklaşık '+L.toFixed(1).replace('.',',')+' m kaldı.'}
 if(/^(merhaba|selam)$/.test(q))return 'Merhaba! Ben GEN-01. Bugün ne keşfedelim?';
 if(/^(yardım|ne yapabilirsin)$/.test(q))return 'Merhaba! “Bu nedir?”, “Buna top denir”, “Ne öğrendin?”, “Topa yaklaş”, “Banka git”, “Topu al”, “Topu banka götür”, “Birlikte topu banka getirin”, “Bırak”, “Keşfet”, “Enerjin ne kadar?” veya “Dur” yazabilirsin.';
 if(/^(dur|durdur|bekle)$/.test(q)){
  const had=a.stop30?.('kullanıcı');
  m.stopTest(false);a.env.trainingActive=false;a.motor.setWaypoint(null);
  if(!a.paused)document.getElementById('pause-btn').click();
  return (had?'Rotayı iptal ettim; yeniden başlamayacak. ':'')+'Simülasyonu duraklattım. “Devam” ile süren fizik işlemini sürdürebilirsin.'
 }
 if(/^devam( et)?$/.test(q)){
  if(a.paused)document.getElementById('pause-btn').click();return 'Simülasyon açık.'
 }
 if(/^(enerji|şarj)/.test(q))return 'Enerjim %'+Math.round(a.sensors.energy)+(a.sensors.isCharging?' ve şarj oluyorum.':'.');
 if(/^(ne öğrendin|ne biliyorsun|hafıza|kelimeler)$/.test(q))return [...new Set(v.eye.memory.map(e=>e.name))].join(', ')||'Henüz isim öğrenmedim.';
 if(/^(ne görüyorsun|ne goruyorsun|bu ne|bu nedir|bu ne demek)$/.test(q)){
  face?.react(!o?'unsure':o.name?'happy':'curious');
  if(o?.name)a.context26?.setObject(a.pair.which,o.name);
  {const id29=o&&a.blob29?.get(a.pair.which+':'+o.id);if(id29)a.space29?.setFocus(a.pair.which,id29)}
  if(!o)return 'Ayırt edebildiğim bir renk bölgesi yok. Vizörde bir kutu belirdiğinde tekrar sor.';
  if(!o.name&&a.renderer?.flat){
   if(o.color==='Turuncu'&&o.shape==='yuvarlak')return 'Haritada turuncu bir top seçtin. Kauçuk toplar yuvarlanıp sekebilir.';
   if(['Mavi','Mor'].includes(o.color)&&o.shape==='köşeli')return 'Haritada seçtiğin nesne bir küp. İtilirse yer değiştirebilir.';
  }
  return (v.frozen?'Dondurulan karede':a.renderer?.flat?'Yakın haritada':'Vizörde')+' seçili bölge '+o.color.toLocaleLowerCase('tr')+' ve '+o.shape+'. '+(o.name?'Öğrettiğin “'+o.name+'” örneğine benziyor.':'Bunun adı ne? “Buna top denir” gibi yazabilirsin.')
 }
 let match=q.match(/^buna (.{1,30}) denir$/)||q.match(/^(?:bu bir|bunun adı) (.{1,30})$/);
 if(match){
  if(!o)return 'Önce vizörde renkli bir kutu seç.';
  face?.react(o.name&&norm(o.name)!==match[1]?'surprised':'happy');
  {const id29=o&&a.blob29?.get(a.pair.which+':'+o.id);if(id29)a.space29?.setFocus(a.pair.which,id29)}
  if(a.context26)a.context26.via='sohbette';v.eye.teach(o,match[1]);o.name=match[1];v.save();v.paint();
  memo?.note(a.pair.which,'Öğretim',o.name,'Bana öğrettiğin örneğin rengi '+o.color+', şekli '+o.shape+'.');
  return '“'+o.name+'” adını '+o.color.toLocaleLowerCase('tr')+' örnekle eşleştirdim.'+(v.temp?' Bu kayıt geçici.':'')
 }
 if(/^(keşfet|keşfi başlat|etrafı keşfet|topa yaklaş|topa git|topu bul)$/.test(q)){
  if(a.paused)return 'Önce “Devam” yaz.';
  if(a.sensors.energy<20)return 'Enerjim düşük. Önce şarj istasyonuna gitmeliyim.';
  if(a.env.activeTrial||a.env.trainingActive)return 'Önce atış eğitiminin bitmesini bekle veya eğitimi durdur.';
  if(q.includes('keş')){
   if(!m.test?.survey)document.getElementById('go8').click();
   return m.test?.survey?'Keşfe başladım. Yeni hücreleri haritada görebilirsin.':'Keşfi başlatamadım.'
  }
  const g=a.garden,p=a.robot.position;
  const balls=[g.experimentBallId,...g.extraBallIds].map(id=>a.physics.getBodyState(id)).filter(b=>b&&b.pos.y<.35).map(b=>({id:b.id,d:Math.hypot(b.pos.x-p.x,b.pos.z-p.z)})).sort((x,y)=>x.d-y.d);
  if(!balls.length)return 'Zeminde ulaşılabilir bir top bulamadım.';
  m.stopTest(false);a.motor.setWaypoint(null);
  if(balls[0].d<.75)return 'Zaten topun yanındayım.';
  a.hud._setControlMode('autonomous');m.startTest(4,false,{id:balls[0].id,send});
  return 'Konum sensörüne göre en yakın top '+balls[0].d.toFixed(1).replace('.',',')+' m uzakta. Yaklaşmayı deniyorum.'
 }
 const heard=a.context26?.lastHeard;if(heard&&heard.who===a.pair.which&&heard.objs.length&&Date.now()-heard.time<2000)return 'Not aldım: '+heard.objs.map(x=>'“'+x+'”').join(' ve ')+'. “Onu nerede gördün?” ya da “Bunu kim öğretti?” diye sorabilirsin.';
 face?.react('unsure');
 return 'Bu ifadeyi tanımadım. Komutlar için “Yardım” yaz.'
}
export function mountTalk(a){
 const log=document.getElementById('dialog10'),input=document.getElementById('say10');
 let rows=[];try{rows=JSON.parse(localStorage.getItem(key)||'[]').filter(r=>Array.isArray(r)&&typeof r[1]==='string').slice(-40)}catch{}
 function draw(){
  log.replaceChildren();
  for(const [me,s] of rows){let p=document.createElement('p');p.textContent=(me===2?'Ulaş · ':me?'Sen · ':'GEN-01 · ')+s;p.className=me===true?'me10':me===2?'purple11':'';log.append(p)}
  log.scrollTop=log.scrollHeight
 }
 function add(s,me=false,auto=false){if(me!==true){a.speak21?.(s,me===2?1:0,auto);a.voice38?.speak(me===2?1:0,s)}rows.push([me,s]);rows=rows.slice(-40);draw();try{localStorage.setItem(key,JSON.stringify(rows))}catch{document.getElementById('memory10').textContent='Geçici'}}
 mountSocial(a,({who,mood,text})=>{
  a.face22(who).react(mood);
  add(text,who?2:false,true);
 });
 a.event22=(kind,text,who=0)=>{
  a.face22(who).react(kind);
  if(a.lineVariety)text=a.lineVariety.fix(who,text);
  add(text,who?2:false);
 };
 if(!rows.length)add('Merhaba! Ben GEN-01. Birlikte keşfe çıkalım mı?');else draw();
 function ask(s){if(!s.trim())return;add(s,true);input.value='';const r=answer(a,s,t=>add(t,a.pair.which?2:false));add(r,a.pair.which?2:false)}
 document.getElementById('form10').onsubmit=e=>{e.preventDefault();if(a.life36)a.life36.lastUser=Date.now();ask(input.value)};
 a.say10=ask;
 document.querySelectorAll('[data-say]').forEach(b=>b.onclick=()=>ask(b.textContent));
 document.getElementById('clear10').onclick=()=>{rows=[];draw();try{localStorage.removeItem(key)}catch{}}
}
