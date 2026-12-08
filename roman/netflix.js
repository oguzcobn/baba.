'use strict';
// ROMAN. ana sayfasi: one cikan roman + yatay raflar
const falezS2=[['Boş Kampüs','Empty Campus'],['Kepenk','Shutters Down'],['Dört Duvar','Four Walls'],['Acil Nöbeti','ER Shift'],['Yasemin’in Uyarısı','Yasemin’s Warning'],['İki Dünya','Two Worlds'],['Kavgadan Önce','Before the Fight'],['Tek Bir Gece','One Single Night'],['Kemer Yolu','Kemer Road'],['05:42','05:42 AM']];
const falezEpisodes=[
 ["Kültür'de 38 Derece",'38 Degrees in Kültür'],['Falez Rüzgârı','Cliff Wind'],["Olbia'da Bir Bakış",'A Glance at Olbia'],['Ayın Yirmisi','Twentieth of the Month'],["Pruva'nın Işıkları",'Lights of Pruva'],
 ['Konyaaltı Yağmuru','Konyaaltı Rain'],['Masa İkiye Bölünür','The Table Splits in Two'],["Lara'da Bir Akşam",'An Evening in Lara'],['Finaller ve Çakıl Taşları','Finals & Pebbles'],['Son Kaygısız Yaz','The Last Carefree Summer']];
