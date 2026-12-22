import { onay } from './Onay.js';
import {Memory24} from './Memory24.js';
import {topics} from './Atlas23.js';
import {canRequest,dateLike} from './Curiosity27.js';
import {crossrefSummary} from './Facts28.js';
const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
const source=(title,url)=>{
 const a=el('a',title);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
};
export async function papers(topic,signal){
 const url='https://api.crossref.org/works?rows=3&select=title,DOI&query.title='+encodeURIComponent(topic);
 const res=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
 if(!res.ok)throw Error('Crossref');
 const items=(await res.json()).message.items;
 return items.filter(i=>typeof i.title?.[0]==='string'&&/^10\.\d+\//.test(i.DOI)).map(i=>({title:i.title[0].slice(0,130),url:'https://doi.org/'+i.DOI}));
}
export async function lookup(topic,signal){
 const opts={signal,credentials:'omit',referrerPolicy:'no-referrer'};
 const params=new URLSearchParams({action:'query',generator:'search',gsrsearch:topic,gsrlimit:'3',prop:'extracts|links',exintro:'1',explaintext:'1',exlimit:'3',exchars:'550',plnamespace:'0',pllimit:'24',format:'json',formatversion:'2',origin:'*'});
 const url='https://tr.wikipedia.org/w/api.php?'+params;
 const res=await fetch(url,opts);
 if(!res.ok)throw Error('HTTP '+res.status);
 const pages=(await res.json()).query?.pages||[];
 const page=pages.sort((a,b)=>a.index-b.index).find(p=>p.extract?.trim());
 if(!page)throw Error('empty');
 return {title:page.title,summary:page.extract.slice(0,550).replace(/([.!?])[^.!?]*$/, '$1'),url:'https://tr.wikipedia.org/?curid='+Number(page.pageid),links:(page.links||[]).map(x=>x.title).filter(x=>x&&x.length<=55&&!/^\d/.test(x))
  .sort((a,b)=>Number(page.extract.toLocaleLowerCase('tr').includes(b.toLocaleLowerCase('tr')))-Number(page.extract.toLocaleLowerCase('tr').includes(a.toLocaleLowerCase('tr')))).slice(0,10)};
}
export function researchPanel(a){
 const panel=el('section','');panel.className='section-card research23';
 panel.innerHTML='<h3 class="section-title">Dünya rehberi</h3><select aria-label="Bahçedeki nesne"></select><p class="fact23"></p><button class="describe23">Karaktere sor</button><h3 class="section-title">İnternet araştırması</h3><form><input aria-label="Araştırma konusu" maxlength="80" required><button class="primary">Araştır</button></form><label><input type="checkbox" id="net23" checked> GEN-01 ve Ulaş kendileri araştırsın</label><small>Türkçe Vikipedi ve Crossref’e konu başlığı gönderilir. Sohbet geçmişi gönderilmez. Otomatik modda dakikada en fazla bir arama yapılır. Sayfa kapandığında durur.</small><div class="source23" aria-live="polite"></div><details><summary>Önceki kaynaklar</summary><div class="past23"></div></details>';
 const $=q=>panel.querySelector(q),select=$('select'),box=$('.source23'),form=$('form'),input=$('form input'),auto=$('#net23'),past=$('.past23');
 try{auto.checked=localStorage.getItem('genesis.net23')!=='off'}catch{}
 const groups=a.atlas.groups;
 groups.forEach((g,i)=>{const option=el('option',g.name);option.value=i;select.append(option)});
 const sync=()=>{const g=groups[select.selectedIndex];$('.fact23').textContent=a.atlas.describe(g,a.pair.which);input.value=g.topic;};
 select.onchange=sync;sync();
 $('.describe23').onclick=()=>{sync();const g=groups[select.selectedIndex];pick.selectedIndex=a.pair.which;mem.note(a.pair.which,'Dünya',g.name,g.fact);a.event22('curious',$('.fact23').textContent,a.pair.which)};
 const seen=new Set(),history=[];let pending=null,deadline=performance.now()+9000,turn=0,latest=null;
 const mem=a.memory24=new Memory24();
 const previous=mem.rows.find(r=>r.url);if(previous)turn=1-previous.who;
 const journal=el('details',''),heading=el('summary',''),pick=el('select',''),list=el('div',''),hint=el('p','');
 journal.className='journal24';pick.setAttribute('aria-label','Anı defteri sahibi');
 const names=['GEN-01','Ulaş'];
 names.forEach(n=>pick.append(el('option',n)));
 journal.append(heading,pick,hint,list);panel.prepend(journal);
 // Aşama 27: aday konular merak puanıyla sıralanır (bilinmeyen, önceki hata, ilişki, yenilik, bekleme)
 const plan=who=>{
  const cur=a.curiosity27;if(!cur)return mem.plan(who,who?[...topics].reverse():topics,seen);
  const own=mem.rows.filter(r=>r.who===who),known=new Set([...seen].map(t=>t.toLocaleLowerCase('tr')));
  for(const r of own){known.add(r.title.toLocaleLowerCase('tr'));known.add(r.topic.toLocaleLowerCase('tr'))}
  const fresh=t=>t&&!known.has(t.toLocaleLowerCase('tr')),cands=[];
  for(const w of cur.wishes.filter(x=>x.who===who))if(fresh(w.topic))cands.push({kind:'wish',topic:w.topic});
  for(const r of own.filter(r=>r.url))for(const t of r.next.filter(fresh)){
   const words=(r.title+' '+r.summary).toLocaleLowerCase('tr');
   cands.push({kind:'link',topic:t,from:r.title,related:!dateLike(t)&&t.toLocaleLowerCase('tr').split(/\s+/).some(w=>w.length>3&&words.includes(w.slice(0,Math.max(4,w.length-2))))});
  }
  for(const t of topics)if(fresh(t))cands.push({kind:'seed',topic:t});
  const p=cur.pick(who,cands,{enabled:auto.checked});
  return p?{topic:p.topic,why:p.why}:null;
 };
 function paint(){
  const who=pick.selectedIndex,rows=mem.rows.filter(r=>r.who===who),p=plan(who);
  heading.textContent='Anı defteri · '+mem.rows.length+(mem.temp?' · Geçici':'');
  hint.textContent=(mem.temp?'Cihaz kaydı başarısız. ':'Bu tarayıcıda · ')+rows.length+'/80 anı. '+(p?'Sıradaki sorum “'+p.topic+' nedir?” '+p.why:'');
  list.replaceChildren();
  if(!rows.length)list.append(el('small','Bir anı eklemek için aşağıdan bir nesne seç ve “Karaktere sor”a bas. Sohbette seçtiğin karakter kaydeder.'));
  for(const r of rows){
   const card=el('details','');
   card.append(el('summary',r.title+' · '+new Date(r.time).toLocaleDateString('tr-TR')),el('small',r.kind+' · '+new Date(r.time).toLocaleTimeString('tr-TR')),el('p',r.summary));
   if(r.url)card.append(source('Kaynağı aç ↗',r.url));
   const forget=el('button','Anıyı sil');forget.onclick=async()=>{if(await onay('Sadece bu günlük kaydı silinsin mi?'))mem.forget(r)};
   card.append(forget);list.append(card);
  }
 }
 pick.onchange=paint;mem.changed=paint;paint();
 mem.question=who=>{const p=plan(who);return p?'“'+p.topic+' nedir?” '+p.why:'Şu an yeni bir sorum yok.'};
 function show(r){
  box.replaceChildren(el('strong',r.title),el('p',r.summary),source(r.crossref?'Crossref · Kaynağı aç ↗':'Vikipedi · Kaynağı aç ↗',r.url));
  if(r.papers?.length){
   const more=el('details','');more.append(el('summary','İlgili yayınlar · Crossref'));
   for(const paper of r.papers)more.append(source(paper.title+' ↗',paper.url));box.append(more);
  }
  box.append(source('Web’de daha fazla ara ↗','https://www.google.com/search?q='+encodeURIComponent(r.title)));
  for(const t of r.links.slice(0,3)){const b=el('button',t);b.onclick=()=>{input.value=t;search(t)};box.append(b)}
 }
 async function search(topic,background=false){
  topic=topic.trim().slice(0,80);if(!topic)return;
  if(pending){if(background)return;pending.abort()}
  const who=background?turn%2:a.pair.which;const controller=new AbortController();pending=controller;
  if(background)a.curiosity27?.asked(who,topic);
  const timer=setTimeout(()=>controller.abort(),12000);
  deadline=performance.now()+60000;
  box.replaceChildren(el('p','Araştırılıyor · '+topic));
  try{
   const articles=papers(topic,controller.signal).catch(()=>[]);
   const r=await lookup(topic,controller.signal).catch(async e=>{
    const results=await articles;
    if(!results.length)throw e;
    return {title:topic,summary:crossrefSummary(results[0].title),url:results[0].url,links:[],crossref:true};
   });
   if(controller!==pending||controller.signal.aborted)return;
   seen.add(topic);seen.add(r.title);if(background)turn++;
   a.curiosity27?.succeed(who,topic);
   mem.note(who,r.crossref?'Crossref':'Vikipedi',r.title,r.summary,{url:r.url,topic,next:background?r.links:[]});
   a.facts28?.add(r.crossref?{who,subject:topic,predicate:'yayın başlığı',value:r.summary.match(/“(.*)”/)?.[1]||r.title,origin:'kaynak',source:{type:'Crossref',...(/^https:\/\/doi\.org\//.test(r.url)?{url:r.url}:{})}}
    :{who,subject:r.title,predicate:'tanım',value:r.summary.split(/(?<=[.!?])\s/)[0].slice(0,300),origin:'kaynak',source:{type:'Vikipedi',...(/^https:\/\/tr\.wikipedia\.org\//.test(r.url)?{url:r.url}:{})}});
   history.unshift(r);history.length=Math.min(12,history.length);
   past.replaceChildren();
   for(const row of history.slice(1)){const b=el('button',row.title);b.onclick=()=>show(row);past.append(b)}
   latest={...r,who};show(r);
   r.papers=await articles;
   if(controller===pending&&box.querySelector('strong')?.textContent===r.title)show(r);
  }catch(e){
   if(controller!==pending)return;
   box.replaceChildren(el('p',e.message==='empty'?'Bu konuyla ilgili özet bulunamadı.':'Çevrimiçi kaynağa ulaşılamadı.'),
    source('Vikipedi’de ara ↗','https://tr.wikipedia.org/wiki/Özel:Ara?search='+encodeURIComponent(topic)),
    source('Web’de ara ↗','https://www.google.com/search?q='+encodeURIComponent(topic)));
   if(background){a.curiosity27?.fail(who,topic);turn++;paint()}
  }finally{clearTimeout(timer);if(pending===controller)pending=null}
 }
 form.onsubmit=e=>{e.preventDefault();search(input.value)};
 auto.onchange=()=>{
  try{localStorage.setItem('genesis.net23',auto.checked?'on':'off')}catch{}
  a.interrupt23?.();
  if(!auto.checked){if(pending){pending.abort();pending=null;box.textContent='Araştırma durduruldu.'}latest=null;return}
  a.research23.pulse(performance.now());
 };
 a.research23={
  pulse(now){
   if(!canRequest({enabled:auto.checked,hidden:document.hidden,paused:a.paused,pending:!!pending,now,lastRequest:deadline-60000})||now<deadline)return;
   const p=plan(turn%2);
   if(p)search(p.topic,true);else {turn++;seen.clear();deadline=now+60000}
  },
  take(){const r=latest;latest=null;return r},
  get last(){return history[0]},
  ask(topic){search(topic);return '“'+topic+'” konusunu araştırıyorum. Sonucu ve kaynağını Dünya bölümünde görebilirsin.'}
 };
 return panel;
}
