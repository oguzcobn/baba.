const {test}=require('node:test');
const assert=require('node:assert/strict');
const {boot,ROOT}=require('../harness.cjs');
const src=require('node:fs').readFileSync(ROOT+'/js/career.js','utf8');
const code=src.slice(src.indexOf('function seasonScript('),src.indexOf('function liveMatch('));
const document={createElement:()=>({dataset:{},setAttribute(){},append(...kids){this.kids=kids}})};
const api=lang=>new Function('T','hash','document',code+';return {seasonScript,matchCommentator,broadcastScript,clubArchive}')(
 (tr,en)=>lang==='en'?en:tr,()=>3,document);
const {seasonScript,matchCommentator}=api('tr');

test('Spiker – 34 hafta, iki takım, sadece maç öncesi sezon verileri',()=>{
 const t=boot(47); t.open(); t.C._create('club','ts');
 for(let i=0;i<34;i++){
   const s=t.C.state(), teams=s.teams, club=id=>teams.find(t=>t.id===id);
   const [hi,ai]=s.fix[i].find(pair=>pair.includes('ts'));
   const home=club(hi),away=club(ai),before=JSON.stringify([s.table,s.results,s.fix]);
   const lines=seasonScript(s,home,away,teams,false);
   assert.ok(lines[0].includes(home.name) && lines[0].includes(away.name));
   assert.ok(lines[1].includes(home.name) && lines[2].includes(away.name));
   assert.ok(!/undefined|NaN|null/.test(lines.join(' ')));
   if(i===0)assert.doesNotMatch(lines.join(' '),/puan|sırada|gol attı/);
   else assert.ok(lines[0].includes(home.name+' '+s.table[hi].pts+', '+away.name+' ise '+s.table[ai].pts+' puan'));
   const prev=s.results.flat().find(r=>r.h===ai&&r.a===hi);
   if(prev)assert.ok(lines.some(x=>x.includes(away.name+' '+prev.gh+'–'+prev.ga+' '+home.name)));
   assert.equal(JSON.stringify([s.table,s.results,s.fix]),before);
   t.C._sim(1);
 }
});
test('Spiker – iç/dış saha, form, sonraki hafta, sonuç sızıntısı ve dil',()=>{
 const teams=[{id:1,name:'Bordo'},{id:2,name:'Mavi'},{id:3,name:'Yeşil'}];
 const s={year:2026,week:2,fix:[[],[],[[1,2]],[[2,3]]],
   results:[[{h:1,a:2,gh:2,ga:0}],[{h:1,a:2,gh:1,ga:1}],[{h:1,a:2,gh:88,ga:92}]],
   table:{1:{p:2,w:1,pts:4,gf:3,ga:1,form:['G','B']},2:{p:2,w:0,pts:1,gf:1,ga:3,form:['M','B']}}};
 const args=[s,teams[0],teams[1],teams,false], tr=seasonScript(...args).join(' ');
 assert.match(tr,/Bordo bu sezon iç sahada oynadığı 2 lig maçında 4 puan/);
 assert.match(tr,/Mavi bu sezon deplasmanda oynadığı 2 lig maçında 1 puan/);
 assert.match(tr,/Mavi bir sonraki lig maçında Yeşil/);
 assert.doesNotMatch(tr,/88|92/);
 assert.match(api('en').seasonScript(...args).join(' '),/unbeaten/);
});
test('Spiker – gol önceliği, yarıda kalan bilgi, donan saat ve kart',()=>{
 const c=matchCommentator(['A','B'],()=> 'Skor'), [,copy]=c.bar.kids;
 assert.equal(copy.textContent,'A');
 c.say(1,'Pas');assert.equal(copy.textContent,'A');
 c.say(2,'Gol!','goal');c.advance(0);c.say(2,'Şut','miss');
 assert.equal(copy.textContent,'Gol!');
 c.advance(3500);assert.equal(copy.textContent,'A');
 c.advance(4200);assert.equal(copy.textContent,'B');
 c.say(14,'Kart','red');assert.equal(copy.textContent,'Kart');
 c.advance(4600);assert.equal(copy.textContent,'B');
});

