/*CORE-START — GENESIS-04 YAPAY BEYİN ÇEKİRDEĞİ (BİREBİR KORUNMUŞTUR)*/
export const ACTIONS=Array.from({length:37},(_,i)=>.5+i*.25);
export const TRAIN_GOALS=Array.from({length:17},(_,i)=>1+i*.5);
export const FAMILIAR=[1,2,3,4,5,6,7,8,9];
export const UNSEEN=[1.25,2.75,3.25,4.75,5.25,6.75,7.25,8.75];
export const GOAL_TOL=.34; // görev ölçütü: ajana söylenen tek bilgi
export const argmax=a=>{let b=0;for(let i=1;i<a.length;i++)if(a[i]>a[b])b=i;return b};

export class RNG{constructor(s){this.s=(s|0)||1}
 next(){let a=this.s=(this.s+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
 gauss(){const u=this.next()||1e-12,v=this.next();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}
 int(n){return Math.floor(this.next()*n)}}

/* ===== SİMÜLASYON FİZİĞİ — ajan bu nesneye hiç erişmez ===== */
export const World={MASS:1,PUSH:1,DECEL:1,FORCE_NOISE:.005,FRICTION_NOISE:.015,
 simulate(F,rng){const f=Math.max(0,F*(1+this.FORCE_NOISE*rng.gauss())),dec=this.DECEL*(1+this.FRICTION_NOISE*rng.gauss()),v0=Math.sqrt(2*f*this.PUSH/this.MASS);return{d:v0*v0/(2*dec),v0,dec,t:v0/dec}}};
/* ===== GÖREV — ödül gözlenen sonuçtan hesaplanır ===== */
export const Task={reward(g,d){const e=Math.abs(d-g);return e<GOAL_TOL?1:-e/9},hit(g,d){return Math.abs(d-g)<GOAL_TOL}};

/* ===== Çok katmanlı sinir ağı: tanh gizli katmanlar, doğrusal çıktı, geri yayılım, Adam ===== */
export class MLP{
 constructor(sizes,rng){this.sizes=sizes;this.t=0;for(const k of['W','b','mW','vW','mb','vb'])this[k]=[];
  for(let l=0;l<sizes.length-1;l++){const n=sizes[l],m=sizes[l+1],s=Math.sqrt(1/n),W=new Float64Array(n*m);if(rng)for(let k=0;k<W.length;k++)W[k]=rng.gauss()*s;
   this.W.push(W);this.b.push(new Float64Array(m));this.mW.push(new Float64Array(n*m));this.vW.push(new Float64Array(n*m));this.mb.push(new Float64Array(m));this.vb.push(new Float64Array(m))}}
 forward(x){const acts=[Float64Array.from(x)],L=this.W.length;
  for(let l=0;l<L;l++){const n=this.sizes[l],m=this.sizes[l+1],a=acts[l],W=this.W[l],b=this.b[l],o=new Float64Array(m);
   for(let j=0;j<m;j++){let s=b[j];const r=j*n;for(let i=0;i<n;i++)s+=W[r+i]*a[i];o[j]=l<L-1?Math.tanh(s):s}acts.push(o)}return acts}
 out(x){const a=this.forward(x);return a[a.length-1][0]}
 zeroGrads(){return{gW:this.W.map(w=>new Float64Array(w.length)),gb:this.b.map(b=>new Float64Array(b.length))}}
 accum(acts,dOut,g){let delta=Float64Array.from(dOut);
  for(let l=this.W.length-1;l>=0;l--){const n=this.sizes[l],m=this.sizes[l+1],a=acts[l],W=this.W[l],gW=g.gW[l],gb=g.gb[l];
   for(let j=0;j<m;j++){const d=delta[j];gb[j]+=d;const r=j*n;for(let i=0;i<n;i++)gW[r+i]+=d*a[i]}
   if(l>0){const p=new Float64Array(n);for(let i=0;i<n;i++){let s=0;for(let j=0;j<m;j++)s+=W[j*n+i]*delta[j];p[i]=s*(1-a[i]*a[i])}delta=p}}}
 step(g,lr,scale,decay,clip=1){let nrm=0;for(const A of[...g.gW,...g.gb])for(let k=0;k<A.length;k++)nrm+=A[k]*A[k];nrm=Math.sqrt(nrm)*scale;const c=scale*(nrm>clip?clip/nrm:1);
  this.t++;const b1=.9,b2=.999,bc1=1-b1**this.t,bc2=1-b2**this.t;
  const upd=(P,G,M,V,wd)=>{for(let k=0;k<P.length;k++){const gr=G[k]*c;M[k]=b1*M[k]+(1-b1)*gr;V[k]=b2*V[k]+(1-b2)*gr*gr;P[k]-=lr*(M[k]/bc1)/(Math.sqrt(V[k]/bc2)+1e-8);P[k]*=1-wd}};
  for(let l=0;l<this.W.length;l++){upd(this.W[l],g.gW[l],this.mW[l],this.vW[l],decay);upd(this.b[l],g.gb[l],this.mb[l],this.vb[l],0)}return nrm}
 toJSON(){const A=x=>x.map(a=>Array.from(a));return{sizes:this.sizes,W:A(this.W),b:A(this.b),mW:A(this.mW),vW:A(this.vW),mb:A(this.mb),vb:A(this.vb),t:this.t}}
 static from(o){const m=new MLP(o.sizes,null);for(const k of['W','b','mW','vW','mb','vb']){if(!Array.isArray(o[k])||o[k].length!==m[k].length)throw Error('Ağ boyutu uyumsuz');
  m[k]=o[k].map((a,i)=>{if(!Array.isArray(a)||a.length!==m[k][i].length||a.some(v=>!Number.isFinite(v)))throw Error('Ağ ağırlıkları geçersiz');return Float64Array.from(a)})}m.t=o.t|0;return m}}

/* ===== AJAN — yalnızca (hedef, kuvvet, gözlenen mesafe, ödül) görür ===== */
export const STM_CAP=24,LTM_CAP=1200,ALPHA=.6;
export class Agent{
 constructor(seed){this.seed=seed;this.rng=new RNG(seed*7919+1);this.q=new MLP([2,32,32,1],this.rng);this.wm=new MLP([1,16,16,1],this.rng);
  this.stm=[];this.ltm=[];this.cur=Array(ACTIONS.length).fill(1);this.gs=TRAIN_GOALS.map(()=>({f:-.4,s:-.4,n:0}));
  this.eQ=.5;this.eMB=.5;this.succ=0;this.surp=1;this.eps=.5;this.n=0;this.autoGoal=true;this.sleeps=0;this.kept=0;this.forgot=0;this.rIntAvg=1}
 predict(a){return this.wm.out([a/10])*10}
 goalValue(g,d){const e=Math.abs(d-g);return(e<GOAL_TOL?1:0)-e/9} // görev ölçütü, fizik değil
 wMB(){return this.eQ/(this.eQ+this.eMB+1e-9)}
 evaluate(g){const pred=ACTIONS.map(a=>this.predict(a)),q=ACTIONS.map(a=>this.q.out([g/10,a/10])),mb=pred.map(d=>this.goalValue(g,d)),w=this.wMB();return{g,pred,q,mb,w,score:q.map((v,i)=>(1-w)*v+w*mb[i])}}
 greedy(g,mode='combined'){const e=this.evaluate(g);return{ai:argmax(mode==='q'?e.q:mode==='mb'?e.mb:e.score),mode:'test',...e}}
 act(g){const e=this.evaluate(g);this.eps=Math.min(.6,Math.max(.03,.03+.55*(1-this.succ)*(.25+.75*Math.min(1,this.surp))));let ai,mode;
  if(this.rng.next()<this.eps){const ws=this.cur.map(c=>Math.exp(c/.25)),tot=ws.reduce((a,b)=>a+b);let r=this.rng.next()*tot;ai=0;while(ai<ws.length-1&&(r-=ws[ai])>0)ai++;mode='merakla keşif'}
  else{const k=.15*this.eps/.6;ai=argmax(e.score.map((v,i)=>v+k*this.cur[i]));mode='sömürü'}
  return{ai,mode,...e}}
 chooseGoal(){let i;if(!this.autoGoal||this.rng.next()<.15)i=this.rng.int(TRAIN_GOALS.length);
  else{const ws=this.gs.map(s=>{const lp=Math.abs(s.f-s.s),comp=Math.min(1,Math.max(0,(s.f+.2)/1.2));return Math.exp((4*lp+.6*(1-comp)+(s.n<3?.5:0))/.15)}),tot=ws.reduce((a,b)=>a+b);let r=this.rng.next()*tot;i=0;while(i<ws.length-1&&(r-=ws[i])>0)i++}
  return TRAIN_GOALS[i]}
 learn(g,ai,d,r){const a=ACTIONS[ai],pred=this.predict(a),eWM=Math.abs(pred-d),qv=this.q.out([g/10,a/10]),mbv=this.goalValue(g,pred);
  this.eQ=.95*this.eQ+.05*Math.abs(r-qv);this.eMB=.95*this.eMB+.05*Math.abs(r-mbv);
  const rInt=Math.min(1,eWM/.5);this.rIntAvg=.9*this.rIntAvg+.1*rInt;this.surp=.9*this.surp+.1*rInt;
  for(let j=0;j<this.cur.length;j++){const k=Math.exp(-(((j-ai)*.25)**2)/.6);this.cur[j]+=.35*k*(rInt-this.cur[j])}
  this.succ=.95*this.succ+.05*(r>=1?1:0);const gi=TRAIN_GOALS.indexOf(g);if(gi>=0){const s=this.gs[gi];s.f=.7*s.f+.3*r;s.s=.95*s.s+.05*r;s.n++}
  const x={g,a:ai,d,r,p:Math.pow(Math.abs(r-qv)+eWM/9+.02,ALPHA),t:this.n,tl:this.n};this.stm.push(x);
  const beta=Math.min(1,.4+.6*this.n/3000),batch=[{x,w:1},...this.sampleLTM(12,beta)];
  for(let k=0;k<3&&this.stm.length>1;k++)batch.push({x:this.stm[this.rng.int(this.stm.length)],w:.5});
  const loss=this.train(batch);this.n++;const sleep=this.stm.length>=STM_CAP?this.consolidate():null;return{eWM,pred,rInt,qv,loss,sleep}}
 sampleLTM(k,beta){const L=this.ltm,N=L.length;if(!N)return[];let tot=0;for(const e of L)tot+=e.p;const out=[];let mx=0;
  for(let s=0;s<k;s++){let r=this.rng.next()*tot,i=0;while(i<N-1&&(r-=L[i].p)>0)i++;const w=Math.pow(N*L[i].p/tot,-beta);mx=Math.max(mx,w);out.push({x:L[i],w})}
  for(const o of out)o.w/=mx;return out}
 train(batch){const gq=this.q.zeroGrads(),gw=this.wm.zeroGrads();let lq=0,lw=0;
  for(const{x,w}of batch){const aq=this.q.forward([x.g/10,ACTIONS[x.a]/10]),o=aq[aq.length-1][0],dq=Math.max(-1,Math.min(1,o-x.r));this.q.accum(aq,[dq*w],gq);lq+=dq*dq;
   const aw=this.wm.forward([ACTIONS[x.a]/10]),ow=aw[aw.length-1][0],dw=ow-x.d/10;this.wm.accum(aw,[dw],gw);lw+=dw*dw;
   x.p=Math.pow(Math.abs(o-x.r)+Math.abs(dw)*10/9+.02,ALPHA);x.tl=this.n}
  const B=batch.length;this.q.step(gq,.003,1/B,2e-5);this.wm.step(gw,.004,1/B,2e-5);return{lq:lq/B,lw:lw/B}}
 consolidate(){const S=this.stm,sal=S.map(x=>Math.abs(x.r-this.q.out([x.g/10,ACTIONS[x.a]/10]))+Math.abs(this.predict(ACTIONS[x.a])-x.d)/9),med=[...sal].sort((a,b)=>a-b)[S.length>>1];
  let kept=0,dropped=0;S.forEach((x,i)=>{if(sal[i]>=med||this.rng.next()<.25){this.ltm.push(x);kept++}else dropped++});this.stm=[];
  for(let k=0;k<6;k++){const b=this.sampleLTM(16,1);if(b.length)this.train(b)}
  let evicted=0;while(this.ltm.length>LTM_CAP){let worst=0,ws=Infinity;for(let s=0;s<24;s++){const i=this.rng.int(this.ltm.length),x=this.ltm[i],ret=x.p*Math.exp(-(this.n-x.tl)/2500);if(ret<ws){ws=ret;worst=i}}this.ltm.splice(worst,1);evicted++}
  this.sleeps++;this.kept+=kept;this.forgot+=dropped+evicted;return{kept,dropped,evicted}}
 toJSON(){return{...this,rng:this.rng.s,q:this.q.toJSON(),wm:this.wm.toJSON()}}
 static from(o){const A=Object.create(Agent.prototype);Object.assign(A,o);A.rng=new RNG(1);A.rng.s=o.rng|0;A.q=MLP.from(o.q);A.wm=MLP.from(o.wm);
  if(A.q.sizes.join()!=='2,32,32,1'||A.wm.sizes.join()!=='1,16,16,1'||!Array.isArray(A.cur)||A.cur.length!==ACTIONS.length||!Array.isArray(A.gs)||A.gs.length!==TRAIN_GOALS.length||!Array.isArray(A.stm)||!Array.isArray(A.ltm))throw Error('Ajan yapısı uyumsuz');
  for(const x of[...A.stm,...A.ltm])if(!(x.a>=0&&x.a<ACTIONS.length&&Number.isFinite(x.d)&&Number.isFinite(x.r)&&x.p>0))throw Error('Hafıza kaydı geçersiz');return A}}

/* ===== LABORATUVAR — fizik ile ajanı buluşturur, ölçer ===== */
export class Lab{
 constructor(seed){this.seed=seed;this.agent=new Agent(seed);this.env=new RNG(seed*104729+7);this.testRng=new RNG(seed+99);this.hist=[];this.init=this.evaluate();this.log(this.init)}
 step(evalEvery=25){const A=this.agent,g=A.chooseGoal(),dec=A.act(g),F=ACTIONS[dec.ai],out=World.simulate(F,this.env),r=Task.reward(g,out.d),info=A.learn(g,dec.ai,out.d,r);
  if(evalEvery&&A.n%evalEvery===0)this.log(this.evaluate());return{g,dec,F,out,r,info}}
 evaluate(){const A=this.agent,rng=new RNG(4242),res={};
  for(const[name,set]of[['fam',FAMILIAR],['un',UNSEEN]])for(const mode of['combined','q','mb']){let hits=0,err=0;for(const g of set){const o=World.simulate(ACTIONS[A.greedy(g,mode).ai],rng);if(Task.hit(g,o.d))hits++;err+=Math.abs(o.d-g)}res[name+'_'+mode]=hits/set.length;res[name+'_'+mode+'_err']=err/set.length}
  let e=0;for(const a of ACTIONS)e+=Math.abs(A.predict(a)-World.simulate(a,rng).d);res.wm=e/ACTIONS.length;return res}
 log(r){const A=this.agent;this.hist.push({n:A.n,fam:r.fam_combined,un:r.un_combined,famQ:r.fam_q,unQ:r.un_q,famMB:r.fam_mb,unMB:r.un_mb,wm:r.wm,eps:A.eps,cur:A.rIntAvg,w:A.wMB()});
  if(this.hist.length>320)this.hist=this.hist.filter((_,i)=>i%2===0||i===this.hist.length-1)}
 toJSON(){return{v:4,app:'GENESIS-04',seed:this.seed,env:this.env.s,test:this.testRng.s,hist:this.hist,init:this.init,agent:this.agent.toJSON()}}
 static from(o){if(!o||o.v!==4||o.app!=='GENESIS-04')throw Error('Bu dosya bir GENESIS-04 ajanı değil');const L=Object.create(Lab.prototype);L.seed=o.seed;L.env=new RNG(1);L.env.s=o.env|0;L.testRng=new RNG(1);L.testRng.s=o.test|0;
  L.hist=Array.isArray(o.hist)?o.hist:[];L.init=o.init;if(!L.init||typeof L.init.fam_combined!=='number')throw Error('İlk test kaydı eksik');L.agent=Agent.from(o.agent);return L}}

export function randomBaseline(){const rng=new RNG(4242),res={};for(const[name,set]of[['fam',FAMILIAR],['un',UNSEEN]]){let p=0;for(const g of set){let h=0;for(const a of ACTIONS)if(Task.hit(g,World.simulate(a,rng).d))h++;p+=h/ACTIONS.length}res[name]=p/set.length}return res}
export function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16)}
/*CORE-END*/
