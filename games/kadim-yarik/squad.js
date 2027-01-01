// Only team IDs and chapter are persisted. A handoff never rebuilds the level.
window.createStorySquad = function(game,heroes,save,persist,carousel,portrait,click) {
  const byId=new Map(heroes.map(h=>[h.id,h]));
  const dialog=document.createElement('dialog');
  dialog.id='kySquad';
  dialog.setAttribute('aria-labelledby','squadTitle');
  dialog.innerHTML=`
    <header><div><small> KADİM YARIK　 /　 HİKÂYE </small><h2 id="squadTitle"></h2></div>
      <select aria-label="Hikâye bölümü"></select><button class="back" aria-label="Geri">✕</button></header>
    <div class="lineup"></div>
    <div class="tools"><strong></strong><input type="search" placeholder="Kahraman ara" aria-label="Kahraman ara"><button class="fill">✦ Kadroyu tamamla</button></div>
    <div class="roster"></div>
    <footer><span aria-live="polite"></span><button class="go">Yola çık　→</button></footer>`;
  document.body.append(dialog);
  const $=s=>dialog.querySelector(s), stage=$('select'), search=$('input');
  let draft=[],active,swapping=false,pausedByUs=false;
  const ids=()=>Array.isArray(save.storyParty)?[...new Set(save.storyParty.filter(id=>byId.has(id)))].slice(0,4):[];
  function chapter(count) {
    const current=save.storyChapter;
    if(Number.isInteger(current)&&current>=0&&current<count)return current;
    return Math.min(count-1,Math.max(0,...save.clearedStages.filter(i=>Number.isInteger(i)&&i<count).map(i=>i+1)));
  }
  function picture(h) {
    const im=new Image();
    im.alt='';im.src=portrait(h);im.draggable=false;
    return im;
  }
  function choose(id) {
    click();
    if(draft.includes(id)) {
      draft=draft.filter(x=>x!==id);
      if(active===id)active=draft[0];
    } else if(draft.length<4) {
      draft.push(id);active??=id;
    }
    render();
  }
  function filter(){
    const norm=s=>s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i');
    const q=norm(search.value.trim());
    for(const btn of $('.roster').children) btn.hidden=!norm(btn.title).includes(q);
  }
  function render(){
    const line=$('.lineup');
    line.replaceChildren();
    for(let i=0;i<4;i++){
      const id=draft[i],h=byId.get(id),card=document.createElement('button');
      card.className='member';
      card.style.setProperty('--i',i);
      if(!h){
        card.classList.add('empty');
        card.textContent='＋  '+(i+1)+'. kahraman';
        card.onclick=()=>{search.value='';filter();$('.roster button:not([aria-pressed=true])')?.focus()};
      }else{
        card.style.setProperty('--tone',h.accent);
        card.innerHTML='<small></small><b></b><span></span>';
        card.prepend(picture(h));
        card.querySelector('small').textContent=id===active?(swapping?'SAHADA':'ÖNCÜ'):'0'+(i+1);
        card.querySelector('b').textContent=h.name;
        card.querySelector('span').textContent=h.role;
        card.setAttribute('aria-pressed',String(id===active));
        card.onclick=()=>{
          if(swapping){
            if(id!==active && !game.swapStoryHero(byId.get(id)))return;
            dialog.close();game.togglePause();return;
          }
          active=id;click();render();
        };
      }
      line.append(card);
    }
    for(const btn of $('.roster').children){
      const selected=draft.includes(btn.dataset.member);
      btn.setAttribute('aria-pressed',String(selected));
      btn.disabled=!selected && draft.length===4;
    }
    $('.tools strong').textContent='Kadron　'+draft.length+' / 4';
    $('.fill').disabled=draft.length===4;
    $('.go').disabled=draft.length!==4;
    $('footer span').textContent=swapping?'Sahaya girecek kahramanı seç. Konumun ve can oranın korunur.':
      draft.length===4?'Öncüyü üstten seç. Oyunda Y tuşuyla veya portrene dokunarak değiştir.':'Aşağıdan dört farklı kahraman seç. Çıkarmak için tekrar dokun.';
  }
  function open(swap=false,quick=false) {
    if(dialog.open)return;
    swapping=swap;pausedByUs=quick;
    draft=ids();
    active=swap?game.player.hero.id:draft.includes(save.storyLead)?save.storyLead:draft[0];
    dialog.classList.toggle('swap',swap);
    $('#squadTitle').textContent=swap?'Nöbet değişimi':'Dört kahraman, tek kader';
    if(!swap){
      const menu=document.querySelector('#story-stage-selector select');
      stage.replaceChildren(...Array.from(menu.options,o=>o.cloneNode(true)));
      stage.value=String(game.storyStage);
      search.value='';
      const roster=$('.roster');
      if(!roster.childElementCount) for(const h of heroes){
        const btn=document.createElement('button');
        btn.title=h.name;btn.dataset.member=h.id;
        btn.append(picture(h),document.createTextNode(h.name));
        btn.onclick=()=>choose(h.id);roster.append(btn);
      }
      filter();roster.scrollTop=0;
    }
    render();dialog.showModal();
  }
  function cancel(){
    dialog.close();
    if(swapping&&pausedByUs)game.togglePause();
  }
  $('.back').onclick=cancel;
  dialog.oncancel=e=>{e.preventDefault();cancel()};
  search.oninput=filter;
  $('.fill').onclick=()=>{
    const pool=heroes.filter(h=>!draft.includes(h.id));
    while(draft.length<4 && pool.length)draft.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0].id);
    active??=draft[0];click();render();
  };
  $('.go').onclick=()=>{
    if(draft.length!==4||!draft.includes(active))return;
    save.storyParty=draft.slice();save.storyLead=active;
    game.storyStage=Number(stage.value);
    dialog.close();click();game.startRun();
  };
  function prepare(){
    const team=ids();
    if(team.length!==4){open();return false}
    if(!team.includes(save.storyLead))save.storyLead=team[0];
    carousel.index=heroes.indexOf(byId.get(save.storyLead));
    save.lastCampaign='story';save.storyChapter=game.storyStage;persist();
    return true;
  }
  return {open,prepare,chapter,dialog};
};
