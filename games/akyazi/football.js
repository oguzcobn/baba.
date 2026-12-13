// Positions in metres, clock in seconds. Rebuild the same timeline from the saved seed.
function simulate(seed,advantage){
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const limit=(x,a,b)=>Math.max(a,Math.min(x,b))
 const shape=[[-50,0],[-28,-24],[-31,-8],[-31,8],[-28,24],[-14,-12],[-13,11],[-4,0],[3,-22],[3,22],[10,0]]
 const frames=new Float32Array(21601*47),events=[],goals=[],shots=[0,0]
 const team=i=>i<11?0:1
 const men=Array.from({length:22},()=>({x:0,z:0}))
 let owner,ball,flight,stop=0,half,dir,next,restart,clock=0
 function event(label,actor=owner,kind='',extra={}){
  const e={time:clock,label,actor,kind,...extra};events.push(e);return e
 }
 function kickoff(side){
  owner=11*side+10;ball={x:0,z:0,y:.13};flight=null;stop=0
  men.forEach((p,i)=>{
   const [x,z]=shape[i%11]
   p.x=(team(i)?-half:half)*Math.min(-1,x);p.z=z
  })
  next=clock+1;event(clock===2700?'İkinci yarı':'Santra')
 }
 function nearest(side,x,z){
  let id,best=Infinity
  for(let i=side*11+1;i<side*11+11;i++){
   const dist=Math.hypot(men[i].x-x,men[i].z-z)
   if(dist<best){best=dist;id=i}
  }
  return [id,best]
 }
 function launch(target,x,z,y,pace,label,kind,arc){
  const duration=Math.max(.3,Math.hypot(ball.x-x,ball.z-z)/pace)
  flight={start:clock,from:{...ball},target,x,z,y,duration,arc,kind}
  event(label,owner,kind,{target,x,z,duration})
 }
 for(let step=0;step<=21600;step++){
  clock=step/4
  if(step===0||step===10800){half=step? -1:1;kickoff(step?1:0)}
  if(stop&&clock>=stop){
   stop=0
   if(restart<0)kickoff(-restart-1)
   else{
    owner=restart;flight=null;next=clock+1.8
    event('Kale vuruşu')
   }
  }
  const side=team(owner),other=1-side
  dir=side?-half:half
  const edge=limit((side?-1:1)*advantage*.55,-7,7)
  const progress=ball.x*dir
  const [marker,gap]=nearest(other,ball.x,ball.z)
  if(!stop&&!flight&&clock>=next){
   const range=52.5-progress
   if(owner%11&&range<25&&Math.abs(ball.z)<18&&random()<(range<15?.40:.102)){
    const error=(range*.12+(gap<2?1.8:0))*(1-edge*.018)
    const z=limit((random()<.5?-2.5:2.5)+(random()+random()-1)*error*2,-9,9)
    const y=.18+random()**2*(1.8+error*.55)
    const keeper=other*11
    shots[side]++
    launch(keeper,52.5*dir,z,y,20+random()*8,'Şut','shot',0)
    flight.arc=1.226*flight.duration**2
    const reach=1.26+Math.max(0,flight.duration-.21)*3.8+random()*.8
    flight.saved=Math.hypot(men[keeper].z-z,(y-1)*.8)<reach
   }else if(owner%11&&gap<1.75&&random()<.46-edge*.018){
    owner=marker;next=clock+.9;event('Topu kaptı')
   }else{
    const options=[]
    const line=men.slice(other*11,other*11+11).map(p=>p.x*dir).sort((a,b)=>b-a)[1]
    for(let i=11*side+1;i<11*side+11;i++){
     if(i===owner)continue
     const p=men[i],dx=(p.x-ball.x)*dir,dz=p.z-ball.z
     const distance=Math.hypot(dx,dz)
     if(p.x*dir>Math.max(0,progress,line))continue
     if(distance<3||distance>(owner%11?43:60))continue
     const space=nearest(other,p.x,p.z)[1]
     options.push([i,(owner%11?0:dx*.85)+random()*22+dx*.14-distance*.22+Math.min(9,space)*.55-(progress>25?Math.abs(p.z)*.5:0)])
    }
    options.sort((a,b)=>b[1]-a[1])
    const receiver=options[0]?.[0]??side*11+6,p=men[receiver]
    const cross=progress>26&&Math.abs(ball.z)>16
    const distance=Math.hypot(p.x-ball.x,p.z-ball.z)
    launch(receiver,p.x,p.z,.13,distance>25?19:14,cross?'Orta':distance>25?'Uzun pas':'Pas','pass',cross?3.1:distance>25?2.3:.13)
    flight.loss=random()<.072+distance*.002+(gap<2?.13:0)-edge*.004
   }
  }
  if(!stop){
   const focus=flight?.x??ball.x
   men.forEach((p,i)=>{
    const k=i%11,att=team(i)===side,d=att?dir:-dir
    let [base,lane]=shape[k]
    let x=limit(base+(att?6:-5)+focus*d*.66,-47,46)*d
    let z=lane*(att?1:.75)+ball.z*.28+Math.sin(clock*.55+i)*2.7
    if(!k){x=-d*limit(46-focus*d*.11,39,51);z=limit(ball.z*.13,-2,2)}
    else if(i===owner&&!flight){x=p.x+dir*8;z=p.z*.74+Math.sin(clock*.8)*3}
    else if(i===marker&&!flight){x=ball.x+dir*.8;z=ball.z}
    else if(i===flight?.target){x=flight.x;z=flight.z}
    const dx=x-p.x,dz=z-p.z
    const pace=i===owner?2.1:i===marker?5.7:5
    const ratio=Math.min(.85,pace*.25*(1-.08*(clock%2700)/2700)/(Math.hypot(dx,dz)||1))
    p.x=limit(p.x+dx*ratio,-51,51);p.z=limit(p.z+dz*ratio,-32,32)
   })
   if(flight){
    const f=flight,t=Math.min(1,(clock-f.start)/f.duration)
    ball={x:f.from.x+(f.x-f.from.x)*t,z:f.from.z+(f.z-f.from.z)*t,y:.13+(f.y-.13)*t+4*f.arc*t*(1-t)}
    if(f.kind==='shot'&&t<.8&&ball.y<1.8&&nearest(other,ball.x,ball.z)[1]<.65){
     owner=nearest(other,ball.x,ball.z)[0];flight=null;event('Savunma blokladı',owner,'block');next=clock+.85
    }else if(f.kind==='pass'){
     const [id,dist]=nearest(other,ball.x,ball.z)
     if(ball.y<1.65&&t>.1&&dist<1.12){
      owner=id;flight=null;event('Pas arası');next=clock+.8
     }else if(t===1){
      owner=f.target
      if(f.loss&&dist<4){owner=id;event('İkili mücadele')}
      else event('Top kontrolü')
      next=clock+1.35+random()*4.4;flight=null
     }
    }else if(t===1){
     const on=Math.abs(f.z)<3.55&&f.y<2.33
     if(on&&f.saved){
      ball.x=men[f.target].x;ball.y=Math.min(1.65,f.y)
      men[f.target].z=f.z
     }
     if(on&&!f.saved){
      goals.push(event('GOL!',owner,'goal'));stop=clock+5;restart=-other-1
     }else{
      event(on?'Kaleci kurtardı':'Aut',on?f.target:owner,on?'save':'miss')
      stop=clock+3;restart=f.target
     }
     flight=null
    }
   }else{
    ball={x:men[owner].x+dir*(.46+.23*Math.sin(clock*9)),z:men[owner].z,y:.135}
   }
  }else if(restart<0){
   ball.x=dir*Math.min(54.1,Math.abs(ball.x)+.9);ball.y=Math.max(.13,ball.y*.68)
  }
  const offset=step*47
  frames[offset]=ball.x;frames[offset+1]=ball.y;frames[offset+2]=ball.z
  men.forEach((p,i)=>{frames[offset+3+i*2]=p.x;frames[offset+4+i*2]=p.z})
 }
 return {frames,events,goals,shots}
}
