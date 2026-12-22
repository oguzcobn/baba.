// Fast, deterministic football rules regression — no browser or npm install required.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('js/match2d.js','utf8');
new vm.Script(src,{filename:'js/match2d.js'}); // Syntax check
const exported=vm.runInNewContext(src+'\nMatch2D;',{}, {timeout:5000});
const getRules=exported.foulRestart;
const cases=[
  [{x:52,y:34},'FREEKICK','midfield foul'],
  [{x:88.49,y:34},'FREEKICK','outside penalty area'],
  [{x:88.5,y:34},'PENALTY','front penalty line'],
  [{x:93,y:34},'PENALTY','inside penalty area'],
  [{x:92,y:56},'FREEKICK','wide of the penalty area'],
  [{x:103,y:13.84},'PENALTY','side boundary counts'],
  [{x:110,y:34},'FREEKICK','outside field cannot be a penalty'],
  [{x:52,y:15},'FREEKICK','wide midfield']
];
for(const [at,want,reason] of cases)assert.equal(getRules(at),want,reason);
console.log('PASS: match2d syntax and '+cases.length+' referee position tests');

// Position-aware shooting range prevents the famous midfield centre-back goal bug.
assert.equal(exported.maxShotDistance('ST'),18,'centre-backs shoot from the box');
assert.equal(exported.maxShotDistance('BK'),18,'full-backs shoot from the box');
assert.equal(exported.maxShotDistance('OS'),28,'midfielders can shoot from range');
assert.equal(exported.maxShotDistance('FV'),29,'forwards can shoot from range');
// Kural artık kaynak metinde değil, kariyer maç motorunun davranışında denetlenir (doksan/simulation/match-engine.js)
require('../doksan/core/configuration.js');const R=require('../doksan/core/random-engine.js'),PL=require('../doksan/simulation/player-engine.js'),ME=require('../doksan/simulation/match-engine.js');
const side=n=>({name:n,style:'dengeli',players:['KL','ST','ST','BK','BK','OS','OS','OS','KN','KN','FV'].map((pos,i)=>Object.assign(PL.sync({id:n+i,name:n+i,pos,r:72,age:25,pot:72}),{cond:100}))});
let backShots=0;for(let i=0;i<300;i++)for(const e of ME.play({home:side('h'),away:side('a'),rng:R.create(i)}).M.ev)if(e.k==='shot'&&e.how!=='pen'&&(e.p.pos==='ST'||e.p.pos==='BK')){backShots++;assert.ok(Math.hypot(105-e.x,e.y-34)<=19,'defenders only shoot from the box: '+e.how);}
assert.ok(backShots>50,'defenders still score from set pieces');
console.log('PASS: positional shooting limits and defensive goals');
