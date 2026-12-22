import * as THREE from 'three';
import {Gen02Nova} from '../ulas/TrabzonCharacter.js';
const moods={calm:'neutral',curious:'curious',unsure:'uncertain',happy:'happy',surprised:'surprised',sad:'sad'};
export class NovaPeer extends Gen02Nova {
 constructor(flat=false){
  super({lod:flat||innerWidth<760?'medium':'high',textureBasePath:new URL('./textures/',import.meta.url).href});
  this.root.name='GEN-02 Ulaş';
  this.bodyId='gen02_body';
  this.position=this.root.position;
  this.velocity=new THREE.Vector3();
  this.lookTarget=new THREE.Vector3();
  this.crouchAmount=0;this.yaw=0;this.speaking=false;
  this.animations.currentPose.pelvisY=.34;
  this.root.traverse(o=>{if(o.isMesh){o.castShadow=!o.material.transparent;o.receiveShadow=true}});
 }
 getVisorWorldTransform(pos,quat){
  this.fpvAnchor.getWorldPosition(pos);this.fpvAnchor.getWorldQuaternion(quat);
 }
 update(dt){
  this.root.rotation.y=this.yaw;
  const speed=Math.hypot(this.velocity.x,this.velocity.z);
  const mood=this.expression?.state()||'calm';
  const expression=moods[mood]||'neutral';
  if(this.expressions.currentName!==expression)this.setExpression(expression);
  this.setSpeaking(this.speaking);
  const action=speed>.09?(speed>1.6?'running':'walking'):this.speaking?'talking':mood==='unsure'?'thinking':mood==='curious'?'observing':'idle';
  this.setAnimation(action);
  const x=this.lookTarget.x-this.position.x,z=this.lookTarget.z-this.position.z;
  const diff=Math.atan2(x,z)-this.yaw;
  const yaw=Math.atan2(Math.sin(diff),Math.cos(diff));
  const pitch=Math.atan2(this.position.y+.81-this.lookTarget.y,Math.max(.1,Math.hypot(x,z)));
  super.update(dt,{speed:Math.max(.35,speed),headDirection:{yaw:yaw*(speed>.09 ? .2 : .52),pitch}});
  // Aşama 32: taşırken omuz ve dirsek ek açısı (baş, ayak ve omuz animasyonunun üstüne eklenir)
  const c=this.carry32||0;if(c>.01&&this.armR?.shoulder&&this.armL?.shoulder){this.armR.shoulder.rotation.x-=1.0*c;this.armL.shoulder.rotation.x-=1.0*c;this.armR.elbow.rotation.x-=.5*c;this.armL.elbow.rotation.x-=.5*c}
 }
}
