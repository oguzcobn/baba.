"use strict";
/* Fast category navigation. Ctrl/Cmd+K, accessible dialog, no remote services. */
const BABAQuick=(()=>{
 const routes=[['today','BUGÜN. / TODAY.'],['backup','YEDEK. / BACKUP.'],['cbn/tasks','Görevler / Tasks'],['cbn/calendar','Takvim / Calendar'],['cbn/notes','Notlar / Notes'],['cbn','CBN'],['roman/kitaplik.html','ROMAN. / NOVELS.'],['kesfet','KEŞFET.'],['hayat','HAYAT.'],['sosyal','SOSYAL.'],['ismerkez','İŞ. / WORK.'],['msn','Messenger'],['is','İş / Work'],['dost','Dost'],['oyunlar','Oyunlar / Games'],['seyahat','Seyahat / Travel'],['foto','Fotoğraf / Photography'],['ts','Trabzonspor'],['gundem','GÜNDEM.'],['lab','LAB.'],['play','PLAY.'],['akis','AKIŞ.'],['erisim','Davetler & erişim / Access']];
 const T=(a,b)=>typeof I18N!=='undefined'&&I18N.lang==='en'?b:a;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const hrefOf=id=>(/\.html$|\//.test(id)&&!id.startsWith('cbn/'))?id:'#'+id;
 let overlay=null,lastFocus=null;
 function games(){try{return (App.games?App.games():[]).map(g=>[g.id,g.name])}catch(_){return []}}
 function allowed(q){const seen=new Set(),all=q?routes.concat(games()):routes;return all.filter(x=>!seen.has(x[0])&&seen.add(x[0])).filter(([id])=>!['is','ismerkez','ts','erisim'].includes(id)||typeof App!=='undefined'&&App.isOwner())}
 function close(){if(!overlay)return;overlay.remove();overlay=null;lastFocus?.focus?.()}
 function draw(query=''){if(!overlay)return;const list=overlay.querySelector('.bb-quick-results');const q=query.trim().toLocaleLowerCase('tr');const matches=allowed(q).filter(x=>x[1].toLocaleLowerCase('tr').includes(q)).slice(0,14);list.innerHTML=matches.length?matches.map(([id,label])=>'<a href="'+hrefOf(id)+'" data-quick-route="'+id+'">'+esc(label)+' <span>↗</span></a>').join(''):'<p>'+T('Sonuç bulunamadı.','No results.')+'</p>';list.querySelectorAll('a').forEach(a=>a.onclick=()=>close())}
 function open(){if(overlay){overlay.querySelector('input').focus();return}if(typeof App==='undefined'||!App.user())return;lastFocus=document.activeElement;overlay=document.createElement('div');overlay.className='bb-quick-overlay';overlay.innerHTML='<div class="bb-quick-dialog" role="dialog" aria-modal="true" aria-label="'+T('Hızlı gezinme','Quick navigation')+'"><div class="bb-quick-head"><strong>⌘ BABA.</strong><button type="button" class="bb-quick-close" aria-label="'+T('Kapat','Close')+'">×</button></div><input type="search" autocomplete="off" placeholder="'+T('Kategori ara…','Search categories…')+'" aria-label="'+T('Kategori ara','Search categories')+'"><div class="bb-quick-results"></div><small>ESC · '+T('Kapat','Close')+'</small></div>';document.body.appendChild(overlay);overlay.querySelector('.bb-quick-close').onclick=close;overlay.addEventListener('click',e=>{if(e.target===overlay)close()});overlay.querySelector('input').oninput=e=>draw(e.target.value);overlay.addEventListener('keydown',e=>{if(e.key==='Tab'){const focusable=[...overlay.querySelectorAll('button,input,a')];const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}if(e.key==='Enter'&&e.target.tagName==='INPUT'){const a=overlay.querySelector('.bb-quick-results a');if(a){const h=a.getAttribute('href');if(h.startsWith('#'))location.hash=h;else location.href=h;close()}}});draw();overlay.querySelector('input').focus()}
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay){close();return}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open()}});
 function bar(){
  const priv=typeof App!=='undefined'&&App.user&&App.user();let el=document.getElementById('bbMobileNav');
  if(!priv){el?.remove();return}
  if(!el){el=document.createElement('nav');el.id='bbMobileNav';el.setAttribute('aria-label',T('Mobil gezinme','Mobile navigation'));document.body.appendChild(el)}
  const cur=location.hash.slice(1).split('/')[0],items=[['today',T('Bugün','Today'),'◷'],['cbn','CBN','☑'],['',T('Ana','Home'),'⌂'],['oyunlar',T('Oyunlar','Games'),'▷']];
  el.innerHTML=items.map(([id,l,i])=>'<a href="#'+id+'"'+(id===cur?' aria-current="page"':'')+'><span aria-hidden="true">'+i+'</span><small>'+esc(l)+'</small></a>').join('')+'<button type="button" data-bb-search aria-label="'+T('Hızlı arama','Quick search')+'"><span aria-hidden="true">⌕</span><small>'+T('Ara','Search')+'</small></button>';
  el.querySelector('[data-bb-search]').onclick=open;
 }
 window.addEventListener('hashchange',()=>{close();bar()});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bar);else setTimeout(bar,0);
 return {open,close,bar};
})();
