// Presentation state only. The navigation policy and sensor readings are untouched.
export const labels={calm:'Sakin',curious:'Meraklı',happy:'Memnun',surprised:'Şaşkın',unsure:'Kararsız',sad:'Üzgün'};
const lines={
 calm:['Sakinim. Bir sonraki hedefi birlikte seçelim mi?','Hazırım. İstersen seni takip edebilirim.'],
 curious:['Merak ettim. Biraz daha yakından bakalım mı?','Merak ettim! Bunu birlikte inceleyelim mi?'],
 happy:['Sonuçtan memnunum. Bir deneme daha yapalım mı?','Çok sevindim! Birlikte güzel bir ekip olduk.'],
 surprised:['Şaşırdım! Bir kez daha bakmak istiyorum.','Vay! Bunu beklemiyordum. Sen de gördün mü?'],
 unsure:['Emin değilim. Bir örnek daha görmem iyi olur.','Biraz kararsızım. Bana bir ipucu verir misin?'],
 sad:['Sonuç beklediğim gibi olmadı; biraz moralim bozuk.','Biraz üzüldüm açıkçası… Ama toparlanırım.']
};
const cues=new Map([['merak et','curious'],['şaşır','surprised'],['sevin','happy'],['kararsız kal','unsure'],['sakinleş','calm']]);
export class Expression22{
 constructor(peer=false){this.peer=peer;this.kind='calm';this.start=0;this.end=0}
 state(now=performance.now()){return now<this.end?this.kind:'calm'}
 react(kind,now=performance.now()){
  this.kind=kind;this.start=now;this.end=now+(this.peer?7600:6800);
  return lines[kind][+this.peer];
 }
 respond(q){
  if(cues.has(q))return this.react(cues.get(q));
  if(/^(nasılsın|nasıl hissediyorsun|ne hissediyorsun)$/.test(q))return lines[this.state()][+this.peer];
  if(/^(merhaba|selam)$/.test(q)){
   this.react(this.peer?'happy':'curious');
   return this.peer?'Selam! Ben Ulaş Birinci, Trabzonluyum. Birlikte nereye gidelim?':'Merhaba! Ben GEN-01. Bugün ne keşfedelim?';
  }
  if(/^(aferin|teşekkürler|teşekkür ederim|harikasın)$/.test(q)){
   this.react('happy');return this.peer?'Teşekkürler! Beraber çok iyi gidiyoruz.':'Teşekkür ederim! Şimdi neyi deneyelim?';
  }
 }
 pose(now=performance.now()){
  const kind=this.state(now),t=(now-this.start)/1000;
  const f=kind==='calm'?0:Math.min(1,t*6,(this.end-now)/400);
  const wave=Math.sin(t*(this.peer?6:4.5)),gain=this.peer?1.15:1;
  let roll=0,nod=0,eye=1,asym=0;
  if(kind==='surprised'){eye=1.38;nod=-.16*Math.exp(-t*1.3);roll=-.06}
  if(kind==='happy'){eye=.55;nod=.18*wave*Math.exp(-t*.7);roll=.045*wave}
  if(kind==='curious'){roll=.17+.035*wave;asym=.15}
  if(kind==='unsure'){roll=.16*wave;asym=-.27;eye=.84}
  if(kind==='sad'){eye=.7;nod=.22;roll=-.05}   // başı öne eğik, gözler yarı kapalı
  return {kind,roll:roll*f*gain,nod:nod*f*gain,eye:1+(eye-1)*f,asym:asym*f};
 }
}
