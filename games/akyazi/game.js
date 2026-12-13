const teams=DRAFT_CLUBS, ts=teams.findIndex(c=>c.id==='ts'), key='baba.akyazi.v1'
const squad=i=>teams[i].players.filter(p=>p[3]==='FC27')
const power=i=>squad(i).slice(0,11).reduce((a,p)=>a+p[2],0)/11
const order=teams.map((_,i)=>i).filter(i=>i!==ts)
const fixtures=Array.from({length:34},(_,w)=>{
 const ring=[ts,...order.slice(w%17),...order.slice(0,w%17)]
 return ring.slice(0,9).map((a,i)=>((i?i:w%17)+Math.floor(w/17))%2?[ring[17-i],a]:[a,ring[17-i]])
})
let s=JSON.parse(localStorage.getItem(key))||{w:0,cash:35,debt:40,fan:72,bonus:0,wage:0,ticket:30,coach:0,youth:0,stad:0,sign:[],sold:[],history:[],table:teams.map(()=>[0,0,0]),used:[],note:'Yönetim hedefi ilk üç. Tutarlar milyon avro, mali veriler kurgusaldır.'}
let page=s.match||s.w===34?0:4,speed=1,cam=1,elapsed=0
const $=id=>document.getElementById(id),round=n=>Math.round(n*10)/10,clamp=n=>Math.min(100,Math.max(0,n))
const home=()=>s.w%2===0, opponent=()=>fixtures[s.w]?.[0].find(i=>i!==ts)
const ranking=()=>teams.map((_,i)=>i).sort((a,b)=>s.table[b][0]-s.table[a][0]||s.table[b][1]-s.table[a][1]||s.table[b][2]-s.table[a][2])
const strength=()=>power(ts)+s.bonus+s.coach*2+Math.floor(s.youth*s.w/10)
const crowd=()=>Math.min(40800,Math.round(40800*clamp(50+s.fan*.7-s.ticket*.65+s.stad*5)/100))
const income=()=>round((home()?crowd()*(s.ticket+4*s.stad)/1e6:0)+.5+(s.partner||0)-1.1-s.wage-s.coach*.15-s.debt*.003)
function btn(str,fn,disabled=false,cls=''){return '<button class="'+cls+'" onclick="'+fn+'" '+(disabled?'disabled':'')+'>'+str+'</button>'}
const row=(a,b)=>'<div class="row"><div>'+a+'</div>'+b+'</div>'
function save(){localStorage.setItem(key,JSON.stringify(s))}
function commit(note,cost=0,fan=0){
 s.note=note;s.cash=round(s.cash-cost);s.fan=clamp(s.fan+fan);save();draw()
}
const deals=[
 ['Yerel sponsor','Haftalık +0,5 M€ · destek +6',0,6,()=>s.partner=.5],
 ['Uluslararası sponsor','Haftalık +0,9 M€ · destek −8',0,-8,()=>s.partner=.9],
 ['Teknik direktör değişimi','Güç +2 · haftalık gider +0,15',4,-4,()=>s.coach++],
 ['Akademi yatırımı','Her 10 haftada güç +1',5,4,()=>s.youth++],
 ['Loca yenileme','Bilet başına ek 4 € gelir',6,3,()=>s.stad++],
 ['Galibiyet primi','Bu maç güç +3',1,1,()=>s.prime=3],
 ['Borç öde','Borç ve faiz azalır',5,0,()=>s.debt-=5],
 ['Kredi çek','Borç +10 M€',-10,-4,()=>s.debt+=10]]
