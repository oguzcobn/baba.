// Compact arenas only. Authoring grid 420 × 236.25 maps to 1440 × 810 world units.
window.KYArena = (() => {
  const scale = 1440 / 420;
  const maps = ['01_Gotik_Kale_Arena', '02_Yasayan_Ruhlar_Ormani_Arena',
    '03_Buzul_Zirve_Arena', '04_Coklu_Evren_Kalesi_Arena'];
  const cache = new Map();
  function load(file) {
    if (!cache.has(file)) {
      const img = new Image();
      img.src = 'assets/arena/' + file;
      cache.set(file, img);
    }
    return cache.get(file);
  }

  function create(index, floor, platforms) {
    const id = index % 4, top = floor - [195,196,198,191][id] * scale;
    const a = {id, top, floor, map: load(maps[id]+'.jpg'), sprites: {}, parts: [], portals: []};
    platforms.length = 0;
    function ledge(x, y, w, kind, sprite) {
      const p = {x:x*scale, y:top+y*scale, w:w*scale, h:18, oneWay:true,
        kind, sprite, timer:0, down:0};
      platforms.push(p);
      if (sprite) a.parts.push(p);
      return p;
    }
    for (const n of [[1,2],[3,4],[5,6],[7,8]][id]) a.sprites[n]=load(n+'.png');
    if (id === 0) {
      ledge(13,102,75);
      ledge(99,124,88);
      ledge(234,145,33);
      ledge(262,103,51);
      ledge(318,150,87);
      a.lamp=ledge(169,71,82,'lamp',1);
      a.lamp.origin=a.lamp.x;
      a.arch=ledge(143,158,65,'arch',2);
    } else if (id === 1) {
      ledge(25,137,56);
      ledge(65,76,63);
      ledge(139,116,68);
      ledge(218,155,78);
      ledge(291,76,61);
      ledge(340,133,65);
      ledge(102,153,78,'spring',3);
      ledge(246,109,78,'spring',3);
    } else if (id === 2) {
      ledge(0,65,47);
      ledge(33,125,54);
      ledge(73,108,52);
      ledge(86,125,81,'bridge',5);
      ledge(166,125,71);
      ledge(202,85,53);
      ledge(254,85,94,'bridge',5);
      ledge(347,85,73);
      ledge(271,148,77);
      ledge(373,104,47);
    } else {
      for (const [x,y,w] of [[31,115,64],[78,65,53],[111,75,56],[110,134,40],
        [143,142,43],[232,94,45],[265,86,45],[308,58,62],[325,115,62],[258,148,64]]) {
        ledge(x,y,w,'rune',8);
      }
      a.portals=[40*scale,380*scale];
    }
    a.base = {iceFloor:id===2,x:-80,y:floor,w:1600,h:200,solid:true};
    platforms.push(a.base);
    return a;
  }

  // Shallow V. Sample at each actor's feet, never move the shared floor.
  function height(p,x) {
    if (!p.iceFloor) return p.y;
    const d=Math.abs(x-720);
    return p.y+Math.max(0,20-d*.05)-Math.max(0,d-400)*.23;
  }
  function gravity(a,e) {
    return a?.id===3 && Math.hypot(e.x-720,e.y-35-(a.top+400))<180 ? 0.7 : 1;
  }
  function swamp(a,e) {
    return a?.id===1 && e.onGround && e.y>=a.floor-2 && (e.x<310 || e.x>1120);
  }
  function ice(a,e) {
    return a?.id===2 && e.onGround && e.y>=a.floor-2 && Math.abs(e.x-720)<400;
  }
  function crack(a) {
    if (a?.arch && !a.arch.down && !a.arch.timer) a.arch.timer=0.24;
  }
  function contact(a,e,p) {
    if (p===a.lamp && !p.timer) p.timer=1.6;
    if (p.kind==='spring') {
      p.timer=0.25;
      e.onGround=false;
      e.vy=-Math.min(970,Math.sqrt(2*1780*Math.max(80,p.y-a.top-85)));
    }
  }
  function interact(g,a,e,dt) {
    if (e.respawning || e.type==='dummy' || e.hp<=0) return;
    if (a.arch && (e.isBoss || e.type==='heavy') && e.atkActive>0 &&
        Math.abs(e.x-a.arch.x-a.arch.w/2)<a.arch.w/2+100 &&
        Math.abs(e.y-40-a.arch.y)<106) crack(a);
    if (a.id!==3) return;
    e.arenaCd=(e.arenaCd||0)<=dt+1e-8 ? 0 : e.arenaCd-dt;
    if (e.arenaCd || e.y<a.floor-145) return;
    for (const x of a.portals) {
      if (Math.abs(e.x-x)>42) continue;
      g.spawnBurst(x,e.y-55,'#d8a7ff',12,150,40,'glow');
      e.x=1440-x+Math.sign(x-720)*76;
      e.arenaCd=1.5;
      g.spawnBurst(e.x,e.y-55,'#ffdf99',12,150,40,'glow');
      break;
    }
  }
  function update(g,dt) {
    const a=g.level.arena, e=g.player;
    interact(g,a,e,dt);
    for (const enemy of g.level.enemies) interact(g,a,enemy,dt);
    if (swamp(a,e) && !e.respawning) {
      a.poison=(a.poison||0)+dt;
      if (a.poison>=1) {
        a.poison-=1;
        g.hurtPlayer(3,e.x);
        g.spawnBurst(e.x,e.y,'#d05bf7',7,70,10,'glow');
      }
    } else a.poison=0;
    for (const p of a.parts) {
      if (p.down) {
        p.down=p.down<=dt+1e-8 ? 0 : p.down-dt;
        if (!p.down) g.level.platforms.unshift(p);
        continue;
      }
      if (p.kind==='bridge') {
        const standing=e.onGround && !e.respawning && Math.abs(e.y-p.y)<1 && e.x>=p.x && e.x<p.x+p.w;
        p.timer=standing?p.timer+dt:0;
        if (p.timer<1.5-1e-8) continue;
        p.down=4;
      } else {
        if (!p.timer) continue;
        p.timer=p.timer<=dt+1e-8 ? 0 : p.timer-dt;
        if (p===a.lamp) {
          p.x=p.origin+Math.sin((1.6-p.timer)*7)*p.timer*5;
        }
        if (p!==a.arch || p.timer) continue;
        p.down=Infinity;
      }
      p.timer=0;
      g.level.platforms.splice(g.level.platforms.indexOf(p),1);
      g.spawnBurst(p.x+p.w/2,p.y,'#afe2ed',18,240,450,'rock');
    }
  }

  function view(g) {
    const z=Math.min(g.vw/1440,g.vh/810);
    return {z,x:(1440-g.vw/z)/2,y:g.level.arena.top+810-g.vh/z};
  }
  function draw(c,a) {
    c.save();
    c.imageSmoothingEnabled=true;
    if (a.map.naturalWidth) c.drawImage(a.map,0,a.top,1440,810);
    if (a.id===1) {
      c.fillStyle='rgba(8,16,18,0.16)';
      c.fillRect(0,a.top,1440,810);
    }
    function sprite(n,x,y,w,h) {
      const img=a.sprites[n];
      if (img.naturalWidth) c.drawImage(img,x,y,w,h);
    }
    for (const x of a.portals) sprite(7,x-99,a.floor-188,198,210);
    for (const p of a.parts) {
      const {x,y,w,timer,down}=p;
      if (down===Infinity) continue;
      if (down && a.map.naturalWidth) {
        // The JPG also contains intact ice. Reveal the ravine between the two supports.
        const left=x<720;
        const start=(left?121:283)*scale, gap=(left?37:34)*scale;
        const k=a.map.naturalWidth/1440;
        if (!p.ravine) {
          const strip=document.createElement('canvas');
          strip.width=Math.ceil((gap+24)*k);
          strip.height=Math.ceil(120*k);
          const g=strip.getContext('2d');
          g.scale(k,k);
          g.translate(12,52);
          // Reflect the mist just below the span and feather the join at both ends.
          g.save();
          g.translate(0,68);
          g.scale(1,-1);
          g.drawImage(a.map,(start-12)*k,(y-a.top+22)*k,(gap+24)*k,98*k,-12,22,gap+24,98);
          g.restore();
          g.globalCompositeOperation='destination-in';
          const fade=g.createLinearGradient(0,-52,0,45);
          fade.addColorStop(0,'transparent');
          fade.addColorStop(.39,'black');
          fade.addColorStop(.78,'black');
          fade.addColorStop(1,'transparent');
          g.fillStyle=fade;
          g.fillRect(-12,-52,gap+24,120);
          p.ravine=strip;
        }
        c.save();
        c.beginPath();
        c.moveTo(start-10,y-52);
        for (const [dx,dy] of [[gap+9,-52],[gap,-8],[gap+6,7],[gap-5,18],
            [gap+3,27],[gap-8,50],[-6,50],[4,21],[-7,12],[3,2],[-4,-12]]) {
          c.lineTo(start+dx,y+dy);
        }
        c.closePath();c.clip();
        c.drawImage(p.ravine,start-12,y-52,gap+24,120);
        c.restore();
        if (down<=3.65) continue;
      }
      if (p===a.lamp) sprite(1,x,y-w*.81,w,w*1.08);
      else if (p.kind==='spring') sprite(timer?4:3,x,y-w*.09,w,w*.68);
      else if (p.kind==='bridge') {
        const t=down?4-down:0;
        c.globalAlpha=1-t/.35;
        sprite(down?6:5,x+(timer>1.1?Math.sin(timer*72)*3:0),y-w*.065+900*t*t,w,w*.48);
        c.globalAlpha=1;
      } else if (p===a.arch) {
        sprite(2,x+Math.sin(timer*90)*3,y-14,w,w*.58);
        if (timer) {
          c.beginPath();c.moveTo(x+92,y-11);c.lineTo(x+119,y+12);
          c.lineTo(x+108,y+22);c.lineTo(x+130,y+43);
          c.strokeStyle='#211c19';c.lineWidth=5;c.stroke();
        }
      } else sprite(8,x,y-12,w,w*.61);
    }
    c.restore();
  }
  return {create,view,draw,gravity,swamp,ice,contact,update,height,crack};
})();
