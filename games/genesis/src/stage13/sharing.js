export function copySamples(from,to){
 const fresh=[];
 for(const x of from){
  if(!to.some(y=>y.name===x.name&&y.color===x.color&&y.shape===x.shape)&&to.length<60){
    to.push({...x});fresh.push(x.name)
  }
 }
 return fresh
}
