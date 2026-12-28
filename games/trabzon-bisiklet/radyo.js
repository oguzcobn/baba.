/* Araba radyosu: Trabzon'dan dinlenen istasyonların kendi canlı yayını. Ses istasyonun sunucusundan doğrudan dinleyene gelir; kaydedilmez, aktarılmaz.
   Yalnız otomobil ve dolmuşta, oyuncu açınca çalar; araçtan inince, ses kapanınca ya da sayfa arkaya geçince bağlantı kesilir. */
const RAD={L:[{ad:'TRT Trabzon Radyosu',u:'https://radio-trttrabzon.medya.trt.com.tr/master.m3u8',hls:1},{ad:'Radyo Karadeniz 90.6',u:'https://radyomar.80.yayin.com.tr/;'}],i:0,a:null,cal:0,v:0,hata:0,
 arac(){if(EVM.ic?.rad)return true;const v=VHC.ak;return!!v&&!v.iki&&!v.tekne&&OYN.d==='ARACTA'&&S.mode==='ride'},
 uygun:q=>!q.hls||!!document.createElement('audio').canPlayType('application/vnd.apple.mpegurl'),
 kur(){try{RAD.i=+localStorage.getItem('trabzon-radyo')||0}catch(e){}const b=RAD.b=document.createElement('button');b.id='rad';b.textContent='Radyo';b.setAttribute('aria-label','Radyo');b.onclick=()=>RAD.cevir();document.querySelector('#padR .ark').appendChild(b);
  addEventListener('keydown',e=>{if(!e.repeat&&e.code==='KeyN'&&RAD.arac()&&!DLG_.acik)RAD.cevir()})},
 /* kapalı → 1. istasyon → 2. istasyon → kapalı */
 cevir(){if(!RAD.arac())return;let n=RAD.i+1;while(n<=RAD.L.length&&!RAD.uygun(RAD.L[n-1]))n++;RAD.i=n>RAD.L.length?0:n;RAD.hata=0;try{localStorage.setItem('trabzon-radyo',RAD.i)}catch(e){}if(RAD.i){if(!soundOn)toggleSound();RAD.ac();toast('Radyo',RAD.L[RAD.i-1].ad+' · bağlanıyor')}else{RAD.kes();toast('Radyo','Kapalı')}},
 ac(){const q=RAD.L[RAD.i-1];if(!q)return;const a=RAD.a??=Object.assign(new Audio(),{preload:'none'}),no=RAD.no=(RAD.no||0)+1;RAD.cal=1;RAD.v=0;a.volume=0;a.src=q.u;a.onplaying=()=>{if(no===RAD.no&&!RAD.bil){RAD.bil=1;toast('Radyo',q.ad+' · canlı')}};RAD.bil=0;a.onerror=()=>{if(no===RAD.no&&RAD.cal)RAD.bozuk()};const p=a.play();p&&p.catch(e=>{if(no!==RAD.no||!RAD.cal)return;if(e.name==='NotAllowedError'){RAD.kes();RAD.hata=1;toast('Radyo','Başlatmak için radyo düğmesine bas.');RAD.i=0}else if(e.name!=='AbortError')RAD.bozuk()});clearTimeout(RAD.z);RAD.z=setTimeout(()=>{if(no===RAD.no&&RAD.cal&&!RAD.bil)RAD.bozuk()},12000)},
 bozuk(){RAD.kes();RAD.hata=1;toast('Radyoya bağlanılamadı',/claude/i.test(location.hostname+document.referrer)?'Bu önizleme dış yayına izin vermiyor. BABA. içinde dinleyebilirsin.':'Yayın ya da internet kesik olabilir. Radyo düğmesiyle öbür kanala geç.')},
 kes(){if(!RAD.cal)return;RAD.cal=0;RAD.no++;clearTimeout(RAD.z);const a=RAD.a;a.pause();a.removeAttribute('src');a.load()},
 tik(dt){const is=RAD.arac(),ist=is&&RAD.i>0&&soundOn&&!document.hidden&&!RAD.hata;if(!is)RAD.hata=0;if(ist&&!RAD.cal)RAD.ac();else if(!ist&&RAD.cal)RAD.kes();RAD.b.classList.toggle('on',!!RAD.cal);RAD.b.style.display=is?'':'none';
  if(RAD.cal){const h=(DLG_.acik?.22:DLM.a&&MHB.at>0?.35:1)*(VKM.i===2?.75:.5)*(HAV.ez?.0:1);RAD.v+=(h-RAD.v)*Math.min(1,dt*2.5);RAD.a.volume=clamp(RAD.v,0,1)}}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)RAD.kes()});
/* görev müziği: sürekli çalmaz; görev başlarken ve biterken birkaç saniye duyulur */
const MZK={t:0,ver(s){MZK.t=s},hedef(dt){MZK.t=Math.max(0,MZK.t-dt);return MZK.t>0&&S.mode==='ride'&&!RAD.cal?.42*sm(0,4,MZK.t):0}};
