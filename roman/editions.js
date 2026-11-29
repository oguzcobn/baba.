'use strict';
const albumEl=id=>document.getElementById(id);
const coastSubjects=[
 ['Berk',0,[1,26,34,38]],['Zofia Kowalska',1,[44,48,63,73]],['Marcus “Dante” Brooks',2,[43,45,55,77]],['Clara Whitmore',3,[42,50,61,70]],
 ['Sofia',4,[36,59,69]],['Marcus Vance',4,[35,49]],['Emre',5,[26,31,66]],['Claire',5,[27]],['Arthur Miller',6,[54,57,62]],['Nathan Cole',7,[65,62,75]]
];
const palettes={coast:['#f6f1e5','#153e3d','#a44829'],archive:['#f4eadd','#513829','#845128'],nocturne:['#eaeaf4','#302d50','#745298']};
function readDesign(root){
 const get=n=>root.querySelector('meta[name="roman-'+n+'"]')?.getAttribute('content');
 return {layout:get('layout'),paper:get('paper'),ink:get('ink'),accent:get('accent'),subtitle:get('subtitle')};
}
let subjects=[],albumBook,selectedFrames=[],activeFrame;
function applyEdition(b){
 const coast=b.id==='kiyi-boyu'||b.title.toLocaleLowerCase('tr').includes('kıyı boyu');
 const design=b.design||{},hash=Array.from(b.title).reduce((v,c)=>(31*v+c.codePointAt(0))>>>0,0);
 const layout=Object.hasOwn(palettes,design.layout)?design.layout:coast?'coast':hash%2?'archive':'nocturne';
 document.body.dataset.layout=layout;
 ['paper','ink','accent'].forEach((key,i)=>document.body.style.setProperty('--'+key,/^#[0-9a-f]{6}$/i.test(design[key])?design[key]:palettes[layout][i]));
 albumEl('route').textContent=design.subtitle||(coast?'Antalya’dan San Francisco’ya · Berk’in fotoğraf günlüğü':'');
 subjects=coast&&b.pages.length===80?coastSubjects.map(([name,idx,frames])=>({name,bio:b.people[idx]||name,frames:frames.map(n=>n-1)})):b.people.map(bio=>{
 const name=bio.split(/ — | · |\(/)[0].trim(),key=name.split(' ')[0].toLocaleLowerCase('tr');
 return {name,bio,frames:b.pages.flatMap((p,i)=>p.img&&(p.body+' '+(p.alt||'')).toLocaleLowerCase('tr').includes(key)?[i]:[])}
 }).filter(s=>s.frames.length);
 albumBook=b;albumEl('launch').hidden=!subjects.length;
 albumEl('subject').replaceChildren(...subjects.map((s,i)=>new Option(s.name,i)));
}
function updateFrame(i,b){albumEl('frameLabel').textContent=(document.body.dataset.layout==='coast'?'KARE ':'SAYFA ')+String(i+1).padStart(2,'0')+' / '+b.pages.length}
function showPhoto(i){
 activeFrame=i;const p=albumBook.pages[i],photo=albumEl('portrait');photo.src=p.img;photo.alt=p.alt||p.title;
 albumEl('caption').textContent=[p.episode,p.alt||p.title].filter(Boolean).join(' · ');
 Array.from(albumEl('frames').children).forEach((btn,j)=>btn.setAttribute('aria-pressed',String(selectedFrames[j]===i)));
}
function showSubject(index){
 const s=subjects[index];selectedFrames=s.frames;albumEl('name').textContent=s.name;albumEl('description').textContent=s.bio.includes(' — ')?s.bio.split(' — ').slice(1).join(' — '):s.bio;
 albumEl('frames').replaceChildren(...s.frames.map(i=>{const btn=document.createElement('button'),img=document.createElement('img'),p=albumBook.pages[i];btn.type='button';btn.setAttribute('aria-label',p.alt||p.title);img.src=p.img;img.alt='';btn.append(img);btn.onclick=()=>showPhoto(i);return btn}));
 showPhoto(s.frames[0])
}
albumEl('launch').onclick=()=>{showSubject(Number(albumEl('subject').value));albumEl('album').showModal()};
albumEl('subject').onchange=e=>showSubject(Number(e.target.value));
albumEl('visit').onclick=()=>{albumEl('album').close();go(activeFrame)};
albumEl('dismiss').onclick=()=>albumEl('album').close();
