// Unsupervised shape groups, with optional names inferred across colour changes.
export function concepts(memory,object){
 const groups=new Map();
 for(const e of memory){
  if(!e?.name||!['yuvarlak','köşeli'].includes(e.shape)||!Number.isFinite(e.ratio)||!Number.isFinite(e.fill))continue;
  const name=e.name.trim().toLocaleLowerCase('tr'),key=e.shape+'|'+name;
  if(!groups.has(key))groups.set(key,{name,shape:e.shape,colors:new Set(),samples:[]});
  const group=groups.get(key);
  group.colors.add(e.color);group.samples.push(e);
 }
 const all=[...groups.values()].filter(g=>g.colors.size>=2);
 const summary=all.map(g=>g.name+' · '+g.shape+' · '+g.colors.size+' renk').join('\n')||'Aynı şekle sahip iki farklı renkteki nesneye aynı adı öğret.';
 if(!object)return {summary,answer:'Önce vizörde bir nesne seç.'};
 const matches=all.filter(g=>g.shape===object.shape&&g.samples.filter(e=>Math.hypot(e.ratio-object.ratio,e.fill-object.fill)<.24).reduce((s,e)=>s.add(e.color),new Set()).size>=2);
 if(matches.length!==1)return {summary,answer:matches.length?'Birkaç kategoriye benziyor. Adından emin değilim.':'Bu şekil için yeterli benzer örnek öğrenmedim.'};
 const g=matches[0];
 return {summary,name:g.name,answer:'Şekli '+g.shape+'. '+g.colors.size+' farklı renkte öğrendiğim örneğe göre “'+g.name+'” olabilir.'};
}
