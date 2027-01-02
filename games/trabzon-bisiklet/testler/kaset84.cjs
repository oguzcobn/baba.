const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync('gorev.js','utf8');
let saved='',options;
function boot(){
 const c={S:{mode:'ride',x:0,z:0,v:0},L:{meydan:{p:[0,0]},ganita:{p:[300,0]}},FRY:0,ground:()=>0,
  VHC:{},FOT:{},OYN:{d:'BEKLE'},FRZ:{},TASI:{L:[]},DLM:{},MZK:{ver(){}},NPC:{},HRK:{},ETK:{},toast(){},bell(){},
  DLG_:{sun(l){options=l},soyleT(){},kapat(){},tik(){}},$:()=>({getAttribute:()=> 'false'}),localStorage:{setItem(k,s){saved=s},getItem(){return saved}},
  THREE:{Group:class{add(){}},MeshBasicMaterial:class{},Mesh:class{},OctahedronGeometry:class{scale(){}}},scene:{add(){}}};
 vm.runInNewContext(code+';this.G=GRV;this.C=KASET84',c);
 c.G.kur();c.G.ok=null;c.G.servis=()=>{};c.G.ciz=()=>{};return c
}
for(const route of [0,1])for(const dest of [0,1]){
 let c=boot(),{G,C,S,OYN}=c;
 const step=(n=10)=>{for(let i=0;i<n;i++)G.tik(.05)};
 G.f.not=1;C.page();options[0].yap();assert.equal(G.a,'kaset');assert.equal(G.f.not,1);
 C.page();options[route].yap();step();assert.equal(C.state.i,1);
 OYN.d='BISIKLET';S.auto={};S.v=5;step();S.auto=null;step();S.x=500;step();assert(!C.state.meters);
 S.v=12;step();assert(!C.state.meters);
 S.v=5;for(let i=0;i<160;i++){S.x+=.25;step(1)}
 const m=C.state.meters;assert(m>38&&m<41);G.birak();
 c=boot();({G,C,S,OYN}=c);assert.equal(C.state.meters,m);C.page();options[0].yap();
 S.v=5;OYN.d='BISIKLET';for(let i=0;i<800;i++){S.x+=.25;step(1)}
 assert.equal(C.state.i,2);S.x=route?-2226:300;S.z=route?-500:0;S.v=0;step(40);S.v=3;step();S.v=0;step(40);assert.equal(C.state.i,2);step(35);assert.equal(C.state.i,3);
 S.x=S.z=0;OYN.d='BEKLE';C.page();options[dest].yap();step();assert.equal(G.a,null);assert.equal(C.state.d,'bitti');
 let points=0;const n={id:dest?route?'mustafa':'hasan':'yenge',ilis(x){points+=x}};
 const msg=G.karsila(n);msg.son();msg.son();assert.equal(points,5);assert.equal(G.f.not,1)
}
assert.equal(boot().C.state.archive.length,4);
console.log('OK Son Kaset: 4 endings, resume, replay, speed, teleport, stop, relationship and old flags');
