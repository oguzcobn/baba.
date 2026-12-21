/* BABA Mobile Controls — opt-in adapter, no automatic overlays. */
(function(global){
'use strict';
function mount(options){
 const o=options||{}, target=o.target||window, held=new Map(), active=new Map(), joystickResets=[];
 const root=document.createElement('div');
 root.className='baba-mobile-controls';
 root.setAttribute('aria-label','Game touch controls');
 const style=document.createElement('style');
 style.textContent='.baba-mobile-controls{position:fixed;inset:0;z-index:1000;pointer-events:none;display:none}.baba-mobile-controls .bmc-group{position:absolute;bottom:max(16px,env(safe-area-inset-bottom));display:flex;gap:8px;flex-wrap:wrap;max-width:44vw;pointer-events:none}.bmc-left{left:max(12px,env(safe-area-inset-left))}.bmc-right{right:max(12px,env(safe-area-inset-right));justify-content:flex-end}.baba-mobile-controls button{pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;min-width:52px;min-height:52px;border-radius:16px;border:1px solid #ffffff55;background:#101820bb;color:white;font:600 14px system-ui;padding:8px}.baba-mobile-controls button[data-held]{background:#ffffff66}@media(pointer:coarse),(any-pointer:coarse){.baba-mobile-controls:not([hidden]){display:block}}';
 document.head.append(style);document.body.append(root);
 function emit(type,key){if(o.onInput){o.onInput(key,type==='keydown');return;}target.dispatchEvent(new KeyboardEvent(type,{key:key.key,code:key.code,bubbles:true,cancelable:true}));}
 function release(id){const item=active.get(id);if(!item)return;active.delete(id);const n=(held.get(item.code)||1)-1;if(n<=0){held.delete(item.code);emit('keyup',item);}else held.set(item.code,n);if(![...active.values()].some(x=>x.button===item.button))item.button.removeAttribute('data-held');}
 function reset(){for(const id of [...active.keys()])release(id);for(const stop of joystickResets)stop();}
 for(const side of ['left','right']){
 const group=document.createElement('div');group.className='bmc-group bmc-'+side;root.append(group);
 for(const cfg of (o[side]||[])){
 const b=document.createElement('button');b.type='button';b.textContent=cfg.label;b.setAttribute('aria-label',cfg.ariaLabel||cfg.label);group.append(b);
 b.addEventListener('pointerdown',e=>{e.preventDefault();if(active.has(e.pointerId))return;b.setPointerCapture(e.pointerId);const item={...cfg,button:b};active.set(e.pointerId,item);const n=held.get(cfg.code)||0;held.set(cfg.code,n+1);b.setAttribute('data-held','');if(!n)emit('keydown',item);});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,e=>release(e.pointerId));
 b.addEventListener('contextmenu',e=>e.preventDefault());
 }}
 if(o.joystick){
 const j=o.joystick, pad=document.createElement('div'), knob=document.createElement('div');
 pad.setAttribute('aria-label',j.label||'Movement joystick');
 pad.style.cssText='position:absolute;left:max(16px,env(safe-area-inset-left));bottom:max(20px,env(safe-area-inset-bottom));width:clamp(100px,24vmin,148px);aspect-ratio:1;border-radius:50%;background:#10182088;border:1px solid #ffffff66;pointer-events:auto;touch-action:none;display:grid;place-items:center';
 knob.style.cssText='width:42%;aspect-ratio:1;border-radius:50%;background:#ffffff99;pointer-events:none';
 pad.append(knob);root.append(pad);
 const left=root.querySelector('.bmc-left');if(left)left.style.bottom='calc(max(20px,env(safe-area-inset-bottom)) + clamp(100px,24vmin,148px) + 8px)';
 let pointer=null;
 const math=global.BABAMobileMath, fx=math&&j.filter?new math.OneEuro(1.5,.25):null, fy=math&&j.filter?new math.OneEuro(1.5,.25):null;
 function axis(x,y){knob.style.transform='translate('+x*30+'px,'+y*30+'px)';if(j.onMove)j.onMove(x,y);}
 function move(e){if(pointer!==e.pointerId)return;const r=pad.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/(r.width/2),y=(e.clientY-r.top-r.height/2)/(r.height/2);if(fx&&fy){const t=performance.now()/1000;x=fx.sample(x,t);y=fy.sample(y,t);}if(math){[x,y]=math.radial(x,y,j.deadzone??.12,j.gamma??1.35);}else{const len=Math.hypot(x,y);if(len>1){x/=len;y/=len;}if(len<0.14){x=0;y=0;}}axis(x,y);}
 function stop(){if(pointer===null)return;const id=pointer;pointer=null;if(fx)fx.reset();if(fy)fy.reset();if(pad.hasPointerCapture(id))pad.releasePointerCapture(id);axis(0,0);}
 pad.addEventListener('pointerdown',e=>{if(pointer!==null)return;e.preventDefault();pointer=e.pointerId;pad.setPointerCapture(pointer);move(e);});
 pad.addEventListener('pointermove',move);
 for(const event of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(event,e=>{if(e.pointerId===pointer)stop();});
 joystickResets.push(stop);
 }
 function visibility(){if(document.hidden)reset();}
 window.addEventListener('blur',reset);document.addEventListener('visibilitychange',visibility);
 return {reset,setVisible(v){if(!v)reset();root.hidden=!v;},destroy(){reset();window.removeEventListener('blur',reset);document.removeEventListener('visibilitychange',visibility);root.remove();style.remove();}};
}
global.BABAMobileControls=Object.freeze({mount});
})(window);
