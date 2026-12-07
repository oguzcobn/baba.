'use strict';
const library=[first],main=document.querySelector('main');
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const themes={coast:['#173e3c','#fff2d2','#e0e4cf'],archive:['#522f35','#faead8','#e8d7cc'],nocturne:['#282043','#f4e5ff','#ded8ea'],woodland:['#294532','#f3f0cd','#dbe5c9']};
function profile(b){
 const coast=b.id===first.id,design=b.design||{},text=(b.title+' '+b.pages[0].body.slice(0,700)).toLocaleLowerCase('tr');
 const style=coast?'coast':Object.hasOwn(themes,design.layout)?design.layout:/uzay|gelecek|korku|gerilim|robot/.test(text)?'nocturne':/orman|doğa|dağ/.test(text)?'woodland':'archive';
 const [ink,light,wash]=themes[style];const color=(v,f)=>/^#[0-9a-f]{6}$/i.test(v)?v:f;
 return {style,vars:'--ink:'+color(design.ink,ink)+';--light:'+color(design.paper,light)+';--wash:'+wash,description:coast?'Antalya’nın saklı koylarında başlayan bir fotoğraf yolculuğu. Berk’in elindeki analog makine, onu Kaliforniya’ya ve kuracağı yeni hayata götürüyor.':design.subtitle||b.pages[0].body.split('\n')[0].slice(0,210),genre:coast?'Çağdaş kurgu · Yolculuk':design.subtitle||'Sinematik roman',img:coast?b.pages[0].img:b.pages.find(p=>p.img)?.img,cover:coast?b.pages[19].img:b.pages.find(p=>p.img)?.img}
}
function image(src,cls,alt=''){if(!src||!(/^(film\/\d+\.webp|stills\/\d+\.jpg|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/i.test(src)))return '';return '<img class="'+cls+'" alt="'+escapeHtml(alt)+'" src="'+src+'">'}
const detail=b=>'#kitap/'+encodeURIComponent(b.id),reader=(b,i)=>'oku.html?kitap='+encodeURIComponent(b.id)+(i===undefined?'':'&sahne='+(i+1));
function jacket(b,p){return '<div class="jacket">'+image(p.cover,'backdrop')+'<small>ROMAN.</small><strong>'+escapeHtml(b.title)+'</strong></div>'}
function saved(){try{return JSON.parse(localStorage.getItem('roman.readlist')||'[]')}catch{return []}}
function hero(b,isDetail){const p=profile(b),marked=saved().includes(b.id);return '<section class="feature">'+image(p.img,'backdrop')+'<div><span class="eyebrow">'+(isDetail?escapeHtml(p.genre):'ROMAN. SEÇKİSİ')+'</span><h1>'+escapeHtml(b.title)+'</h1><p>'+escapeHtml(p.description)+'</p><div class="actions">'+(isDetail?'<a class="pill primary" href="'+reader(b)+'">Romanı oku →</a><button id="save" aria-pressed="'+marked+'">'+(marked?'Listemden çıkar':'Listeme ekle')+'</button>':'<a class="pill primary" href="'+detail(b)+'">Kitabı incele ↗</a>')+'</div></div><div class="cover">'+jacket(b,p)+'</div></section>'}
function cards(items){return items.map(b=>{const p=profile(b);return '<a class="tile" href="'+detail(b)+'" style="'+p.vars+'"><div class="art">'+jacket(b,p)+'</div><h3>'+escapeHtml(b.title)+'</h3><p>'+escapeHtml(p.genre)+' · '+b.pages.length+' sahne</p></a>'}).join('')||'<p class="empty">Gösterilecek kitap bulunamadı.</p>'}
function route(){
 const hash=location.hash;document.body.classList.remove('projection');if(!hash||hash==='#raf'||hash==='#kitap/kiyi-boyu'){projection();if(hash==='#raf')document.querySelector('#raf').scrollIntoView();return}let id='';try{id=decodeURIComponent(hash.slice(7))}catch{}
 const b=hash.startsWith('#kitap/')?library.find(x=>x.id===id):null,p=profile(b||first);
 main.className=p.style;main.setAttribute('style',p.vars);document.title=(b?b.title:'Kitaplık')+' · ROMAN.';
 if(b){const examples=b===first?[0,25,43]:[...new Set([0,Math.floor(b.pages.length/2),b.pages.length-1])];
 main.innerHTML=hero(b,true)+'<section class="section editorial"><div class="meta">'+(b===first?'10 sezon · 100 bölüm · ':'')+b.pages.length+' sahne</div><p>'+escapeHtml(b===first?'Bir çadır, bir fotoğraf makinesi, iki kıta. Berk’in gözünden kıyının ışığını, şehirdeki ilk işini ve dostluklarının değişen ritmini izle.':b.pages[0].body.split('\n')[0].slice(0,290))+'</p></section><section class="section"><div class="sectionhead"><h2>İçinden kareler</h2></div><div class="strip">'+examples.map(i=>{let s=b.pages[i];return '<a href="'+reader(b,i)+'">'+image(s.img,'',s.alt||s.loc)+'<span class="meta">Kare '+(i+1)+'</span><strong>'+escapeHtml(s.loc)+'</strong>'+escapeHtml(s.alt||s.title)+'</a>'}).join('')+'</div></section>';
 document.querySelector('#save').onclick=()=>{let ids=saved();try{localStorage.setItem('roman.readlist',JSON.stringify(ids.includes(b.id)?ids.filter(x=>x!==b.id):[...ids,b.id]));route()}catch{document.querySelector('#save').textContent='Cihazda kaydedilemedi'}};return}
 const list=hash==='#listem',items=list?library.filter(b=>saved().includes(b.id)):library;
 main.innerHTML=(list||library.length===1?'':hero(first,false))+'<section id="raf" class="section"><div class="sectionhead"><h2>'+(list?'Okuma listem':'Kitap rafı')+'</h2><input type="search" aria-label="Kitap ara" placeholder="Kitap ara"></div><div class="grid"></div></section>';
 const grid=main.querySelector('.grid');if(!list&&library.length===1)grid.style.display='block';grid.innerHTML=!list&&library.length===1?hero(first,false):list&&!items.length?'<p>Kitap sayfasından “Listeme ekle” ile ilk kitabını seçebilirsin.</p>':cards(items);main.querySelector('input').oninput=e=>{let q=e.target.value.toLocaleLowerCase('tr');grid.innerHTML=cards(items.filter(b=>(b.title+' '+profile(b).genre).toLocaleLowerCase('tr').includes(q)))};
 if(hash==='#raf')document.querySelector('#raf').scrollIntoView()
}
addEventListener('hashchange',()=>{if(location.hash!=='#raf')scrollTo(0,0);route()});route();
const req=indexedDB.open('baba-roman',1);req.onupgradeneeded=()=>req.result.createObjectStore('books',{keyPath:'id'});req.onsuccess=()=>{const q=req.result.transaction('books').objectStore('books').getAll();q.onsuccess=()=>{library.push(...q.result.filter(b=>b.pages?.length&&!isPublishedKiyi(b)));if(q.result.length)route()}};
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
