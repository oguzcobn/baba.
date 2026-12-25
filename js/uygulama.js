"use strict";
/* BABA. uygulama kipi: ana ekrandan açılınca (html.app) alt sekmeler, geri düğmesi, "Daha" sayfası, sayfa geçişleri.
   Tarayıcıda hiçbir şey yapmaz. Deneme: adres sonuna ?app=1 */
const BABAUygulama=(()=>{
 const H=document.documentElement;if(!H.classList.contains('app'))return null;
 const T=(a,b)=>typeof I18N!=='undefined'&&I18N.lang==='en'?b:a,r=()=>location.hash.slice(1),kok=()=>r().split('/')[0];
 const S=(d)=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
 const I={ana:'<path d="M4 10.5 12 4l8 6.500V19a1.500 1.500 0 0 1-1.500 1.500H14V15h-4v5.500H5.500A1.500 1.500 0 0 1 4 19z"/>',today:'<rect x="4" y="5" width="16" height="15.500" rx="3"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>',oyunlar:'<path d="M8 7.500h8a5 5 0 0 1 5 5v1.200a3.300 3.300 0 0 1-6 1.900L14.600 15H9.400l-.4.600a3.300 3.300 0 0 1-6-1.900v-1.200a5 5 0 0 1 5-5zM8 10v3M6.500 11.500h3M15.500 10.700v.01M17.300 12.400v.01"/>',cbn:'<path d="M5 6.500l1.500 1.500L9 5.200M5 13l1.500 1.500L9 11.700M12.500 7H20M12.500 13.300H20M5.500 19.500h14.500"/>',daha:'<path d="M5 7h14M5 12h14M5 17h14"/>',ara:'<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',geri:'<path d="M14.500 5 7.500 12l7 7"/>'};
 const SEK=[['',()=>T('Ana','Home'),'ana'],['today',()=>T('Bugün','Today'),'today'],['oyunlar',()=>T('Oyunlar','Games'),'oyunlar'],['cbn',()=>'CBN','cbn']];
 const icerde=()=>typeof App!=='undefined'&&App.user&&App.user()&&!document.body.classList.contains('locked');
 let tab,geri,ara,kap=null,yigin=[r()],yer={};
 function ciz(){const ic=icerde();H.classList.toggle('app-ic',!!ic);
  if(!tab){tab=document.createElement('nav');tab.id='uyTab';document.body.appendChild(tab);
   const n=document.querySelector('header.nav');geri=document.createElement('button');geri.type='button';geri.id='uyGeri';geri.innerHTML=S(I.geri);geri.onclick=()=>yigin.length>1?history.back():(location.hash='#');n.prepend(geri);
   ara=document.createElement('button');ara.type='button';ara.id='uyAra';ara.innerHTML=S(I.ara);ara.onclick=()=>BABAQuick.open();n.append(ara);
   tab.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.s==='*')return daha();kapat();if(kok()===b.dataset.s&&r()===b.dataset.s)scrollTo({top:0,behavior:'smooth'});else{tur='sek';location.hash='#'+b.dataset.s}})}
  tab.setAttribute('aria-label',T('Sekmeler','Tabs'));geri.setAttribute('aria-label',T('Geri','Back'));ara.setAttribute('aria-label',T('Ara','Search'));
  const k=r(),i=SEK.findIndex(s=>s[0]===k);tab.innerHTML=SEK.map((s,n)=>'<button type="button" data-s="'+s[0]+'"'+(n===i||n&&s[0]===kok()?' aria-current="page"':'')+'>'+S(I[s[2]])+'<small>'+s[1]()+'</small></button>').join('')+'<button type="button" data-s="*"'+(i<0&&!SEK.some(s=>s[0]&&s[0]===kok())?' aria-current="page"':'')+'>'+S(I.daha)+'<small>'+T('Daha','More')+'</small></button>';
  geri.hidden=i>=0&&k!=='cbn';}
 /* ---- "Daha": alttan açılan sayfa, aşağı çekince kapanır ---- */
 function kapat(){if(!kap)return;const k=kap;kap=null;k.classList.remove('ac');setTimeout(()=>k.remove(),320)}
 function daha(){if(kap)return kapat();const sahip=App.isOwner&&App.isOwner(),L=[['#kesfet',T('Keşfet','Discover')],['#hayat',T('Hayat','Life')],['#sosyal',T('Sosyal','Social')],['roman/kitaplik.html',T('Roman','Novels')],['zen/','Zen'],...(sahip?[['#ts','Trabzonspor'],['#ismerkez',T('İş','Work')],['ben/',T('Ben','Me')]]:[]),['#backup',T('Yedek','Backup')]];
  kap=document.createElement('div');kap.className='uy-kap';kap.innerHTML='<div class="uy-say" role="dialog" aria-modal="true" aria-label="'+T('Daha','More')+'"><i class="uy-tut"></i><div class="uy-izg">'+L.map(x=>'<a href="'+x[0]+'">'+x[1]+'</a>').join('')+'</div><div class="uy-ayar"><button type="button" data-a="dil"><span>'+T('Dil','Language')+'</span><b>'+T('Türkçe','English')+'</b></button><button type="button" data-a="ses"><span>'+T('Ses','Sound')+'</span><b>'+(Snd.on?T('Açık','On'):T('Kapalı','Off'))+'</b></button><button type="button" data-a="yen"><span>'+T('Yenile','Reload')+'</span></button><button type="button" data-a="kil"><span>'+T('Kilitle','Lock')+'</span></button></div></div>';
  document.body.appendChild(kap);const s=kap.firstChild,K=kap;requestAnimationFrame(()=>requestAnimationFrame(()=>K.classList.add('ac')));
  K.addEventListener('click',e=>{if(e.target===K)return kapat();const a=e.target.closest('a'),b=e.target.closest('[data-a]');if(a)return kapat();if(!b)return;const w=b.dataset.a;if(w==='ses')b.lastChild.textContent=Snd.toggle()?T('Açık','On'):T('Kapalı','Off');else if(w==='dil'){I18N.set(I18N.lang==='en'?'tr':'en');kapat();ciz()}else if(w==='yen')location.reload();else{kapat();App.lock()}});
  let y0=null,d=0;s.addEventListener('touchstart',e=>{y0=s.scrollTop<=0?e.touches[0].clientY:null;d=0},{passive:true});s.addEventListener('touchmove',e=>{if(y0===null)return;d=Math.max(0,e.touches[0].clientY-y0);s.style.transition='none';s.style.transform='translateY('+d+'px)'},{passive:true});s.addEventListener('touchend',()=>{s.style.transition='';s.style.transform='';if(d>90)kapat()})}
 /* ---- geçişler ve kaldığın yer ---- */
 let tur='',eski=r();
 addEventListener('scroll',()=>{const y=scrollY;H.classList.toggle('app-kay',y>6);yer[eski]=y},{passive:true});
 addEventListener('hashchange',()=>{const y=r(),g=yigin.length>1&&yigin[yigin.length-2]===y&&tur!=='sek',ad=tur==='sek'?'uy-sek':g?'uy-geri':'uy-ileri';if(g)yigin.pop();else if(tur==='sek')yigin=[y];else yigin.push(y);tur='';eski=y;kapat();ciz();const v=document.getElementById('view');if(v&&!matchMedia('(prefers-reduced-motion:reduce)').matches){v.classList.remove('uy-sek','uy-geri','uy-ileri');void v.offsetWidth;v.classList.add(ad);setTimeout(()=>v.classList.remove(ad),420)}const h=g?yer[y]||0:0;scrollTo(0,h);if(h)setTimeout(()=>{if(r()===y)scrollTo(0,h)},120)});
 // oturum açılınca ya da kilitlenince sekmeleri yenile
 new MutationObserver(()=>{const i=!!icerde();if(i!==H.classList.contains('app-ic'))ciz()}).observe(document.body,{attributes:true,attributeFilter:['class']});
 for(const n of['gesturestart','gesturechange'])document.addEventListener(n,e=>e.preventDefault(),{passive:false});
 document.addEventListener('dragstart',e=>{if(e.target.closest&&e.target.closest('a,img'))e.preventDefault()});document.addEventListener('touchstart',()=>{},{passive:true});
 ciz();return{ciz,daha};
})();
