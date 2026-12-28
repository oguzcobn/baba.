'use strict';
// Metre cinsinden temsili dış cepheler. Dar sokaklar için model merkezi ile coğrafi pin ayrıdır.
const ViraTarih={
 sites:[
  ['Kostaki',-332,-1,24,18],
  ['Ayvasıl',-614,-119,14,10],
  ['Şehir',-208,-110,18,14],
  ['Çarşı',-587,-280,18,16]
 ],
 yer(){const A={Kostaki:['kostaki','Kostaki Konağı','Trabzon Müzesi olan konak.'],Ayvasıl:['ayvasil','Küçük Ayvasıl Kilisesi','Ortahisar’daki eski taş kilise.'],'Şehir':['sehirmuze','Şehir Müzesi','Uzun Sokak çevresindeki müze binası.'],'Çarşı':['carsicami','Çarşı Camii','Kemeraltı çarşısının camisi.']};for(const[n,x,z,w,d]of this.sites){const[id,ad,s]=A[n];if(LM.some(l=>l.id===id))continue;const p=mkBos(x+w/2+2,z+d/2+2,{r:.5,yol:.4,ar:.7});LM.push({id,n:ad,s,p:[p[0],p[1]],r:0})}},
 overlaps(x,z,c,s,w,d){
  if(x<-900||x>100||z<-520||z>220)return false;
  for(const [,a,b,W,D] of this.sites){
   const dx=x-a,dz=z-b,u=Math.abs(c),v=Math.abs(s);
   if(2*Math.abs(dx)>W+w*u+d*v+1||2*Math.abs(dz)>D+w*v+d*u+1)continue;
   if(2*Math.abs(dx*c+dz*s)<w+W*u+D*v+1&&2*Math.abs(dz*c-dx*s)<d+W*v+D*u+1)return true;
  }
  return false;
 },
 build(scene){
  const stone='#b8a28b',ivory='#e3d6bb',dark='#354348',red='#99432d',glass='#293e48',brass='#be8f46';
  this.sites.forEach(([name,x,z,w,d],id)=>{
   const b=new Build(x,hAt(x,z),z),h=[11.6,5.7,12,9][id];
   b.blk(w/2,d/2,0,0,h);
   VIRA_BLOCKS.push(new Float32Array([x-w/2,z-d/2,x+w/2,z-d/2,x+w/2,z+d/2,x-w/2,z+d/2]));
   const body=(W,D,H,col)=>b.box(W,H+6,D,col,0,-6,0);
   const band=(W,D,y,c)=>b.box(W+.38,.24,D+.38,c,0,y,0);
   function row(W,D,y,n,height,arched=false){
    for(const side of [-1,1])for(let k=0;k<n;k++){
     const u=W*((k+.5)/n-.5),p=side*D/2;
     if(y<1.6&&Math.abs(u)<1)continue;
     if(arched){
      b.arch(1.45,height+.2,.15,ivory,u,y-.1,p);
      b.arch(1.14,height,.13,glass,u,y,p+side*.06);
     }else{
      b.box(1.65,height+.3,.18,ivory,u,y-.15,p);
      b.box(1.35,height,.1,glass,u,y,p+side*.09);
     }
     b.box(.07,height,.12,stone,u,y,p+side*.1);
     b.box(1.7,.12,.34,ivory,u,y-.13,p);
    }
   }
   const door=(D)=>{b.arch(2.7,3.6,.25,stone,0,0,D/2);b.arch(2.2,3.32,.16,'#532e20',0,0,D/2+.13);b.box(.05,3.2,.08,brass,0,0,D/2+.2)};
   if(id===0){
    body(22,16,h,'#cfaa87');
    for(const y of [.5,4.4,8,11.5])band(22,16,y,ivory);
    for(const y of [1.1,5,8.55])row(22,16,y,9,2.35,true);
    for(const side of [-1,1])for(let j=-2;j<=2;j++){
     b.box(.24,10.9,.34,ivory,side*11,.6,j*3);
     if(j<2)for(const y of [1.2,5,8.5])b.box(.1,2.2,1.35,glass,side*11,y,j*3+1.5);
    }
    b.gable(23,3.6,17,red,0,h,0);
    b.box(6.4,.36,1.85,ivory,0,4.36,8.12);
    for(const X of [-2.8,2.8])b.cyl(.24,.19,4.36,ivory,X,0,8.63);
    for(let j=-9;j<=9;j++)b.box(.08,.96,.07,dark,j*.33,4.7,8.97);
    b.box(6.3,.11,.12,dark,0,5.6,8.97);door(16);
    b.gable(7,2.2,1.3,ivory,0,h,8);b.add(new THREE.CylinderGeometry(.48,.48,.15,20).rotateX(Math.PI/2),brass,0,h+.75,8.7);
   }else if(id===1){
    body(10,9,h,'#a6886b');
    b.box(10,2.2,4,stone,0,h,0);
    for(let j=-1;j<=1;j++){
     const H=j?h:7.9,R=j?1.23:1.78,Z=j*3.1;
     b.gable(j?3:4.35,j?.85:1.45,10.6,red,0,H,Z,Math.PI/2);
     b.cyl(R,R,H+4,stone,5,-4,Z,18);
     b.dome(R+.1,red,5,H,Z,.5);
    }
    row(10,9,2,5,2.2,true);
    for(const y of [.5,1.3,4.86])band(10,9,y,'#94765e');
    for(const side of [-1,1])for(let j=-2;j<=2;j++)b.arch(.62,1.32,.14,glass,j*1.88,6.15,side*2);
    for(let j=-1;j<=1;j++)b.arch(.58,1.7,.18,glass,5+(j?1.19:1.76),2.45,j*3.1,Math.PI/2);
    b.arch(1.65,3,.2,'#412e22',-5,0,0,Math.PI/2);
   }else if(id===2){
    body(17,13,h,'#d3c5aa');
    for(const y of [0,4,8,12])band(17,13,y,stone);
    for(const y of [1,4.65,8.65])row(17,13,y,7,2.65);
    for(const s of [-1,1])for(let j=-2;j<=2;j++)for(const y of [1,4.65,8.65])
     b.box(.16,2.65,1.32,glass,s*8.5,y,j*2.5);
    for(let j=-3;j<=3;j++)b.box(.19,7.9,.44,ivory,j*2.43+1.21,4,6.5);
    b.box(5,.24,1.3,dark,0,3.6,6.45);
    b.box(2.8,3.56,.25,glass,0,0,6.57);
    for(const u of [-1.38,0,1.38])b.box(.11,3.56,.19,brass,u,0,6.75);
    b.box(16.6,.14,12.65,dark,0,12.19,0);
    for(const u of [-8.4,8.4])b.box(.22,.52,13,stone,u,12,0);
    for(const z of [-6.42,6.42])b.box(17,.52,.22,stone,0,12,z);
   }else{
    body(13,14,h,stone);band(13,14,8.9,ivory);
    b.cyl(6.23,6.15,2,ivory,0,9,0,20);
    b.dome(6.32,'#617178',0,11,0,.8);
    b.cyl(.15,.035,1.36,brass,0,16,0);
    for(let j=0;j<16;j++){const a=j*Math.PI/8;b.arch(.68,1.35,.22,glass,6.11*Math.sin(a),9.32,6.11*Math.cos(a),a)}
    for(const y of [1.1,5])row(13,14,y,5,2.55,true);
    for(const s of [-1,1])for(let j=-2;j<=2;j++)for(const y of [1.1,5])b.arch(1.2,2.6,.16,glass,s*6.73,y,j*2.6,Math.PI/2);
    b.minaret(-7,-5,23,ivory);door(14);
    for(const j of [-1,1]){b.box(.38,9,14.4,ivory,6.5*j,0,0);b.box(13.2,.24,.28,ivory,0,4.42,7*j)}
    for(const y of [9.1,10.83])b.cyl(6.32,6.32,.17,stone,0,y,0,24);
    for(const y of [7,15.55,17,22.9])b.cyl(1.43,1.43,.19,stone,-7,y,-5);
    b.dome(1.62,'#647984',0,3.72,6.65,.63);
   }
   const mesh=b.done(scene);mesh.name='Ortahisar · '+name;
  });
 }
};
