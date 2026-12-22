import {Matrix4,Vector3} from 'three';
// Snapshot of the live rig, including on devices without WebGL2.
function portrait(peer,canvas,yaw){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const frame=ctx.createImageData(w,h),pixels=frame.data,depth=new Float32Array(w*h).fill(-Infinity);
 const maps=new Map();
 peer.root.updateMatrixWorld(true);
 const view=new Matrix4().makeRotationX(.11).multiply(new Matrix4().makeRotationY(yaw)).multiply(peer.root.matrixWorld.clone().invert());
 const light=new Vector3(-.45,.8,.55).normalize(),normal=new Vector3(),edge=new Vector3();
 peer.root.traverse(o=>{
  if(!o.isMesh||!o.visible||o.name==='Head_SmokedGlassVisor')return;
  const g=o.geometry,attr=g.attributes.position,m=new Matrix4().multiplyMatrices(view,o.matrixWorld);
  const coords=Array.from({length:attr.count},(_,i)=>new Vector3().fromBufferAttribute(attr,i).applyMatrix4(m));
  const face=o.material.map?.image,uv=g.attributes.uv;
  const display=face?.getContext && uv;
  if(display&&!maps.has(face))maps.set(face,face.getContext('2d').getImageData(0,0,face.width,face.height).data);
  const tex=maps.get(face);
  const rgb=o.material.color.clone();
  if(o.material.emissive)rgb.add(o.material.emissive);
  rgb.convertLinearToSRGB();
  const scale=h*.87,idx=g.index?.array;
  for(let i=0;i<(idx?.length??attr.count);i+=3){
   const ia=idx?idx[i]:i,ib=idx?idx[i+1]:i+1,ic=idx?idx[i+2]:i+2;
   const a=coords[ia],b=coords[ib],c=coords[ic];
   normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
   const shade=255*(.52+.53*Math.max(0,normal.dot(light))+.17*Math.abs(normal.x));
   const ax=w/2+a.x*scale,ay=h*.94-a.y*scale,bx=w/2+b.x*scale,by=h*.94-b.y*scale,cx=w/2+c.x*scale,cy=h*.94-c.y*scale;
   const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
   if(Math.abs(det)<.001)continue;
   const minX=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),maxX=Math.min(w-1,Math.max(ax,bx,cx));
   const minY=Math.max(0,Math.ceil(Math.min(ay,by,cy))),maxY=Math.min(h-1,Math.max(ay,by,cy));
   for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
    const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/det,v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/det,t=1-u-v;
    if(u<0||v<0||t<0)continue;
    const z=u*a.z+v*b.z+t*c.z,j=y*w+x,k=4*j;
    if(z<depth[j])continue;

    if(display){
     const tx=Math.round((u*uv.getX(ia)+v*uv.getX(ib)+t*uv.getX(ic))*(face.width-1));
     const ty=Math.round((1-u*uv.getY(ia)-v*uv.getY(ib)-t*uv.getY(ic))*(face.height-1));
     const n=4*(ty*face.width+tx);if(tex[n+3]<80)continue;pixels[k]=tex[n];pixels[k+1]=tex[n+1];pixels[k+2]=tex[n+2];
    }else{pixels[k]=rgb.r*shade;pixels[k+1]=rgb.g*shade;pixels[k+2]=rgb.b*shade}
    depth[j]=z;pixels[k+3]=255;
   }
  }
 });
 ctx.putImageData(frame,0,0);
}
export function mountPortrait(app,slot){
 const open=document.createElement('button'),dialog=document.createElement('dialog');
 open.textContent='Ulaş';open.title='Ulaş modelini incele';slot.append(open);
 dialog.id='novaView';
 dialog.innerHTML='<div class="head21"><strong>GEN-02 · Ulaş Birinci</strong><button aria-label="Modeli kapat">×</button></div><canvas width="480" height="640" aria-label="Ulaş modelinin anlık görünümü"></canvas><div class="angles"><button>Ön</button><button>Çapraz</button><button>Yan</button><button>Arka</button></div><p></p>';
 document.body.append(dialog);
 const draw=angle=>portrait(app.pair.peer,dialog.querySelector('canvas'),angle);
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.querySelectorAll('.angles button').forEach((b,i)=>b.onclick=()=>draw([0,.63,Math.PI/2,Math.PI][i]));
 open.onclick=()=>{
  const stats=app.pair.peer.getStats();
  dialog.querySelector('p').textContent='Anlık görünüm · '+stats.triangles.toLocaleString('tr')+' üçgen';
  dialog.showModal();draw(0);
 };
}
