import { onay, sor } from '../Onay.js';
import * as THREE from 'three';
import {Eye} from './Perception.js';
const W=256,H=160,key='genesis.09.labels',el=id=>document.getElementById(id);
export class Visor{
 constructor(app){
  if(app.renderer.flat)el('eye9').setAttribute('aria-label','2D yakın çevre haritası');this.app=app;this.eye=new Eye();this.next=0;this.seen=[];
  try{const saved=JSON.parse(localStorage.getItem(key));if(Array.isArray(saved))this.eye.memory=saved.filter(e=>e&&typeof e.name==='string'&&Number.isFinite(e.fill)).slice(-60)}catch{}
  this.camera=new THREE.PerspectiveCamera(78,W/H,.035,100);
  this.rt=new THREE.WebGLRenderTarget(W,H);this.rt.texture.colorSpace=THREE.SRGBColorSpace;
  this.data=new Uint8Array(W*H*4);this.canvas=el('eye9');this.ctx=this.canvas.getContext('2d');
  this.img=this.ctx.createImageData(W,H);
  el('freeze9').onclick=()=>this.setFreeze(!this.frozen);
  this.canvas.onclick=e=>{
   const rect=this.canvas.getBoundingClientRect(),x=W*(e.clientX-rect.left)/rect.width,y=H*(e.clientY-rect.top)/rect.height;
   const o=this.seen.find(v=>x>=v.l-3&&x<v.l+v.W+3&&y>=v.t-3&&y<v.t+v.H+3);
   if(o){this.id=o.id;this.setFreeze(true);this.paint()}
  };
  el('teach9').onclick=async()=>{
   const o=this.selected();if(!o)return;
   const label=await sor('Bu görsel örneğin adı nedir?',o.name||'');
   if(label?.trim()){
    const changed=o.name&&o.name!==label.trim().slice(0,30);
    this.eye.teach(o,label);o.name=label.trim().slice(0,30);this.save();this.paint();
    this.app.event22?.(changed?'surprised':'happy',changed?'Yeni adını öğrendim! Artık “'+o.name+'” diyeceğim.':'“'+o.name+'” adını öğrendim!',this.app.pair.which);
   }
  };
  el('forget9').onclick=async()=>{
   if(await onay('Seçili robotun görsel örnekleri silinsin ve otomatik paylaşım kapatılsın mı?')){document.getElementById('auto11').checked=false;
    this.eye.memory=[];for(const o of this.seen)delete o.name;this.save();this.paint()
   }
  }
 }
 save(){try{localStorage.setItem(key,JSON.stringify(this.app.pair?.eyes[0].memory||this.eye.memory));this.app.pair?.save();this.temp=false}catch{this.temp=true}}
 setFreeze(v){this.frozen=v;el('freeze9').textContent=v?'Canlıya dön':'Dondur'}
 selected(){return this.seen.find(o=>o.id===this.id)||this.seen[0]}
 update(now){
  if(this.failed||this.frozen||now<this.next)return;
  this.next=now+(this.app.visorEvery||160);
  const {renderer:r,scene}=this.app,robot=this.app.pair?.which?this.app.pair.peer:this.app.robot,old=r.getRenderTarget?.(),vis=robot.root.visible,shadow=r.shadowMap.autoUpdate;
  try{
   if(r.flat){r.draw(this.ctx,W,H,true);this.img=this.ctx.getImageData(0,0,W,H)}else{
   robot.getVisorWorldTransform(this.camera.position,this.camera.quaternion);
   this.camera.rotateY(Math.PI);this.camera.translateZ(-.045);
   robot.root.visible=false;r.shadowMap.autoUpdate=false;
   r.setRenderTarget(this.rt);r.render(scene,this.camera);
   r.readRenderTargetPixels(this.rt,0,0,W,H,this.data);
   for(let y=0;y<H;y++)this.img.data.set(this.data.subarray((H-y-1)*W*4,(H-y)*W*4),y*W*4);
   }
   this.seen=this.eye.see(this.img.data,W,H,now);
   if(this.app.pair?.which)this.app.sensors.vision=null;else this.app.sensors.vision={time:now,width:W,height:H,objects:this.seen.map(o=>({...o}))};
   this.paint()
  }catch(err){console.error(err);this.failed=true;el('read9').textContent='Görüntü alınamadı'}
  finally{r.setRenderTarget?.(old);r.shadowMap.autoUpdate=shadow;robot.root.visible=vis}
 }
 paint(){
  const c=this.ctx,o=this.selected();c.putImageData(this.img,0,0);
  for(const v of this.seen){
   c.strokeStyle=v===o?'#73ffdc':'white';c.lineWidth=1.4;
   c.strokeRect(v.l,v.t,v.W,v.H);c.beginPath();for(const [x,y] of v.trail)c.lineTo(x,y);c.stroke();
   c.fillStyle='#081923';const y=Math.max(12,v.t);c.fillRect(v.l,y-12,29,12);
   c.fillStyle='white';c.fillText('#'+v.id,v.l+2,y-2)
  }
  el('teach9').disabled=!o;
  el('read9').textContent=o?'#'+o.id+' · '+o.color+' · '+o.shape+' · '+Math.round(Math.hypot(o.vx,o.vy))+' px/sn · '+(o.name||'Adsız'):'Uygun renk bölgesi yok';
  el('labels9').textContent=this.eye.memory.length+' örnek'+(this.temp?' · geçici':'');
  el('list9').textContent=[...new Set(this.eye.memory.map(x=>x.name))].slice(-5).join(' · ')
 }
 dispose(){this.rt.dispose()}
}
