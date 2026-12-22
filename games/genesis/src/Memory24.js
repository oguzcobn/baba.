const key='genesis.journal.24';
const norm=t=>t.trim().toLocaleLowerCase('tr');
const safeURL=u=>/^https:\/\/(tr\.wikipedia\.org|doi\.org)\//.test(u);
const kinds=['Dünya','Öğretim','Vikipedi','Crossref'];
export class Memory24{
 constructor(storage){
  this.rows=[];this.temp=false;
  try{
   this.store=storage??globalThis.localStorage;
   const rows=JSON.parse(this.store.getItem(key)||'[]');
   if(Array.isArray(rows))this.rows=rows.filter(r=>r&&[0,1].includes(r.who)&&kinds.includes(r.kind)&&
    ['title','summary','topic','url'].every(k=>typeof r[k]==='string')&&(!r.url||safeURL(r.url))&&Number.isFinite(r.time)&&
    Array.isArray(r.next)&&r.next.every(t=>typeof t==='string'&&t.length<=55)).slice(0,160);
  }catch{this.temp=true}
 }
 save(){
  try{this.store.setItem(key,JSON.stringify(this.rows));this.temp=false}catch{this.temp=true}
  this.changed?.();
 }
 note(who,kind,title,summary,{url='',topic=title,next=[]}={}){
  const row={who,kind,title:title.slice(0,120),summary:summary.slice(0,550),url:safeURL(url)?url:'',topic,next:next.slice(0,5),time:Date.now()};
  let n=1;
  this.rows=[row,...this.rows.filter(r=>r.who!==who||(!(r.kind===kind&&norm(r.title)===norm(row.title))&&++n<=80))];
  this.save();
 }
 forget(row){this.rows=this.rows.filter(r=>r!==row);this.save()}
 plan(who,topics,seen=new Set()){
  const known=new Set([...seen].map(norm));
  const own=this.rows.filter(r=>r.who===who&&r.url);
  for(const r of own){known.add(norm(r.topic));known.add(norm(r.title))}
  const fresh=t=>t&&!known.has(norm(t));
  const seed=topics.find(fresh);
  if(own.length%2||!seed){
   for(const r of own){
    const link=r.next.find(fresh);
    if(link)return {topic:link,why:'“'+r.title+'” yazısında karşıma çıktı.'};
   }
  }
  if(seed)return {topic:seed,why:'Dünya rehberimizden seçtim.'};
 }
 recall(who,q){
  const m=q.match(/^(?:hatırla|anımsa) (.+)$/);
  if(!m&&!['ne hatırlıyorsun','son ne öğrendin','son anın ne','dün ne öğrendin'].includes(q))return;
  const d=new Date();d.setDate(d.getDate()-1);
  const r=this.rows.find(r=>r.who===who&&(!m||norm(r.title+' '+r.topic).includes(m[1]))&&
   (!q.startsWith('dün ')||new Date(r.time).toDateString()===d.toDateString()));
  if(!r)return 'Günlüğümde buna uygun bir anı bulamadım.';
  return new Date(r.time).toLocaleDateString('tr-TR')+' · '+r.kind+' · '+r.title+' — '+r.summary.slice(0,170)+(r.summary.length>170?'…':'');
 }
}
