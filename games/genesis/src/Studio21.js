import {Atlas23} from './Atlas23.js';
import {researchPanel} from './Research23.js';
import {mountPortrait} from './nova/Portrait.js';
import {Expression22,labels} from './Expression22.js';
import {Vector3} from 'three';
import {concepts} from './vision/Concept21.js';
import {mountPortable,factsPanel} from './Portable25UI.js';
import {filesPanel} from './FilesUI32.js';
import {seviyePanel,welcome} from './SeviyeUI.js';
import {mountAccess} from './PerfUI39.js';
import {fitBubble} from './Perf39.js';
const $=id=>document.getElementById(id);
function el(tag,cls,text){
 const node=document.createElement(tag);node.className=cls;
 if(text)node.textContent=text;return node;
}
export function studio(a){
 a.atlas=new Atlas23(a);
 a.robot.expression=new Expression22();
 a.pair.peer.expression=new Expression22(true);
 a.face22=(i=a.pair.which)=>i?a.pair.peer.expression:a.robot.expression;
 const header=document.querySelector('.topbar'),left=$('panel-left'),right=$('panel-right');
 const [talk,status,vision,map,energy,sensors,controls]=left.querySelectorAll(':scope > .section-card');
 const [ball,net,store,metrics,files]=right.querySelectorAll(':scope > .section-card');
 const nav=el('nav','nav21'),drawer=el('aside','drawer21'),close=el('button','close21','×');
 close.setAttribute('aria-label','Paneli kapat');
 const title=el('strong',''),head=el('div','head21');head.append(title,close);
 drawer.append(head);drawer.hidden=true;
 const dock=el('div','dock21'),chips=el('div','chips21'),bubble=el('div','speech21');
 bubble.hidden=true;bubble.setAttribute('aria-live','polite');
 document.body.append(drawer,dock,bubble);
 function fold(name,...children){
  const d=el('details','fold21');d.append(el('summary','',name),...children);return d;
 }
 const who=$('who11'),form=$('form10');who.setAttribute('aria-label','Konuştuğun karakter');
 form.prepend(who);$('say10').placeholder='Bir şey sor veya komut ver…';
 document.querySelector('.social11 label').remove();
 const quick=['Topu al','Banka git','Birlikte topu banka getirin','Seviyen ne?','Dur'];
 for(const name of quick){
  const b=el('button','',name);b.dataset.say='';chips.append(b);
 }
 dock.append(chips,form);
 const conceptBox=el('div','concept21'),conceptText=el('div',''),guess=el('button','','Bu neye benziyor?');
 guess.dataset.say='';conceptBox.append(el('strong','','Kavramlarım'),conceptText,guess);
 const cam=header.querySelector('.toolbar-group'),settings=el('div','prefs21');
 settings.append($('speed-select'),$('quality-select'),$('motor-btn'),$('legacy-btn'));
 if(a.renderer.flat)settings.prepend(el('small','','2B harita · Bu tarayıcıda WebGL kapalı.'));
 const pause=$('pause-btn'),brand=header.querySelector('.brand');
 brand.querySelector('strong').textContent='GENESIS';
 brand.querySelector('span').textContent='40';mountPortrait(a,brand);
 const battery=el('span','charge21');battery.title='GEN-01 enerjisi';
 const actions=el('div','actions21');actions.append(battery,pause);
 header.replaceChildren(brand,nav,actions);
 const dialog=$('dialog10');
 talk.querySelector('h3').firstChild.textContent='Konuşma geçmişi';
 talk.prepend(dialog);talk.prepend(talk.querySelector('h3'));
 talk.append($('cmd10'),fold('Karakterlerin iletişimi',talk.querySelector('.social11'),$('learn12')));
 const social=el('section','social23');
 social.innerHTML='<label><input type="checkbox" checked id="social23"> GEN-01 ve Ulaş kendi aralarında konuşsun</label><div><button id="start23">Sohbet başlat</button><small id="status23"></small></div><div class="row27"><label>Tempo <select id="tempo27"><option value="5000">Canlı (sürekli)</option><option value="18000">Sakin</option></select></label><label>Yaşlar <select id="ages27"><option value="35,18">GEN-01 35 · Ulaş 18</option><option value="18,35">GEN-01 18 · Ulaş 35</option></select></label></div><small id="why27" class="why27"></small>';
 talk.insertBefore(social,dialog);
 const emotions=el('div','prefs21');
 for(const word of ['Merak et','Şaşır','Sevin','Kararsız kal','Sakinleş']){
  const b=el('button','',word);b.dataset.say='';emotions.append(b);
 }
 talk.insertBefore(fold('Yüz ifadelerini dene',emotions,el('p','','GEN-01 keşfe, GEN-02 iş birliğine odaklanır. İfadeler geçicidir ve simülasyonun bir parçasıdır.')),dialog);
 const mem=$('mem13');mem.open=false;
 const mapTitle=map.querySelector('h3'),grid=$('map8').parentElement;
 const legend=grid.nextElementSibling;
 const advanced=[...map.children].filter(n=>![mapTitle,grid,legend].includes(n));
 map.append(grid,legend,fold('Öğrenme seçenekleri',...advanced));
 const prefs=el('section','section-card');prefs.append(el('h3','section-title','Kamera ve hız'),cam,settings);
 const port=mountPortable(a);
 const pages=[
  ['Sohbet',talk],['Seviye',seviyePanel(a)],['Keşif',map,a.ramp34panel||el('div'),energy,fold('Deneyim günlüğü',port.log),fold('Bilgi ve kaynaklar',factsPanel(a)),mem],['Öğret',vision,conceptBox,fold('Dosyadan öğren',filesPanel(a))],['Dünya',a.day36panel||el('div'),researchPanel(a)],
  ['Ayarlar',prefs,fold('Ses ve konuşma',a.voice38panel||el('div')),fold('Performans ve erişilebilirlik',a.perf39panel||el('div')),fold('Ortam ve kontroller',controls),fold('Durum ve sensörler',status,sensors),fold('Top deneyi',ball),fold('Öğrenme verileri',net,store,metrics),fold('Taşınabilir hafıza',port.settings),fold('Kayıt ve yükleme',files)]
 ];
 {const pc=a.memory24?.changed;if(a.memory24)a.memory24.changed=()=>{pc?.();port.paintLog();a.refreshScope25?.()};port.paintLog()}
 const tabs=[];
 function show(index){
  const active=index>=0;
  drawer.hidden=!active;document.body.classList.toggle('opened21',active);
  tabs.forEach(([btn,page],i)=>{page.hidden=i!==index;btn.classList.toggle('active',i===index);btn.setAttribute('aria-expanded',String(i===index))});
  if(active){title.textContent=pages[index][0];drawer.scrollTop=0;if(index===0)dialog.scrollTop=dialog.scrollHeight}
 }
 pages.forEach(([name,...nodes],i)=>{
  const button=el('button','',name),page=el('div','page21');
  button.onclick=()=>show(page.hidden?i:-1);nav.append(button);page.append(...nodes);drawer.append(page);tabs.push([button,page]);
 });
 close.onclick=()=>show(-1);
 window.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(drawer.hidden){bubble.hidden=true;return}const i=tabs.findIndex(t=>!t[1].hidden),inside=drawer.contains(document.activeElement);show(-1);if(inside&&i>=0)tabs[i][0].focus()});
 mountAccess({nav,drawer,bubble,dialog,input:$('say10'),close,title});
 left.hidden=right.hidden=true;show(-1);
 if(!a.renderer.flat)a.kamera?.setView(true); // KAM-03 varsayılan kamera
 welcome(a,name=>show(pages.findIndex(p=>p[0]===name)));
 a.viewport21=()=>{
  const top=(a.kamera?.chip||header).getBoundingClientRect().bottom+8;
  const right=!drawer.hidden&&innerWidth>720?drawer.getBoundingClientRect().left:innerWidth;
  const bottom=(!drawer.hidden&&innerWidth<=720?drawer:dock).getBoundingClientRect().top-8;
  return {x:right/2,y:(top+bottom)/2,width:right-24,height:bottom-top};
 };
 const pos=new Vector3();
 let moodLabel="";
 let until=0,speaker=0,part=0,parts=[],lastUpdate=0;
 function next(){
  const message=parts[part++];
  bubble.replaceChildren(el('b','',(speaker?'Ulaş':'GEN-01')+' · '+moodLabel),document.createTextNode(message));
  bubble.classList.toggle('peer21',!!speaker);bubble.hidden=false;
  until=performance.now()+Math.min(11000,2600+message.length*48);
 }
 let automatic=false;
 a.stopSocialBubble=()=>{if(automatic){bubble.hidden=true;automatic=false}};
 a.bubbleBusy=()=>!bubble.hidden;
 a.speak21=(message,which=a.pair.which,socialLine=false)=>{
  if(!socialLine)a.interrupt23?.();
  automatic=socialLine;
  if(!message)return;
  if(!automatic&&innerWidth<=720&&!drawer.hidden)show(-1);
  moodLabel=labels[a.face22(which).state()];
  speaker=which;part=0;parts=[];
  let line='';
  for(const word of String(message).split(/\s+/)){
   if(line&&line.length+word.length>125){parts.push(line);line=''}
   line+=(line?' ':'')+word;
  }
  parts.push(line);next();
 };
 bubble.onclick=()=>{if(part<parts.length)next();else bubble.hidden=true};
 who.addEventListener('change',()=>{bubble.hidden=true});
 a.studioUpdate=()=>{
  a.pulse23?.();
  a.pair.peer.speaking=(!bubble.hidden&&speaker===1)||a.voice38?.speakingWho===1;
  const now=performance.now();
  if(now-lastUpdate>300){
   lastUpdate=now;battery.textContent='⚡ %'+Math.round(a.sensors.energy);
   const summary=concepts(a.visor.eye.memory).summary;
   if(conceptText.textContent!==summary)conceptText.textContent=summary;
  }
  if(bubble.hidden)return;
  if(now>until){if(part<parts.length)next();else{bubble.hidden=true;return}}
  const robot=speaker?a.pair.peer:a.robot;
  const w=innerWidth,h=innerHeight;
  let x,y,detached=false;
  if(a.renderer.flat){
   const k=a.renderer.scale21||10;
   x=(a.renderer.cx??w/2)+robot.position.x*k;y=(a.renderer.cy??h/2)+robot.position.z*k-22;
  }else{
   robot.head.getWorldPosition(pos);pos.y+=speaker ? .26 : .18;pos.project(a.camera);
   x=(pos.x+1)*w/2;y=(1-pos.y)*h/2;
   detached=pos.z>1||pos.z< -1||a.cameraRig.mode==='fpv'||x<0||x>w||y<0||y>h;
  }
  const width=bubble.offsetWidth,height=bubble.offsetHeight;
  const top=(a.kamera?.chip||header).getBoundingClientRect().bottom+8;
  let limit=dock.getBoundingClientRect().top-10;
  let edge=w-10;
  if(!drawer.hidden){
   const rect=drawer.getBoundingClientRect();
   if(w<=720)limit=rect.top-8;else edge=rect.left-10;
  }
  if(detached){x=edge/2;y=top+height+12}
  let leftX=Math.max(10,Math.min(x-width/2,edge-width));
  const fit=fitBubble(y-height-12,height,top,limit),upper=fit.y;bubble.style.maxHeight=fit.maxH+'px';bubble.style.overflow=height>=Math.floor(fit.maxH)?'auto':'';
  if(a.renderer.flat){
   const other=(speaker?a.robot:a.pair.peer).position,k=a.renderer.scale21;
   const ox=a.renderer.cx+other.x*k,oy=a.renderer.cy+other.z*k;
   if(oy+24>upper&&oy-24<upper+height&&ox+24>leftX&&ox-24<leftX+width){
    if(ox+28<x-17)leftX=Math.min(edge-width,ox+28);
    if(ox-28>x+17)leftX=Math.max(10,ox-28-width);
   }
  }
  bubble.style.transform='translate3d('+Math.round(leftX)+'px,'+Math.round(upper)+'px,0)';
  bubble.style.setProperty('--tip',Math.max(18,Math.min(width-18,x-leftX))+'px');
  bubble.classList.toggle('free21',detached||Math.abs(leftX+width/2-x)>width/2||upper+height>y);
 };
}
