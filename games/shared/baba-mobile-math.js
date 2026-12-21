/* BABA numerical mobile primitives. Opt-in; no global render or input interception.
References: Casiez et al. CHI 2012 doi:10.1145/2207676.2208639; gafferongames.com/post/fix_your_timestep/ */
(function(g){'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
class OneEuro {
 constructor(min=1,beta=.1,d=1){this.min=Math.max(.001,min);this.beta=Math.max(0,beta);this.d=Math.max(.001,d);this.reset();}
 reset(){this.t=null;this.raw=0;this.y=0;this.v=0;}
 sample(x,t=performance.now()/1000){if(!Number.isFinite(x)||!Number.isFinite(t))return this.y;if(this.t===null||t-this.t>.5){this.t=t;this.raw=this.y=x;this.v=0;return x;}if(t<=this.t)return this.y;const dt=t-this.t,a=f=>1/(1+1/(2*Math.PI*f*dt));this.v+=a(this.d)*((x-this.raw)/dt-this.v);this.y+=a(this.min+this.beta*Math.abs(this.v))*(x-this.y);this.raw=x;this.t=t;return this.y;}
}
function radial(x,y,dead=.12,gamma=1.35){dead=clamp(dead,0,.95);const r=Math.hypot(x,y);if(!Number.isFinite(r)||r<=dead)return [0,0];const m=Math.pow(clamp((r-dead)/(1-dead),0,1),Math.max(.01,gamma));return [x/r*m,y/r*m];}
class FixedStep {
 constructor(h=1/60,max=5){this.h=Math.max(.0001,h);this.max=Math.max(1,Math.floor(max));this.acc=0;this.dropped=0;}
 reset(){this.acc=0;}
 advance(dt,step){if(!Number.isFinite(dt)||dt<0)return 0;this.acc+=Math.min(dt,.25);this.dropped+=Math.max(0,dt-.25);let n=0;while(this.acc>=this.h&&n<this.max){step(this.h);this.acc-=this.h;n++;}if(this.acc>=this.h){const excess=Math.floor(this.acc/this.h)*this.h;this.dropped+=excess;this.acc-=excess;}return clamp(this.acc/this.h,0,1);}
}
class FrameBudget {
 constructor(fps=60){this.target=1000/fps;this.samples=[];this.scale=1;this.last=0;}
 sample(ms,t=performance.now()){if(!Number.isFinite(ms)||ms<=0||ms>250)return this.scale;this.samples.push(ms);if(this.samples.length>120)this.samples.shift();if(this.samples.length<60||t-this.last<2500)return this.scale;const sorted=this.samples.slice().sort((a,b)=>a-b),p90=sorted[Math.ceil(sorted.length*.9)-1];if(p90>this.target*1.15)this.scale=clamp(this.scale*Math.sqrt(this.target/p90),.55,1);else if(p90<this.target*.8)this.scale=clamp(this.scale+.04,.55,1);this.last=t;return this.scale;}
}
g.BABAMobileMath=Object.freeze({OneEuro,radial,FixedStep,FrameBudget});
})(globalThis);