let billboardTimer;
function projection(){
 clearInterval(billboardTimer);
 document.body.classList.add('projection');
 main.className='nf';main.removeAttribute('style');document.title='ROMAN. · BABA.';
 const en=romanLanguage==='en',t=(tr,english)=>en?english:tr,two=n=>String(n).padStart(2,'0');
 const falez='falezde-sabah.html';
 const features=[
  {name:'Falezde Sabah',tag:t('YENİ ROMAN','NEW NOVEL'),meta:t('Antalya · 2018–2021 · 2 sezon · 20 bölüm','Antalya · 2018–2021 · 2 seasons · 20 chapters'),text:t('Beş şehirden Antalya’ya gelen beş genç aynı evin balkonunda kenetlenir. Parasızlık, ilk aşklar ve falezde kontrolden çıkacak bir sırrın ilk adımları.','Five young men from five cities share one balcony in Antalya. Empty pockets, first loves and the first steps towards a secret on the cliffs.'),img:'falez/hero.jpg',read:falez+'#S01E01',more:falez},
  {name:'Kıyı Boyu',tag:t('TAMAMLANDI','COMPLETE'),meta:first.seasons.length+t(' sezon · 100 bölüm · ',' seasons · 100 episodes · ')+first.pages.length+t(' sahne',' scenes'),text:first.seasons[0].summary,img:'film/cover.webp',read:reader(first,0),more:'#kiyi'}];
 const card=(href,img,title,sub,extra='')=>'<a class="nf-card'+extra+'" href="'+href+'"><img src="'+img+'" alt="" loading="lazy"><span><strong>'+escapeHtml(title)+'</strong><small>'+escapeHtml(sub)+'</small></span></a>';
 const row=(id,title,cards)=>'<section class="nf-row"'+(id?' id="'+id+'"':'')+'><h2>'+title+'</h2><div class="nf-wrap"><button class="nf-arrow left" aria-label="'+t('Geri','Back')+'">‹</button><div class="nf-track">'+cards+'</div><button class="nf-arrow right" aria-label="'+t('İleri','Next')+'">›</button></div></section>';
 const shots=['film/cover.webp','film/046.webp','film/081.webp'];
 const art=n=>shots[n-1]||(first.pages.find(p=>p.season===n&&p.img)||{}).img||'film/cover.webp';
 let resume='';
 try{const i=Number(localStorage.getItem('roman.'+first.id));if(i>0&&first.pages[i]){const p=first.pages[i];resume=row('',t('Okumaya devam et','Continue reading'),card(reader(first,i),p.img||art(p.season),'Kıyı Boyu',p.episode,' wide'))}}catch{}
 const romans=card(falez,'falez/poster.jpg','Falezde Sabah',t('Yeni · 2. sezon · 20 bölüm','New · Season 2 · 20 chapters'),' poster')+card('#kiyi','film/cover.webp','Kıyı Boyu',first.seasons.length+t(' sezon',' seasons'),' poster')+
  library.slice(1).map(b=>{const p=profile(b);return card(detail(b),p.cover||'film/cover.webp',b.title,t('Eklediğin kitap','Your book'),' poster')}).join('');
 const seasons=first.seasons.map((s,i)=>card('#sezon-'+s.number,art(s.number),s.title.replace(/^\d+\. Sezon:\s*/,''),t(s.number+'. sezon','Season '+s.number))).join('');
 const chapters=falezEpisodes.map((e,i)=>card(falez+'#S01E'+two(i+1),'falez/'+two(i+1)+'.jpg',e[en?1:0],t('S1 · '+(i+1)+'. bölüm','S1 · Chapter '+(i+1)))).join('');
 const chapters2=falezS2.map((e,i)=>card(falez+'#S02E'+two(i+1),'falez/s2-'+two(i+1)+'.jpg',e[en?1:0],t('S2 · '+(i+1)+'. bölüm','S2 · Chapter '+(i+1)))).join('');
 main.innerHTML='<section class="nf-hero" aria-label="'+t('Öne çıkan roman','Featured novel')+'"></section><div class="nf-rows">'+resume+row('raf',t('Romanlar','Novels'),romans)+row('kiyi',t('Kıyı Boyu · Sezonlar','Kıyı Boyu · Seasons'),seasons)+row('falez',t('Falezde Sabah · Bölümler','Falezde Sabah · Chapters'),chapters)+row('falez2',t('Falezde Sabah · 2. Sezon: Kapalı Balkon','Falezde Sabah · Season 2: Closed Balcony'),chapters2)+'</div><dialog class="nf-dialog"></dialog>';
 const hero=main.querySelector('.nf-hero'),dialog=main.querySelector('dialog');
 let shown=0;
 function show(i){shown=i;const f=features[i];hero.innerHTML='<img src="'+f.img+'" alt=""><div class="nf-copy"><small>'+f.tag+'</small><h1>'+f.name+'</h1><p class="nf-meta">'+escapeHtml(f.meta)+'</p><p>'+escapeHtml(f.text)+'</p><div><a class="nf-play" href="'+f.read+'">▶ '+t('Oku','Read')+'</a><a class="nf-more" href="'+f.more+'">ⓘ '+t('Daha fazla','More info')+'</a></div></div><div class="nf-dots">'+features.map((x,n)=>'<button aria-label="'+x.name+'" aria-current="'+(n===i)+'"></button>').join('')+'</div>';
  hero.querySelectorAll('.nf-dots button').forEach((b,n)=>b.onclick=()=>{clearInterval(billboardTimer);show(n)});
  const more=hero.querySelector('.nf-more');if(f.more==='#kiyi')more.onclick=e=>{e.preventDefault();main.querySelector('#kiyi').scrollIntoView({behavior:'smooth'})}}
 show(0);
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)billboardTimer=setInterval(()=>{if(hero.isConnected&&!hero.matches(':hover,:focus-within'))show((shown+1)%features.length)},8000);
 function episodes(number){const s=first.seasons[number-1];if(!s)return;
  const list=first.pages.flatMap((p,j)=>p.season===number&&(j===0||first.pages[j-1].episode!==p.episode)?[{p,j}]:[]);
  dialog.innerHTML='<form method="dialog"><button aria-label="'+t('Kapat','Close')+'">×</button></form><img src="'+(art(number))+'" alt=""><div><h2>'+escapeHtml(s.title.replace(/^\d+\. Sezon:\s*/,''))+'</h2><p>'+escapeHtml(s.summary)+'</p><a class="nf-play" href="'+reader(first,s.start)+'">▶ '+t('Sezonu oku','Read season')+'</a>'+list.map(({p,j})=>'<a class="nf-episode" href="'+reader(first,j)+'"><b>'+p.number+'</b>'+escapeHtml(p.episode.split(': ').slice(1).join(': '))+'</a>').join('')+'</div>';
  dialog.showModal();dialog.scrollTop=0}
 main.querySelector('#kiyi .nf-track').onclick=e=>{const a=e.target.closest('a');if(a){e.preventDefault();episodes(Number(a.getAttribute('href').split('-')[1]))}};
 main.querySelector('#raf .nf-track').onclick=e=>{const a=e.target.closest('a[href="#kiyi"]');if(a){e.preventDefault();main.querySelector('#kiyi').scrollIntoView({behavior:'smooth'})}};
 main.querySelectorAll('.nf-wrap').forEach(w=>{const track=w.querySelector('.nf-track');w.querySelectorAll('.nf-arrow').forEach(b=>b.onclick=()=>track.scrollBy({left:(b.classList.contains('left')?-1:1)*track.clientWidth*.85,behavior:'smooth'}))});
}
