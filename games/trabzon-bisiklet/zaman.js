'use strict';
/* ==== Oyun saati: kesintisiz ilerleyen gün. 1 oyun saati = 3 dakika. Gökyüzü saate göre kendi değişir;
   gökyüzü düğmesiyle bir an seçilirse saat o ana kurulur. Yağmur saatten bağımsız havadır. ==== */
const SAAT={t:19.2,oto:1,HIZ:1/180,SA:[10.5,17.6,21.4,null,19.2,12],yag:0,bul:0,/* bul: gündüz göğü bulutlu */
 gok(t){return t>=8.1&&t<16.8?SAAT.bul?5:0:t>=16.8&&t<18.5||t>=6.1&&t<8.1?1:t>=18.5&&t<20.3||t>=5.1&&t<6.1?4:2},
 sec(i){/* düğme ya da test: gökyüzü elle seçildi */if(i===3){SAAT.yag=1;if(typeof HAV!=='undefined'){HAV.d='yagmur';HAV.son=2}return}SAAT.yag=0;if(i===0||i===5)SAAT.bul=i?1:0;if(SAAT.gok(SAAT.t)!==i||SAAT.elle)SAAT.t=SAAT.SA[i];SAAT.elle=0},
 kur(t){SAAT.t=(t+24)%24;SAAT.yag=0;SAAT.uy(1,6)},
 uy(z,dur=26){if(SAAT.yag){if(skyI!==3&&cam.position.z<15e3)HAV.yagGok(dur);return}const i=SAAT.gok(SAAT.t),sab=SAAT.t<12&&i!==2;const k=SKY[i];if(cam.position.z>15e3)return;if(k&&(i===1||i===4)){k.dx??=Math.abs(k.d[0]);const x=sab?k.dx:-k.dx;if(Math.sign(k.d[0])!==Math.sign(x)){k.d[0]=x;k.d0=x;if(i===skyI)z=1}}if(i!==skyI||z){SAAT.ic=1;setSky(i,0,dur);SAAT.ic=0}},
 tik(dt){if(S.mode==='intro'||S.mode==='dive')return;const once=SAAT.t;SAAT.t=(SAAT.t+dt*SAAT.HIZ)%24;if(SAAT.t<once){VIRA.yeniGun()}if((SAAT.k=(SAAT.k||0)+dt)>2){SAAT.k=0;if(SAAT.oto&&!DLG_.acik)SAAT.uy(0,28)}},
 yaz(){const s=SAAT.t,h=s|0,d=Math.floor(s*60+1e-8)%60;return(h<10?'0':'')+h+':'+(d<10?'0':'')+d}};