function deal(i){
 const [name,desc,cost,f,apply]=deals[i];apply();if(i<5)s.used.push(i)
 commit(name+' · '+desc,cost,f)
}
function transfer(i,j,buy){
 const [name,pos,r]=squad(i)[j],price=Math.max(2,r-66)
 if(buy){s.sign.push([i,j]);s.bonus+=r>=76?2:1;s.wage+=.12}
 else{s.sold.push(j);s.bonus-=2;s.wage-=.06}
 commit(name+(buy?' kadroya katıldı.':' satıldı.'),buy?price:-price,buy?3:-5)
}
function draw(){
 const end=s.w===34,m=s.match,locked=end||m,rank=ranking()
 $('stats').innerHTML='<div><strong>AKYAZI</strong><small>Trabzonspor · Başkanlık</small></div>'+[['Hafta',Math.min(s.w+1,34)+'/34'],['Kasa',s.cash+' M€'],['Borç',s.debt+' M€'],['Taraftar','%'+s.fan],['Güç',round(strength())],['Puan',s.table[ts][0]]].map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join('')
 $('tabs').innerHTML=['Kulüp','Transfer','Kadro','Lig','Gündem'].slice(0,locked?4:5).map((a,i)=>btn(a,'openPage('+i+')',false,page===i?'active':'')).join('')
 $('views').innerHTML=['Loca','Yayın','Kale arkası'].map((a,i)=>btn(a,'cam='+i+';draw()',false,cam===i?'active':'')).join('')
 $('news').textContent=s.note
 $('play').innerHTML=end?btn('Yeni sezon','resetGame()',false,'cta'):playbackControls(m)
 let html=''
 if(page===0&&m){
 html='<small>Maç merkezi</small><h2>'+(m.full?'Tam maç':'Gol özeti')+'</h2><div id="liveStats"></div>'
 }else if(page===0){
 html='<small>Başkanlık ofisi</small><h2>'+(end?'Sezon bitti':m?(m.full?'Tam maç':'Gol özeti'):'Haftanın kararları')+'</h2>'
 if(end)html+='<p>'+ (rank[0]===ts?'Şampiyon Trabzonspor!':(rank.indexOf(ts)+1)+'. sırada tamamladın.')+' Kongre desteği %'+clamp(s.fan+(rank.indexOf(ts)<3?15:-20)+(s.cash<0?-20:0))+'</p>'
 html+=row('Haftalık net',income()+' M€')+row('Bilet · '+crowd().toLocaleString('tr-TR')+' kişi',[15,30,50].map(n=>btn(n+'€','s.ticket='+n+';commit(\'Bilet fiyatı güncellendi.\')',locked,n===s.ticket?'active':'')).join(' '))
 html+='<p>Gişe geliri iç sahada alınır. Eksi bakiye her hafta 5 destek puanı kaybettirir.</p>'
 deals.forEach(([name,d,c],i)=>{
 if(i<2&&s.partner){if(!i)html+=row('Sponsor','+'+s.partner+' M€ / hafta');return}
 html+=row(name+'<small>'+d+'</small>',btn(s.used.includes(i)?'✓':c?c+' M€':'Seç','deal('+i+')',locked||s.used.includes(i)||c>0&&s.cash<c||i===5&&s.prime||i===6&&!s.debt||i===7&&s.debt>=80))
 })
 }else if(page<3){
 const buy=page===1
 html=buy?'<h2>Transfer listesi</h2><p>Hafta 1–6 ve 18–21 · Her imza haftalık 0,12 M€ maaş ekler. 76 ve üstü güç +2, diğerleri +1.</p>':'<h2>A takım</h2><p>Satış başına güç −2, haftalık tasarruf 0,06 M€. En fazla 5 satış.</p>'
 const list=buy?order.map(i=>[i,s.w%9]).filter(pair=>!s.sign.some(x=>String(x)===String(pair))):[...s.sign,...squad(ts).map((_,j)=>[ts,j]).filter(x=>!s.sold.includes(x[1]))]
 for(const [i,j] of list){
 const [name,pos,r]=squad(i)[j],price=Math.max(2,r-66)
 html+=row(name+'<small>'+teams[i].short+' · '+pos+' · '+r+'</small>',!buy&&i!==ts?'Yeni':btn((buy?'Al ':'Sat ')+price+' M€','transfer('+[i,j,!!buy]+')',locked||!(s.w<6||s.w>=17&&s.w<21)||(buy?s.cash<price:s.sold.length>=5)))
 }
 }else{
 html='<h2>Süper Lig</h2><small>Sıra · Takım / Averaj · Puan</small>'+rank.map((i,k)=>row((k+1)+'. '+teams[i].name,'<b>'+s.table[i][1]+'　'+s.table[i][0]+'</b>')).join('')+'<h2>Fikstür</h2>'+fixtures.map((f,i)=>row((i+1)+'. '+f[0].map(j=>teams[j].short).join(' – '),s.history[i]||'—')).join('')
 }
 $('panel').innerHTML=html;score();officePanel();if(m)loadMatch()
}
function resetGame(){if(confirm('Sezon kaydı silinsin mi?')){localStorage.removeItem(key);location.reload()}}
function liveStats(){
 const panel=$('liveStats')
 if(!panel||!currentEvent||panel.event===currentEvent)return
 panel.event=currentEvent
 const clubs=fixtures[s.w][0]
 const counts={shot:[0,0],save:[0,0],pass:[0,0],block:[0,0]}
 let list=''
 for(const e of timeline.events){
  if(e.time>clockTime)break
  const side=+(e.actor>=11)
  if(counts[e.kind])counts[e.kind][side]++
  if(e.kind==='goal')list+=row(Math.floor(e.time/60)+1+'′ · '+teams[clubs[side]].short,'Gol')
 }
 panel.innerHTML='<p>'+clubs.map(i=>teams[i].name).join(' – ')+'</p>'+
 [['Şut','shot'],['Kurtarış','save'],['Blok','block'],['Pas denemesi','pass']].map(([label,k])=>row(label,counts[k].join(' – '))).join('')+list
}
function score(){
 if(s.match)liveStats()
 const m=s.match,f=fixtures[s.w]?.[0]
 $('score').innerHTML=f?'<span>'+teams[f[0]].short+'</span><em>'+(m?m.goals.join(' : '):'VS')+'</em><span>'+teams[f[1]].short+'</span><span>'+(m?Math.floor(clockTime/60)+':'+String(Math.floor(clockTime%60)).padStart(2,'0'):'SÜPER LİG')+'</span>':'<span>SEZON SONU</span>'
 $('feed').innerHTML=f?'<small>'+(home()?'Akyazı · İç saha':'Deplasman')+' / '+teams[opponent()].name+'</small>'+(m?m.text:'Maç günü · Güç '+round(strength()+(s.prep||0)+(s.prime||0))+''):'Sezon tamamlandı.'
}
let timeline,currentEvent,clockTime=0
function start(full=false){
 if(s.match||s.w>=34)return
 s.match={seed:Math.floor(Math.random()*4294967296),advantage:1.6+(strength()+(s.prep||0)+(s.prime||0)-power(opponent()))*(home()?1:-1),full,done:0,time:0,goals:[0,0]}
 elapsed=0;prepare()
}
function prepare(){
 const m=s.match
 if(m.seed===undefined){
  // Finish a saved V3 reel from its own remaining events, without rerolling.
  m.goals=(m.base||m.goals).slice()
  for(const e of m.events.slice(m.done))if(e[1])m.goals[e[0]===1?0:1]++
  finishMatch(m);return
 }
 timeline=simulate(m.seed,m.advantage)
 speed=1;page=0;tick(0)
 if(s.match){save();draw()}
}
function playbackControls(m){
 if(!m)return btn('Golleri izle ▶','start()',false,'cta')+' '+btn('Tam maç','start(true)')
 return btn(speed?'Duraklat':'Devam','speed=speed?0:1;draw()')+' '+
 btn((speed||1)+'×','changeSpeed()')+' '+btn('Tekrar','replay()')+' '+
 btn(m.full?'Sonraki gol':'Geç','skipPlay()')
}
function changeSpeed(){
 const rates=s.match.full?[.5,1,2,4,8,16,32]:[.5,1,2]
 speed=rates[(rates.indexOf(speed)+1)%rates.length];draw()
}
function replay(){
 const m=s.match
 elapsed=m.full?Math.max(0,elapsed-10):0
 speed=1;tick(0);save();draw()
}
function skipPlay(){
 const m=s.match
 if(m.full){
  const next=timeline.goals.find(g=>g.time>elapsed+.1)
  elapsed=next?Math.max(elapsed+1,next.time-8):5400
 }else elapsed=20
 speed=1;tick(0)
 if(s.match){save();draw()}
}
function tick(dt){
 const m=s.match;if(!m||!speed)return
 const previous=elapsed
 elapsed+=dt*speed
 const goals=timeline.goals
 if(!m.full&&goals[m.done]){
  const g=goals[m.done]
  if(elapsed>=Math.min(8,g.time)+3){m.done++;elapsed=0}
 }
 const clip=goals[m.done]
 if(m.full?elapsed>=5400:!clip){
  m.goals=[0,0]
  for(const g of goals)m.goals[+(g.actor>=11)]++
  finishMatch(m);return
 }
 clockTime=m.full?elapsed:Math.min(5400,Math.max(0,clip.time-8)+elapsed)
 m.goals=[0,0]
 for(const g of goals)if(g.time<=clockTime)m.goals[+(g.actor>=11)]++
 const list=timeline.events
 let lo=0,hi=list.length
 while(lo+1<hi){
  const mid=(lo+hi)>>1
  if(list[mid].time<=clockTime)lo=mid
  else hi=mid
 }
 currentEvent=list[lo]
 const e=currentEvent,club=fixtures[s.w][0][+(e.actor>=11)]
 m.text=teams[club].name+' · '+e.label+(m.full?'':(' · '+(m.done+1)+' / '+goals.length))
 m.time=elapsed
 if(Math.floor(previous)!==Math.floor(elapsed)||elapsed===0)save()
 score()
}
function finishMatch(m){
 let [a,b]=m.goals,result=Math.sign((a-b)*(home()?1:-1))
 fixtures[s.w].forEach(([i,j],n)=>{
 if(n){a=0;b=0;for(let k=0;k<9;k++){a+=Math.random()<.18+(power(i)-power(j))*.009;b+=Math.random()<.14+(power(j)-power(i))*.009}}
 for(const [id,x,y] of [[i,a,b],[j,b,a]]){const t=s.table[id];t[0]+=x>y?3:x===y?1:0;t[1]+=x-y;t[2]+=x}
 })
 const net=income()+(result>0?.6:0),line=fixtures[s.w][0].map(i=>teams[i].short).join(' '+m.goals.join('–')+' ')
 s.history.push(m.goals.join('–'));s.w++;s.decisions={};s.prep=0;page=s.w===34?0:4;s.prime=0;s.match=null;elapsed=0
 commit((m.goals[0]+m.goals[1]?'Maç sonu · ':'Golsüz beraberlik · ')+line+(m.seed!==undefined?' · Şutlar '+timeline.shots.join('–'):'')+'  |  Haftalık net '+round(net)+' M€',-net,result*5-(s.cash+net<0?5:0))
}
elapsed=s.match?.time||0;if(s.match)prepare();else draw()
