// Painted sanctuary sprites. All positions are ground contacts in world units.
window.KYHub = (() => {
  const images = new Map();
  function image(key) {
    if (!images.has(key)) {
      const img = new Image();
      img.src = 'assets/hub/' + key + '.png';
      images.set(key, img);
    }
    return images.get(key);
  }
  const objects = {
    quest_vaelis: ['vaelis', 88], quest_lyra: ['lyra', 96],
    bonfire: ['fire', 83], hero_altar: ['altar', 91]
  };
  const glyphs = ['❧','✦','❄','⚙','ᛟ','✧','⌛','ᚱ'];
  const colors = ['#b1f499','#ffa14c','#cefbff','#ffcf69','#c1a6ff','#fff6d9','#ffdc84','#e194ff'];
  function paint(c,key,x,y,h,angle=0,flip=false,dim=false) {
    const img=image(key);
    if (!img.naturalWidth) return;
    const w=h*img.naturalWidth/img.naturalHeight;
    c.save();
    c.translate(x,y+1);
    c.rotate(angle);
    if (flip) c.scale(-1,1);
    c.imageSmoothingEnabled=true;
    if (dim) {
      // Cache the desaturated frame at display resolution for mobile browsers.
      if (!img.mutedFrame) {
        const canvas=document.createElement('canvas');
        canvas.height=300;
        canvas.width=Math.round(300*w/h);
        const g=canvas.getContext('2d');
        g.filter='saturate(32%) brightness(68%)';
        g.drawImage(img,0,0,canvas.width,300);
        img.mutedFrame=canvas;
      }
    }
    c.drawImage(dim?img.mutedFrame:img,-w/2,-h,w,h);
    c.restore();
  }
  function station(c,st,t) {
    const spec=objects[st.id];
    if (!spec) return false;
    const [key,h]=spec;
    const delta=key==='fire'?1.8*Math.sin(t*12)+.9*Math.sin(t*23):
      st.kind==='quests'?1.1*Math.sin(2.6*t+st.x*.01):0;
    paint(c,key,st.x,st.y,h+delta,0,st.actor?.dir===(key==='lyra'?1:-1));
    return true;
  }
  function dummy(c,e,t) {
    const age=t-(e.lastDummyHit??-1);
    const tilt=age>=0 && age<.56 ? (e.hitRecoilDir||1)*.23*Math.sin(age*23)*Math.exp(-age*7) : 0;
    paint(c,'dummy',e.x,e.y,80,tilt);
  }
  function portal(c,p,i,t,dim) {
    paint(c,'portal'+(i+1),p.x,p.y,137,0,false,dim);
    if (dim) return;
    c.save();
    c.fillStyle=colors[i];
    c.textAlign='center';
    c.font='bold 13px sans-serif';
    for (let j=0;j<9;j++) {
      const u=(t*(i===1 ? .79 : .37)+j*.381)%1;
      const x=(j%2?1:-1)*(43+Math.sin(j*9+t*2)*16);
      c.save();
      c.translate(p.x+x,p.y-9-124*(i===2?1-u:u));
      c.globalAlpha=Math.sin(Math.PI*u);
      c.rotate(i===3?t+j:Math.sin(t+j)*.5);
      if (j%3===0) c.fillText(glyphs[i],0,0);
      else c.fillRect(-1,-1,2,i===1?6:2);
      c.restore();
    }
    c.restore();
  }
  // Project world anchors through the actual camera transform, including zoom and shake.
  function labels(c,g) {
    if (g.photoMode.active || g.stageTransition) return;
    const lvl=g.level, m=c.getTransform(), sx=c.canvas.width/g.vw, sy=c.canvas.height/g.vh;
    const boxes=[];
    c.save();
    c.setTransform(sx,0,0,sy,0,0);
    c.textAlign='center';
    c.textBaseline='middle';
    c.font='bold 12px system-ui,sans-serif';
    function tag(anchor,offset,lines,color) {
      const cx=(anchor.x*m.a+m.e)/sx;
      if (cx<0 || cx>g.vw) return;
      const w=Math.min(g.vw-12,18+Math.max(...lines.map(s=>c.measureText(s).width)));
      const h=lines.length*16+8;
      const x=Math.max(6,Math.min(g.vw-w-6,cx-w/2));
      const base=((anchor.y-offset)*m.d+m.f)/sy-h;
      for (const move of [0,-h-5,-2*h-10,h+5]) {
        const y=base+move;
        if (y<3 || y+h>g.vh || boxes.some(b=>x<b.x+b.w+4 && x+w+4>b.x && y<b.y+b.h+3 && y+h+3>b.y)) continue;
        boxes.push({x,y,w,h});
        c.fillStyle='rgba(8,10,23,.92)';
        c.strokeStyle=color;
        c.lineWidth=1;
        c.beginPath();c.roundRect(x,y,w,h,6);c.fill();c.stroke();
        lines.forEach((s,i)=>{
          c.fillStyle=i?color:'#fff7e4';
          c.fillText(s,x+w/2,y+12+i*16,w-12);
        });
        return;
      }
    }
    for (const p of lvl.portals) {
      const lines=[p.label];
      if (!p.isReturn) lines.push('Keşif %'+p.explore);
      else if (p.sealed) lines.push('Kilitli');
      tag(p,143,lines,p.sealed?'#c1c4da':p.color);
    }
    if (lvl.realmId==='hub') {
      for (const st of lvl.stations) {
        const saved=st.id==='bonfire' && lvl.spiritWells.some(w=>w.id==='hub_bonfire' && w.bloom>0);
        tag(st,(objects[st.id]?.[1]||68)+8,[saved?'KADİM OCAK · KAYDEDİLDİ':st.name],st.color);
      }
      if (g.quoteBubble && !g.player.respawning) tag(g.player,142,[g.quoteBubble.text],g.player.hero.accent);
    }
    c.restore();
  }
  return {station,portal,dummy,labels};
})();
