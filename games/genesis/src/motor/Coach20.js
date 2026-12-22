// Evaluate only complete 30 s surveys. The coach changes waypoint scores, not motor weights.
const goals={
 baseline:'Başlangıç ölçümü',safety:'Engellerden uzak dur',coverage:'Yeni alan bul',
 prediction:'Konum hatasını azalt',balance:'Dengeyi koru'
};
const valid=r=>r&&Number.isInteger(r.cells)&&r.cells>=0&&r.cells<=784&&
 Number.isInteger(r.coll)&&r.coll>=0&&r.coll<=300&&
 (r.error===null||(Number.isFinite(r.error)&&r.error>=0&&r.error<=10))&&Object.hasOwn(goals,r.goal);
const fmt=x=>x.toFixed(1).replace('.',',');
const average=(rows,key)=>rows.reduce((sum,r)=>sum+r[key],0)/rows.length;
export class Coach20{
 constructor(rows=[]){
  this.rows=Array.isArray(rows)?rows.slice(-20).filter(valid):[];
  this.note='';
 }
 plan(){
  const rows=this.rows.slice(-3);
  if(!rows.length)return {goal:'baseline',why:'İlk 30 saniyelik turda başlangıç düzeyimi ölçeceğim.'};
  const cells=average(rows,'cells'),coll=average(rows,'coll');
  const observed=rows.filter(r=>r.error!==null);
  const error=observed.length?average(observed,'error'):0;
  const prefix='Son '+rows.length+' tur ortalaması · ';
  const scores=[
   {goal:'safety',gap:(coll-2)/2,why:fmt(coll)+' çarpışmalı adım. Hedef en fazla 2.'},
   {goal:'coverage',gap:(60-cells)/60,why:fmt(cells)+' yeni hücre. Hedef en az 60.'},
   {goal:'prediction',gap:(error-.25)/.25,why:fmt(error*100)+' cm konum hatası. Hedef en fazla 25 cm.'}
  ];
  const weakest=scores.sort((a,b)=>b.gap-a.gap)[0];
  if(weakest.gap<=0)return {goal:'balance',why:'Ölçülen göstergeler hedef aralığında. Standart rota puanlarını kullanacağım.'};
  return {goal:weakest.goal,why:prefix+weakest.why};
 }
 start(map){
  this.note='';
  map.training=this.plan().goal;
  map.initialN=map.world.n;map.initialError=map.world.error;
 }
 finish(map,coll,complete){
  if(!map.training)return;
  const goal=map.training;map.training=null;
  if(!complete){this.note='Yarım kalan tur değerlendirmeye alınmadı.';return}
  const n=map.world.n-map.initialN;
  const row={goal,coll,cells:map.visits.size-map.start,error:n>0?(map.world.error-map.initialError)/n:null};
  if(!valid(row))return;
  this.rows.push(row);this.rows=this.rows.slice(-20);
 }
 report(active=false){
  const last=this.rows.at(-1),p=this.plan();
  const lines=[(active?'Bu tur':'Sıradaki hedef')+' · '+goals[p.goal],p.why];
  if(last){
   const met={coverage:last.cells>=60,safety:last.coll<=2,prediction:last.error===null?null:last.error<=.25,balance:last.cells>=60&&last.coll<=2&&(last.error===null||last.error<=.25)}[last.goal];
   lines.push('Son tur · '+goals[last.goal]+(met==null?'':met?' ✓ Hedefe ulaştım':' · Hedefe ulaşamadım'),
    last.cells+' yeni hücre · '+last.coll+' çarpışmalı adım · '+(last.error===null?'Hata ölçülemedi':fmt(last.error*100)+' cm hata'));
  }
  return [...lines,this.note].filter(Boolean).join('\n');
 }
}
