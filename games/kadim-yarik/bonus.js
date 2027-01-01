// Optional challenges live for one run. No campaign flags or persistent rewards.
window.KYBonus = (() => {
  const days = {
    paparazzi: {title:'Ölüler Magazin',stage:0,color:'#ffafda',
      hint:'Pembe kadraja gir ve çekimde dur',win:'Kapaktasın. Tiraj sıfır!',
      tick(b,p,dt) {
        b.x=[.38,.73,.5][b.score]*b.width;
        b.snap=(b.snap??4)-dt;
        if(b.snap>0) return;
        if(Math.abs(p.x-b.x)<105 && p.y>=b.floor-390 && p.onGround && Math.abs(p.vx)<35) b.score++;
        else miss(b,'Bulanık çıktı! Tekrar çekiyoruz.');
        b.snap=4;
      },
      paint(c,b) {
        c.translate(b.x,b.floor);
        c.fillStyle='#fe74cf23';c.fillRect(-105,-390,210,390);
        c.strokeStyle=b.day.color;c.lineWidth=5;
        for(const x of [-1,1]) for(const y of [0,-390]){
          c.beginPath();c.moveTo(x*75,y);c.lineTo(x*105,y);c.lineTo(x*105,y+(y?30:-30));c.stroke();
        }
        c.translate(0,-320);
        disk(c,0,-18,41,'#ffecff');
        for(const x of [-15,15]) disk(c,x,-30,6,'#311d51');
        box(c,-44,-12,88,48,'#432451');box(c,19,-7,18,10,'#ffd6eb');
        disk(c,0,12,24,'#f7bcdd');disk(c,0,12,18,'#1a142e');disk(c,-6,6,6,'white');
        if(b.snap>3.84) disk(c,28,-3,26,'#fff9');
        plate(c,0,79,Math.ceil(b.snap)+' sn',b.day.color);
      }},
    ufo: {title:'Beni Kaçırın',stage:3,color:'#79fff3',
      hint:'Işına zıpla, UFO seni çeksin',win:'Dünya’ya iade. Fiş yok!',
      tick(b,p,dt) {
        b.flight=(b.flight||0)+(b.lifting?0:dt);
        b.x=b.width*(.5+.29*Math.sin(b.flight*.86));
        b.cool=Math.max(0,(b.cool||0)-dt);
        b.lifting=!b.cool && !p.onGround && Math.abs(b.x-p.x)<=80 && p.y<=b.floor-34;
        if(!b.lifting) return;
        p.vy=Math.min(p.vy,-400);
        if(p.y<=b.floor-240) {b.score++;b.cool=1.7;p.vy=100;}
      },
      paint(c,b) {
        c.translate(b.x,b.floor-326+6*Math.cos(4*b.t));
        c.globalAlpha=b.cool ? .4 : 1;
        const glow=c.createLinearGradient(0,0,0,326);
        glow.addColorStop(0,'#5fffeedd');glow.addColorStop(1,'#4dffde22');
        c.fillStyle=glow;c.fillRect(-80,15,160,311);
        for(let i=0;i<7;i++) oval(c,0,310-(i*40+b.t*150)%280,76,4,'#94fff888');
        disk(c,0,-8,47,'#64decf');disk(c,0,-13,30,'#bafc74');
        for(const x of [-13,13]) oval(c,x,-17,7,11,'#161737');
        oval(c,0,8,102,24,'#342a62');oval(c,0,0,102,17,'#bfb7ff');
        for(let j=-3;j<=3;j++) disk(c,j*25,7,6,(j+Math.floor(b.t*6))%3?'#226981':'#ecff85');
      }},
    pizza: {title:'Lav Pizzacısı',realm:'realm_ash',color:'#ffe18b',
      hint:'Düşen pizzaları kap, bombadan kaç',win:'Teslimat sıcak. Kurye daha sıcak!',
      tick(b,p,dt) {
        if(!b.drop) {
          const i=b.pass++%6;
          b.drop={x:b.width*[.32,.57,.75,.43,.29,.62][i],y:b.floor-400,bomb:i%3===1};
        }
        const d=b.drop;
        d.y+=dt*164;
        if(Math.abs(d.x-p.x)<48 && Math.abs(d.y-p.y+32)<61) {
          if(d.bomb) {b.score=Math.max(0,b.score-1);miss(b,'Acılı istedin. Patlayıcı geldi!');}
          else b.score++;
          b.drop=null;
        } else if(d.y>b.floor+12) b.drop=null;
      },
      paint(c,b) {
        const d=b.drop;if(!d)return;
        oval(c,d.x,b.floor,46,7,d.bomb?'#ff524b':'#ffd761');
        c.translate(d.x,d.y);c.rotate(Math.sin(b.t*4)*.45);
        if(d.bomb){
          box(c,-4,-46,8,25,'#da9955');disk(c,0,-45,9,'#fff69a');
          disk(c,0,0,33,'#ff524b');disk(c,0,0,29,'#211626');
          box(c,-4,-18,8,21,'#ff7666');disk(c,0,13,5,'#ff7666');
        }else{
          disk(c,0,0,36,'#ab4916');disk(c,0,0,32,'#f59929');disk(c,0,0,27,'#ffe278');
          for(let i=0;i<5;i++){c.rotate(Math.PI*.4);disk(c,17,0,6,'#c63424');disk(c,9,8,3,'#50742a');}
        }
      }},
    tax: {title:'Vergi Kaçağı',realm:'realm_shadow',color:'#efb4ff',
      hint:'Mor vergi duvarından atılarak geç',win:'Gelir yok. Gider çok!',
      tick(b,p) {
        b.x=b.width*[.46,.72,.3][b.score];
        if(p.dashTimer<=0) b.origin=p.x;
        else if((b.origin-b.x)*(p.x-b.x)<=0 && b.origin!==p.x) {
          b.score++;b.origin=undefined;
        }
      },
      paint(c,b) {
        c.translate(b.x,b.floor);
        const g=c.createLinearGradient(-40,0,40,0);
        g.addColorStop(0,'#b943ff00');g.addColorStop(.5,'#fbceffba');g.addColorStop(1,'#b943ff00');
        c.fillStyle=g;c.fillRect(-40,-380,80,380);
        for(let i=0;i<8;i++){
          const y=-15-(i*44+b.t*65)%345;
          disk(c,0,y,15,'#ffdd80');disk(c,0,y,11,'#a05d18');
          c.fillStyle='#fff2b2';c.font='bold 16px system-ui';c.textAlign='center';c.fillText('%',0,y+6);
        }
        plate(c,0,-383,['KDV','ÖTV','HAVAYI SOLUMA PAYI'][b.score],b.day.color);
      }},
    snowball: {title:'Buzda VAR',stage:2,color:'#b1ecff',
      hint:'Kartopuna koşarak vur, bayrağa gol at',win:'VAR hakemi dondu. Goller geçerli!',
      tick(b,p,dt) {
        if(b.t<b.restart) return;
        const ball=b.ball??={x:b.width/2,v:0};
        const dir=b.score%2?-1:1;
        b.goal=dir>0?b.width-150:150;
        const dx=ball.x-p.x;
        if(Math.abs(dx)<60 && p.y>b.floor-80 && Math.abs(p.vx)>55 && p.vx*dx>=0)
          ball.v=Math.sign(p.vx)*Math.max(525,Math.abs(p.vx));
        ball.x+=ball.v*dt;ball.v*=Math.exp(-.5*dt);
        if((ball.x-b.goal)*dir>=0){b.score++;b.ball=null;b.restart=b.t+.75;}
        else if(ball.x<75||ball.x>b.width-75){
          ball.x=Math.max(75,Math.min(b.width-75,ball.x));ball.v*=-.85;
        }
      },
      paint(c,b) {
        if(!b.ball)return;
        const ice=x=>b.floor+Math.max(0,20-Math.abs(x-720)*.05)-Math.max(0,Math.abs(x-720)-400)*.23;
        const y=ice(b.goal);
        box(c,b.goal-4,y-149,8,149,'#d4efff');
        box(c,b.goal-28,y-149,56,40,'#ec3658');
        plate(c,b.goal,y-180,'KALE',b.day.color);
        const x=b.ball.x;
        c.translate(x,ice(x)-32);c.rotate(x/32);
        disk(c,0,0,34,'#689ac9');disk(c,-2,-2,31,'#edfcff');
        for(let i=0;i<5;i++){c.rotate(Math.PI*.4);disk(c,20,0,6,'#93c9ed');}
        disk(c,0,0,10,'#539adb');
      }}
  };
  function miss(b,text){ b.notice=text;b.until=b.t+1.25; }
  function box(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
  function oval(c,x,y,w,h,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  }
  function disk(c,x,y,r,color){oval(c,x,y,r,r,color);}
  const routes = {
    ...days,
    weed: {title:'Weed Dünyası', stage:1},
    overtime: {title:'Sonsuz Mesai', realm:'realm_mech'}
  };
  function start(level, route) {
    level.biome={...level.biome, name:route.title, shortName:route.title};
    const office=!!route.realm;
    const {floor,width=1440}=level.scene || level.arena;
    const b=level.bonus={office,floor,width,t:0,score:0,pass:0,x:width+100};
    if (route.tick) {
      b.day=route;
      // Seed the first frame before any player input.
      route.tick(b,{x:-1000,y:floor,dashTimer:0},0);
      return;
    }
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
    if (b.score===3 || p.hp<=0 || p.respawning) return;
    if (b.day) b.day.tick(b,p,dt);
    else if (b.office) {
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
    if (b.day) return;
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
    if(b.day) {
      c.save();
      if(b.score<3) {c.save();b.day.paint(c,b);c.restore();}
      const line=b.score===3?b.day.win+'  ·  +15 sn hız':
        (b.until>b.t?b.notice:b.day.hint)+'  ·  '+b.score+'/3';
      plate(c,b.width/2,b.floor-450,line,b.day.color);
      c.restore();
      return;
    }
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
