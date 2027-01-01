/* VİRA Graphics Lab — sRGB/D65 CIEDE2000, 8x8 block SSIM and RGB PSNR.
   Also runs as a dedicated worker so reference comparison does not block the game. */
(function(root){
'use strict';
const rad=Math.PI/180, deg=1/rad, p25=25**7;
const lin=Float64Array.from({length:256},(_,i)=>{const v=i/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});
const f=t=>t>216/24389?Math.cbrt(t):((24389/27)*t+16)/116;
function lab(r,g,b,out=[0,0,0]){
 const R=lin[r],G=lin[g],B=lin[b];
 const x=f((.4124564*R+.3575761*G+.1804375*B)/.95047),
       y=f(.2126729*R+.7151522*G+.0721750*B),
       z=f((.0193339*R+.1191920*G+.9503041*B)/1.08883);
 out[0]=116*y-16;out[1]=500*(x-y);out[2]=200*(y-z);return out;
}
function deltaE00(x,y){
 const [L1,a1,b1]=x,[L2,a2,b2]=y;
 const C1=Math.hypot(a1,b1),C2=Math.hypot(a2,b2),c=(C1+C2)/2,c7=c**7;
 const g=.5*(1-Math.sqrt(c7/(c7+p25))),a1p=(1+g)*a1,a2p=(1+g)*a2;
 const c1=Math.hypot(a1p,b1),c2=Math.hypot(a2p,b2);
 const hue=(a,b)=>{const h=Math.atan2(b,a)*deg;return h<0?h+360:h};
 const h1=c1===0?0:hue(a1p,b1),h2=c2===0?0:hue(a2p,b2);
 let dh=h2-h1;
 if(c1*c2===0)dh=0;else if(dh>180)dh-=360;else if(dh< -180)dh+=360;
 const dL=L2-L1,dC=c2-c1,dH=2*Math.sqrt(c1*c2)*Math.sin(dh*rad/2);
 const l=(L1+L2)/2,cp=(c1+c2)/2;
 const hp=c1*c2===0?h1+h2:Math.abs(h1-h2)<=180?(h1+h2)/2:h1+h2<360?(h1+h2+360)/2:(h1+h2-360)/2;
 const T=1-.17*Math.cos((hp-30)*rad)+.24*Math.cos(2*hp*rad)+.32*Math.cos((3*hp+6)*rad)-.20*Math.cos((4*hp-63)*rad);
 const sl=1+.015*(l-50)**2/Math.sqrt(20+(l-50)**2),sc=1+.045*cp,sh=1+.015*cp*T;
 const cp7=cp**7,rt=-2*Math.sqrt(cp7/(cp7+p25))*Math.sin(60*rad*Math.exp(-(((hp-275)/25)**2)));
 const u=dL/sl,v=dC/sc,w=dH/sh;
 return Math.sqrt(Math.max(0,u*u+v*v+w*w+rt*v*w));
}
function compare(a,b,width,height){
 const n=width*height;
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<8||height<8||n>2073600||a.length!==4*n||b.length!==4*n)
  throw Error('Aynı çözünürlükte, en az 8×8 ve en fazla 2.073.600 piksellik iki görüntü gerekli.');
 let sum=0,sse=0,ssim=0;
 const es=new Float32Array(n),heat=new Uint8ClampedArray(n*4),v1=[0,0,0],v2=[0,0,0];
 const c1=(.01*255)**2,c2=(.03*255)**2;
 for(let y=0;y<height;y+=8)for(let x=0;x<width;x+=8){
  let sx=0,sy=0,sxx=0,syy=0,sxy=0,count=0;
  for(let j=y;j<Math.min(y+8,height);j++)for(let i=x;i<Math.min(x+8,width);i++){
   const p=j*width+i,k=4*p;
   if(a[k+3]!==255||b[k+3]!==255)throw Error('Şeffaf piksel bulunuyor; görüntüleri aynı opak arka planla kaydedin.');
   const dr=a[k]-b[k],dg=a[k+1]-b[k+1],db=a[k+2]-b[k+2];
   sse+=dr*dr+dg*dg+db*db;
   const l1=.2126*a[k]+.7152*a[k+1]+.0722*a[k+2],l2=.2126*b[k]+.7152*b[k+1]+.0722*b[k+2];
   sx+=l1;sy+=l2;sxx+=l1*l1;syy+=l2*l2;sxy+=l1*l2;count++;
   const e=dr===0&&dg===0&&db===0?0:deltaE00(lab(a[k],a[k+1],a[k+2],v1),lab(b[k],b[k+1],b[k+2],v2));
   es[p]=e;sum+=e;
   // Heat map: black = zero, orange = 5, red = 10 or above.
   heat[k]=Math.min(255,51*e);heat[k+1]=Math.max(0,Math.min(180,36*e,36*(10-e)));heat[k+2]=0;heat[k+3]=255;
  }
  const mx=sx/count,my=sy/count,vx=Math.max(0,sxx/count-mx*mx),vy=Math.max(0,syy/count-my*my),cov=sxy/count-mx*my;
  ssim+=count*((2*mx*my+c1)*(2*cov+c2))/((mx*mx+my*my+c1)*(vx+vy+c2));
 }
 es.sort();
 const result={width,height,pixels:n,meanDeltaE00:sum/n,p95DeltaE00:es[Math.ceil(.95*n)-1],ssim:sse===0?1:Math.max(-1,Math.min(1,ssim/n)),
 psnr:sse===0?null:10*Math.log10(255**2/(sse/(3*n))),identical:sse===0};
 return {result,heat};
}
const api={lab,deltaE00,compare};
if(typeof module==='object'&&module.exports)module.exports=api;
else if(typeof WorkerGlobalScope!=='undefined'&&root instanceof WorkerGlobalScope){
 root.onmessage=({data})=>{try{const {result,heat}=compare(new Uint8ClampedArray(data.reference),new Uint8ClampedArray(data.render),data.width,data.height);root.postMessage({result,heat},[heat.buffer])}catch(e){root.postMessage({error:e.message})}};
}
})(typeof self!=='undefined'?self:globalThis);
