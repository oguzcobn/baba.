const requests=[
 ['Teknik direktör','Maç öncesi kamp','Başkanım, takımı iki gün erken kampa alabilir miyiz?','Kampı onayla',.6,0,2],
 ['Taraftar derneği','Genç taraftarlar','Öğrenciler için ücretsiz ulaşım sağlayabilir miyiz?','Otobüs ayır',.3,5,0],
 ['Sağlık ekibi','Ek fizyoterapi','Yoğun fikstürde maç öncesi ek seans istiyoruz.','Ekibi çağır',.4,0,1],
 ['Ticari işler','Reklam çekimi','Sponsor bu hafta bir antrenman saatini istiyor.','Çekime izin ver',-1,-2,-1],
 ['Altyapı sorumlusu','Açık antrenman','Akademi ailelerini tesislerde ağırlayalım mı?','Aileleri davet et',.2,4,0],
 ['Mali işler','Özel loca satışı','Davetli kontenjanını bu hafta kurumsal satışa açalım mı?','Satışı aç',-.7,-3,0]
]
function agenda(){
 return [requests[s.w%requests.length],requests[(s.w+3+(s.w%2))%requests.length]]
}
function openPage(id){
 page=id
 draw()
 $('panel').scrollTop=0
 if(matchMedia('(max-width:940px)').matches)$('tabs').scrollIntoView({block:'nearest'})
}
function respond(i,yes){
 if(s.match||s.w>=34||s.decisions?.[i])return
 const [,title,,action,cost,fan,boost]=agenda()[i]
 if(yes&&cost>s.cash&&cost>0)return
 s.decisions??={}
 s.decisions[i]=yes?'Onaylandı':'Reddedildi'
 if(yes)s.prep=(s.prep||0)+boost
 commit(title+' · '+s.decisions[i],yes?cost:0,yes?fan:0)
}
function officePanel(){
 const pending=agenda().filter((_,i)=>!s.decisions?.[i]).length
 $('desk').hidden=!!s.match
 $('arena').hidden=!s.match
 $('phone').classList.toggle('pending',!!pending)
 $('phone').textContent='Telefon'+(pending?' · '+pending:'')
 for(const button of $("desk").querySelectorAll("button"))button.hidden=s.w>=34
 if(s.match||s.w>=34)return
 const card=(time,title,body,buttons)=>'<div class="card"><small>'+time+'</small><b>'+title+'</b><p>'+body+'</p>'+buttons+'</div>'
 if(page===4){
 const greeting=s.w?'Hoş geldiniz, Başkanım.':'Günaydın, Başkanım.'
 $('panel').innerHTML='<small>08.30 · Özel kalem</small><h2>'+greeting+'</h2><p>Bu hafta '+teams[opponent()].name+' ile '+(home()?'Akyazı’da':'deplasmanda')+' oynuyoruz. '+(pending?pending+' kararınız bekleniyor.':'Tüm talepler yanıtlandı.')+'</p>'+
 card('09.00 · Mali işler','Haftalık bütçe','Beklenen net gelir '+income()+' M€. Borç '+s.debt+' M€.',btn('Bilgisayarı aç','openPage(0)'))+
 card('10.30 · Görüşmeler','Gelen mesajlar',agenda().map(a=>a[0]).join(' ve '),btn('Telefonu aç','openPage(6)'))+
 card('14.00 · Yönetim','İmza dosyası','Yanıtlanmayan talepler maç başlayınca kapanır.',btn('Dosyaları incele','openPage(5)'))
 }else if(page===5||page===6){
 const phone=page===6
 $('panel').innerHTML=btn('‹ Gündem','openPage(4)')+'<h2>'+(phone?'Telefon':'İmza dosyası')+'</h2>'+agenda().map(([sender,title,message,action,cost,fan,boost],i)=>{
 const status=s.decisions?.[i]
 const effect=['Kasa '+(cost<0?'+':'')+(-cost)+' M€',fan?'Destek '+(fan>0?'+':'')+fan:'',boost?'Bu maç güç '+(boost>0?'+':'')+boost:''].filter(Boolean).join(' · ')
 return card((i?'11.45':'10.30')+' · '+sender,title,(phone?message+'<br>':'')+effect,status?'✓ '+status:btn(action,'respond('+i+',true)',cost>0&&cost>s.cash)+btn('Reddet','respond('+i+',false)')+(cost>0&&cost>s.cash?'<p>Bakiye yetersiz.</p>':''))
 }).join('')
 }
}
let loading=false
async function loadMatch(){
 if(loading)return
 loading=true
 try{
 for(const path of ['../koy/vendor/three.min.js','stadium.js?v=4']){
 await new Promise((resolve,reject)=>{
 const script=document.createElement('script')
 script.src=path;script.onload=resolve;script.onerror=reject;document.body.append(script)
 })
 }
 if(!$('arena').querySelector('canvas'))throw Error()
 }catch{
 $('views').textContent='3B görüntü yok · Gol özeti'
 setInterval(()=>tick(.2),200)
 }
}
