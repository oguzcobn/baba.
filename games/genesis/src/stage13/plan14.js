import {gate,rank,ACTION_TR} from './core.js';
const roles={
 explore_together:'GEN-01 alanı tarar, GEN-02 onu takip eder.',
 reunite:'GEN-02, GEN-01’in yanına gider.',
 share:'GEN-01 ve GEN-02 yeni etiketleri birbirine aktarır.',
 recharge:'GEN-01 şarj istasyonuna gider.',
 wait:'Yeni bir hareket komutu vermeden beklerim.'
};
// Approximate successful transitions only. A failure ends the forecast;
// the live controller observes the actual state before every new command.
function project(s,r){
 const n={...s,sinceShare:(s.sinceShare??100)+r.dur,energy:s.energy-0.24*r.dur};
 switch(r.action){
 case 'reunite': n.d=1.6; break;
 case 'share': n.unshared=0;n.sinceShare=0;break;
 case 'explore_together': n.d=2;n.energy=s.energy-25;n.newArea*=.8;break;
 case 'recharge': n.energy=94;n.d=Math.hypot(s.d,s.distToCharger||0);n.distToCharger=0;break;
 }
 n.rechargeArmed=n.energy<60;
 return n;
}
export function plan(pred,s,cool={},now=0,multi=true){
 const g=gate(s);
 if(g.blocked||s.charging)return {action:null,blocked:g.blocked||'Şarj sürüyor',ranking:[]};
 function search(state,depth,t){
  const forced=gate(state).forced;
  const rows=rank(pred,state);
  const canShare=rows.find(x=>x.action==='share').feasible && !(cool.share>t);
  for(const r of rows){
   const a=r.action;
   if(forced===a)r.feasible=true;
   else if(forced||cool[a]>t){r.feasible=false;r.why=forced?'şarj önceliği':'yakın zamanda başarısız oldu';}
   if(!r.feasible)continue;
   r.steps=[a];
   if(a==='wait'||!r.dur){r.score=0;continue;}
   const next=project(state,r);
   const future=depth>1?search(next,depth-1,t+r.dur)[0]:null;
   const reward={
    explore_together:1+.7*state.newArea,
    reunite:.15,
    share:.6+.25*Math.min(6,state.unshared),
    recharge:state.energy<35?1:.18
   }[a];
   const risk= a==='explore_together'&&next.energy<12 ? .8 : 0;
   const missed=!gate(state).forced && state.energy>=35 && canShare && a!=='share' ? 1 : 0;
   const chance=a==='explore_together'&&state.d>2.4?r.p*Math.max(.25,2.4/state.d):r.p;
   r.score=chance*reward+Math.pow(.86,r.dur/30)*(a==='share'?1:chance)*(future?.score||0)-.005*r.dur-.12*(1-chance)-risk-missed+r.bonus*.4;
   if(future?.feasible&&future.action!=='wait')r.steps.push(...future.steps);
  }
  return rows.sort((a,b)=>Number(b.feasible)-Number(a.feasible)||b.score-a.score);
 }
 const ranking=multi?search(s,3,now):rank(pred,s);
 if(!multi){
  for(const r of ranking){
   r.steps=[r.action];
   if(!g.forced && cool[r.action]>now){r.feasible=false;r.why='yakın zamanda başarısız oldu';}
  }
 }
 const best=g.forced?ranking.find(r=>r.action===g.forced):ranking.find(r=>r.feasible), alt=ranking.find(r=>r.feasible&&r!==best&&r.action!=='wait');
 const path=r=>r.steps.map(a=>ACTION_TR[a]).join(' → ');
 const goal={recharge:'Enerjiyi yenilemek',reunite:best.steps.includes('share')?'Örnekleri paylaşmak için buluşmak':'Birlikte hareket etmek',share:'İki robotun bilgilerini eşitlemek',explore_together:'Yeni alanları birlikte keşfetmek',wait:'Koşulların değişmesini beklemek'}[best.action];
 const reason='Enerji %'+Math.round(s.energy)+', mesafe '+s.d.toFixed(1).replace('.',',')+' m. '+(s.autoShare?s.unshared+' örnek paylaşılmayı bekliyor.':'Otomatik paylaşım kapalı.');
 const option=alt?'Diğer seçenek · '+path(alt)+' ('+alt.score.toFixed(2)+')':'Başka bir hareket seçeneği yok.';
 return {action:best.action,ranking,forced:g.why,steps:best.steps,role:roles[best.action],option,
 text:[(multi?'Üç adım · ':'Tek adım · ')+goal, path(best)+' ('+(best.score??0).toFixed(2)+')',roles[best.action],reason,g.why,option].filter(Boolean).join('\n')};
}
