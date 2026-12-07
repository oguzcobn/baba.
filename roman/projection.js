function projection(){
 document.body.classList.add('projection');
 const shots=['film/cover.webp','film/046.webp','film/081.webp'];
 const slides=first.seasons.map((season,i)=>{
 const episodes=first.pages.flatMap((p,j)=>p.season===season.number&&(j===0||first.pages[j-1].episode!==p.episode)?[{p,j}]:[]);
 const title=season.title.replace(/^\d+\. Sezon:\s*/,'');
 const name=escapeHtml(title);
 return '<section class="slide" aria-label="'+season.number+'. sezon"><img class="still" src="'+(shots[i]||first.pages[season.start].img)+'" alt=""><div class="filmcopy"><small>KIYI BOYU &nbsp; / &nbsp; SEZON '+String(season.number).padStart(2,'0')+'</small><h1>'+name+'</h1><p>'+escapeHtml(season.summary)+'</p><div class="filmlinks"><a href="'+reader(first,season.start)+'">Sezonu oku ↗</a><button data-episodes="'+i+'">Bölümler</button></div></div><div class="edge"><span>10 BÖLÜM</span><span>'+first.pages.filter(p=>p.season===season.number).length+' SAHNE</span></div><dialog><form method="dialog"><button aria-label="Kapat">Kapat ×</button></form><h2>'+name+'</h2>'+episodes.map(({p,j})=>'<a href="'+reader(first,j)+'"><small>'+String(p.number).padStart(2,'0')+'</small> '+escapeHtml(p.episode.split(': ').slice(1).join(': '))+' ↗</a>').join('')+'</dialog></section>'
 });
 main.innerHTML='<div class="reel" aria-label="Kıyı Boyu sezonları">'+slides.join('')+'</div><nav class="reel-nav" aria-label="Sezon seç">'+first.seasons.map(s=>'<button aria-label="'+s.number+'. sezon">'+String(s.number).padStart(2,'0')+'</button>').join('')+'</nav>';
 const reel=main.querySelector('.reel'),sections=[...reel.children],buttons=[...main.querySelector('.reel-nav').children];
 buttons.forEach((b,i)=>b.onclick=()=>sections[i].scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
 function current(){let i=Math.min(sections.length-1,Math.round(reel.scrollTop/reel.clientHeight));buttons.forEach((b,n)=>b.setAttribute('aria-current',String(n===i)))}
 reel.onscroll=current;current();sections.forEach(section=>section.querySelector('[data-episodes]').onclick=()=>section.querySelector('dialog').showModal());
}
