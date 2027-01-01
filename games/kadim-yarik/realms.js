// Painted 16:9 rooms. Campaign levels keep their original world width and save IDs.
window.KYRealms = (() => {
  const names = {
    realm_ash:'02_Kuller_Kralligi', realm_mech:'04_Mekanik_Sehir',
    realm_shadow:'05_Golgeler_Diyari', realm_sky:'06_Gokyuzu_Adalari', realm_time:'07_Zamanin_Sonu'
  };
  const ids=Object.keys(names);
  const root='assets/realms/';
  function load(file) {
    const img=new Image();
    img.src=root+file;
    return img;
  }
  function build(L,id,floor) {
    if (!names[id]) return;
    const kind=ids.indexOf(id)+1;
    const count=L.isMultiverse?4:1, width=L.worldWidth/count, u=width/480;
    const top=floor-[215,229,230,204,216][kind-1]*u;
    const s=L.scene={kind,width,u,top,floor,count,t:0,parts:[],zones:[],boost:0,
      map:load(names[id]+'_Arena.jpg'),tile:load(kind+'.png'),effect:load((kind+5)+'.png')};
    L.arena=null;
    for (const key of ['platforms','movingPlats','lightPlats','chronoPlats','hazards','gears',
      'steamVents','windZones','jumpPads','deathPits','gravityZones','lasers','crackFloors']) {
      if (L[key]) L[key].length=0;
    }
    L.chronoEra='past';
    L.chronoCooldown=0;
    L.activeGravityMult=kind===4 ? .64 : 1;
    for (let room=0;room<count;room++) {
      const X=x=>room*width+x*u;
      function ledge(x,y,w,type='ledge') {
        const p={x:X(x),y:top+y*u,w:w*u,h:18,oneWay:true,type,room,enabled:true};
        p.x0=p.x;p.y0=p.y;
        if (type!=='ledge') s.parts.push(p);
        L.platforms.push(p);
        return p;
      }
      function base(x,w) {
        L.platforms.push({x:X(x),y:floor,w:w*u,h:170,solid:true});
      }
      const zone=(x,phase)=>s.zones.push({x:X(x),room,phase});
      switch(kind) {
        case 1:
          ledge(16,113,82);ledge(69,163,91);ledge(320,161,94);ledge(405,114,68);
          ledge(135,123,79,'chain');ledge(195,157,91,'chain');ledge(270,94,76,'chain');
          zone(158,0);zone(320,2.8);base(0,480);
          break;
        case 2:
          ledge(0,151,87);ledge(80,176,72);ledge(29,89,124);
          ledge(330,81,123);ledge(389,146,91);ledge(329,176,70);
          ledge(144,136,192,'lift');zone(100,0);zone(378,2.3);base(0,480);
          break;
        case 3:
          ledge(0,124,60);ledge(414,84,66);
          for (const [x,y,w] of [[59,123,90],[106,162,91],[195,162,91],[284,162,91],
            [201,123,68],[257,104,80],[323,84,93]]) ledge(x,y,w,'ghost');
          zone(70,0);zone(409,0);base(0,480);
          break;
        case 4:
          ledge(21,86,93,'island');ledge(89,138,102,'island');
          ledge(268,118,99,'island');ledge(366,86,93,'island');
          base(97,286);
          for (const x of [0,431]) {
            const end=ledge(x,204,49,'island');
            end.oneWay=false;end.solid=true;
          }
          zone(119,0);zone(353,0);
          break;
        case 5:
          ledge(65,81,67,'gear');ledge(128,174,59,'gear');ledge(345,81,69,'gear');
          ledge(35,143,80,'past');ledge(132,118,66,'past');
          ledge(230,150,65,'future');ledge(293,174,57,'future');
          ledge(365,142,85,'future');ledge(282,118,66,'future');
          zone(240,0);base(0,480);
          break;
      }
    }
    // Keep interactables and quest rewards on reachable ground after replacing the old ledges.
    if (L.isMultiverse) {
      for (const q of L.puzzles) q.y=floor;
      if (kind===2) L.puzzles[1].x=2650;
      if (kind===1) L.puzzles[0].x=2290;
      if (kind===3) L.puzzles.forEach((q,i)=>{q.x=s.zones[i*2+1].x});
      if (kind===5) {
        L.chests.find(q=>q.id.endsWith('_key_chest')).x=520;
        L.spiritWells[1].x=1880;
      }
      if (kind===5) L.puzzles.forEach((q,i)=>{q.x=s.zones[i+1].x});
      for (const item of L.collectibles) if (item.id.endsWith('_0')) item.y=floor-65;
      if (kind===4) {
        const safe=x=>{
          const r=Math.floor(x/width), local=x/u-r*480;
          return (r*480+Math.max(113,Math.min(367,local)))*u;
        };
        for (const key of ['puzzles','spiritWells','chests','props','barrels','collectibles','enemies']) {
          for (const q of L[key]||[]) {
            if (q.type==='flyer') continue;
            q.x=safe(q.x);
            q.y=floor-(key==='collectibles'?43:key==='barrels'?38:0);
            if (q.homeX!=null) q.homeX=q.x;
          }
        }
        if(L.captiveNpc) L.captiveNpc.y=floor;
        L.start.x=width*.34;
        L.portals[1].x=L.worldWidth-72;
        L.spiritWells[0].x=width*.37;
        L.spiritWells[1].x=width*1.52;
        L.spiritWells[2].x=width*2.67;
        L.puzzles[0].x=width*1.31;
        L.puzzles[1].x=width*1.69;
        L.lockedDoors[0].x=width*3.32;
        L.collectibles.find(q=>q.id.endsWith('_2')).x=width*3.4;
        L.breakableWalls[0].x=width*2+345;
        L.breakableWalls[0].y=floor-118;
        L.chests.find(q=>q.id.endsWith('_secret_chest')).x=width*2+440;
        L.collectibles.find(q=>q.id.endsWith('_1')).x=width*2+500;
      }
    }
    for (const p of s.parts) if (p.type==='future') enable(L,p,false);
  }
  function enable(L,p,on) {
    if (p.enabled===on) return;
    p.enabled=on;
    if (on) L.platforms.unshift(p);
    else {
      const i=L.platforms.indexOf(p);
      if(i>=0) L.platforms.splice(i,1);
    }
  }
  function standing(e,p) {
    return e.onGround && Math.abs(e.y-p.y)<2 && e.x+12>p.x && e.x-12<p.x+p.w;
  }
  function update(g,dt,shift) {
    const L=g.level,s=L.scene,a=g.player;
    s.t+=dt;
    s.boost=Math.max(0,s.boost-dt);
    if (s.kind===5 && !L.isMultiverse) {
      L.chronoCooldown=Math.max(0,L.chronoCooldown-dt);
      if (shift && !L.chronoCooldown) {
        L.chronoEra=L.chronoEra==='past'?'future':'past';
        L.chronoCooldown=.45;
        g.spawnFloatText(a.x,a.y-94,L.chronoEra==='past'?'GEÇMİŞ':'GELECEK','#ffe5ae',true);
      }
    }
    s.future=L.chronoEra==='future';
    const actors=[a,...L.enemies];
    for (const z of s.zones) {
      const t=s.t+z.phase+z.room*.7;
      const period=s.kind===1?5.6:4.6;
      z.age=t%period;
      z.hot=s.kind===1?z.age>=1 && z.age<2.5:z.age<.68;
      if (s.kind===3) {
        const lit=L.puzzles?.some(q=>q.activated && Math.abs(q.x-z.x)<s.width);
        const near=Math.abs(a.x-z.x)<128 && Math.abs(a.y-s.floor)<132;
        z.lit=lit || near || t%8<4;
        const prev=z.until||0;
        if(z.lit) z.until=s.t+1;
        z.warning=!z.lit && s.t<prev;
      }
      for (const e of actors) {
        if(e.respawning || e.type==='dummy' || e.hp<=0) continue;
        const dx=e.x-z.x, h=s.floor-e.y;
        if (s.kind===4 && Math.abs(dx)<15*s.u && h>-75 && h<163*s.u) {
          e.vy=Math.min(e.vy,-480);
          e.onGround=false;
        }
        if (Math.abs(dx)>18*s.u || h< -18 || !z.hot) continue;
        if (s.kind===1 && h<92*s.u && e===a && s.t>=(z.next||0)) {
          g.hurtPlayer(12,z.x);z.next=s.t+.5;
        }
        if (s.kind===2 && h<72*s.u && e.steamJet!==z && !e.isBoss) {
          e.steamJet=z;
          e.vx=dx<0?-385:385;e.vy=-470;e.onGround=false;
          if(e===a) e.wallKickLock=.2;
        }
      }
      if(s.kind===2 && !z.hot) for(const e of actors) if(e.steamJet===z) e.steamJet=null;
    }
    for (const p of s.parts) {
      const t=s.t+p.room*.7;
      if (p.type==='ghost') {
        const l=s.zones[p.room*2],r=s.zones[p.room*2+1];
        p.warning=!(l.lit||r.lit) && (l.warning||r.warning);
        enable(L,p,!!(l.lit||r.lit||p.warning));
      }
      if (p.type==='past'||p.type==='future') {
        enable(L,p,L.chronoEra===p.type);
        if(p.enabled && p.type==='past' && standing(a,p)) s.boost=1.35;
      }
      let x=p.x0,y=p.y0;
      if(p.type==='chain'){
        const occupied=actors.some(e=>standing(e,p));
        p.swing=occupied?1:Math.max(0,(p.swing||0)-dt*1.5);
        x+=Math.sin(t*4)*p.swing*10;
      }
      if(p.type==='lift') y-=30*(1+Math.sin(t*.95));
      if(p.type==='island' && p.oneWay) y+=Math.sin(t*1.4+p.x0)*8;
      if(x!==p.x || y!==p.y) {
        for(const e of actors) if(standing(e,p)){e.x+=x-p.x;e.y+=y-p.y}
        p.x=x;p.y=y;
      }
    }
    if(s.kind===4) for (const e of actors) {
      if(e.y<s.floor+105 || e.respawning) continue;
      const i=Math.min(s.count-1,Math.max(0,Math.floor(e.x/s.width)));
      e.x=(i+.5)*s.width;e.y=s.floor-32;
      if(e===a) g.hurtPlayer(5,e.x);
      e.vx=e.vy=0;e.onGround=false;
    }
  }
  function view(g) {
    const s=g.level.scene,z=Math.min(g.vw/s.width,g.vh/(s.width*9/16));
    const span=g.vw/z;
    const x=span>=g.level.worldWidth?(g.level.worldWidth-span)/2:
      Math.max(0,Math.min(g.level.worldWidth-span,g.player.x-span*.5));
    return {x,y:s.top+s.width*9/16-g.vh/z,z};
  }
  function draw(c,s,min,max) {
    const {map,tile,effect,width,top,u,floor,t}=s;
    c.save();
    c.imageSmoothingEnabled=true;
    for(let i=0;i<s.count;i++) {
      const x=i*width;
      if(x+width<min || x>max) continue;
      if(map.naturalWidth) c.drawImage(map,x,top,width+.5,270*u);
    }
    function sprite(img,x,y,w,h) {
      if(img.naturalWidth) c.drawImage(img,x,y,w,h);
    }
    // Shade the frame joins between consecutive courtyards.
    for(let i=1;i<s.count;i++){
      const x=i*width;
      if(x<min-110||x>max+110) continue;
      const seam=c.createLinearGradient(x-110,0,x+110,0);
      seam.addColorStop(0,'#0b0b1800');seam.addColorStop(.5,'#0b0b18e0');seam.addColorStop(1,'#0b0b1800');
      c.fillStyle=seam;c.fillRect(x-110,top,220,270*u);
    }
    for(const p of s.parts) {
      const {x,y,w,type}=p;
      if(x+w<min||x>max) continue;
      c.save();
      if(type==='chain') sprite(tile,x,y-w*.57,w,w*.77);
      else if(type==='lift') sprite(tile,x-6,y-18,w+12,floor-y+18);
      else if(type==='ghost') {
        c.globalAlpha=p.warning ? .56+.42*Math.sin(t*32) : p.enabled ? 1 : .14;
        sprite(tile,x,y-w*.16,w,w*.41);
        if(!p.enabled) {
          const fade=c.createLinearGradient(0,y-30,0,y+70);
          fade.addColorStop(0,'#0b092000');fade.addColorStop(.36,'#0b0920fa');fade.addColorStop(1,'#0b092000');
          c.globalAlpha=.88;c.fillStyle=fade;c.fillRect(x,y-30,w,100);
        }
      } else if(type==='island') sprite(tile,x,y-12,w,w*.53);
      else if(type==='gear') {
        c.translate(x+w/2,y+14);
        c.rotate(Math.sin(t*1.6+p.x)*.045);
        sprite(tile,-w/2,-26,w,w*.49);
      } else {
        const future=type==='future';
        c.globalAlpha=p.enabled?1:.23;
        if(future && p.enabled) {
          sprite(tile,x,y-14,w,w*.32);
          c.fillStyle='rgba(143,89,255,.6)';
          c.fillRect(x,y-3,w,9);
        }
        c.strokeStyle=future?'#d5acff':'#ffe897';
        c.lineWidth=3;
        c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y);c.stroke();
        for(let i=0;i<9;i++){
          c.fillStyle=c.strokeStyle;
          c.fillRect(x+(i+.5)*w/9,y-6-7*Math.sin(t*4+i),3,3);
        }
      }
      c.restore();
    }
    for(const z of s.zones) {
      if(z.x<min-100 || z.x>max+100) continue;
      c.save();c.translate(z.x,floor);
      switch(s.kind) {
        case 1:
          if(z.age<1) {
            const glow=c.createRadialGradient(0,0,4,0,0,110);
            glow.addColorStop(0,'#ff2010');glow.addColorStop(1,'rgba(255,0,0,0)');
            c.globalAlpha=.55+.4*Math.sin(22*t);c.fillStyle=glow;
            c.fillRect(-110,-110,220,180);
          }
          if(z.hot) sprite(effect,-27*u,-94*u,54*u,(100+Math.sin(t*24)*4)*u);
          break;
        case 2:
          if(z.hot) sprite(effect,-22*u,-82*u,44*u,82*u);
          else if(effect.naturalWidth) {
            const cut=effect.naturalHeight*.60;
            c.drawImage(effect,0,cut,effect.naturalWidth,effect.naturalHeight-cut,-22*u,-33*u,44*u,33*u);
          }
          break;
        case 3:
          c.globalAlpha=z.lit?1:.4;
          sprite(effect,-25,-137,78,137);
          if(z.lit){
            const light=c.createRadialGradient(28,-88,0,28,-88,90);
            light.addColorStop(0,'#ffe893aa');light.addColorStop(1,'#fa823000');
            c.fillStyle=light;c.fillRect(-70,-180,190,190);
          }
          break;
        case 4:
          c.scale(1+.045*Math.sin(t*6),1);
          sprite(effect,-26*u,-145*u,52*u,147*u);
          break;
        case 5:
          c.save();c.translate(0,-71);
          c.rotate(s.future?Math.PI:0);sprite(effect,-48,-64,96,128);c.restore();
          c.font='bold 14px system-ui';c.textAlign='center';
          c.fillStyle='#080d20e8';c.fillRect(-68,-169,136,24);
          c.fillStyle=s.future?'#e8bdff':'#ffdf83';
          c.fillText(s.future?'[T] GELECEK':'[T] GEÇMİŞ',0,-152);
          break;
      }
      c.restore();
    }
    c.restore();
  }
  return {build,update,draw,view,ids,names};
})();
