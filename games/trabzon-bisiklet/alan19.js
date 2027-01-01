'use strict';
// Atatürk Alanı 30. Ölçüler görüntüden tahmini. X batıya, Z parka.
const ALAN19={
 a:Math.PI+.414,
 w(x,z){const c=Math.cos(this.a),s=Math.sin(this.a);return [36+x*c-z*s,24.1+x*s+z*c]},
 basla(){place(...this.w(1,0),this.w(30,0))},
 kur(){
  const m=this,y=m.y=ground(...m.w(18,0)),B=new Build(36,y,24.1,m.a),root=m.root=new THREE.Group();
  root.position.set(36,y,24.1);root.rotation.y=-m.a;scene.add(root);
  const box=(...a)=>B.box(...a),blk=(...a)=>B.blk(...a),cyl=(...a)=>B.cyl(...a);
  const gri='#aeb1b5',siyah='#212330',derz='#596371',metal='#d4d6d7',t='#29313b';
  const pano=(ad,x,h,z,w,H,c,rot=0)=>{
   const tx=cvs(512,96,g=>{g.fillStyle=c;g.fillRect(0,0,512,96);g.fillStyle='#fffaf3';g.textAlign='center';g.textBaseline='middle';g.font='bold 65px Arial';g.fillText(ad,256,51,482)});
   const o=new THREE.Mesh(new THREE.PlaneGeometry(w,H),new THREE.MeshBasicMaterial({map:tx,side:THREE.DoubleSide}));
   o.position.set(x,h,z);o.rotation.y=rot;root.add(o)
  };
  const rt=m.rt=new THREE.WebGLRenderTarget(touch?384:768,touch?256:512,{depthBuffer:true});
  const mat=new THREE.ShaderMaterial({uniforms:{...U,park:{value:rt.texture}},vertexShader:`
  varying vec3 wp,norm,lp;
  void main(){lp=position;wp=(modelMatrix*vec4(position,1.)).xyz;norm=mat3(modelMatrix)*normal;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
  fragmentShader:SKG+`
  varying vec3 wp,norm,lp;uniform sampler2D park;
  void main(){
   vec3 eye=normalize(wp-cameraPosition),n=normalize(norm);
   vec2 f=fract(lp.xy/vec2(1.58,1.35));
   n.y+=.007*(f.y-.5);n.x+=.008*(f.x-.5);
   vec3 r=reflect(eye,normalize(n));
   vec3 a=vec3(-.91552,0.,-.40227),b=vec3(.40227,0.,-.91552);
   vec3 p=lp-vec3(21.,7.,-7.5);
   float d=dot(b,r);
   vec2 uv=.5+vec2(-(p.x+dot(a,r)*(26.-p.z)/max(.05,d))/1.5,p.y+r.y*(26.-p.z)/max(.05,d))/(52.*1.804);
   vec4 tree=texture2D(park,clamp(uv,.001,.999));
   vec3 col=mix(vec3(.042,.051,.063)*skK,gokL(r,1.),smoothstep(-.09,.04,r.y));
   float k=smoothstep(.0,.05,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
   col=mix(col,tree.rgb,tree.a*k*smoothstep(.18,.4,d));
   // Cam yüzeyde eğik bakışta çevre yansıması artar, renk tonu hafifler.
   float grazing=1.-clamp(abs(dot(eye,normalize(n))),0.,1.);
   float g2=grazing*grazing;
   float fr=.04+.96*g2*g2*grazing;
   vec3 tint=mix(vec3(.22,.32,.53),vec3(.57,.73,.88),1.-smoothstep(7.,11.,lp.x));
   float shop=1.-smoothstep(3.92,4.08,lp.y);
   col=col*mix(tint*.87*mix(1.,.24,shop),vec3(.92,.96,1.),fr)
       +vec3(.01,.008,.007)*shop*(1.-fr);
   col*=.94+.10*fract(sin(dot(floor(lp.xy/vec2(1.58,1.35)),vec2(5.23,16.4)))*11518.);
   gl_FragColor=vec4(col+vec3(.004,.007,.012),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
  const pos=[],nor=[],glass=(x,h,z,w,H,r=0)=>{
   const s=Math.sin(r),c=Math.cos(r);
   for(const [i,j] of [[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]]){
    pos.push(x+i*c*w/2,h+j*H,z-i*s*w/2);nor.push(s,0,c)
   }
  };
  // Rounded corner with three retail bays, two glazed office wings.
  box(34,29,12,gri,24,-1,-14.6);blk(17,6,24,-14.6,28);
  box(7,29,5,gri,3.5,-1,-18.1);blk(3.5,2.5,3.5,-18.1,28);
  cyl(7,7,29,gri,7,-1,-15.6,48);
  for(let i=0;i<6;i++){
   const r=-(i+.5)*Math.PI/12,s=Math.sin(r),c=Math.cos(r),x=7+7.12*s,z=-15.6+7.12*c;
   const rib=(w,h,d,col,y,off=0)=>box(w,h,d,col,x+off*s,y,z+off*c,r);
   glass(x,4,z,1.9,23.4,r);rib(1.91,.55,.24,metal,27.4);rib(1.91,.4,.18,metal,7.8);rib(1.91,.4,.20,metal,11.3);
   rib(1.92,3.9,.22,siyah,0);if(i===0||i===2||i===5){
    rib(1.64,2.95,.16,'#423830',.19,.16);
    for(let j=0;j<6;j++){
     rib(1.60,.055,.32,metal,.28+j*.425,.23);
     for(let k=0;k<6;k++)box(.2,.13+h2(k,j)*.21,.19,['#cc8845','#825763','#dbb94f','#829cad','#5f3337'][Math.floor(h2(k+1,j)*5)],x+.29*s+(k-2.5)*.25*c,.34+j*.425,z+.29*c-(k-2.5)*.25*s,r)
    }
   }else glass(x+.14*s,.25,z+.14*c,1.76,3.02,r);
   for(let j=1;j<12;j++)rib(1.89,.043,.08,derz,11.6+j*1.32,.05);
   box(.095,27,.14,derz,x-.93*c,1,z+.93*s,r);
   blk(.93,.89,x-.85*s,z-.85*c,28);
   if(i%2)pano(['POYRAZ 2','YAZELONTOUR','COFFEE CORNER'][i>>1],7+7.35*Math.sin(-i*Math.PI/12),3.59,-15.6+7.35*Math.cos(-i*Math.PI/12),3.53,.61,'#242632',-i*Math.PI/12)
  }
  for(const [x,w,h,v] of [[18.9,15.8,26.2,5],[34.7,10.5,24.4,7]]){
   glass(x,v,-8.22,w,h-v);
   for(let i=0;i<=Math.round(w/1.58);i++)box(.037,h-v,.08,derz,x-w/2+i*w/Math.round(w/1.58),v,-8.19);
   for(let j=v;j<h;j+=1.35)box(w,.042,.08,derz,x,j,-8.18);
   for(const s of [-1,1]){
    box(.4,h-v+.6,.82,metal,x+s*w/2,v-.3,-8.12);
    box(w,.31,.63,metal,x,s===1?h:v-.32,-8.1)
   }
   for(let i=-4;i<=4;i++)box(.1,.12,2.8,t,x+i*1.25,28,-9);
   box(w,.15,.3,derz,x,28.13,-7.72)
  }
  for(const x of [9,28.2]){for(let i=0;i<7;i++)glass(x,5+i*3.26,-8.45,1.34,1.85);
   for(let j=0;j<35;j++)box(2.35,.028,.07,derz,x,4+j*.69,-8.54)}
  for(let i=0;i<5;i++)glass(30.7+i*2,4.5,-8.49,1.21,1.65);
  // Deep reveals, shop fittings and window mullions
  box(34,1.08,1.25,t,24,3.37,-8.18);
  for(let i=0;i<194;i++)box(.055,.99,.14,derz,7+i*.175,3.4,-7.53);
  for(const [x,n,w]of [[17.6,'K O T O N',6.2],[25.4,'ATATÜRK ALANI',3.6],[32,'FLO',3.5],[37,'FLO',3.5]])pano(n,x,3.91,-7.43,w,.86,'#383c42');
  box(34,3.75,.12,siyah,24,-.34,-8.5);
  for(let i=0;i<17;i++){
   const x=8+2*i;box(.16,3.6,.83,t,x-1,-.2,-8.05);box(2,.18,.73,derz,x,0,-8.06);
   if(i%4===0){glass(x,.2,-8.42,1.78,3.1);continue}
   if(i<10){
    box(1.85,2.96,.08,'#544d49',x,.23,-8.33);
    box(1.66,.19,.71,metal,x,.23,-7.99);
    const col=['#752943','#c0b29e','#16151f','#27415b'][i%4];
    for(const a of [-1,1]){
     cyl(.065,.09,.84,'#272837',x+.11*a,.42,-8,8);
     B.add(new THREE.CylinderGeometry(.055,.081,.57,8).rotateZ(a*.25),col,x+.254*a,1.59,-8)
    }
    B.add(new THREE.CylinderGeometry(.217,.165,.67,10).scale(1,1,.72),col,x,1.55,-8);
    cyl(.064,.056,.16,metal,x,1.86,-8);
    B.add(new THREE.SphereGeometry(.116,10,8).scale(.89,1.21,.89),metal,x,2.09,-8);
    box(1.85,.06,.34,'#fff2ce',x,3.14,-8.03);continue
   }
   box(1.87,2.86,.08,i%3?'#7b7169':'#454854',x,.25,-8.36);
   for(let j=0;j<4;j++){
    box(1.8,.05,.42,metal,x,.54+j*.54,-8.02);
    for(let k=0;k<4;k++)box(.34,.22,.22,['#bd7445','#f2dccc','#8a3655','#262c34'][(i+j+k)%4],x-.65+k*.42,.6+j*.54,-8)
   }
   box(1.85,.06,.34,'#fff6d5',x,3.14,-8.03)
  }
  for(const x of [11.76,26.08]){
   for(let j=0;j<6;j++)box(.215,3,.1,j%2?'#7b1538':'#70b9da',x+(j-2.5)*.21,9.3,-8.04);
   cyl(.35,.35,.12,'#e3ddd1',x,10.76,-7.96,12);
   pano('61',x,10.9,-7.91,.87,.65,'#771c36')
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  m.cam=new THREE.Mesh(g,mat);root.add(m.cam);
  // Park kiosk and glazed souvenir display.
  const kx=13,kz=10.2,ky=ground(...m.w(kx,kz))-y;
  box(6.6,3.06,2.58,'#773e30',kx,ky-.13,kz);blk(3.3,1.3,kx,kz,3.1);
  box(7,.23,3.04,'#603629',kx,ky+2.95,kz);
  for(const [x,z,r,w] of [[kx-3.32,kz,-Math.PI/2,2.4],[kx,kz-1.31,Math.PI,6.35]]){
   const c=Math.cos(r),s=Math.sin(r);
   for(const u of [-.48,-.24,0,.24,.48])box(.115,1.94,.18,'#763828',x+.17*s+u*w*c,ky+.6,z+.17*c-u*w*s,r);
   for(const y0 of [.62,2.41])box(w,.1,.21,'#925342',x+.15*s,ky+y0,z+.15*c,r);
   box(w,1.73,.08,'#1d2832',x,ky+.72,z,r);
   for(let j=0;j<3;j++){
    box(w,.055,.15,derz,x+.06*s,ky+.75+j*.55,z+.06*c,r);
    for(let i=.22;i<w;i+=.31)box(.19,.16+h2(i,j)*.24,.12,['#933345','#7ba3c9','#eee7ce','#394769'][Math.floor(i*6+j)%4],x+c*(i-w/2)+.08*s,ky+.81+j*.55,z-s*(i-w/2)+.08*c,r)
   }
   pano(w>3?'TRABZONSPOR  KOMBİNE VE KART SATIŞ NOKTASI':'HEDİYELİKLER',x+s*.16,ky+2.73,z+c*.16,w,.42,'#793d2b',r)
  }
  // Charcoal curb posts, brass-collared dual lamps, striped paving.
  const F=[];/* gece yanan lamba yüzleri */
  for(let i=0;i<31;i++){
   const x=i*1.56;
   for(const z of [-4.7,4.7]){
    const Y=ground(...m.w(x,z))-y;
    cyl(.079,.054,.74,t,x,Y,z,8);cyl(.072,.072,.055,'#aa323e',x,Y+.59,z,8);cyl(.11,.085,.12,siyah,x,Y,z,8);
    if(i%10===5){
     cyl(.14,.077,7.85,t,x,Y,z,10);cyl(.18,.16,.55,'#a68146',x,Y,z);
     for(const h of [.53,4.8,7.46])cyl(.14,.14,.11,'#ceb57c',x,Y+h,z);
     for(const s of [-1,1]){
      box(.11,.13,1.67,t,x,Y+7.37,z+s*.81);
      box(.39,.14,.82,t,x,Y+7.31,z+s*1.86);box(.33,.035,.64,'#fff2d2',x,Y+7.28,z+s*1.86);{const q=m.w(x,z+s*1.86);F.push([q[0],y+Y+7.265,q[1],-m.a])}
      for(let j=0;j<4;j++)B.add(new THREE.TorusGeometry(.162-j*.022,.024,4,12).rotateY(1.57),'#c7ae75',x,Y+7.14-j*.13,z+s*(.26+j*.21))
     }
    }
   }
   if(i%2===0){const Y=ground(...m.w(x,0))-y;cyl(.22,.17,.14,'#d2d1c5',x,Y,0);cyl(.17,.105,.065,'#ede9d9',x,Y+.14,0)}
  }
  for(let j=0;j<10;j++)for(let i=0;i<24;i++){
   const x=i*2+1,z=5.05+j*.46,Y=ground(...m.w(x,z))-y;
   box(2,.046,.46,j%2?'#96918e':'#61636a',x,Y-.023,z)
  }
  B.done(scene);gecLamba(F)
 },
 // Capture the real park once per lighting preset, then reproject for every eye position.
 tik(){
  if(!this.cam||S.mode!=='ride'||Math.hypot(S.x-20,S.z-20)>115||this.son===skyI||!GOK[SKY[skyI].f_]?.ok)return;
  const p=new THREE.PerspectiveCamera(122,1.5,.25,145),[x,z]=this.w(21,-7.5),[a,b]=this.w(21,15);
  p.position.set(x,this.y+7,z);p.lookAt(a,this.y+7,b);
  const eski=R.getRenderTarget(),alfa=R.getClearAlpha(),sh=R.shadowMap.autoUpdate;
  try{this.cam.visible=false;R.setRenderTarget(this.rt);R.setClearAlpha(0);R.shadowMap.autoUpdate=false;R.render(scene,p);this.son=skyI}
  finally{R.setRenderTarget(eski);R.setClearAlpha(alfa);R.shadowMap.autoUpdate=sh;this.cam.visible=true}
 }
};
