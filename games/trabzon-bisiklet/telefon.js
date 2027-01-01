'use strict';
/* ==== Telefon (TLF): karakterin elinde gerçek bir telefon durur, bakarken ekranı yüzüne döner, ararken kulağına gider.
   Telefon menüsü ve görüşmeler de telefon ekranı görünümünde açılır. Konuşma penceresinin (DLG_) kendisi kullanılır; yalnız görünüşü değişir. ==== */
const TLF={w:0,k:0,mod:0,a:null,no:0,son:'',
 /* şu an açık olan pencere telefon mu (yüz yüze konuşma ve büfe değil) */
 acik:()=>DLG_.acik&&!DLG_.n&&!!OYN.us?.d&&/^tel/.test(OYN.us.ad)&&!$('dlg').classList.contains('bufede'),
 /* ---------- simgeler: [eşleşme, kısa ad, renk, çizim] ---------- */
 S:[[/^Dolmuş(çu ol|çuluk)/,q=>/ol/.test(q.slice(0,12))?'Dolmuşçu ol':'Dolmuşçuluk','#e2a21c','M4 7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v10H4zM4 12h16M7 17v2M17 17v2M8 14.6h.1M16 14.6h.1'],
  [/^Özgür|’u ara|’i ara|’ı ara|abiyi ara/,q=>q.replace(/(’[uıiü]|yi) ara$/,''),'#2f9e5b','M6 3l3 1 1 4-2 2a12 12 0 0 0 6 6l2-2 4 1 1 3c-1 2-3 3-5 2C10 18 6 14 4 8 3 6 4 4 6 3z'],
  [/^Kamera/,()=>'Kamera','#5b6470','M4 8h4l1.5-2h5L16 8h4v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z'],
  [/^Albüm/,()=>'Albüm','#c2527a','M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 4M15.5 9h.1'],
  [/^Hava/,q=>q.replace(/^Hava: | \(değiştir\)/g,''),'#3f8fd0','M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z'],
  [/ezan/i,()=>'Ezan','#2c6e63','M12 3v2M6 13a6 6 0 0 1 12 0M5 13h14v7H5zM10 20v-3a2 2 0 0 1 4 0v3'],
  [/^Maç/,()=>'Maç günü','#7a1632','M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8l3.6 2.6-1.4 4.2H9.8L8.4 10.600zM12 3v5M15.600 10.600L20.400 9M14.200 14.800l3 4M9.800 14.800l-3 4M8.400 10.600L3.600 9'],
  [/^Çanta/,()=>'Çantam','#9a6a3a','M5 9h14l-1 11H6zM9 9V7a3 3 0 0 1 6 0v2'],
  [/^Mahalle/,()=>'Mahalle','#6d59b5','M4 11l8-7 8 7M6 10v10h12V10M10 20v-5h4v5'],
  [/^Silahçı/,()=>'Silahçı','#4a4f57','M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z'],
  [/^Spor/,()=>'Spor salonu','#c4562b','M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12'],
  [/hassasiyet/,()=>'Ayarlar','#6b7280','M4 7h9M17 7h3M15 5v4M4 12h3M11 12h9M9 10v4M4 17h9M17 17h3M15 15v4'],
  [/^Hareketler/,()=>'Hareketler','#b3488f','M13 5.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM12 8l-2 5 4 3 1 5M10 13l-2 7M12 8l4 2 3-1M12 8L8 9l-2 3'],
  [/^Araçlarım/,()=>'Araçlarım','#2f6fb5','M3 15l2-6a2 2 0 0 1 2-1h10a2 2 0 0 1 2 1l2 6v4H3zM3 14h18M7 16.600h.1M17 16.600h.1'],
  [/^Sabahı/,()=>'Sabahı bekle','#e08a2c','M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400'],
  [/^Bisiklet/,()=>'Bisikletim','#2f9e8f','M6 18a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM18 18a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM6 14.500L10 8h5l3 6.500M10 8l3 6.500H6M15 8V6h2'],
  [/^Simit/,()=>'Simit ye','#b9772e','M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  [/^Kapat$/,()=>'Kapat','#b3342f','M7 7l10 10M17 7L7 17'],
  [/işaret/,()=>'İşareti kaldır','#8a4b3a','M6 21V4h11l-2 4 2 4H6'],
  [/^Sefer/,q=>q,'#b3342f','M5 5h14v14H5z'],
  [/[“”]|Başla$/,q=>q.replace(/[“”]| görevine başla| • .*$| \(.*$/g,''),'#c79a1e','M6 21V4h12l-3 4 3 4H6'],
  [/./,q=>q.split(' • ')[0],'#3f7f6a','M6 4h12v16l-6-3-6 3z']],
 simge(ad){return TLF.S.find(s=>s[0].test(ad))},
 kur(){const s=document.createElement('style');s.textContent=`
#dlg:not(.tel) .tl{display:none}
#dlg.tel{display:flex;flex-direction:column;left:auto;right:calc(26px + env(safe-area-inset-right));bottom:calc(22px + env(safe-area-inset-bottom));transform:none;width:336px;height:min(690px,calc(100dvh - 44px));max-height:none;box-sizing:border-box;overflow:hidden;padding:46px 14px 24px;border:7px solid #0b0c0f;border-radius:44px;background:linear-gradient(165deg,#12343f,#1b2440 46%,#4a1a33);box-shadow:0 0 0 1.5px #5d626b,0 22px 60px #000a;color:#fff}
#dlg.tel.off{display:none}
#dtl{position:absolute;left:0;right:0;top:0;height:40px;font:700 13.5px/40px inherit;font-family:inherit;pointer-events:none}#dtl b{position:absolute;left:26px;font-weight:700}#dtl i{position:absolute;left:50%;top:10px;width:86px;height:21px;margin-left:-43px;border-radius:12px;background:#0b0c0f}#dtl svg{position:absolute;right:22px;top:13px;width:46px;height:14px}
#dtb{position:absolute;left:50%;bottom:8px;width:112px;height:4.500px;margin-left:-56px;border-radius:3px;background:#ffffffb0;pointer-events:none}
#dlg.tel h3{display:block;text-align:center;font-size:19px;color:#fff;flex:none}#dlg.tel #dmes{display:block;margin:2px 0 0;text-align:center;font-size:13.5px;opacity:.86;flex:none}
#dlg.tel #dsoz{flex:none;margin:10px 0 12px;padding:11px 13px;min-height:0;max-height:42%;overflow-y:auto;background:#ffffff1f;border-radius:16px;font-size:14.500px;line-height:1.42}#dlg.tel #dsoz:empty{display:none}
#dlg.tel #dsec{flex:1;min-height:0;display:flex;flex-direction:column;gap:7px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;padding-bottom:6px}#dlg.tel #dsec::-webkit-scrollbar{display:none}
#dlg.tel #dsec button{flex:none;min-height:46px;border-radius:14px;background:#ffffff24;font-size:14.500px;padding:7px 13px}
#dlg.tel.ana h3{display:none}#dlg.tel.ana #dmes{font-size:15px;font-weight:700;opacity:1}
#dlg.tel.ana #dsec{display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:max-content;gap:13px 4px;align-content:start}
#dlg.tel.ana #dsec button{display:flex;flex-direction:column;align-items:center;gap:5px;background:none;padding:0;min-height:74px;text-align:center;font-size:11.500px;line-height:1.16;font-weight:600}#dlg.tel.ana #dsec kbd{display:none}#dlg.tel.ana #dsec span{overflow-wrap:anywhere}
#dlg .sg{width:52px;height:52px;border-radius:15px;display:grid;place-items:center;flex:none;box-shadow:inset 0 1px 0 #ffffff40,0 3px 8px #0005}#dlg .sg svg{width:29px;height:29px;fill:none;stroke:#fff;stroke-width:1.700;stroke-linecap:round;stroke-linejoin:round}
#dlg.tel.ana #dsec button:hover .sg,#dlg.tel.ana #dsec button:active .sg{filter:brightness(1.22)}
#dav,#dkp{display:none}#dlg.ara{background:linear-gradient(170deg,#0f4a44,#13263c 60%,#0c1420)}
#dlg.ara #dav{display:grid;place-items:center;flex:none;width:76px;height:76px;margin:6px auto 9px;border-radius:50%;background:#e2a21c;color:#1b1206;font-size:29px;font-weight:800}#dlg.ara h3{font-size:23px}
#dlg.ara.cal #dav{animation:tlfc 1.500s infinite}@keyframes tlfc{0%{box-shadow:0 0 0 0 #ffffff66}100%{box-shadow:0 0 0 26px #ffffff00}}@media(prefers-reduced-motion:reduce){#dlg.ara.cal #dav{animation:none}}
#dlg.ara.cal #dsec button{display:none}
#dlg.tel.ara #dkp{display:grid;place-items:center;flex:none;width:60px;height:60px;min-height:0;margin:9px auto 4px;padding:0;border-radius:50%;background:#e03a34}#dkp svg{width:30px;height:30px;fill:#fff;transform:rotate(135deg)}
#dlg.tel #ozk{flex:none;width:100%;margin:0 0 10px}
@media(max-width:700px) and (orientation:portrait){#dlg.tel{left:50%;right:auto;transform:translateX(-50%);width:min(92vw,372px);height:min(60dvh,560px);bottom:calc(10px + env(safe-area-inset-bottom));border-width:6px;border-radius:38px}#dlg.tel.ara{height:min(54dvh,500px)}#dlg.ara #dav{width:52px;height:52px;font-size:20px;margin:0 auto 5px}#dlg.tel.ara #dkp{width:52px;height:52px;margin:6px auto 0}}
@media(max-height:480px){#dlg.tel{height:calc(100dvh - 14px);bottom:7px;width:320px;border-width:5px;border-radius:32px;padding:38px 12px 18px}#dtl{height:34px;line-height:34px}#dtl i{top:7px}#dtl svg{top:10px}#dlg.ara #dav{display:none}#dlg.tel.ara #dkp{width:46px;height:46px;margin:5px auto 0}#dlg.tel #dsoz{margin:6px 0 8px;padding:8px 11px}}`;document.head.append(s);
  const d=$('dlg'),e=(id,t,h,o)=>{const x=document.createElement(t);x.id=id;x.className='tl';x.innerHTML=h;if(o)o(x);return x};
  d.prepend(e('dtl','div','<b></b><i></i><svg viewBox="0 0 46 14" fill="#fff"><path d="M0 9h3v4H0zM5 6h3v7H5zM10 3h3v10h-3zM15 0h3v13h-3z"/><rect x="23.700" y="1.700" width="18" height="10.600" rx="3" fill="none" stroke="#fff" stroke-width="1.400"/><rect x="25.700" y="3.700" width="11" height="6.600" rx="1.400"/><path d="M43.500 5h1.500v4h-1.500z"/></svg>'),e('dav','div',''));
  d.append(e('dkp','button','<svg viewBox="0 0 24 24"><path d="M6 3l3 1 1 4-2 2a12 12 0 0 0 6 6l2-2 4 1 1 3c-1 2-3 3-5 2C10 18 6 14 4 8 3 6 4 4 6 3z"/></svg>',x=>{x.setAttribute('aria-label','Görüşmeyi bitir');x.onclick=()=>TLF.bit()}),e('dtb','div',''));
  /* pencere her yenilendiğinde görünüşü seç */
  const sun=DLG_.sun,kap=DLG_.kapat,ana=DLG_.telAna;DLG_.sun=L_=>{sun(L_);TLF.yuz(L_)};
  DLG_.kapat=s=>{const v=DLG_.acik;kap(s);if(v&&!DLG_.acik){TLF.sus();TLF.a=null;TLF.kl=null;d.classList.remove('tel','ana','ara','cal')}};
  DLG_.telAna=s=>{TLF.sus();TLF.a=null;TLF.an=1;ana(s);TLF.an=0}},
 yuz(L_){const d=$('dlg'),t=TLF.acik(),A=t&&TLF.a,an=t&&!A&&!!TLF.an;for(const[k,v]of[['tel',t],['ana',an],['ara',!!A],['cal',!!A&&!A.c]])d.classList.toggle(k,!!v);if(!t)return;
  const us=A?'telkon':'telbak';if(OYN.us?.d&&OYN.us.ad!==us)OYN.eylem(us,{d:1,T:1e9,w:.95});TLF.kamera();TLF.saat=null;
  if(A){$('dad').textContent=A.ad;$('dav').textContent=A.ad[0];A.m=$('dmes').textContent.replace(/^(Telefonda|Aranıyor…?)$/,'')}
  /* alt menünün başlığı: dokunulan simgenin adı */if(!A&&!an&&/Telefon$/.test($('dad').textContent)){$('dad').textContent=TLF.sc||'Telefon';$('dmes').textContent=''}
  if(an)[...$('dsec').children].forEach((b,i)=>{const s=TLF.simge(L_[i].ad),y=b.lastChild,g=document.createElement('i');g.className='sg';g.style.background=s[2];g.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${s[3]}"/></svg>`;b.prepend(g);y.textContent=s[1](L_[i].ad);b.setAttribute('aria-label',L_[i].ad);b.title=L_[i].ad;const q=L_[i],yp=q.yap;q.yap=()=>{TLF.sc=y.textContent;yp()}});
  $('dsec').scrollTop=0;TLF.yaz()},
 /* ---------- görüşme ---------- */
 /* çevir: iki uzun çalma, sonra açılır */
 cagri(ad,sonra){TLF.sus();const no=++TLF.no;TLF.a={ad,c:0,t:0};OYN.eylem('telkon',{d:1,T:1e9,w:.95});$('dad').textContent=ad;$('dmes').textContent='Aranıyor';$('dsoz').textContent='';DLG_.sun([{ad:'Kapat',yap:()=>TLF.bit()}]);let k=0;const cal=()=>{if(TLF.no!==no||!DLG_.acik||DLG_.n||!TLF.a)return;if(k++<2){TLF.ton(.9);TLF.z=setTimeout(cal,1500);return}TLF.a.c=1;TLF.a.t=0;sonra()};TLF.z=setTimeout(cal,650)},
 ton(T){if(!AC)return;try{const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.frequency.value=425;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05,t+.02);g.gain.setValueAtTime(.05,t+T-.03);g.gain.linearRampToValueAtTime(0,t+T);o.connect(g).connect(OUT);o.start(t);o.stop(t+T);TLF.o=o}catch(e){}},
 sus(){TLF.no++;clearTimeout(TLF.z);try{TLF.o?.stop()}catch(e){}TLF.o=null},
 bit(){if(!TLF.a)return;OZG.q=null;TLF.sus();TLF.a=null;DLG_.telAna('Görüşme bitti.')},
 umut(){TLF.cagri('Umut',()=>{$('dsoz').textContent=UMT.ara();DLG_.sun([{ad:'Tamam, görüşürüz',yap:()=>TLF.bit()}])})},
 /* ---------- kamera: karakterin sağ önünden, telefon ve yüz birlikte görünür ---------- */
 kamera(){if(TLF.kl)return;const h=S.h,f=[Math.sin(h),-Math.cos(h)],r=[Math.cos(h),Math.sin(h)],ot=OYN.otr,by=S.y+(ot?1.28:1.60),dar=innerWidth<innerHeight;
  for(const[a,b]of[[1.35,1.25],[1.75,.55],[.75,1.65],[1.1,1.0],[.85,.85]]){const X=S.x+f[0]*a+r[0]*b,Z=S.z+f[1]*a+r[1]*b;if(hit(X,Z,.16,by)||hit((X+S.x)/2,(Z+S.z)/2,.08,by))continue;const l=Math.hypot(a,b),u=[(X-S.x)/l,(Z-S.z)/l],k=dar?0:.62*l/1.84;/* ekranın sağını telefon kaplar: karakter sola, dik ekranda yukarı alınır */TLF.kl=OYN.kam=[X,by,Z,S.x+u[1]*k,by-(dar?.62:.22),S.z-u[0]*k];return}TLF.kl=1},
 /* ---------- eldeki telefon ---------- */
 ag(){const w=.0365,h=.076,r=.0105,Y=(w,h,r)=>{const s=new THREE.Shape();s.moveTo(-w+r,-h);s.lineTo(w-r,-h);s.absarc(w-r,-h+r,r,-Math.PI/2,0);s.lineTo(w,h-r);s.absarc(w-r,h-r,r,0,Math.PI/2);s.lineTo(-w+r,h);s.absarc(-w+r,h-r,r,Math.PI/2,Math.PI);s.lineTo(-w,-h+r);s.absarc(-w+r,-h+r,r,Math.PI,Math.PI*1.5);return s},G=new THREE.Group(),K=SM_({color:'#1b1e24',roughness:.32,metalness:.55}),cz=SM_({color:'#0b0d10',roughness:.12,metalness:.3});
  const g=new THREE.ExtrudeGeometry(Y(w,h,r),{depth:.0062,bevelEnabled:true,bevelSize:.0009,bevelThickness:.0009,bevelSegments:2,curveSegments:6});g.translate(0,0,-.0031);G.add(new THREE.Mesh(g,K));
  const c=TLF.c=document.createElement('canvas');c.width=256;c.height=532;const t=TLF.t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.din=1;const e=new THREE.ShapeGeometry(Y(w-.0022,h-.0022,r-.002),6),p=e.attributes.position,u=e.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,(p.getX(i)+w-.0022)/(2*(w-.0022)),(p.getY(i)+h-.0022)/(2*(h-.0022)));const E=new THREE.Mesh(e,new THREE.MeshBasicMaterial({map:t,color:'#c4c4c4'}));E.position.z=.0045;G.add(E);
  const a=new THREE.ExtrudeGeometry(Y(.012,.016,.005),{depth:.0014,bevelEnabled:false,curveSegments:5}),A=new THREE.Mesh(a,cz);A.position.set(.019,.053,-.0054);G.add(A);for(const y of[-.007,.007]){const l=new THREE.Mesh(new THREE.CylinderGeometry(.0048,.0048,.0012,18).rotateX(Math.PI/2),cz);l.position.set(.019,.053+y,-.0060);G.add(l)}
  G.traverse(o=>{if(o.isMesh)o.castShadow=true});E.castShadow=false;G.visible=false;scene.add(G);TLF.g=G},
 /* küçük ekranın çizimi */
 ciz(){const c=TLF.c;if(!c)return;const g=c.getContext('2d'),A=TLF.a,z=g.createLinearGradient(0,0,200,532);z.addColorStop(0,A?'#0f5a50':'#17505f');z.addColorStop(1,A?'#0c1420':'#5a2140');g.fillStyle=z;g.fillRect(0,0,256,532);g.fillStyle='#fff';g.textAlign='center';g.font='700 20px Arial';g.fillText(NPC.saatYaz(),46,34);g.fillStyle='#0b0c0f';g.beginPath();g.roundRect(94,14,68,18,9);g.fill();
  if(A){g.fillStyle='#e2a21c';g.beginPath();g.arc(128,170,50,0,7);g.fill();g.fillStyle='#1b1206';g.font='800 48px Arial';g.fillText(A.ad[0],128,187);g.fillStyle='#fff';g.font='700 28px Arial';g.fillText(A.ad,128,262);g.font='500 20px Arial';g.fillText(A.c?TLF.sure():'Aranıyor',128,292);g.fillStyle='#e03a34';g.beginPath();g.arc(128,445,34,0,7);g.fill()}
  else{g.fillStyle='#ffffff2c';g.beginPath();g.roundRect(18,54,220,82,16);g.fill();for(let i=0;i<20;i++){const s=TLF.S[i];g.fillStyle=s[2];g.beginPath();g.roundRect(20+(i%4)*57,158+(i/4|0)*66,44,44,12);g.fill()}}TLF.t.needsUpdate=true},
 sure(){const t=TLF.a?.t|0;return(t/60|0)+':'+String(t%60).padStart(2,'0')},
 yaz(){const A=TLF.a;$('dtl').firstChild.textContent=NPC.saatYaz();if(A)$('dmes').textContent=A.c?[A.m,TLF.sure()].filter(Boolean).join(' · '):'Aranıyor…';else if($('dlg').classList.contains('ana'))$('dmes').textContent=$('dmes').textContent.replace(/^\d\d:\d\d/,NPC.saatYaz());if(TLF.g)TLF.ciz()},
 /* kol: 0 bakış, 1 kulak. [bilek, parmak yönü, avuç yönü, kıvrım] karakter ekseninde (x sağ, y yukarı, −z ön) */
 poz(o){if(TLF.w<=0)return;const w=sm(0,1,TLF.w),k=sm(0,1,TLF.k),P=ANI.zincir(o),H=P.Head,eul=(x,y,z)=>_q().setFromEuler(new THREE.Euler(x,y,z));
  ANI.don(o,['Neck'],eul(-.10*w*(1-k),0,-.03*w*k));ANI.don(o,['Head'],eul(-.26*w*(1-k),-.10*w*(1-k),-.07*w*k));const h=ANI.zincir(o).Head,L_=(a,b)=>lerp(a,b,k);
  /* kulaktaki el başın dönüşünü izler: konuşurken baş çevrilince telefon ağza kaymaz */
  const q=o.q.Head,A=(x,y,z)=>_v(x,y,z).applyQuaternion(q),kb=(a,b)=>a.lerp(b,k),dz=v=>[v.x,v.y,v.z],T=kb(_v(.10,-.34,-.27),A(.158,-.070,-.084)),F=kb(_v(-.34,.62,-.60),A(.06,.80,.58)),V=kb(_v(-.12,.62,.78),A(-1,-.12,-.06));
  ANI.el(o,'R_',_v(h.x+T.x,h.y+T.y,h.z+T.z),w,/* dirsek aşağı ve biraz yana sarkar, gövdenin dönüşünü izler */_v(.75,-.85,.20).lerp(_v(.50,-.88,-.60).applyQuaternion(o.q.Spine2),k),[dz(F),dz(V),[L_(.10,.08),L_(.20,.17),L_(.24,.20)]]);
  /* parmaklar bitişik */{const n=dz(V),N=_v(...n).normalize();for(const[f,a]of[[1,.10],[2,.03],[3,-.05],[4,-.13]])for(const j of['','1','2']){const e=o.q['R_Finger'+f+j];e&&e.premultiply(_q().setFromAxisAngle(N,a*w*k))}}},
 yer(){const o=OYN.poz,G=TLF.g;ANI.R=MAN;const P=ANI.zincir(o),q=o.q.R_Hand,B=MAN.b,d=_v().subVectors(B.R_Finger2.bp,B.R_Hand.bp).applyQuaternion(q).normalize(),p=_v(-1,-.35,0).applyQuaternion(q);p.addScaledVector(d,-p.dot(d)).normalize();/* telefon parmakların üstünde durur: hafif kıvrık parmaklarla aynı eğimde, içlerinden geçmez */const c=P.R_Hand.clone().addScaledVector(d,.104).addScaledVector(p,.0395);d.addScaledVector(p,.17).normalize();p.addScaledVector(d,-p.dot(d)).normalize();const y=OYN.dunya(c);G.position.set(...y);G.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(_v().crossVectors(d,p),d,p)).premultiply(_q().setFromAxisAngle(_v(0,1,0),-S.h))},
 tik(dt){const u=OYN.us,on=!!(u?.d&&/^tel(bak|kon)$/.test(u.ad)&&!u.bitir&&DLG_.acik&&!DLG_.n)&&SLH.el<0,t=on&&u.ad==='telkon'?1:0;if(on&&TLF.w<=0)TLF.k=t;TLF.w=clamp(TLF.w+(on?dt*2.4:-dt*3.2),0,1);if(on)TLF.k+=clamp(t-TLF.k,-dt*2.2,dt*2.2);
  const A=TLF.a;if(A?.c)A.t+=dt;if(TLF.w>0&&!TLF.g&&OYN.poz&&ANI.ok)TLF.ag();if(TLF.g){TLF.g.visible=TLF.w>.25&&MAN.g.visible&&!!OYN.poz;if(TLF.g.visible)TLF.yer()}
  if(on){const s=NPC.saatYaz()+'|'+(A?A.ad+A.c+(A.t|0):'');if(s!==TLF.saat){TLF.saat=s;TLF.yaz()}}}
};

