// Optional challenges live for one run. No campaign flags or persistent rewards.
window.KYBonus = (() => {
  const routes = {
    weed: {title:'Weed Dünyası', stage:1},
    overtime: {title:'Sonsuz Mesai', realm:'realm_mech'}
  };
  function start(level, route) {
    level.biome={...level.biome, name:route.title, shortName:route.title};
    const office=!!route.realm;
    const {floor,width=1440}=level.scene || level.arena;
    const b=level.bonus={office,floor,width,t:0,score:0,pass:0,x:width+100};
    if (!office) {
      // Place counters on actual ledges, in deliberately inconvenient order.
      b.desks=[0,5,2].map(i=>{
        const p=level.platforms[i];
        return {x:p.x+p.w/2,y:p.y};
      });
    }
  }

  function update(g,dt) {
    const b=g.level.bonus,p=g.player;
    b.t+=dt;
    if (b.score===3 || p.hp<=0) return;
    if (b.office) {
      // One decision per crossing, even if the player dashes back through the file.
      const pass=Math.floor(b.t/5);
      if (b.pass!==pass) { b.pass=pass; b.checked=false; }
      const travel=(b.t%5-1)/4*(b.width+200)-100;
      b.x=pass%2?travel:b.width-travel;
      if (!b.checked && Math.abs(b.x-p.x)<48) {
        b.checked=true;
        if (!p.onGround && p.y<b.floor-68) b.score++;
        else b.miss=b.t+1.4;
      }
    } else {
      const d=b.desks[b.score];
      if (p.onGround && Math.abs(p.x-d.x)<64 && Math.abs(p.y-d.y)<8) b.score++;
    }
    if (b.score===3) p.speedBuffTimer=Math.max(p.speedBuffTimer,15);
  }

  function plate(c,x,y,text,color) {
    c.font='bold 19px system-ui';
    c.textAlign='center';
    const w=c.measureText(text).width+30;
    c.fillStyle='#08121af2';c.strokeStyle=color;c.lineWidth=1.5;
    c.beginPath();c.roundRect(x-w/2,y-23,w,34,7);c.fill();c.stroke();
    c.fillStyle=color;c.fillText(text,x,y);
  }
  function leaf(c,x,y,size,tilt) {
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(size,size);
    for(let i=-3;i<=3;i++){
      c.save();c.rotate(i*.46);
      const h=90-14*Math.abs(i);
      c.fillStyle=i%2?'#439960':'#88ca56';
      c.beginPath();c.moveTo(0,0);
      for(const side of [1,-1]){
        for(let j=1;j<12;j++){
          const v=side>0?j:12-j;
          c.lineTo(side*Math.sin(Math.PI*v/12)*(v%2?9:6),-h*v/12);
        }
        c.lineTo(0,side>0?-h:0);
      }
      c.fill();c.strokeStyle='#153f27';c.lineWidth=1;c.stroke();
      c.beginPath();c.moveTo(0,0);c.lineTo(0,-h*.87);c.stroke();
      c.restore();
    }
    c.restore();
  }
  // Keep the dial and drifting foliage behind combatants.
  function backdrop(c,b) {
    const {width:w,floor:y,t}=b;
    c.save();
    if (b.office) {
      c.translate(w/2-280,y-487);c.scale(.72,.72);
      c.fillStyle='#251824d9';c.strokeStyle='#c89150';c.lineWidth=5;
      c.beginPath();c.arc(0,0,92,0,2*Math.PI);c.fill();c.stroke();
      c.fillStyle='#ffd297';
      for(let i=0;i<60;i++) {
        c.fillRect(-1.5,-85,3,i%5?5:13);
        c.rotate(Math.PI/30);
      }
      for(const [angle,len] of [[Math.PI*5/6,43],[b.score===3?0:-.18+.13*Math.sin(4*t),64]]) {
        c.save();c.rotate(angle);c.fillRect(-3,-len,6,len+6);c.restore();
      }
      c.fillStyle='#f8c47f';c.font='bold 16px monospace';c.textAlign='center';
      c.fillText(b.score===3?'17:00':'16:59',0,58);
    } else {
      const haze=c.createLinearGradient(0,y-510,0,y);
      haze.addColorStop(0,'#8afa6000');haze.addColorStop(1,'#60cf5066');
      c.fillStyle=haze;c.fillRect(0,y-510,w,510);
      for(let i=0;i<12;i++) leaf(c,i<6?32*i:w-32*(i-6),y+16,2-i%6*.25,Math.sin(t+i)*.12);
      c.globalAlpha=.64;
      for(let i=0;i<13;i++) {
        leaf(c,(i*397+22*t)%w,y-550+(i*149+t*23)%540,.35,Math.sin(t+i)*2);
      }
    }
    c.restore();
  }
  function draw(c,b) {
    const {width:w,floor:y,t,score:n,office}=b;
    c.save();
    const color=office?'#ffcd80':'#cfff9e';
    if (!office) {
      b.desks.forEach(({x,y},i)=>{
        c.fillStyle='#452716';c.fillRect(x-6,y-55,12,55);
        if(i===n) leaf(c,x,y-55+5*Math.sin(4*t),.68,.05);
        plate(c,x,y-36,i<n?'✓':(i+1)+' · '+['Başvuru','İtiraz','İptal'][i],i===n?color:'#a6afac');
      });
    } else if(n<3) {
      c.save();c.translate(b.x,y-33);c.rotate(Math.sin(t*15)*.1);
      c.fillStyle='#e8dabe';c.fillRect(-32,-33,64,66);
      c.fillStyle='#826954';
      for(let i=0;i<4;i++) c.fillRect(-22,-24+i*7,44,2);
      c.strokeStyle='#ab3424';c.lineWidth=3;c.strokeRect(-25,6,50,20);
      c.fillStyle='#ab3424';c.textAlign='center';c.font='bold 13px system-ui';c.fillText('MESAİ',0,21);
      c.restore();
      if(t%5<1) plate(c,b.pass%2?132:w-132,y-100,'⚠ FAZLA MESAİ',color);
    }
    const line=n===3?(office?'Mesai bitti. Yıl da.':'İptal başvurun onaylandı!')+'  ·  +15 sn hız':
      (office?(b.miss>t?'İmzaladın! Bir daha dene':'Evrak geçerken havada ol'):'Sıra no. 420  ·  '+(n+1)+'. gişeye çık')+'  ·  '+n+'/3';
    plate(c,w/2,y-450,line,color);
    c.restore();
  }
  return {routes,start,update,backdrop,draw};
})();