test('Spiker – canlı maçta saha katmanına bağlanır, normal mod değişmez',()=>{
 const source=require('node:fs').readFileSync(ROOT+'/js/match2d.js','utf8');
 const ctx=new Proxy({}, {get:(o,k)=>o[k]||(()=>ctx)});
 const nodes=new Map();
 const node=()=>({classList:{add(){},remove(){}},style:{setProperty(){}},
   getContext:()=>ctx,appendChild(el){this.child=el},insertAdjacentHTML(){},remove(){},
   querySelector(k){ if(!nodes.has(k))nodes.set(k,node());return nodes.get(k); }});
 const engine=new Function('document','window','requestAnimationFrame','cancelAnimationFrame',source+';return Match2D')(
   {createElement:node,removeEventListener(){}},{},()=>1,()=>{});
 const side=name=>({name,short:name,c1:'#533aaa',c2:'#eeeeee',slots:[],
   xi:['KL','BK','ST','ST','BK','OS','OS','OS','KN','KN','FV'].map((pos,i)=>({pos,name:name+i,r:70}))});
 for(const enabled of [true,false]){
   nodes.clear();
   const mount=node(), commentator=enabled?matchCommentator(['Sezon'],()=> 'Maç'):null;
   const live=engine.show({live:true,mount,commentator,home:side('A'),away:side('B'),ev:[],gh:0,ga:0,lh:1,la:1});
   live.setMin(1);
   assert.equal(mount.child.querySelector('.m2d-pitch').child,commentator?.bar);
   live.pause(true);live.close();
 }
});

test('Spiker – 18 kulübün arşivi, iki ilk on bir ve sezon başı',()=>{
 const t=boot(77); t.open(); t.C._create('club','ts');
 const s=t.C.state(), tr=api('tr'), en=api('en');
 assert.equal(s.teams.length,18);
 for(const home of s.teams){
   const away=s.teams.find(c=>c.id!==home.id);
   const lineup=club=>({xi:club.me ? s.xi.map(id=>s.squad.find(p=>p.id===id)) :
     s.uni.squads[club.id].slice(0,11).map(([name,pos,r],i)=>({name,pos,r,num:i+1}))});
   const picks={home:lineup(home),away:lineup(away)};
   for(const lang of [tr,en]){
     const lines=lang.broadcastScript(s,home,away,s.teams,false,picks,{});
     for(const [i,key] of ['home','away'].entries()){
       assert.equal(lines[i+1].kind,'player');
       assert.ok(picks[key].xi.some(p=>lines[i+1].txt.includes(p.name)));
       assert.equal(lines[i+3].kind,'archive');
       assert.ok(lines[i+3].txt.includes([home,away][i].name));
     }
     assert.doesNotMatch(JSON.stringify(lines),/undefined|NaN/);
   }
 }
});
test('Spiker – doğru takıma ait gol ve asistler, geçmiş sezon ve bilinmeyen kulüp',()=>{
 const {broadcastScript}=api('tr');
 const home={id:'me',me:true,name:'Mavi'}, away={id:'x',name:'Kıyı'};
 const s={season:2,year:2027,week:1,table:{me:{p:1,w:1,pts:3},x:{p:1,w:0,pts:0}},
   squad:[{name:'Ali',age:20}],history:[{year:2026,league:'L',rank:2}],
   uni:{clubs:{x:{h:[[2026,'L',7]]}},squads:{x:[['Can','OS',71,23]]}},
   lg:{Ali:{g:2,a:1,c:'me'},Can:{g:5,a:2,c:'other'},Bek:{g:8,a:1,c:'x'}}};
 const picks={home:{xi:[{name:'Ali',num:9,pos:'FV'}]},away:{xi:[{name:'Can',num:8,pos:'OS'}]}};
 const before=JSON.stringify(s),lines=broadcastScript(s,home,away,[home,away],false,picks,{L:'Lig'});
 assert.match(lines[1].txt,/Ali.*2 gol, 1 asist/);
 assert.match(lines[2].txt,/Can.*23 yaşında/);
 assert.doesNotMatch(JSON.stringify(lines),/5 gol|Bek|archive/);
 assert.equal(lines[3].kind,'career');assert.match(lines[3].txt,/2026.*2\. oldu/);
 assert.match(lines[4].txt,/2026.*7\. oldu/);
 assert.equal(JSON.stringify(s),before);
});
test('Spiker – arşiv etiketi ve yarım kalan anlatım',()=>{
 const c=matchCommentator([{kind:'archive',txt:'Tarih'},{kind:'player',txt:'Oyuncu'}],()=> 'Skor');
 const [tag,copy]=c.bar.kids;
 assert.equal(tag.textContent,'ARŞİV');
 c.say(3,'Gol','goal'); c.advance(3600);
 assert.equal(copy.textContent,'Tarih');assert.equal(tag.textContent,'ARŞİV');
 c.advance(4000);assert.equal(tag.textContent,'OYUNCU');
});
