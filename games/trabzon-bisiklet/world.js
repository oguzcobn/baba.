// Trabzon: coğrafya, arazi, yollar, binalar, ağaçlar. x=doğu, z=güney, y=yukarı (metre). Merkez: 41.0050, 39.7305.
// Yol, bina izi, kıyı ve yükselti data.js içinden (OSM) gelir.
const LAT0=41.0050,LON0=39.7305,MX=84020,MZ=111050;
const P=(lat,lon)=>[(lon-LON0)*MX,-(lat-LAT0)*MZ];
const rng=(a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296})(61);
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,sm=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const h2=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=sm(0,1,x-i),v=sm(0,1,y-j);return lerp(lerp(h2(i,j),h2(i+1,j),u),lerp(h2(i,j+1),h2(i+1,j+1),u),v)};
// harita paftasındaki pikselden konuma (veri çıkarımında kullanılan paftalar)
const TL={N:[41.0055,39.614],M:[40.9939,39.614],A:[41.0055,39.736],C:[41.0055,39.7055],D:[40.9939,39.736],E:[40.9939,39.7055],F:[40.9823,39.7055],K:[40.9939,39.7665],B:[41.0055,39.7665],G:[40.9939,39.6445],H:[40.9939,39.675],S:[41.0055,39.675],I:[40.9939,39.797]};
const T=(t,x,y)=>P(TL[t][0]-(y-392)*1.6195e-5,TL[t][1]+(x-760)*2.14577e-5),TS=(t,...a)=>{const o=[];for(let i=0;i<a.length;i+=2)o.push(T(t,a[i],a[i+1]));return o};

const L_DERE=[];
const G=25,GX=-11300,GZ=-1500,NX=760,NZ=240,H=new Float32Array(NX*NZ);
const bin=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const SD=new Float32Array([...new Int8Array(bin(OSM.sdf).buffer)].map(v=>Math.sign(v)*v*v/4)),HB=new Uint16Array(bin(OSM.h).buffer),GR=bin(OSM.green);
const isGreen=(x,z)=>{const k=clamp(Math.round((z-GZ)/G),0,NZ-1)*NX+clamp(Math.round((x-GX)/G),0,NX-1);return GR[k>>3]>>(7-(k&7))&1};
/* kıyıya işaretli uzaklık: + kara, - deniz */
function inland(x,z){if(z<GZ+5)return -200;const u=clamp((x-GX)/G,0,NX-1.001),v=clamp((z-GZ)/G,0,NZ-1.001),i=u|0,j=v|0,f=u-i,g=v-j,k=j*NX+i;return lerp(lerp(SD[k],SD[k+1],f),lerp(SD[k+NX],SD[k+NX+1],f),g)}

const LM=[
 {id:'meydan',n:'Meydan (Atatürk Alanı)',s:'Çınarlar, çay bahçeleri ve şehrin buluşma noktası.',p:T('A',519,413),r:56},
 {id:'uzun',n:'Uzun Sokak',s:'Meydan’ı Tabakhane’ye bağlayan, dükkânlı eski çarşı yolu.',p:T('A',420,415),r:0},
 {id:'ortahisar',n:'Ortahisar Fatih Camii',s:'Panagia Hrisokefalos Kilisesi’nden çevrilen cami; surların tam ortasında.',p:T('C',1410,437),r:27,a:13},
 {id:'zagnos',n:'Zağnos Köprüsü ve surlar',s:'Eski şehri batıya bağlayan taş köprü; altı vadi parkı.',p:T('C',1361,459),r:0},
 {id:'gulbahar',n:'Gülbahar Hatun Camii',s:'Yavuz Sultan Selim’in annesi anısına 1514’te yaptırdığı cami ve türbe.',p:T('C',1175,472),r:32,a:17},
 {id:'ayasofya',n:'Ayasofya',s:'13. yüzyıl yapısı; denize bakan bahçesi ve ayrı duran çan kulesi.',p:T('C',322,540),r:42,a:18},
 {id:'erdogdu',n:'Erdoğdu',s:'Soğuksu ile Köseoğlu caddelerinin buluştuğu yamaç mahallesi; dik sokaklar, çay ocakları.',p:T('E',300+735/1.5,522/1.5),r:0},
 {id:'yildizli',n:'Yıldızlı, 1313. Sokak',s:'Denize bakan yamaçta fındıklık ve bahçelerin arasından kıvrılan köy yolu; üstünden yüksek gerilim hattı geçer.',p:P(41.0030887,39.6139973),r:0},
 {id:'ganita',n:'Ganita',s:'Güzelhisar kayalığının üstünde ve dibinde denize karşı çay; mağaralı falez.',p:T('A',701,250),r:0},
 {id:'liman',n:'Trabzon Limanı',s:'Silolar, vinçler, feribotlar; mendireğin ucundaki fenere kadar sürülür.',p:T('A',795,512),r:0},
 {id:'boztepe',n:'Boztepe',s:'Semaver çayı eşliğinde bütün şehre ve Karadeniz’e bakan tepe.',p:T('D',520,118),r:44,a:30},
 {id:'manastir',n:'Kızlar Manastırı',s:'Boztepe yamacına, kayaya yaslanmış manastır.',p:T('D',440,75),r:32,a:22},
 {id:'kosk',n:'Atatürk Köşkü',s:'Soğuksu’da çamların arasında, 1890’da yazlık olarak yapılan beyaz köşk.',p:T('F',383,547),r:36,a:14},
 {id:'stat',n:'Papara Park',s:'Akyazı’da deniz dolgusu üzerindeki 41 bin kişilik stat. Güney tünelinden sahaya girebilirsin.',p:T('G',845,92),r:128,h:4},
 {id:'ktu',n:'KTÜ Kampüsü',s:'Karadeniz Teknik Üniversitesi, denize inen yeşil yamaçta.',p:T('K',1040,340),r:0},
 {id:'havalimani',n:'Trabzon Havalimanı',s:'Denize paralel 2.640 metrelik tek pist.',p:T('K',1400,335),r:0},
];
const L=Object.fromEntries(LM.map(l=>[l.id,l]));
const RW=[P(40.99950,39.77520),P(40.99060,39.80420)]; // pist başları (yayımlanmış koordinat)
const segDist=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)};
const lineDist=(x,z,l)=>{let m=1e9;for(let i=1;i<l.length;i++)m=Math.min(m,segDist(x,z,l[i-1],l[i]));return m};
/* dereler */
const STR=[[...TS('C',1367,235,1366,330,1356,420,1360,500,1352,590,1335,650,1318,700,1262,748),...TS('E',1120,160,1088,290,1070,400,1035,560)],
 [...TS('A',98,340,110,400,112,428,80,492,68,540,62,600,22,690),...TS('D',22,170,64,300,60,390,30,480)]];
const DEG=[...TS('B',322,570,328,680),...TS('K',325,60,300,190,278,320,245,450,170,515,95,560,45,690,15,790)];
const degDist=(x,z)=>lineDist(x,z,DEG);
const ravine=(x,z)=>{if(x<-2600||x>-300||z<-700||z>1700)return 0;let m=0;for(const l of STR){const u=lineDist(x,z,l)/25;if(u<2.4)m=Math.max(m,Math.exp(-u*u*u*u*.6))}return m*sm(250,520,inland(x,z))};

/* ---- yollar ---- */
const NAMES=[['N',490,264,'Atatürk Bulvarı'],['N',820,365,'Atatürk Bulvarı'],['N',1180,440,'Atatürk Bulvarı'],['N',900,294,'Konakaltı Caddesi'],['N',950,240,'Yıldızlı Cumhuriyet Caddesi'],['N',1165,300,'Eski Samsun Yolu Caddesi'],['N',1290,310,'Sahil Yolu Orta Caddesi'],['N',990,140,'Sahil Yolu Orta Caddesi'],['N',885,170,'Gazi Bulvarı'],['N',840,255,'Yıldızlı Irmak Sokak'],['N',1100,235,'Çevre Sokak'],['N',915,340,'1310. Sokak'],['N',1130,335,'1307. Sokak'],['N',1120,362,'1306. Sokak'],['N',1410,615,'1342. Sokak'],['N',1420,480,'Sera Gölü Caddesi'],['N',365,120,'Kanuni Sultan Süleyman Caddesi'],['N',755,75,'Çiftlik Caddesi'],['N',1235,230,'Esen Sokak'],['N',1310,275,'1350. Sokak'],['E',426,346,'Beşevler Sokak'],['E',550,454,'Nefer Sokak'],['E',443,474,'Belde Sokak'],['E',396,426,'Cihangir Sokak'],['E',563,380,'Duygu Sokak'],['E',513,373,'Aziz Sokak'],['E',410,446,'Erken Sokak'],['E',376,393,'Civelek Sokak'],['E',483,643,'Şükraniye Sokak'],['E',520,616,'Koza Sokak'],['E',420,620,'Yayla Caddesi'],['E',496,730,'Çiçekli Sokak'],['E',530,720,'Gülkurusu Sokak'],['E',586,738,'Gülçiçek Sokak'],['E',570,783,'Narlı Sokak'],['E',546,943,'Huzurlu Sokak'],['E',473,1006,'Zirve Sokak'],['E',526,996,'Çamlık Caddesi'],['E',626,1060,'Çamlıkaltı Sokak'],['E',426,1062,'Armağan Sokak'],['E',446,1096,'Manzaralı Sokak'],['E',726,600,'Manolya Caddesi'],['E',760,753,'Manolya Caddesi'],['A',300,378,'Uzun Sokak'],['A',205,405,'Uzun Sokak'],['A',345,332,'Kunduracılar Caddesi'],['A',60,348,'Kahramanmaraş Caddesi'],['A',230,352,'Kahramanmaraş Caddesi'],['C',1060,335,'Kahramanmaraş Caddesi'],['C',745,415,'Kahramanmaraş Caddesi'],['A',285,290,'Cumhuriyet Caddesi'],['A',540,212,'Gazipaşa Caddesi'],['A',340,462,'Yavuz Selim Bulvarı'],['A',650,640,'Yavuz Selim Bulvarı'],['C',720,710,'Yavuz Selim Bulvarı'],['H',1045,220,'Yavuz Selim Bulvarı'],['E',310,90,'Yavuz Selim Bulvarı'],['A',330,545,'Özgür Caddesi'],['A',350,630,'Boztepe Caddesi'],['A',405,710,'Taksim Caddesi'],['A',590,722,'Şehit Ayhan İncekara Caddesi'],['A',775,625,'Çömlekçi Caddesi'],['D',850,42,'Sefer Özgür Caddesi'],['A',150,242,'Bedesten Caddesi'],['A',160,20,'Atatürk Bulvarı'],['A',410,208,'Atatürk Bulvarı'],['A',700,370,'Atatürk Bulvarı'],['A',770,590,'Atatürk Bulvarı'],['A',1290,700,'Atatürk Bulvarı'],['C',540,320,'Atatürk Bulvarı'],['C',1010,115,'Atatürk Bulvarı'],['K',1090,130,'Atatürk Bulvarı'],['B',545,612,'Atatürk Bulvarı'],['H',340,250,'Devlet Sahil Yolu'],['H',610,295,'Devlet Sahil Yolu'],['C',115,605,'Devlet Sahil Yolu'],['C',730,265,'Devlet Sahil Yolu'],['C',1285,185,'Devlet Sahil Yolu'],['C',1290,250,'Şenol Güneş Caddesi'],['C',1430,395,'İçkale Caddesi'],['C',1415,650,'Şehit Refik Cesur Caddesi'],['C',410,535,'Hacı Ziya Habiboğlu Caddesi'],['C',265,580,'Ayasofya Caddesi'],['C',225,655,'Zübeyde Hanım Caddesi'],['C',340,740,'Fatih Caddesi'],['C',600,500,'Hasan Saka Caddesi'],['C',1080,440,'Valilik Caddesi'],['C',1190,710,'Soğuksu Caddesi'],['E',830,150,'Soğuksu Caddesi'],['E',447,640,'Soğuksu Caddesi'],['E',710,460,'Soğuksu Caddesi'],['E',480,285,'Turgut Özal Bulvarı'],['E',660,505,'Kanuni Sultan Süleyman Bulvarı'],['E',960,640,'Kanuni Sultan Süleyman Bulvarı'],['E',1480,600,'Kanuni Sultan Süleyman Bulvarı'],['E',150,680,'Kanuni Sultan Süleyman Bulvarı'],['D',50,610,'Kanuni Sultan Süleyman Bulvarı'],['H',680,590,'Kanuni Sultan Süleyman Bulvarı'],['E',835,570,'Köseoğlu Caddesi'],['E',1025,370,'Buzludere Caddesi'],['E',1240,250,'Yeni Cami Caddesi'],['F',345,438,'Köşk Caddesi'],['F',610,420,'Çamlıca Caddesi'],['F',680,455,'Yarımsakal Caddesi'],['F',122,470,'Vatan Caddesi'],['D',315,410,'İpekyolu Caddesi'],['D',530,430,'Çukurçayır Evrendede Caddesi'],['D',585,550,'Karadeniz Caddesi'],['D',1385,380,'Erzurum Yolu Caddesi'],['D',800,290,'Vuslat Sokak'],['K',215,320,'Anadolu Bulvarı'],['K',170,150,'Devlet Karayolu Caddesi'],['K',640,265,'Farabi Caddesi'],['K',875,395,'Farabi Caddesi'],['K',1070,240,'Milli Egemenlik Caddesi'],['K',1375,500,'Şehit Osman Sancar Caddesi'],['I',360,490,'Rize Caddesi'],['I',1070,680,'Rize Caddesi'],['I',140,445,'Atatürk Bulvarı'],['I',315,600,'Pelitli Vatan Caddesi'],['I',740,620,'Mehmet Akif Ersoy Caddesi'],['G',1000,300,'Özkan Sümer Caddesi'],['G',540,75,'Özkan Sümer Caddesi'],['H',915,195,'Kültür Caddesi'],['H',730,350,'Eşref Bitlis Caddesi'],['H',1030,295,'24 Şubat Caddesi']];
const WALK=/^(Uzun Sokak|Kunduracılar|Bedesten)/;
/* ---- Erdoğdu mahallesi: haritadaki ara sokaklar (EP: harita kesiti pikseli) ---- */
const EP=(u,v)=>T('E',300+u/1.5,v/1.5);
const ERS=[['Kabine Sokak',748,335,804,360,860,398],['',758,304,812,335,875,374],['Çember Sokak',783,260,804,293,837,330,877,368],['Bitki Sokak',794,262,833,299,871,341],['Akım Sokak',821,245,844,287,865,305,894,324,875,347],['Mavi Sokak',856,220,883,260,912,301],['',879,195,883,210,912,237,896,260],['',790,260,883,208],['',790,328,769,403,760,503],['',833,349,815,395,804,441],['Işık Sokak',729,432,775,440,821,453],['Karaca Sokak',933,282,975,307,1033,328,1023,345],['',973,307,952,349,912,374],['Bahadır Sokak',908,332,958,357,1030,376],['',883,370,925,395],['Leylak Sokak',860,397,933,400,992,412,1010,420],['',850,416,920,428,983,437],['Aktuğ Sokak',920,516,952,503,967,470,987,441,1010,420,1030,385,1035,365,1056,347,1075,360,1085,411,1065,440,1055,465,1037,471],['',920,430,912,470,920,516,925,528,892,572],['',821,457,854,491,890,491,848,566],['',890,491,920,430],['',729,516,860,539],['',712,560,794,562],['',927,220,955,250],['',946,170,979,220],['Kuşburnu Sokak',752,560,750,625,727,712],['',698,585,748,610],['',748,633,844,646],['Başak Sokak',621,685,652,658,682,642,744,642],['',740,687,773,691],['',632,746,694,735,719,723,773,721],['',713,783,773,767],['Güzelce Sokak',684,800,707,833,757,908],['',640,867,669,860,707,827,786,806],['',736,867,798,850],['Özge Sokak',507,862,527,849,569,860,615,862],['Çeşme Sokak',482,832,490,857,477,974],['',490,850,511,866,552,907,557,920,507,957,480,1024,473,1107,461,1112,461,1157,448,1178],['',552,907,573,901,607,922,627,903],['Ceyhan Sokak',530,945,582,1016,609,1037,607,1053,586,1055],['Zerdale Sokak',482,1039,552,1045,586,1055,640,1149],['',527,1049,498,1107,473,1107],['Hacı Kaşif Sokak',690,1057,661,1078,648,1128,632,1174,619,1174,604,1162,573,1182,515,1232,509,1245],['',690,1057,723,1037,752,995,752,962,761,912,807,895],['',715,1041,702,1028,727,974,752,957],['',657,957,702,941,715,937,748,895],['',665,991,690,974,707,945],['',757,941,815,943],['',752,987,823,1003],['Çınar Sokak',696,1112,757,1057,794,1057,832,1078],['Elmalık Suyu Sokak',790,777,832,771,838,820,857,857,857,924,900,966],['Damla Sokak',548,500,611,587]].map(a=>{const p=[];for(let i=1;i<a.length;i+=2)p.push(EP(a[i],a[i+1]));return[a[0]||'Erdoğdu ara sokağı',p]});
const inEr=(x,z,m=0)=>{const[a,b]=EP(440,170),[c,d]=EP(1115,1265);return x>a-m&&x<c+m&&z>b-m&&z<d+m};
OSM.roads=OSM.roads.filter(r=>r[0]||!inEr(r[2][0][0],r[2][0][1])||r[2].filter(q=>ERS.some(e=>lineDist(q[0],q[1],e[1])<10)).length<r[2].length*.6);
for(const[n,p]of ERS)OSM.roads.push([0,5.6,p,n]);
/* ---- Yıldızlı (Akçaabat): haritadaki köy yolları; Z = noktanın yakın plan karesi ---- */
const ZP=(u,v)=>P(41.00309-(v-392)*8.0975e-6,39.61400+(u-760)*1.072885e-5);
const YRS=[['1313. Sokak','Z',970,395,917,400,917,425,905,445,885,460,868,460,850,450,830,430,795,410,765,396,750,392,740,402,738,415,748,425,775,437,805,452,820,470,830,500,835,530,836,600,832,650,826,690,824,740,824,790],['1313. Sokak','M',800,0,795,25,760,40,745,60,740,90,755,110,775,130,780,165,770,200,760,240,742,257,725,240,700,222,668,238,665,200,665,165,660,145,640,165,625,195,600,245,590,290,580,330,560,325,553,350,560,385,595,410,605,415,605,445],['','Z',813,650,826,690],['1312. Sokak','Z',816,262,811,235,820,220,848,211,862,222,868,240,880,280,893,330,903,365,917,400],['1312. Sokak','N',814,467,840,462,870,455,900,462,940,455,975,432,985,425],['','N',827,509,880,500,905,480,922,472],['Mavra Caddesi','N',838,543,880,541,930,553,968,582,1000,590],['Mavra Caddesi','N',915,420,920,470,928,510,955,502,960,540,967,583,940,600,890,640,860,660,868,680,885,692,1003,712,1000,645,990,633],['1540. Sokak','N',1080,540,1100,532,1125,540,1160,565,1195,605],['Uşana Caddesi','N',1065,660,1060,630,1062,608,1075,598,1100,600,1130,603,1155,610,1175,630,1178,665,1150,705,1110,730,1100,745,1100,784],['1541. Sokak','N',1195,515,1212,550,1240,585,1275,602,1290,610,1300,600],['','N',1195,515,1235,500,1280,498,1300,520,1325,560,1345,580],['Asma Sokak','N',565,470,600,480,625,500,628,520],['Mersinlik Caddesi','N',585,330,578,370,572,440,560,500,550,515,560,530,548,640],['Sedef Sokak','N',500,422,580,422,635,418,655,360,690,315],['Söğütlü Çimenli Sokak','N',388,484,435,486,440,580,448,610],['Söğütlü Salkım Sokak','N',390,622,430,608,480,614,548,620],['Camiikebir Sokak','N',388,668,425,675,475,717,510,705,580,712],['1504. Sokak','N',178,486,215,470,240,466,330,488],['Söğütlü Mimar Sinan Caddesi','N',290,300,270,330,225,400,220,470,218,560,190,625,130,670,120,700,60,690,42,715,70,755,150,735,210,745],['Ortaalan Caddesi','N',118,310,60,380,20,430,0,455],['1316. Sokak','M',790,180,815,205,830,265,840,310],['1317. Sokak','M',895,30,930,50,940,95,945,130,955,165,975,245,995,275,1027,308],['','M',940,95,985,120,1015,155,1055,165,1080,130,1110,100,1112,60,1105,10],['','M',800,175,830,145,870,140,938,130],['','M',1055,165,1050,190,1010,240,995,278],['','M',898,235,925,228,975,245],['Söğütlü Yıldız Sokak','M',150,310,200,320,260,325,308,308],['Nergiz Orta Sokak','M',165,45,155,100,148,200,150,310,150,350,165,420,170,520]].map(a=>{const p=[];for(let i=2;i<a.length;i+=2)p.push(a[1]==='Z'?ZP(a[i],a[i+1]):T(a[1],a[i],a[i+1]));return[a[0]||'Yıldızlı köy yolu',p]});
const inYz=(x,z)=>x<-8650;
OSM.roads=OSM.roads.filter(r=>r[0]||!inYz(r[2][0][0])||r[2].filter(q=>YRS.some(e=>lineDist(q[0],q[1],e[1])<13)).length<r[2].length*.5);
{const tn=[[60,552],[450,565],[640,628],[840,685]].map(q=>T('N',...q));OSM.roads=OSM.roads.filter(r=>r[0]||!inYz(r[2][0][0])||r[2].some(q=>lineDist(q[0],q[1],tn)>34)||r[2].length<3)}
/* ---- Yıldızlı TOKİ (1 ve 2 No.lu) ve Yıldızlı Anadolu Lisesi: OSM çizimlerinden piksel kareleri ---- */
const TA=(u,v)=>P(40.9901-(v-448)/232213,39.6025+(u-714)/175228),TB=(u,v)=>P(40.99285-(v-448)/464427,39.6090+(u-714)/350457),TB2=(u,v)=>P(40.9914-(v-448)/464427,39.6085+(u-714)/350457),TC=(u,v)=>P(40.9918-(v-448)/116107,39.6035+(u-714)/87614),TS_=(u,v)=>P(40.988664-(v-448)/464427,39.601315+(u-878)/350457);
const YTR=[['1337 Nolu Sokak',5.6,[TA(388,594),...[[640,85],[662,160],[668,250],[676,400],[688,630],[704,668],[745,686],[795,691],[965,658],[1106,632],[1256,574],[1333,522],[1400,412],[1420,340],[1385,238],[1310,92]].map(q=>TS_(...q)),TA(721,602)]],
 ['TOKİ iç yolu',4.8,[[495,426],[570,417],[641,408]].map(q=>TA(...q))],['TOKİ iç yolu',4.8,[[450,504],[548,491],[609,521]].map(q=>TA(...q))],['TOKİ iç yolu',4.8,[[447,671],[540,660],[619,649],[636,653],[680,679],[753,674]].map(q=>TA(...q))],['TOKİ iç yolu',4.8,[[640,748],[728,754],[755,776]].map(q=>TA(...q))],
 ['TOKİ iç yolu',4.8,[[408,128],[497,117],[598,175],[706,210],[768,206],[922,178],[1100,177],[1292,174]].map(q=>TB(...q))],['TOKİ iç yolu',4.8,[[965,180],[764,313],[697,384],[645,430],[630,457],[660,469],[790,453],[949,343],[1120,350],[1290,357]].map(q=>TB(...q))],['TOKİ iç yolu',4.4,[[645,430],[487,319],[374,343],[345,386],[395,384],[478,360],[605,455]].map(q=>TB(...q))],
 ['TOKİ iç yolu',4.8,[[380,587],[467,530],[660,624],[864,568],[1107,574],[1213,592]].map(q=>TB(...q))],['TOKİ iç yolu',4.8,[[875,679],[1065,678],[1100,667],[1187,590]].map(q=>TB(...q))],['TOKİ iç yolu',4.8,[...[[1211,676],[1030,725],[1001,740],[873,745],[635,779],[488,764]].map(q=>TB(...q)),TB2(534,250)]],
 ['TOKİ iç yolu',4.8,[TB(1001,740),...[[1043,200],[880,350],[712,512],[596,669],[480,825]].map(q=>TB2(...q)),TC(1096,592),TC(1128,628)]],['TOKİ iç yolu',4.8,[[1043,200],[996,208],[955,242],[720,268],[676,290],[526,482],[376,673],[365,757],[391,730],[428,671],[510,573]].map(q=>TB2(...q))]];
{const yak=q=>YTR.some(e=>lineDist(q[0],q[1],e[2])<9);OSM.roads=OSM.roads.filter(r=>r[0]||!inYz(r[2][0][0])||r[2].filter(yak).length<r[2].length*.55);for(const[n,w,p]of YTR)OSM.roads.push([0,w,p,n])}
// blok türleri: K kare kule, S küçük kule, R sıra blok, D iki kollu blok — [tür, nokta, açı°]
const TOKI=[['K',TB(448,191),-11],['K',TB(633,279),36],['R',TB(832,326),-33.9],['S',TB(1023,266),0],['K',TB(1192,257),1],['K',TB(370,468),53],['R',TB(746,529),-14.2],['S',TB(987,458),0],['K',TB(1138,462),1],['R',TB(974,617),0],['R',TB(598,702),10.6],['K',TB2(1285,121),50.6],['K',TB2(1134,254),51],['K',TB2(986,376),51],['K',TB2(838,528),44.5],['K',TB2(723,685),42],['K',TB2(602,828),44],['R',TB2(537,137),-50.5],['R',TB2(858,190),-7.6],['R',TB2(596,290),-49.4],['R',TB2(704,397),-47.7],['R',TB2(529,608),-47.5],
 ...[[599,376,-7.5],[497,456,-7],[594,442,-7.5],[515,522,-7],[465,632,-7.5],[566,620,-7],[676,628,27],[466,702,-7],[560,693,-7],[719,707,-8],[678,777,-2]].map(([u,v,a])=>['D',TA(u,v),a])].map(([t,p,a],i)=>({t,x:p[0],z:p[1],c:Math.cos(a*Math.PI/180),s:Math.sin(a*Math.PI/180),i,hw:{K:14,S:11,R:25.5,D:16}[t],hd:{K:14,S:11,R:8.5,D:8}[t],fl:{K:11,S:8,R:8,D:9}[t]}));
const TKC=[[...TC(1368,341),22,30,13]].map(([x,z,a,hw,hd])=>({x,z,c:Math.cos(a*Math.PI/180),s:Math.sin(a*Math.PI/180),hw,hd}));
const T1P=[[1090,170],[1130,165],[1200,240],[1335,245],[1338,290],[1427,290],[1427,385],[1350,440],[1290,475],[1235,560],[1215,625],[1150,668],[1040,720],[1022,700],[1060,620],[1052,560],[1052,420],[1045,330],[1075,240]].map(q=>TC(...q)),T2P=[[395,480],[490,345],[650,315],[650,480],[728,518],[785,545],[856,585],[818,705],[785,700],[775,790],[690,845],[620,880],[410,860],[385,590]].map(q=>TA(...q));
const inTA=(x,z)=>x<-9950&&(polyD(T1P,x,z)>0||polyD(T2P,x,z)>0),inTk=(x,z,m=0)=>x<-9950&&[...TOKI,...TKC].some(b=>{const a=x-b.x,e=z-b.z;return Math.abs(a*b.c+e*b.s)<b.hw+m&&Math.abs(-a*b.s+e*b.c)<b.hd+m});
/* düz platformlar: yerel çerçeve + sınır; y arazi okunduktan sonra kapı/yol tarafındaki yükseklikten alınır */
const plat=(o,deg,poly,g)=>{const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a),L=(X,Z)=>{const x=X-o[0],z=Z-o[1];return[x*c+z*s,-x*s+z*c]},W=(x,z)=>[o[0]+x*c-z*s,o[1]+x*s+z*c];return{o,r:a,poly,L,W,g,y:0,d:(X,Z)=>Math.abs(X-o[0])>110||Math.abs(Z-o[1])>110?-99:polyD(poly,...L(X,Z))}};
const YL=plat(TS_(910,490),-18.3,[[-38.5,-47.5],[51.5,-29.5],[42,9],[42,16],[-47,16],[-48,10.4],[-44,-25.6]],[-43,-36]),RST=plat(TC(1171,612),-49.6,[[-27,-11],[25,-11],[25,22],[-27,22]],[0,-13]),CO1=plat(TC(1098,620),45,[[-15,-10],[15,-10],[15,19],[-15,19]],[0,16]),CO2=plat(TA(818,601),27,[[-15,-9],[15,-9],[15,17],[-15,17]],[0,14]),PLT=[YL,RST,CO1,CO2],inPl=(x,z,m=0)=>(x<-9950||inKv(x,z)||kalD(x,z))&&PLT.some(p=>p.d(x,z)>-m);
/* ---- Sera Gölü: OSM çizimlerinden piksel kareleri (GA kuzey, GB orta, GC güney, GD uç, GZ1 genel) ---- */
const gk=(la,lo)=>(u,v)=>P(la-(v-448)/232213,lo+(u-714)/175228),GA=gk(40.988,39.6165),GB=gk(40.985,39.6142),GC=gk(40.9818,39.6108),GD_=gk(40.9793,39.6090),GZ1=(u,v)=>P(40.98534-(v-448)/58053,39.61408+(u-878)/43807);
const gp=(f,...a)=>{const o=[];for(let i=0;i<a.length;i+=2)o.push(f(a[i],a[i+1]));return o};
const GOL=[...gp(GA,634,192,660,210,705,215,722,232,742,254,780,266,835,297,872,318,878,333,915,341,968,372,963,400,1015,418,1047,486,1040,492,1057,518,1038,527,1037,545,955,622,935,680,903,762),...gp(GB,1265,127,1205,180,1153,220,1102,238,1062,256,1030,259,993,242,965,268,935,307,915,345,912,385,921,478,912,530,875,585,842,628,775,675,695,725,645,750,632,765,588,843),...gp(GC,1147,150,1115,195,1070,235,1025,243,975,290,920,335,840,380,728,418,695,445,653,498,644,452,527,398,520,388,530,340,526,305,533,278,615,235,638,218,693,204,745,208,815,165,878,120,892,90,905,80,940,90,975,83,993,62),...gp(GB,425,783,432,787,444,770,438,765,468,703,472,645,480,628,487,602,505,588,533,592,565,570,620,562,685,558,718,540,745,541,770,530,787,512,782,490,768,481,748,478,700,425,625,340,613,300,615,270,624,230,640,200,685,165,702,145,710,127,732,110,740,55),...gp(GA,340,700,347,683,340,670,322,667,320,605,333,593,412,618,487,607,512,605,545,587,574,590,580,598,598,603,613,625,622,642,619,652,628,661,645,666,660,662,665,640,687,618,698,575,685,575,668,555,655,520,625,483,600,458,603,437,615,418,670,405,672,390,668,370,635,340,613,325,618,285,613,215)];
const GPN='Sera Gölü Yürüyüş Yolu',GCN='Sera Gölü Caddesi',LY=93.2;
const GRY=[[1,8.5,[[-9373,1901],...gp(GA,1147,470,1125,520,1070,565,1018,612,985,665,960,725,925,795),...gp(GB,1292,158,1235,208,1175,262,1120,291,1020,322,985,345,962,395,958,480,937,548,898,612,790,700,675,783),...gp(GC,1240,75,1190,148,1147,208,1053,280,997,340,908,410,837,422,755,446,705,525,655,622,577,698,525,735),...gp(GD_,712,210,612,275,540,345,440,455,392,505,355,555,326,618,313,700,313,800,325,843,340,900)],GCN],
 [1,8.5,[[-9936,1931],...gp(GZ1,795,360,757,385,747,440,690,490,640,545,605,570,590,610,530,650,480,700,440,745,432,800,428,845)],'Çatırdağ Yolu'],[0,5.6,[[-10017,1933],...gp(GZ1,750,350,745,392)],0],
 [0,5.6,[...gp(GA,1125,520,1147,542,1090,630,1035,710,1028,770),...gp(GB,1360,225,1320,285,1143,420,1135,455,1150,575,1135,630,1030,765),...gp(GC,1427,380,1275,575,1215,630,1165,690,1160,790,1130,843)],'Yamaç Yolu'],
 [0,5.6,gp(GZ1,605,365,535,385,500,440,495,475,425,512,380,462,335,460),0],[0,5.6,gp(GZ1,605,365,595,420,520,560,498,620,494,690),0],[0,5.6,gp(GD_,440,455,462,380,425,330,390,302),'Dinlenme Tesisleri Yolu'],
 [0,4,[...gp(GA,592,520,580,556,545,572,487,591,412,602,335,577,306,596,306,672,326,690,320,745),...gp(GB,712,100,692,135,668,152,622,190,602,230,594,272,594,305,608,350,660,415,705,458,738,498,715,520,680,539,615,545,560,551,520,570,490,572,470,592,456,640,450,700,425,750),...gp(GC,985,42,950,68,915,62,888,72,865,108,805,150,742,190,690,187,632,201,608,219,525,262,509,300,513,340,503,392,480,450,468,520,400,590,300,640,200,700),...gp(GD_,455,180,420,240,392,300)],GPN],
 [0,4,gp(GC,482,440,560,455,620,480,640,520,672,540,695,545),GPN],
 [0,4,gp(GA,600,500,588,460,590,435,606,404,652,391,652,379,622,350,600,331,604,282,600,210,612,188,634,178,665,197,712,203,735,222,752,242,790,255,845,285,890,312,935,316,985,287,1055,316,1087,372,1130,425,1142,462),GPN]];
OSM.roads.push(...GRY);
const GFP=[...gp(GC,467,470,631,490,622,530,585,598,530,652,450,702,330,765),...gp(GD_,640,185,540,240,480,300,400,372,335,375,372,265,425,150),...gp(GC,255,640,420,572,447,527)],GPD=[[GA(640,585),17,1.5],[GA(600,512),19,1.7],[GA(1000,340),15,1.7],[GA(1080,432),14,1.8],[GB(968,300),9,2.2]],GAD=[[GC(645,325),8,.9],[GB(668,285),4,.6]];
const GD1=gp(GC,652,500,628,572,595,612,530,670,445,722,335,770,230,828).concat(gp(GD_,490,310,402,384,330,393,250,455,160,520,143,590,138,665,150,725,190,790,240,843)),GD2=gp(GA,1050,518,1092,504,1195,496,1278,513,1293,463,1330,412,1427,362,1500,320);
const GO1=gp(GZ1,848,262,882,278,892,330,850,420,850,450,880,475,815,545,760,585,690,630,650,690,560,770,545,843,440,843,450,760,520,670,600,600,700,500,765,440,838,350,845,290),GO2=gp(GZ1,752,238,767,252,735,280,700,370,712,400,680,455,640,520,575,560,555,615,497,620,525,540,590,420,600,370,640,355,690,325);
// ince ızgara (6,25 m): kıyı, yamaç ve yollar burada hesaplanır
const SG=6.25,SX0=-10450,SZ0=1650,SNX=201,SNZ=205,SF=new Float32Array(SNX*SNZ),SGD=new Float32Array(SNX*SNZ).fill(-99);let SOK=0;
const inSr=(x,z)=>x>SX0&&x<SX0+1250&&z>SZ0&&z<SZ0+1275;
const izg=(A,x,z)=>{const u=clamp((x-SX0)/SG,0,SNX-1.001),v=clamp((z-SZ0)/SG,0,SNZ-1.001),i=u|0,j=v|0,f=u-i,g=v-j,k=j*SNX+i,a=A[k],b=A[k+1],c=A[k+SNX],e=A[k+SNX+1];return f+g<1?a+f*(b-a)+g*(c-a):e+(1-f)*(c-e)+(1-g)*(b-e)};
const golD=(x,z)=>inSr(x,z)?izg(SGD,x,z):-99;
/* iskeleler: [x,z,açı,yarı boy,yarı en] */
const ISK=[[...GA(1022,500),3.0,11,1.3],[...GA(945,398),2.5,9,1.3],[...GA(712,600),.25,9,1.2],[...GB(985,226),-1.2,8,2.6]].map(([x,z,a,hl,hw])=>({x,z,a,c:Math.cos(a),s:Math.sin(a),hl,hw})),inIsk=(x,z)=>ISK.find(p=>{const a=x-p.x,b=z-p.z;return Math.abs(a*p.c+b*p.s)<p.hl&&Math.abs(-a*p.s+b*p.c)<p.hw});
for(const[n,p]of YRS)OSM.roads.push([0,5.6,p,n]);
/* ---- Erdoğdu kavşağı (Soğuksu Caddesi, üst geçit, iki okul): OSM z19 kesitinden tek tek okunan yollar; KP = kesit pikseli ---- */
const KP=(u,v)=>[-1655.19+(u-714)*.23974,688.51+(v-448)*.23911],KPS=(...a)=>{const o=[];for(let i=0;i<a.length;i+=2)o.push(KP(a[i],a[i+1]));return o},inKv=(x,z)=>x>-1735&&x<-1585&&z>585&&z<905;
const platK=(o,deg,px,g)=>{const p=plat(o,deg,[],[0,0]);p.poly.push(...px.map(q=>p.L(...KP(...q))));p.g=p.L(...KP(...g));return p};
/* İsmetpaşa İlkokulu: +x kuzey, +z doğu (cadde). Lise: +x güneydoğu, +z güneybatı (araç yolu) */
const IPO=platK(KP(753.5,278.5),-83.7,[[668,112],[784,106],[800,150],[830,262],[870,388],[870,419],[838,420],[819,486],[722,458],[692,388],[702,190]],[850,325]),
 LSE=platK([-1665.7,839.5],41,[[605.5,763.3],[750.5,849.3],[850.5,1019.3],[850.5,1041.3],[840.5,1059.3],[667.5,1247.3],[633.5,1242.3],[611.5,1197.3],[432.5,1051.3],[486.5,971.3],[435.5,927.3],[463.5,904.3],[495.5,907.3],[517.5,879.3],[523.5,842.3]],[530,900]),
 ANO={o:KP(781.5,435.5),r:.277,W:(x,z)=>{const c=Math.cos(.277),s=Math.sin(.277);return[ANO.o[0]+x*c-z*s,ANO.o[1]+x*s+z*c]}};PLT.push(IPO,LSE);
{const R=(x,z)=>x>-1760&&x<-1500&&z>597&&z<797,uc=[],out=[];
 for(const r of OSM.roads){const p=r[2];if(!p.some((q,i)=>i&&segDist(-1630,697,p[i-1],q)<215)){out.push(r);continue}
  const d=[p[0]];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4);for(let k=1;k<=n;k++)d.push([lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n)])}
  if(!d.some(q=>R(...q))){out.push(r);continue}let c=[];const at=()=>{if(c.length>3)out.push([r[0],r[1],c,r[3]]);c=[]};d.forEach((q,i)=>{if(R(...q)){if(c.length)uc.push(c.at(-1));at()}else{if(!c.length&&i)uc.push(q);c.push(q)}});at()}
 const K=[[1,7,'Soğuksu Caddesi',277,525,330,521,530,514,690,519,830,506,890,484,975,468,1145,446,1250,422,1361,384],[1,7,'Soğuksu Caddesi',277,565,400,563,560,564,690,577,780,586,900,591,960,585,1020,571,1150,530,1260,485,1361,440],
  [1,6.6,'Şehit Osman Ertosun Caddesi',790,64,808,130,822,220,845,290,880,365,905,408,975,468,1008,510,1020,571,1015,620,985,660,930,685,903,690],[0,4.8,'Şehit Osman Ertosun Caddesi',890,390,888,484,890,540,902,591,905,640,903,690],
  [1,7,'Şelale Sokak',505,650,600,660,690,668,770,685,903,690],[1,7,'Köseoğlu Caddesi',505,650,403,767,308,867,277,911],[1,7,'Buzludere Caddesi',770,685,773,705,808,797,850,900],
  [0,4.8,'Lise Sokak',505,650,627,729,770,795,808,800],[0,4.8,'Lise Sokak',627,729,545,817,487,882,460,892,372,827,346,827],
  [0,4.8,'Uzunoğlu Sokak',808,805,850,765,925,730,995,705,1085,628,1190,580,1350,513],[0,4.8,'Şelale 2 Nolu Sokak',995,705,1065,732,1118,768,1250,705,1320,665,1361,645],[0,4.8,'Şelale Sokak',1118,768,1080,844,1050,902],[0,4.8,'',1190,580,1245,700],
  [0,4.8,'Meydancık Sokak',625,66,688,200,680,300,661,430,660,515],[0,4.8,'Sebat Sokak',330,330,500,403,661,432],[0,4.8,'Güneş Sokak',905,408,1230,225,1215,195,1318,75],[0,4.8,'Ömer Terzi Sokak',1050,66,1105,92,1215,195],[0,4.8,'Duman Sokak',262,565,310,650,400,765]];
 for(const[c,w_,n,...a]of K)out.push([c,w_,KPS(...a),n||undefined,w_]);
 // kesilen yol uçlarını yeni yollara bağla
 for(const u of uc){let m=26,b=null;for(const[,,p]of out.slice(-K.length))for(let i=1;i<p.length;i++)for(let k=0;k<=8;k++){const q=[lerp(p[i-1][0],p[i][0],k/8),lerp(p[i-1][1],p[i][1],k/8)],e=Math.hypot(q[0]-u[0],q[1]-u[1]);if(e<m){m=e;b=q}}if(b)for(const r of out)for(const i of[0,r[2].length-1])if(r[2][i]===u)i?r[2].push(b):r[2].unshift(b)}
 OSM.roads=out}
/* ---- Meydan çevresi ve Kanuni Anadolu Lisesi: OSM z19 kesitlerinden okunan sokaklar (MP: meydan, ZQ: Maraş/Uzun Sokak, DP: meydan doğusu, LPX: lise) ---- */
const pxF=(x0,z0,u0)=>(u,v)=>[x0+(u-u0)*.22536,z0+(v-535)*.2248],MP=pxF(-8.40,-66.63,520),ZQ=pxF(-145.7,-37.4,695),DP=pxF(117.6,22.2,520),LPX=pxF(-138.3,-311.2,695),
 yolKes=(R,m0,K)=>{const uc=[],out=[];
 for(const r of OSM.roads){const p=r[2];if(r[0]===2||!p.some((q,i)=>i&&segDist(m0[0],m0[1],p[i-1],q)<m0[2])){out.push(r);continue}
  const d=[p[0]];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4);for(let k=1;k<=n;k++)d.push([lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n)])}
  if(!d.some(q=>R(...q))){out.push(r);continue}let c=[];const at=()=>{if(c.length>3)out.push([r[0],r[1],c,r[3]]);c=[]};d.forEach((q,i)=>{if(R(...q)){if(c.length)uc.push(c.at(-1));at()}else{if(!c.length&&i)uc.push(q);c.push(q)}});at()}
 for(const[c,w_,n,F,...a]of K){const p=[];for(let i=0;i<a.length;i+=2)p.push(F(a[i],a[i+1]));out.push([c,w_,p,n||undefined,w_])}
 for(const u of uc){let m=26,b=null;for(const[,,p]of out.slice(-K.length))for(let i=1;i<p.length;i++)for(let k=0;k<=8;k++){const q=[lerp(p[i-1][0],p[i][0],k/8),lerp(p[i-1][1],p[i][1],k/8)],e=Math.hypot(q[0]-u[0],q[1]-u[1]);if(e<m){m=e;b=q}}if(b)for(const r of out)for(const i of[0,r[2].length-1])if(r[2][i]===u)i?r[2].push(b):r[2].unshift(b)}
 OSM.roads=out};
yolKes((x,z)=>x>-222&&x<108&&z<40&&z>(x>-47?-168:-138),[-57,-55,225],[
 [1,8.5,'Gazipaşa Caddesi',MP,455,80,447,250,440,340,430,440,425,500,420,600,420,720,424,805],[1,8.5,'Atatürk Alanı',MP,424,805,480,835,600,885,720,940,800,968],[1,8.5,'Taksim Caddesi',DP,242,571,288,607,345,695],
 [1,7,'Atatürk Alanı',DP,288,607,330,590,430,562,478,554],[0,5.4,'Atatürk Alanı',MP,440,490,620,508,780,525,1035,550],
 [1,6.5,'Uzun Sokak',ZQ,356,594,480,635,600,670,715,705,850,698,1040,700,1130,697,1177,700],[1,7,'Kahramanmaraş Caddesi',ZQ,358,292,460,325,540,345,700,390,800,412,950,442,1100,462,1206,472],
 [1,6,'Kunduracılar Caddesi',ZQ,508,60,585,85,680,100,830,145,985,195,1040,210,1130,214,1224,208],[0,5,'Kunduracılar Caddesi',MP,440,338,560,360,680,380,850,400,1035,415],
 [0,4.4,'Ahmet Selim Teymur Sokak',ZQ,992,197,975,300,960,380,945,441],[0,4.4,'Meydan Hamam Sokak',ZQ,943,441,920,540,900,640,890,698],[0,4,'Cevdet Akçay Sokak',ZQ,818,142,822,250,822,350,800,412],
 [0,4.4,'Ziyad Nemli Sanat Sokak',ZQ,549,92,520,160,495,240,464,326],[0,4.4,'Ticaret Mektep Sokak',ZQ,444,322,410,430,380,520,360,596],[0,4.4,'Hüseyin Kazazoğlu Sokak',ZQ,548,348,530,430,490,530,466,630],
 [0,4.6,'Cudibey Mektep Sokak',ZQ,490,638,475,740,456,838,448,872],[0,4,'Dr. Cemil Bulak Sokak',ZQ,853,698,855,845],[0,4,'Kızılay Sokak',ZQ,1022,700,1022,840],[0,4.4,'Mustafa Nalçacıoğlu Sokak',MP,452,826,415,905,384,980],
 [0,4,'Hamamizade Sokak',MP,484,292,600,308,705,326,724,240,724,200],[0,4.4,'Tiyatro Sokak',MP,530,90,530,210,505,280,488,342],[0,4.8,'Sümer Sokak',MP,886,90,872,250,872,402]]);
yolKes((x,z)=>x>-216&&x<-60&&z<-212&&z>-352,[-138,-282,125],[
 [0,5,'Öğretmen Sokak',LPX,352,545,372,590,405,632,470,665,545,695,590,755,615,805],[0,5,'Halkevi Sokak',LPX,352,918,395,850,440,805,480,790,560,796,615,805],[0,5,'Balıkpazarı Sokak',LPX,615,805,690,855,760,905,830,950,890,972],
 [0,5,'Ebedi Sokak',LPX,690,855,735,800,770,765,765,700,800,620,830,575,870,545,930,530,1030,520],[0,5,'Küçük Sokak',LPX,770,765,830,745,930,741,1030,738],[0,5,'Doğal Sokak',LPX,1028,440,1028,520,1030,738],[0,4.4,'',LPX,492,292,470,390,453,440,430,495,398,528]]);
/* Moloz ve Pazarkapı: Kadınlar Hali çevresi (MZ kuzey, MK güney harita karesi) */
const MZX=(u,v)=>[-747.8+(u-714)*.2397,-366.5+(v-448)*.2391],MKX=(u,v)=>[-765.3+(u-878)*.2397,-220.9+(v-448)*.2391];
yolKes((x,z)=>x>-835&&x<(z>-200?-601:-592)&&z<-122&&z>-345,[-725,-235,190],[
 [1,7,'Kalkanoğlu Caddesi',MZX,190,571,330,567,440,566,560,588,640,603,705,597],[1,7.5,'Mumhaneönü Sokak',MZX,705,597,722,545,738,490,763,379],[1,6,'Bedesten Caddesi',MZX,705,597,770,602,1000,600,1200,613,1360,618,1543,615],
 [0,5,'Dereboyu Sokak',MZX,676,604,688,720,706,797],[0,5,'Dereboyu Sokak',MKX,911,65,925,170,938,300,938,430,953,560,962,700,952,741],[0,4.4,'Sandıkçılar Sokak',MZX,558,590,551,760,553,835],[0,4.4,'Sandıkçılar Sokak',MKX,784,50,789,180,809,350,828,500,842,640,860,765],
 [1,8,'Kahramanmaraş Caddesi',MKX,585,823,700,805,860,765,960,739,1060,712,1210,672,1330,688,1427,730,1542,770],[0,4.4,'Hacı Arif Hamam Sokak',MZX,470,567,480,640,462,780,452,840],[0,4.4,'Hacı Arif Hamam Sokak',MKX,703,50,703,190,690,215,650,217,638,330,640,390,680,490,707,585,720,798],
 [0,4.4,'Ruşen Sokak',MZX,330,567,305,700,292,844],[0,4,'Ruşen Sokak',MKX,528,355,640,350],[0,4.6,'Tophane Camii Sokak',MZX,560,588,560,517],[0,4.4,'Mahmut Goloğlu Caddesi',MZX,770,602,840,655,920,695,1005,725,1015,770,1035,844],[0,4.4,'Mahmut Goloğlu Caddesi',MKX,1245,115,1250,220,1300,330,1340,440,1335,560,1300,680],
 [0,4,'Sakız Sokak',MZX,775,604,765,650,765,700,785,745],[0,4,'Sakız Sokak',MKX,1020,130,985,200,935,250],[0,4,'Kadıoğlu Sokak',MKX,1000,103,1020,130,1110,180,1180,255,1262,250],[0,4,'Yüncüler Sokak',MKX,950,540,1040,540,1120,580,1190,630,1210,672],
 [0,4,'Çarşı Camii Sokak',MZX,1005,722,1130,708,1270,718,1390,728],[0,4,'Kazanç Sokak',MKX,1427,560,1380,610,1340,690],[0,4,'Paşahamam Sokak',(x,z)=>[x,z],-591,-211,-620,-200,-655.8,-190],[0,4,'Muvakkithane Sokak',(x,z)=>[x,z],-610,-326,-610,-300,-604,-280,-599,-259]]);
/* Hanife Hatun Camii: 48 x 92,7 m yapı izi, yükseltilmiş avlu sınırı ve merdivenler haritadan; O = harimin ortası */
const HNM=(u,v)=>[-741+(u-714)*.2397,-555.3+(v-448)*.2391];
yolKes(()=>false,[0,0,-1],[[0,5.5,'Avrasya Pazarı',HNM,400,903,440,845,490,812,540,772,605,757,690,755,885,742,962,714,1032,706],[0,5,'Avrasya Pazarı',HNM,885,742,960,690,972,620,960,440,946,268,934,140,930,40],[1,3,'Hanife Hatun Camii Önü',HNM,462,662,467,690,520,700,600,701,702,700,811,700,811,440,811,185,800,140,690,126,540,125],[1,3,'Hanife Hatun Camii Önü',HNM,600,701,603,757]]);
OSM.blds=OSM.blds.filter(b=>!(b[0]>-862&&b[0]<-690&&b[1]>-705&&b[1]<-490));
const HNP=plat([-771.3,-543.2],0,[[-57.9,-69],[38.9,-69],[38.9,12.3],[33.7,12.3],[33.7,24.5],[-44.7,24.5],[-44.7,12.5],[-53.4,12.7]],[0,24]);HNP.yk=3.2;
/* merdivenler: [x0,x1,z0,z1,yön] yön: 0 kuzey,1 doğu,2 güney,3 batı */
const HNR=[[-2.9,5.5,-87.5,-69,0],[-37.5,-32,-86,-69,0],[38.9,52,-46.4,-40,1],[38.9,52,-9.6,-3.2,1],[-33.3,-26.9,24.5,38.5,2],[24.2,30.6,24.5,38.5,2],[-69,-56.4,-52,-46.8,3],[-67,-54.6,-14.2,-9,3]],
 hnY=(X,Z)=>{const x=X-HNP.o[0],z=Z-HNP.o[1];for(const r of HNR)if(x>r[0]&&x<r[1]&&z>r[2]&&z<r[3]){const v=r[4],cx=(r[0]+r[1])/2,cz=(r[2]+r[3])/2,t=v===0?(z-r[2])/(r[3]-r[2]):v===1?(r[1]-x)/(r[1]-r[0]):v===2?(r[3]-z)/(r[3]-r[2]):(x-r[0])/(r[1]-r[0]);const q=HNP.W(v===1?r[1]:v===3?r[0]:cx,v===0?r[2]:v===2?r[3]:cz);return lerp(hAt(...q)+.1,HNP.y,t)}return null};
/* Kadınlar Hali: kuzeyde geniş, güneyde dar; yerel z güneye, x Dereboyu'na bakar */
const KPW=z=>8.9-z*2.3/60,KPZ=plat([-764.8,-220.5],-5.8,[[KPW(-60)+.35,-60.35],[KPW(60)+.35,60.35],[-KPW(60)-.35,60.35],[-KPW(-60)-.35,-60.35]],[KPW(0)+.3,0]);KPZ.dar=14;
/* Pazarkapı sur duvarı (haritadaki çizgi) */
const PSUR=[[717,198],[725,200],[727,357],[748,360],[757,460],[752,500],[768,580],[783,735]].map(q=>MKX(...q));
OSM.blds=OSM.blds.filter(b=>{const r=Math.min(b[2],b[3])/2;return!PSUR.some((q,i)=>i&&segDist(b[0],b[1],PSUR[i-1],q)<r+1.5)});
/* Meydan'ın taş döşeli yaya alanı */
const MEYP=[MP(456,506),MP(1035,566),DP(560,172),DP(690,166),DP(752,142),DP(760,262),DP(664,300),DP(655,438),DP(482,418),DP(484,358),DP(395,348),DP(352,560),MP(705,915),MP(484,822),MP(444,782),MP(446,600)],inMey=(x,z)=>x>-30&&x<175&&z>-80&&z<32&&polyD(MEYP,x,z)>0;
const kalD=(x,z)=>x>-216&&x<-58&&z>-352&&z<-262||x>-786&&x<-742&&z>-286&&z<-154||x>-842&&x<-716&&z>-632&&z<-502||x>-9925&&x<-9775&&z>30&&z<215,platL=(o,deg,px,g)=>{const p=plat(o,deg,[],[0,0]);p.poly.push(...px.map(q=>p.L(...LPX(...q))));p.g=p.L(...LPX(...g));return p};
/* Kanuni Anadolu Lisesi: U planlı tarihî bina; +x doğu, +z avlu (güney) */
const KAL=platL(LPX(540,550),6.9,[[374,548],[410,503],[455,468],[472,462],[692,492],[722,488],[742,473],[772,433],[812,408],[935,390],[1018,417],[1010,512],[930,522],[868,546],[828,580],[797,620],[757,672],[700,668],[587,647],[556,684],[500,664],[430,628],[400,600]],[505,680]),
 HSA=platL(LPX(590,410),7.6,[[488,336],[706,365],[690,484],[474,455]],[600,330]);HSA.dar=12;PLT.push(KAL,HSA,KPZ,HNP);
const YZ0=ZP(790,440),inVil=(x,z)=>inEr(x,z,-10)||Math.hypot(x-YZ0[0],z-YZ0[1])<330;
/* ---- Ganita kayalığı (Güzelhisar) ve liman: HPX = harita kesiti pikseli (1 px = 1,44 m) ---- */
const HPX=(u,v)=>T('A',480+u/1.25,v/1.25),HBS=(...a)=>{const o=[];for(let i=0;i<a.length;i+=2)o.push(HPX(a[i],a[i+1]));return o};
const GZP=HBS(247,283,262,286,275,280,284,268,294,264,304,272,308,290,311,325,306,345,280,348,245,345,241,318),GZY=16.2;
const PORT=HBS(322,300,345,290,425,310,345,585,730,715,905,598,962,685,845,765,850,845,800,870,745,812,690,836,600,832,420,752,392,730,330,668,290,612,286,560,302,505,318,440,340,362),PQY=2.7;
const MEND=HBS(408,297,430,287,470,276,520,273,560,283,700,333,880,398,930,407,975,405,1060,395,1160,387);
const polyD=(P,x,z)=>{let c=false,m=1e9;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;m=Math.min(m,segDist(x,z,a,b))}return c?m:-m};
const near0=(x,z,x0,x1,z0,z1)=>x>x0&&x<x1&&z>z0&&z<z1;
const inPort=(x,z,m=0)=>near0(x,z,380,1500,-520,600)&&polyD(PORT,x,z)>-m,inGz=(x,z,m=0)=>near0(x,z,230,520,-480,-60)&&polyD(GZP,x,z)>-m;
OSM.roads=OSM.roads.filter(r=>!r[2].some(q=>inPort(q[0],q[1],-14)||inGz(q[0],q[1],-10)));
OSM.roads.push([0,6,HBS(299,374,288,364,279,346,277,326,276,300),'Güzelhisar'],[1,8,MEND,'Mendirek yolu'],[1,8,HBS(690,846,672,800,640,745,520,700,372,650,347,612,344,575,350,540,399,372,405,325,408,297),'Trabzon Limanı'],[1,8,HBS(690,800,725,738,890,628,925,680),'Trabzon Limanı']);
/* ---- Akyazı spor kompleksi: yerel eksen x = saha boyu (kuzey-kuzeydoğu), z = doğu ---- */
const SR=-1.145,Sc=Math.cos(SR),Ss=Math.sin(SR),SY=4,DKY=SY+5.2;
const sW=(x,z)=>[L.stat.p[0]+x*Sc-z*Ss,L.stat.p[1]+x*Ss+z*Sc],sL=(X,Z)=>{const a=X-L.stat.p[0],b=Z-L.stat.p[1];return[a*Sc+b*Ss,-a*Ss+b*Sc]};
const sM=(px,py)=>sL(...T('G',560+px/1.6,-60+py/1.6)); // harita kesitindeki pikselden yerel konuma
const inSC=(X,Z)=>{const[x,z]=sL(X,Z);return x>-205&&x<235&&z>-160&&z<840&&inland(X,Z)>8};
const inPod=(X,Z,m=0)=>{const[x,z]=sL(X,Z);return x>-190-m&&x<222+m&&z>-98-m&&z<102+m};
const PITCH=[[720,287,106,68],[806,327,106,68],[875,349,106,62],[937,375,106,62],[1000,402,106,62],[686,398,106,66],[758,431,104,64]].map(([a,b,l,w])=>[...sM(a,b),l,w]);
const inPitch=(X,Z,m=0)=>{const[x,z]=sL(X,Z);return PITCH.some(p=>Math.abs(x-p[0])<p[2]/2+m&&Math.abs(z-p[1])<p[3]/2+m)};
const LOTS=[[5,-120,180,34],[168,-120,90,34],[-154,-120,60,34],[-47,156,70,50],[-158,198,34,78],[-154,359,26,90]];
const inLot=(X,Z,m=0)=>{const[x,z]=sL(X,Z);return LOTS.some(p=>Math.abs(x-p[0])<p[2]/2+m&&Math.abs(z-p[1])<p[3]/2+m)};
/* haritadaki tesis içi yollar */
OSM.roads=OSM.roads.filter(r=>r[0]||r[2].some(q=>!inPod(q[0],q[1],60)));
for(const a of [[-262,-150,-198,-144,20,-144,232,-144],[232,-144,230,122,227,248,226,435,217,674],[227,122,-133,121,-246,129],[-198,-144,0,0],[228,248,6,250],[226,435,-142,440],[217,674,13,673]]){if(a.length===4&&a[2]===0)continue;const p=[];for(let i=0;i<a.length;i+=2)p.push(sW(a[i],a[i+1]));OSM.roads.push([1,7,p,1])}
for(const a of [[265,350,320,375,470,440],[605,185,715,222,860,295,1050,378],[565,280,665,325,820,395,1005,480],[505,392,610,430,700,465,765,505,860,535,940,540,1060,500,1190,490],[1080,315,1140,345,1170,385,1178,440,1172,475,1190,490],[470,490,560,520,650,543,735,550,765,505]]){const p=[];for(let i=0;i<a.length;i+=2)p.push(sW(...sM(a[i],a[i+1])));OSM.roads.push([1,7,p,1])}
/* Yıldızlı ve Söğütlü: haritada olup oyunda eksik kalan bağlantılar (OSM z17 kareleri) */
const Y1=(u,v)=>[-10376.5+(u-714)*.9589,943.5+(v-448)*.9565],Y2=(u,v)=>[-10376.5+(u-714)*.9589,1387.7+(v-448)*.9565],Y3=(u,v)=>[-9620.1+(u-714)*.9589,1110.7+(v-448)*.9565],Y4=(u,v)=>[-9746.3+(u-714)*.9589,610.8+(v-448)*.9565],Y5=(u,v)=>[-9578.7+(u-714)*.9589,222.3+(v-448)*.9565];
const STK=plat([-9850,89],0,[[68,-51],[68,51],[-68,51],[-68,-51]],[30,-2]),CBE=plat([-9843,193.5],-4,[[22,-16],[22,16],[-22,16],[-22,-16]],[2,2]);STK.dar=25;CBE.dar=9;PLT.push(STK,CBE);
{const YK_=[[1,7,'Kanuni Sultan Süleyman Caddesi',Y1,846,285,850,325,828,368,790,408,750,443,718,474,706,470,712,452,740,428,772,402,762,381,735,370,700,403],[1,6.5,'Söğütlü Mercan Sokak',Y1,700,403,655,447,610,490,520,517,495,550,483,595,480,690,470,790,460,825],[1,6.5,'Söğütlü Mercan Sokak',Y2,460,361,440,420,415,460,330,492],[1,6.5,'TOKİ Orta Sokak',Y2,330,492,285,540,265,550,240,543,210,532,180,555,167,650,158,735,150,798],[0,5.4,'TOKİ Orta Sokak',Y2,330,492,370,520,382,560,395,602,425,606,470,616,520,540,543,480,550,430,587,365],
 [0,5.4,'Söğütlü Yıldız Sokak',Y1,483,595,425,605,385,622,290,632,230,601,178,600],[1,6.5,'Mavra Caddesi',Y4,1125,350,1110,375,1060,392,1010,415,985,460,1000,505,1003,540,1003,612],[1,6.5,'Mavra Caddesi',Y4,1003,540,1050,565,1085,600,1130,652,1175,672,1228,660],[0,4.8,'1314. Sokak',Y4,733,405,780,380,803,400,810,425,797,495],[0,4.8,'1336. Sokak',Y4,492,805,512,740,505,650,485,632,455,680],[0,4.8,'1318. Sokak',Y4,928,803,955,790,1010,805,1040,825],
 [1,6.5,'Uşana Caddesi',Y5,1177,372,1130,395,1098,425,1060,515,1058,600,1070,662,1082,635,1085,565,1108,545,1130,573],[0,6,'Star Konutları yolu',(x,z)=>[x,z],-9737.8,95.2,-9749,96,-9760,93,-9779,92]];
 const YP=YK_.map(([c,w,n,F,...a])=>{const p=[];for(let i=0;i<a.length;i+=2)p.push(F(a[i],a[i+1]));return[c,w,p,n,w]}),yk=q=>YP.some(e=>lineDist(q[0],q[1],e[2])<11);
 OSM.roads=OSM.roads.flatMap(r=>{if(!inYz(r[2][0][0])||!r[2].some(yk))return[r];const d=[r[2][0]];for(let i=1;i<r[2].length;i++){const a=r[2][i-1],b=r[2][i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6);for(let k=1;k<=n;k++)d.push([lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n)])}const m=d.map(yk);let run=0,mx=0;m.forEach(v=>{run=v?run+1:0;mx=Math.max(mx,run)});if(mx<5&&mx<d.length*.8)return[r];const o=[];let c=[];d.forEach((q,i)=>{if(m[i]){if(c.length>9)o.push([r[0],r[1],c,r[3],r[4]]);c=[]}else c.push(q)});if(c.length>9)o.push([r[0],r[1],c,r[3],r[4]]);return o});OSM.roads.push(...YP)}
/* kopuk yol uçlarını en yakın yolun ortasına bağla: merkezde 16 m, başka yerde 6 m'ye kadar */
{const RS=OSM.roads,bb=RS.map(r=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const q of r[2]){a=Math.min(a,q[0]);b=Math.min(b,q[1]);c=Math.max(c,q[0]);d=Math.max(d,q[1])}return[a-24,b-24,c+24,d+24]});
 RS.forEach((r,ri)=>{if(r[0]===2)return;const p=r[2]=r[2].slice();for(const e of[0,1]){const u=e?p.at(-1):p[0],v=e?p.at(-2):p[1],lim=u[0]>-900&&u[0]<260&&u[1]>-430&&u[1]<200?16:u[0]<-8900&&u[0]>-10950&&u[1]>-200&&u[1]<1900?19:6;let m=1e9,B=null;const lx=u[0]-v[0],lz=u[1]-v[1],l=Math.hypot(lx,lz)||1;
  for(let k=0;k<RS.length;k++){if(k===ri)continue;const b=bb[k];if(u[0]<b[0]||u[0]>b[2]||u[1]<b[1]||u[1]>b[3])continue;const P_=RS[k][2],hw=(RS[k][4]||RS[k][1])/2;for(let i=1;i<P_.length;i++){const A=P_[i-1],C=P_[i],dx=C[0]-A[0],dz=C[1]-A[1],t=clamp(((u[0]-A[0])*dx+(u[1]-A[1])*dz)/(dx*dx+dz*dz||1),0,1),q=[A[0]+dx*t,A[1]+dz*t],d=Math.hypot(q[0]-u[0],q[1]-u[1]);if(d-hw<m){m=d-hw;B=[q,d]}}}
  if(B&&B[1]>.5&&m<lim&&((B[0][0]-u[0])*lx+(B[0][1]-u[1])*lz)/(l*B[1])>-.35)e?p.push(B[0]):p.unshift(B[0])}})}
/* yarım kalan yollar: harita yazılarının böldüğü parçaları birleştir, boşta kalan kısa parçaları en yakın yola uzat ya da kaldır */
let YEK=[];{const HC=30,hk=(x,z)=>Math.floor(x/HC)*8192+Math.floor(z/HC);let RS,M,gev=0;const kur=()=>{M=new Map();RS.forEach((r,ri)=>{const p=r[2];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6));for(let k=0;k<=n;k++){const x=lerp(a[0],b[0],k/n),z=lerp(a[1],b[1],k/n),q=hk(x,z);(M.get(q)||M.set(q,[]).get(q)).push([x,z,ri])}}})},
 hw=r=>r[4]?r[4]/2:r[0]===2?(r[1]>=17?10.5:5):r[0]?(r[1]>=17?6.5:4.25):2.8,
 yak=(x,z,R,f)=>{let m=1e9,o=null;const n=Math.ceil(R/HC);for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++)for(const s of M.get(hk(x+a*HC,z+b*HC))||[]){if(!f(s[2]))continue;const d=Math.hypot(s[0]-x,s[1]-z);if(d<m){m=d;o=s}}return m<=R?[m,o]:[1e9,null]},
 yasak=(x,z)=>x<GX+320||x>GX+NX*G-340||z>GZ+NZ*G-170||inland(x,z)<7||segDist(x,z,RW[0],RW[1])<120||inPort(x,z,2)||inGz(x,z,4)||inPod(x,z,6)||inPitch(x,z,8)||inLot(x,z,5)||inSr(x,z)||(gev?x>-235&&x<115&&z>-360&&z<48||x>-865&&x<-590&&z>-720&&z<-115:x>-1000&&x<260&&z>-720&&z<180)||PLT.some(p=>Math.abs(x-p.o[0])<260&&Math.abs(z-p.o[1])<260&&p.d(x,z)>-7)||Math.hypot(x-OKC_[0],z-OKC_[1])<60||Math.hypot(x+1718,z-326)<85||LM.some(l=>l.r&&Math.hypot(x-l.p[0],z-l.p[1])<l.r+6)||[...TOKI,...TKC].some(b=>Math.hypot(x-b.x,z-b.z)<Math.hypot(b.hw,b.hd)+5),OKC_=[-846.5,-190.7],
 uc=()=>{const U=[];RS.forEach((r,ri)=>{if(r[0]===2&&r[1]>=17&&0)return;const p=r[2];if(p.length<2)return;for(const e of[0,1]){const u=e?p.at(-1):p[0];let v=u;for(let i=1;i<p.length&&Math.hypot(v[0]-u[0],v[1]-u[1])<14;i++)v=e?p[p.length-1-i]:p[i];const l=Math.hypot(u[0]-v[0],u[1]-v[1])||1;if(u[0]<GX+330||u[0]>GX+NX*G-350||u[1]>GZ+NZ*G-180)continue;if(yak(u[0],u[1],30,k=>k!==ri&&1).slice(0,1)[0]<1e8){const q=yak(u[0],u[1],30,k=>k!==ri);if(q[0]<hw(RS[q[1][2]])+2.5)continue}U.push({r,ri,e,u,d:[(u[0]-v[0])/l,(u[1]-v[1])/l]})}});return U},
 egri=(A,d,B,f)=>{const L_=Math.hypot(B[0]-A[0],B[1]-A[1]),n=Math.max(3,Math.ceil(L_/7)),k=L_*.9,o=[];for(let i=1;i<n;i++){const t=i/n,a=2*t*t*t-3*t*t+1,b=t*t*t-2*t*t+t,c=-2*t*t*t+3*t*t,e=t*t*t-t*t;o.push([a*A[0]+b*d[0]*k+c*B[0]+e*f[0]*k,a*A[1]+b*d[1]*k+c*B[1]+e*f[1]*k])}return o},
 ek=(U,q)=>{U.e?U.r[2].push(...q):U.r[2].unshift(...q.slice().reverse());YEK.push([U.u,...q])};
 RS=OSM.roads;for(const r of RS)r[2]=r[2].slice();
 for(let tur=0;tur<3;tur++){kur();const U=uc(),kul=new Set(),adj=[];
  U.forEach((a,i)=>U.forEach((b,j)=>{if(j<=i||a.r===b.r)return;const dx=b.u[0]-a.u[0],dz=b.u[1]-a.u[1],l=Math.hypot(dx,dz);if(l>170||l<1)return;const ca=(dx*a.d[0]+dz*a.d[1])/l,cb=-(dx*b.d[0]+dz*b.d[1])/l,mn=l<30?.2:l<70?.55:.8;if(ca<mn||cb<mn)return;adj.push([l*(2.6-ca-cb)*(a.r[0]===b.r[0]?1:1.6),a,b])}));adj.sort((a,b)=>a[0]-b[0]);
  for(const[,a,b]of adj){if(kul.has(a)||kul.has(b)||kul.has(a.r)||kul.has(b.r))continue;const c=egri(a.u,a.d,b.u,b.d.map(v=>-v));if(c.some(q=>yasak(...q)))continue;let kes=-1;for(let i=1;i<c.length;i++){const q=yak(c[i][0],c[i][1],14,k=>k!==a.ri&&k!==b.ri);if(q[1]&&q[0]<hw(RS[q[1][2]])){kes=i;c[i]=[q[1][0],q[1][1]];break}}
   kul.add(a);kul.add(b);kul.add(a.r);kul.add(b.r);if(kes>=0){ek(a,c.slice(0,kes+1));continue}
   if(a.r[0]===b.r[0]&&Math.abs(hw(a.r)-hw(b.r))<.4&&(a.r[3]===b.r[3]||!a.r[3]||!b.r[3])){const bp=b.e?b.r[2].slice().reverse():b.r[2].slice();ek(a,[...c]);a.e?a.r[2].push(...bp):a.r[2].unshift(...bp.reverse());a.r[3]=a.r[3]||b.r[3];b.r[2]=[]}else ek(hw(a.r)<=hw(b.r)?a:b,hw(a.r)<=hw(b.r)?[...c,b.u]:[...c.slice().reverse(),a.u])}
  RS=RS.filter(r=>r[2].length>1);kur();
  for(const a of uc()){if(kul.has(a.r))continue;const mx=a.r[0]?95:48;let b=null,m=1e9;const n=Math.ceil(mx/HC);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const s of M.get(hk(a.u[0]+i*HC,a.u[1]+j*HC))||[]){if(s[2]===a.ri)continue;const dx=s[0]-a.u[0],dz=s[1]-a.u[1],l=Math.hypot(dx,dz);if(l>mx||l<1)continue;const c=(dx*a.d[0]+dz*a.d[1])/l;if(c<(l<16?.05:.62))continue;const w=l*(1.9-c);if(w<m){m=w;b=[s,l]}}
   if(!b)continue;const B=[b[0][0],b[0][1]],f=[(B[0]-a.u[0])/b[1],(B[1]-a.u[1])/b[1]],c=egri(a.u,a.d,B,f);if(c.some(q=>yasak(...q)))continue;kul.add(a.r);ek(a,[...c,B])}}
 // ana cadde uçları açıkta kalmasın
 gev=1;for(let tur=0;tur<2;tur++){RS=RS.filter(r=>r[2].length>1);kur();const kul=new Set();for(const a of uc()){if(!a.r[0]||kul.has(a.r)||a.r[3]==='Uzun Sokak'||/Hanife/.test(a.r[3]||''))continue;let b=null,m=1e9;for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)for(const s of M.get(hk(a.u[0]+i*HC,a.u[1]+j*HC))||[]){if(s[2]===a.ri)continue;const dx=s[0]-a.u[0],dz=s[1]-a.u[1],l=Math.hypot(dx,dz),c=(dx*a.d[0]+dz*a.d[1])/l;if(l>66||l<1||c<(l<38?-.75:.12))continue;const w=l*(1.7-c);if(w<m){m=w;b=[s,l,c]}}if(!b)continue;const B=[b[0][0],b[0][1]],f=[(B[0]-a.u[0])/b[1],(B[1]-a.u[1])/b[1]],c=egri(a.u,b[2]<.35?a.d.map((v,t)=>v*.35+f[t]*.65):a.d,B,f);if(c.some(q=>yasak(...q)))continue;kul.add(a.r);ek(a,[...c,B])}}gev=0;
 // hâlâ ayrı duran parçalar
 for(let tur=0;tur<4;tur++){kur();const f=RS.map((_,i)=>i),F=a=>f[a]===a?a:f[a]=F(f[a]);RS.forEach((r,i)=>{const p=r[2];for(let q=1;q<p.length;q++){const a=p[q-1],b=p[q],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/8));for(let t=0;t<=n;t++){const x=lerp(a[0],b[0],t/n),z=lerp(a[1],b[1],t/n);for(let g=-1;g<2;g++)for(let h=-1;h<2;h++)for(const s of M.get(hk(x+g*HC,z+h*HC))||[])if(F(s[2])!==F(i)&&Math.hypot(s[0]-x,s[1]-z)<hw(r)+hw(RS[s[2]]))f[F(i)]=F(s[2])}}});
  const len=r=>r[2].reduce((a,q,i)=>i?a+Math.hypot(q[0]-r[2][i-1][0],q[1]-r[2][i-1][1]):0,0),C=new Map();RS.forEach((r,i)=>{const k=F(i);C.set(k,(C.get(k)||0)+len(r))});const ana=[...C].sort((a,b)=>b[1]-a[1])[0][0],sil=new Set(),yp=new Set();
  RS.forEach((r,i)=>{const k=F(i);if(k===ana||yp.has(k)||r[0]===2)return;let bst=null;RS.forEach((q,j)=>{if(F(j)!==k)return;for(const e of[0,1]){const u=e?q[2].at(-1):q[2][0],v=yak(u[0],u[1],210,t=>F(t)!==k);if(v[1]&&(!bst||v[0]<bst[0])){const p=q[2],w=e?p.at(-2):p[1],l=Math.hypot(u[0]-w[0],u[1]-w[1])||1;bst=[v[0],v[1],{r:q,ri:j,e,u,d:[(u[0]-w[0])/l,(u[1]-w[1])/l]}]}}});yp.add(k);
   if(bst&&C.get(k)>110){const a=bst[2],B=[bst[1][0],bst[1][1]],g=[(B[0]-a.u[0])/bst[0],(B[1]-a.u[1])/bst[0]],c=egri(a.u,a.d.map((v,t)=>(v+g[t])/2),B,g);if(!c.some(q=>yasak(...q))){ek(a,[...c,B]);return}}
   if(C.get(k)<(tur===3?420:110))sil.add(k)});RS=RS.filter((r,i)=>!sil.has(F(i))||r[3]&&typeof r[3]==='string'||yasak(...r[2][0]))}
 OSM.roads=RS}
/* yapılaşmış merkez: arada çimen değil taş/beton zemin */
const inCEN=(x,z)=>x>-900&&x<250&&z>-430&&z<200&&!isGreen(x,z);
let RD=OSM.roads.map(([c,w,p,sc,gw])=>{const g=p.map(q=>[q[0],q[1]]);let len=0;const cum=[0];for(let i=1;i<g.length;i++)cum.push(len+=Math.hypot(g[i][0]-g[i-1][0],g[i][1]-g[i-1][1]));
 const N=Math.max(2,Math.round(len/7)),o=[];let k=0;for(let i=0;i<=N;i++){const s=i/N*len;while(k<g.length-2&&cum[k+1]<s)k++;const f=clamp((s-cum[k])/(cum[k+1]-cum[k]||1),0,1);o.push([lerp(g[k][0],g[k+1][0],f),lerp(g[k][1],g[k+1][1],f)])}
 for(let q=0;q<2;q++)for(let i=1;i<N;i++)o[i]=[(o[i-1][0]+2*o[i][0]+o[i+1][0])/4,(o[i-1][1]+2*o[i][1]+o[i+1][1])/4];
 return{n:typeof sc==='string'?sc:sc?'Spor Kompleksi Yolu':['Ara sokak','Cadde','Devlet yolu'][c],nm:sc,c,t:c===2&&w>=17?'main':c?'street':'lane',w:gw||c===2?gw||(w>=17?21:10):c?(w>=17?13:8.5):sc?4.8:5.6,p:o}});
for(const r of RD)if(r.p.some(q=>inSr(...q)))r.p=r.p.flatMap((q,i)=>i?[[(q[0]+r.p[i-1][0])/2,(q[1]+r.p[i-1][1])/2],q]:[q]);
for(const r of RD)if(r.nm===GPN){r.t='walk';r.tex='cobble';r.w=4}
for(const r of RD)if(r.c&&/^(Uzun Sokak|Kahramanmaraş Caddesi|Kunduracılar Caddesi)$/.test(r.nm)&&r.p[0][0]>-300||r.nm==='Hanife Hatun Camii Önü')r.t='walk';
const nearPt=(x,z,f)=>{let m=1e9,b=null;for(const r of RD){if(f&&!f(r))continue;for(let i=0;i<r.p.length;i++){const d=Math.hypot(r.p[i][0]-x,r.p[i][1]-z);if(d<m){m=d;b=[r,i]}}}return[...b,m]};
for(const[t,x,y,n]of NAMES){const q=T(t,x,y),[r,,d]=nearPt(...q);if(d<26&&!r.nm){r.n=n;r.nm=1;if(WALK.test(n)&&r.t!=='main'){r.t='walk';r.w=8}}}
// Uzun Sokak'ın Meydan ucu: başlangıç noktası
let START=T('A',478,425);{const m=L.meydan.p;let b=1e9;for(const r of RD)if(r.t==='walk'&&r.n[0]==='U')for(const q of r.p){const d=Math.hypot(q[0]-m[0],q[1]-m[1]);if(d<b){b=d;START=q}}const[r,i]=nearPt(...L.uzun.p,r=>r.n==='Uzun Sokak');L.uzun.p=r.p[i]}
RD=RD.filter(r=>r.p.filter(q=>inPod(q[0],q[1],-6)||inPitch(q[0],q[1],-8)).length<r.p.length*.3);
/* yürünebilir üst kotlar: platform ve rampalar */
const DK=[{x0:-190,x1:222,z0:-98,z1:102,a:DKY,b:DKY},...[108,-103].map(x=>({x0:x-7,x1:x+7,z0:-140,z1:-97.5,a:SY+.3,b:DKY}))];
/* iki tarihî köprü ve vadi üstündeki beton viyadük: yolu kes, araya köprü koy */
for(const[q,n,be]of[[T('C',1361,459),'Zağnos Köprüsü'],[T('A',108,428),'Tabakhane Köprüsü'],[T('C',1356,556),'Yavuz Selim Bulvarı',1]]){const[r,i]=nearPt(...q,r=>r.c>0&&r.p.length>8),k=be?8:6,a=clamp(i-k,0,r.p.length-1),b=clamp(i+k,0,r.p.length-1),A=r.p[a],B=r.p[b],pc=[];for(let j=0;j<=20;j++)pc.push([lerp(A[0],B[0],j/20),lerp(A[1],B[1],j/20)]);
 RD=RD.filter(o=>o!==r);if(a>1)RD.push({...r,p:r.p.slice(0,a+1)});if(r.p.length-b>2)RD.push({...r,p:r.p.slice(b)});RD.push({n,c:1,t:'bridge',w:be?13:9,be,p:pc})}
// Zağnos Vadisi Parkı: vadi tabanındaki taş döşeli yürüyüş yolu
const VP=TS('C',1368,432,1366,470,1366,510,1367,556,1363,600,1350,642,1334,680);
{const p=[];for(let i=1;i<VP.length;i++){const a=VP[i-1],b=VP[i],n=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/7);for(let k=0;k<n;k++)p.push([lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n)])}p.push(VP.at(-1));for(let q=0;q<4;q++)for(let i=1;i<p.length-1;i++)p[i]=[(p[i-1][0]+2*p[i][0]+p[i+1][0])/4,(p[i-1][1]+2*p[i][1]+p[i+1][1])/4];RD.push({n:'Zağnos Vadisi Parkı',c:1,t:'walk',tex:'park',w:12,p})}
/* Elle yerleştirilmiş yapılar (sur, liman ambarı, TOKİ bloğu, stat duvarı): üstünden geçen yolu yapının çevresinden dolaştır [x,z,yarı boy,yarı en,açı] */
const KUT=[[897,407,32,25,.33],[1235,189,26,23,-.52],[121,-35,27.5,7,.05],[-921,22,6.4,6.4,.05],[-937,21,15.5,9,.05],[-6780,889,52,8.5,-1.15],[-7101,888,1,47.7,-1.15],[-7198,844,1,45.7,-1.15],[-10713,-95,3.2,3.2,1.89],[-3731,422,14,14,-.1],[-106,655,27,.6,.4],[-569,-243,17,16,.12],[-1206,-14,51.5,32.5,1.5],[-1005,225,1.6,1.6,0],
 ...[...TOKI,...TKC].map(b=>[b.x,b.z,b.hw,b.hd+4.4,Math.atan2(b.s,b.c)]),...PITCH.map(p=>[...sW(p[0],p[1]),p[2]/2+.3,p[3]/2+.3,SR]),
 ...[RST,CO1,CO2].map(p=>{const X=p.poly.map(q=>q[0]),Z=p.poly.map(q=>q[1]),a=Math.min(...X),b=Math.max(...X),c=Math.min(...Z),d=Math.max(...Z);return[...p.W((a+b)/2,(c+d)/2),(b-a)/2-.6,(d-c)/2-.6,p.r]})];
for(const r of RD){if(r.t==='bridge')continue;const m=r.w/2+({main:2.1,street:2,lane:1.3,walk:.15})[r.t]+1;let d=null;
 for(const[bx,bz,hx,hz,a]of KUT){const R=Math.hypot(hx,hz)+m+8;if(!r.p.some(q=>Math.abs(q[0]-bx)<R&&Math.abs(q[1]-bz)<R))continue;
  if(!d){d=[r.p[0]];for(let i=1;i<r.p.length;i++){const A=r.p[i-1],B=r.p[i],n=Math.max(1,Math.round(Math.hypot(B[0]-A[0],B[1]-A[1])/1.5));for(let k=1;k<=n;k++)d.push([lerp(A[0],B[0],k/n),lerp(A[1],B[1],k/n)])}}
  const c=Math.cos(a),s=Math.sin(a),H=[hx+m,hz+m],L_=q=>[(q[0]-bx)*c+(q[1]-bz)*s,-(q[0]-bx)*s+(q[1]-bz)*c],W_=(u,v)=>[bx+u*c-v*s,bz+u*s+v*c],ic=q=>{const[u,v]=L_(q);return Math.abs(u)<H[0]&&Math.abs(v)<H[1]};
  while(d.length&&ic(d[0])){d.shift();r.kes=1}while(d.length&&ic(d.at(-1))){d.pop();r.kes=1}
  for(let i=0;i<d.length;i++){if(!ic(d[i]))continue;let j=i;while(j<d.length&&ic(d[j]))j++;const G0=i?L_(d[i-1]):null,G1=j<d.length?L_(d[j]):null,ters=k=>G0&&G1&&Math.abs(G0[k])>=H[k]-.01&&Math.abs(G1[k])>=H[k]-.01&&G0[k]*G1[k]<0;let en=null;for(const k of[0,1])for(const y of[-1,1]){let C=ters(k)?1e4:0;for(let q=i;q<j;q++)C=Math.max(C,Math.abs(y*H[k]-L_(d[q])[k]));if(!en||C<en[0])en=[C,k,y]}
   const[,k,y]=en,it=q=>{if(!ic(q))return q;const l=L_(q);l[k]=y*(H[k]+.02);return W_(...l)},e=Math.ceil(en[0]*.9)+6,a0=Math.max(1,i-e),a1=Math.min(d.length-1,j+e);for(let q=i;q<j;q++)d[q]=it(d[q]);
   for(let t=0;t<60;t++)for(let q=a0;q<a1;q++)d[q]=it([(d[q-1][0]+d[q+1][0])/2,(d[q-1][1]+d[q+1][1])/2]);i=j+1}}
 if(d){if(d.length<6){r.sil=1;continue}const cu=[0];for(let i=1;i<d.length;i++)cu.push(cu[i-1]+Math.hypot(d[i][0]-d[i-1][0],d[i][1]-d[i-1][1]));const T_=cu.at(-1),N=Math.max(2,Math.round(T_/(T_/(r.p.length-1)<4.5?3.5:7))),o=[];let k=0;for(let i=0;i<=N;i++){const s=i/N*T_;while(k<d.length-2&&cu[k+1]<s)k++;const f=clamp((s-cu[k])/(cu[k+1]-cu[k]||1),0,1);o.push([lerp(d[k][0],d[k+1][0],f),lerp(d[k][1],d[k+1][1],f)])}r.p=o}}
RD=RD.filter(r=>!r.sil);
for(const r of RD){const N=r.p.length-1;r.len=0;for(let i=1;i<=N;i++)r.len+=Math.hypot(r.p[i][0]-r.p[i-1][0],r.p[i][1]-r.p[i-1][1]);r.st=r.len/N;
 r.tan=r.p.map((q,i)=>{const a=r.p[Math.max(0,i-1)],b=r.p[Math.min(N,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l]})}
// taş döşeli yollar: Meydan çevresi ve Tabakhane'ye kadar eski çarşı
for(const r of RD)if(r.t==='lane'||r.t==='street'){const q=r.p[r.p.length>>1],m=L.meydan.p;if(Math.hypot(q[0]-m[0],q[1]-m[1])<150||(r.t==='lane'&&q[0]>-780&&q[0]<60&&q[1]>-330&&q[1]<90))r.tex='cobble'}
/* yol arama tablosu */
const RH=new Map(),RC=40,rk=(x,z)=>Math.floor(x/RC)*4096+Math.floor(z/RC);
RD.forEach((r,ri)=>r.p.forEach((q,i)=>{const k=rk(...q);(RH.get(k)||RH.set(k,[]).get(k)).push([q[0],q[1],ri,i])}));
function nearRoad(x,z,R=1,skip){let m=1e9,o=null;for(let a=-R;a<=R;a++)for(let b=-R;b<=R;b++)for(const s of RH.get(rk(x+a*RC,z+b*RC))||[]){if(skip&&skip(s))continue;const d=Math.hypot(s[0]-x,s[1]-z)-RD[s[2]].w/2;if(d<m){m=d;o=s}}return{d:m,o}}
const clearOf=(p,need)=>{let[x,z]=p,best=[x,z,-1e9];for(let q=0;q<=70;q+=5)for(let a=0;a<16;a++){const X=x+Math.cos(a*.3927)*q,Z=z+Math.sin(a*.3927)*q,d=Math.min(need,nearRoad(X,Z).d)-q*.06;if(d>best[2])best=[X,Z,d]}return[best[0],best[1]]};
for(const l of LM)if(l.a)l.p=clearOf(l.p,l.a);

/* okul bahçe sınırları: yola ve kaldırıma taşan köşeleri içeri al, kapıyı en yakın kenara yerleştir (0. kenar = kapı) */
for(const[P,kw]of[[IPO,6.5],[LSE,8],[KAL,6],[HSA,3]]){const Q=P.poly;let d=[];Q.forEach((a,i)=>{const e=Q[(i+1)%Q.length],n=Math.ceil(Math.hypot(e[0]-a[0],e[1]-a[1])/2.5);for(let k=0;k<n;k++)d.push([lerp(a[0],e[0],k/n),lerp(a[1],e[1],k/n)])});
 for(let t=0;t<30;t++)d=d.map(q=>{const[x,z]=P.W(...q),g=roadGap(x,z);if(g.ri<0)return q;const r=RD[g.ri],m=(r.t==='lane'?1.3:2)+.45;if(g.d>=m)return q;const A=r.p[g.i],B=r.p[g.i+1],l=Math.hypot(B[0]-A[0],B[1]-A[1])||1;let nx=-(B[1]-A[1])/l,nz=(B[0]-A[0])/l;if((P.o[0]-g.x)*nx+(P.o[1]-g.z)*nz<0){nx=-nx;nz=-nz}return P.L(x+nx*(m-g.d+.02),z+nz*(m-g.d+.02))});
 const dp=(a,b)=>{let m=0,k=-1;for(let i=a+1;i<b;i++){const e=segDist(...d[i],d[a],d[b]);if(e>m){m=e;k=i}}return m>.3?[...dp(a,k),...dp(k,b)]:[d[a]]};d=d.filter(q=>{const g=roadGap(...P.W(...q));return g.ri<0||g.d>(RD[g.ri].t==='lane'?1.3:2)+.2});d.push(d[0]);const h=d.length>>1,s=[...dp(0,h),...dp(h,d.length-1)];
 let b=1e9,e=0;s.forEach((a,i)=>{const c=s[(i+1)%s.length];if(Math.hypot(c[0]-a[0],c[1]-a[1])<kw+.6)return;const q=segDist(...P.g,a,c);if(q<b){b=q;e=i}});const a=s[e],c=s[(e+1)%s.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]),t=clamp(((P.g[0]-a[0])*(c[0]-a[0])+(P.g[1]-a[1])*(c[1]-a[1]))/l,kw/2+.2,l-kw/2-.2),q=u=>[lerp(a[0],c[0],u/l),lerp(a[1],c[1],u/l)];
 Q.length=0;Q.push(q(t-kw/2),q(t+kw/2));for(let i=1;i<=s.length;i++)Q.push(s[(e+i)%s.length]);P.km=q(t);P.g=P.km}

/* ---- yükseklik ---- */
{const q=new Uint16Array(bin(SERH.h).buffer);for(let j=0;j<SERH.nz;j++)for(let i=0;i<SERH.nx;i++){const k=(j+SERH.j0)*NX+i;if(SD[k]>0)HB[k]=q[j*SERH.nx+i]}}
{for(let k=0;k<H.length;k++){const x=GX+(k%NX)*G,z=GZ+(k/NX|0)*G,d=SD[k];let h;if(d<=0)h=Math.max(-14,1.4+d*.17);else{h=Math.max(HB[k]/4,2.2);h-=15*ravine(x,z);const g=degDist(x,z);if(g<120)h=lerp(Math.min(h,Math.max(1.2,(z+330)*.012)),h,sm(22,120,g));const a=segDist(x,z,RW[0],RW[1]);if(a<230)h=lerp(26,h,sm(90,230,a))}H[k]=h}
 for(let t=0;t<2;t++){const A=H.slice();for(let j=1;j<NZ-1;j++)for(let i=1;i<NX-1;i++){const k=j*NX+i;if(SD[k]<15)continue;H[k]=(4*A[k]+2*(A[k-1]+A[k+1]+A[k-NX]+A[k+NX])+A[k-NX-1]+A[k-NX+1]+A[k+NX-1]+A[k+NX+1])/16}}}
/* Kanuni İlköğretim (bugün Kanuni Ortaokulu): OSM taban izine göre yerel çerçeve; +x doğu, +z bahçe (güney) */
const OKR=-.232,OKC=[-846.5,-190.7],okL=(X,Z)=>{const x=X-OKC[0],z=Z-OKC[1],c=Math.cos(OKR),s=Math.sin(OKR);return[x*c+z*s,-x*s+z*c]},okW=(x,z)=>{const c=Math.cos(OKR),s=Math.sin(OKR);return[OKC[0]+x*c-z*s,OKC[1]+x*s+z*c]},
 inOk=(X,Z,m=0)=>{const[x,z]=okL(X,Z);return[[-27,24,-8.5,8],[-36,-20,6.5,16.5],[-20,24,7,24]].some(b=>x>b[0]-m&&x<b[1]+m&&z>b[2]-m&&z<b[3]+m)};
/* Tevfik Serdar Anadolu Lisesi: OSM bina izi ve okul sınırı; yerel +x kuzeydoğu, +z giriş (güneydoğu) */
const TSR=-.567,TSC=[-1717.9,325.9],tsL=(X,Z)=>{const x=X-TSC[0],z=Z-TSC[1],c=Math.cos(TSR),s=Math.sin(TSR);return[x*c+z*s,-x*s+z*c]},tsW=(x,z)=>{const c=Math.cos(TSR),s=Math.sin(TSR);return[TSC[0]+x*c-z*s,TSC[1]+x*s+z*c]},
 TSP=[[-48,-40],[-27,-42],[-15,-49],[14,-51],[30,-46],[23,-31],[43,-21],[69,-2],[35,28],[40,38],[13,38.5],[-7,34.5],[-26,27.5],[-42,22],[-48,10]],tsD=(X,Z)=>Math.abs(X-TSC[0])>130||Math.abs(Z-TSC[1])>130?-99:polyD(TSP,...tsL(X,Z)),inTs=(X,Z,m=0)=>tsD(X,Z)>-m,TSY=59.5;
/* yol çevresinde ince ızgara (8,33 m): FT = ince hücreler, FH = düğüm yükseklikleri */
const FN=3,FX=(NX-1)*FN+1,FZN=(NZ-1)*FN+1,FT=new Uint8Array(NX*NZ);let FH=null;
function hAt(x,z){if(SOK&&x<SX0+1250&&inSr(x,z))return izg(SF,x,z);const u=clamp((x-GX)/G,0,NX-1.001),v=clamp((z-GZ)/G,0,NZ-1.001),i=u|0,j=v|0;if(FH&&FT[j*NX+i]){const U=u*FN,V=v*FN,I=U|0,J=V|0,f=U-I,g=V-J,k=J*FX+I,a=FH[k],b=FH[k+1],c=FH[k+FX],e=FH[k+FX+1];return f+g<1?a+f*(b-a)+g*(c-a):e+(1-f)*(c-e)+(1-g)*(b-e)}const f=u-i,g=v-j,k=j*NX+i,a=H[k],b=H[k+1],c=H[k+NX],e=H[k+NX+1];
 return f+g<1?a+f*(b-a)+g*(c-a):e+(1-f)*(c-e)+(1-g)*(b-e)}
const flat=()=>{for(const l of LM)if(l.r){const r=l.r+8,h=l.h??=hAt(...l.p);for(let j=Math.floor((l.p[1]-r*2-GZ)/G);j<=(l.p[1]+r*2-GZ)/G;j++)for(let i=Math.floor((l.p[0]-r*2-GX)/G);i<=(l.p[0]+r*2-GX)/G;i++){const x=GX+i*G,z=GZ+j*G,k=j*NX+i,q=Math.hypot(x-l.p[0],z-l.p[1]);if(SD[k]>0)H[k]=lerp(h,H[k],sm(r*.8,r*1.7,q))}}
 for(let k=0;k<H.length;k++)if(SD[k]>8){const[x,z]=sL(GX+(k%NX)*G,GZ+(k/NX|0)*G),e=Math.max(-205-x,x-235,-160-z,z-840);if(e<45)H[k]=lerp(SY,H[k],Math.max(sm(0,45,e),1-sm(8,30,SD[k])))}
 for(let k=0;k<H.length;k++){const x=GX+(k%NX)*G,z=GZ+(k/NX|0)*G;if(!near0(x,z,230,2000,-560,620))continue;const g=polyD(GZP,x,z);if(g>9)H[k]=GZY-.15;
  if(lineDist(x,z,MEND)<30){if(SD[k]>0)H[k]=3.2;continue}const d=polyD(PORT,x,z);if(d>-60&&SD[k]<13&&x>430&&z>-320)H[k]=-4;else if(d>0)H[k]=PQY-.45}};flat();
const SWW_={main:2.1,street:2,lane:1.3,walk:.15,bridge:1};
/* yol altını düzelt: her yolun boykesiti yumuşatılıp ızgaraya işlenir */
{const S=new Float32Array(NX*NZ),W=new Float32Array(NX*NZ);
 for(const r of RD){if(r.t==='bridge')continue;let y=r.p.map(q=>hAt(q[0],q[1]));
  for(let k=0;k<(r.c?14:6);k++)y=y.map((v,i)=>(y[Math.max(0,i-1)]+v+y[Math.min(y.length-1,i+1)])/3);
  r.p.forEach((q,s)=>{const R=r.w/2+(r.c?22:17),i0=Math.ceil((q[0]-R-GX)/G),i1=Math.floor((q[0]+R-GX)/G),j0=Math.ceil((q[1]-R-GZ)/G),j1=Math.floor((q[1]+R-GZ)/G);
   for(let j=Math.max(0,j0);j<=Math.min(NZ-1,j1);j++)for(let i=Math.max(0,i0);i<=Math.min(NX-1,i1);i++){const d=Math.hypot(GX+i*G-q[0],GZ+j*G-q[1]);if(d<R){const w=((1-d/R)**2+.001)*(r.c?3:1);S[j*NX+i]+=w*Math.max(2.6,y[s]);W[j*NX+i]+=w}}})}
 for(let k=0;k<H.length;k++)if(W[k])H[k]=S[k]/W[k]}
flat();
for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const d=tsD(GX+i*G,GZ+j*G),k=j*NX+i;if(d>-13)H[k]=TSY-.1;else if(d>-38)H[k]=Math.min(H[k],TSY-.1)}
for(const p of PLT){p.y=hAt(...p.W(...p.g))+.25+(p.yk||0);if(p.yk)continue;for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const d=p.d(GX+i*G,GZ+j*G),k=j*NX+i;if(d>-9)H[k]=p.y-.1;else if(d>-(p.dar??37))H[k]=Math.min(H[k],p.y-.1)}}
{const h=hAt(...okW(-30,11));for(let j=0;j<NZ;j++){const z=GZ+j*G;if(Math.abs(z-OKC[1])>90)continue;for(let i=0;i<NX;i++){const x=GX+i*G;if(Math.abs(x-OKC[0])>100)continue;const[a,b]=okL(x,z),d=Math.hypot(Math.max(0,Math.abs(a+6)-30),Math.max(0,Math.abs(b-8)-17)),k=j*NX+i;H[k]=lerp(h,H[k],sm(20,48,d))}}}
// köprü başlarında yolu köprü kotuna oturt
for(const r of RD)if(r.t==='bridge'){const a=r.p[0],b=r.p[r.p.length-1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),c=[(b[0]-a[0])/l,(b[1]-a[1])/l];
 for(const[e,k]of[[a,-1],[b,1]]){const at=d=>[e[0]+c[0]*k*d,e[1]+c[1]*k*d],Y=Math.max(...[10,25,40,55].map(d=>hAt(...at(d)))),m=at(22);
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const x=GX+i*G,z=GZ+j*G;if(Math.abs(x-m[0])>75||Math.abs(z-m[1])>75)continue;const w=1-sm(38,72,Math.hypot(x-m[0],z-m[1]));H[j*NX+i]=lerp(H[j*NX+i],Y,w)}}}
const BR=RD.filter(r=>r.t==='bridge').map(r=>{const a=r.p[0],b=r.p[r.p.length-1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
 return r.br={r,a,b,L:L+6,w:r.w+2,x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,ya:hAt(...a)+.35,yb:hAt(...b)+.35,c:(b[0]-a[0])/L,s:(b[1]-a[1])/L}});
// köprü altındaki vadiyi aç
for(const b of BR)for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const dx=GX+i*G-b.x,dz=GZ+j*G-b.z,u=Math.abs(dx*b.c+dz*b.s),v=Math.abs(-dx*b.s+dz*b.c);if(u<b.L/2&&v<75){const k=j*NX+i,t=(1-sm(b.L*.22,b.L*.5,u))*(1-sm(40,75,v));H[k]=lerp(H[k],Math.min(H[k],Math.min(b.ya,b.yb)-11),t)}}
for(const b of BR)for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const dx=GX+i*G-b.x,dz=GZ+j*G-b.z,u=dx*b.c+dz*b.s,v=-dx*b.s+dz*b.c;if(Math.abs(u)<b.L/2+4&&Math.abs(v)<b.w/2+G){const k=j*NX+i;H[k]=Math.min(H[k],lerp(b.ya,b.yb,clamp(u/b.L+.5,0,1))-.45)}}
{ // Sera ince arazisi
 const cr=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))),Hh=(i,j)=>H[clamp(j,0,NZ-1)*NX+clamp(i,0,NX-1)];
 const kub=(x,z)=>{const u=(x-GX)/G,v=(z-GZ)/G,i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,r=[];for(let q=-1;q<3;q++)r.push(cr(Hh(i-1,j+q),Hh(i,j+q),Hh(i+1,j+q),Hh(i+2,j+q),f));return cr(...r,g)};
 const SK=gp(GZ1,628,345,660,300,690,270,720,240,750,222,790,205),kn=(i,j)=>Math.min(i,j,SNX-1-i,SNZ-1-j)*SG;
 const DR=[GD1,GD2].map((p,n)=>{const o=[];for(let i=1;i<p.length;i++){const l=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]),m=Math.max(1,Math.round(l/8));for(let k=0;k<m;k++)o.push([lerp(p[i-1][0],p[i][0],k/m),lerp(p[i-1][1],p[i][1],k/m)])}let y=LY-.05;return o.map((q,i)=>{const b=hAt(...q)-1.6;y=n?Math.min(y,Math.max(b,y-1.1)):Math.max(y,Math.min(b,y+.12));return[q[0],q[1],y]})});
 L_DERE.push(...DR);
 for(let j=0;j<SNZ;j++)for(let i=0;i<SNX;i++){const x=SX0+i*SG,z=SZ0+j*SG,k=j*SNX+i,e0=kn(i,j);let h=hAt(x,z);if(e0>0)h=lerp(h,kub(x,z),sm(0,30,e0));
  // heyelan aynası: yamaçtaki dik kaya
  {let m=1e9,s=0,f=0;for(let q=1;q<SK.length;q++){const a=SK[q-1],b=SK[q],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1),d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);if(d<m){m=d;s=Math.sign(dx*(z-a[1])-dz*(x-a[0]));f=(q-1+t)/(SK.length-1)}}if(m<90){const v=-s*m+noise(x*.05,z*.05)*9-4;h+=(sm(-9,9,v)-.5)*30*Math.exp(-m*m/2304)*sm(0,.18,f)*(1-sm(.82,1,f))*sm(0,40,e0)}}
  const d=polyD(GOL,x,z),e=-d;SGD[k]=d;
  if(d>0)h=LY+.1-Math.min(d*.3,6+noise(x*.03,z*.03)*3);else if(e<85){const b=LY+.12+e*.1;h=lerp(lerp(b,Math.max(h,b),sm(5,30,e)),h,sm(34,82,e))}
  if(e0>30){const f=polyD(GFP,x,z);if(f>-16)h=lerp(h,LY+1.5+Math.max(0,z-2590)*.0065,sm(-16,1,f)*sm(1,9,e));
   for(const[p,r,y]of GPD){const q=Math.hypot(x-p[0],z-p[1]);if(q<r*1.7)h=lerp(LY+y,h,Math.max(sm(r,r*1.65,q),1-sm(.5,7,e)))}
   for(const D of DR){let m=1e9,y=0;for(const q of D){const t=Math.abs(q[0]-x)+Math.abs(q[1]-z);if(t<30){const t2=Math.hypot(q[0]-x,q[1]-z);if(t2<m){m=t2;y=q[2]}}}if(m<13&&d<2)h=lerp(Math.min(h,y-.55),h,sm(3.8,12.5,m))}}
  for(const[p,r,y]of GAD){const q=Math.hypot(x-p[0],z-p[1])/r;if(q<1.6)h=Math.max(h,LY+y-1.9*q*q)}
  SF[k]=h}
 // yollar: yumuşatılmış boykesit
 const S=new Float32Array(SNX*SNZ),W=new Float32Array(SNX*SNZ),M=new Float32Array(SNX*SNZ),hs=(x,z)=>inSr(x,z)?izg(SF,x,z):hAt(x,z);
 let YC=[];for(const r of [...RD].sort((a,b)=>(b.n===GCN)-(a.n===GCN))){if(r.t==='bridge'||!r.p.some(q=>inSr(q[0],q[1])))continue;r.len0=Math.hypot(r.p[1][0]-r.p[0][0],r.p[1][1]-r.p[0][1]);const mn=r.n===GCN?LY+3.6:LY+.75,yr=r.nm===GPN;let y=r.p.map(q=>hs(...q));for(let k=0;k<(yr?36:48);k++)y=y.map((v,i)=>i&&i<y.length-1?(y[i-1]+v+y[i+1])/3:v);
  y=y.map((v,i)=>inSr(...r.p[i])?Math.max(v,golD(...r.p[i])>-70?mn:-99):v);for(let k=0;k<12;k++)y=y.map((v,i)=>i&&i<y.length-1?(y[i-1]+v+y[i+1])/3:v);
  if(r.n===GCN)YC.push(...r.p.map((q,i)=>[q[0],q[1],y[i]]));else for(const e of[0,y.length-1]){const c=YC.reduce((m,q)=>{const d=Math.hypot(q[0]-r.p[e][0],q[1]-r.p[e][1]);return d<m[0]?[d,q[2]]:m},[9,0]);if(c[1])y=y.map((v,i)=>{const d=Math.abs(i-e)*r.len0;return d<90?Math.max(v,c[1]-.09*d):v})}
  const a=r.w/2+(yr?4.3:5.2),b=a+(yr?6:r.n===GCN?6:10);for(let s=1;s<r.p.length;s++){const A=r.p[s-1],B=r.p[s],dx=B[0]-A[0],dz=B[1]-A[1],l2=dx*dx+dz*dz;
   for(let j=Math.max(0,Math.ceil((Math.min(A[1],B[1])-b-SZ0)/SG));j<=Math.min(SNZ-1,(Math.max(A[1],B[1])+b-SZ0)/SG);j++)for(let i=Math.max(0,Math.ceil((Math.min(A[0],B[0])-b-SX0)/SG));i<=Math.min(SNX-1,(Math.max(A[0],B[0])+b-SX0)/SG);i++){const x=SX0+i*SG,z=SZ0+j*SG,t=clamp(((x-A[0])*dx+(z-A[1])*dz)/l2,0,1),d=Math.hypot(x-A[0]-dx*t,z-A[1]-dz*t);if(d>b)continue;const k=j*SNX+i,m=1-sm(a,b,d),w=m*m*(r.c?3:1)/(1+d*.15)+1e-6;S[k]+=w*lerp(y[s-1],y[s],t);W[k]+=w;M[k]=Math.max(M[k],m)}}}
 for(let j=0;j<SNZ;j++)for(let i=0;i<SNX;i++){const k=j*SNX+i;if(M[k]>0&&SGD[k]<1){const e0=kn(i,j);SF[k]=lerp(SF[k],S[k]/W[k],M[k]*sm(0,12,e0))}}
 SOK=1}
/* ---- yol yüzeyi: boyuna yumuşak, enine düz; kavşaklarda ortak kot; ince ızgaraya işlenir ---- */
{const A=new Float32Array(FX*FZN),S=new Float32Array(FX*FZN),W=new Float32Array(FX*FZN),M=new Float32Array(FX*FZN),fg=G/FN,sabit=(x,z)=>x<SX0+1290&&x>SX0-40&&z>SZ0-40&&z<SZ0+1315||BR.some(b=>{const dx=x-b.x,dz=z-b.z;return Math.abs(dx*b.c+dz*b.s)<b.L/2+16&&Math.abs(-dx*b.s+dz*b.c)<b.w/2+34})||inPort(x,z,12)||inGz(x,z,12)||lineDist(x,z,MEND)<34||inPod(x,z,30)||Math.abs(x-OKC[0])<62&&Math.abs(z-OKC[1])<50&&inOk(x,z,6)||inTs(x,z,3)||PLT.some(p=>Math.abs(x-p.o[0])<260&&Math.abs(z-p.o[1])<260&&p.d(x,z)>-3)||LM.some(l=>l.r&&Math.abs(x-l.p[0])<l.r+4&&Math.abs(z-l.p[1])<l.r+4)||segDist(x,z,RW[0],RW[1])<85;
 const sira=RD.map((r,i)=>i).filter(i=>RD[i].t!=='bridge').sort((a,b)=>RD[b].w-RD[a].w||RD[b].len-RD[a].len),Y=new Map();
 for(const ri of sira){const r=RD[ri],n=r.p.length,h=r.p.map(q=>hAt(...q));let y=h.slice();for(let k=0;k<(r.t==='main'?70:44);k++)y=y.map((v,i)=>i&&i<n-1?(y[i-1]+v+y[i+1])/3:v);
  // eğim sınırı: %17
  for(let k=0;k<30;k++){let u=0;for(let i=1;i<n;i++){const m=.17*r.st,d=y[i]-y[i-1];if(Math.abs(d)>m){const e=(Math.abs(d)-m)/2*Math.sign(d);y[i]-=e;y[i-1]+=e;u=1}}if(!u)break}
  const K=[];r.p.forEach((q,i)=>{if(sabit(...q)){K.push([i,h[i]]);return}let m=1e9,v=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const s of RH.get(rk(q[0]+a*RC,q[1]+b*RC))||[]){const o=Y.get(s[2]);if(!o)continue;const d=Math.hypot(s[0]-q[0],s[1]-q[1])-RD[s[2]].w/2;if(d<m){m=d;const R=RD[s[2]],t=R.tan[s[3]],e=((q[0]-s[0])*t[0]+(q[1]-s[1])*t[1])/R.st,z=clamp(s[3]+e,0,o.length-1),c=Math.min(z|0,o.length-2);v=lerp(o[c],o[c+1],z-c)}}if(m<1.5)K.push([i,v])});
  if(K.length){const D_=K.map(([i,v])=>[i,v-y[i]]),dk=Math.max(3,95/r.st);let j=0;y=y.map((v,i)=>{while(j<D_.length-1&&D_[j+1][0]<=i)j++;const a=D_[j];if(i<=D_[0][0])return v+D_[0][1]*(1-sm(0,dk,D_[0][0]-i));if(j===D_.length-1)return v+a[1]*(1-sm(0,dk,i-a[0]));const b=D_[j+1],w=b[0]-a[0];if(w<2*dk)return v+lerp(a[1],b[1],sm(0,1,(i-a[0])/w));return v+a[1]*(1-sm(0,dk,i-a[0]))+b[1]*(1-sm(0,dk,b[0]-i))})}
  Y.set(ri,y);r.y=y;
  const a=r.w/2+SWW_[r.t]+6.4,b=a+13;for(let s=1;s<n;s++){const P0=r.p[s-1],Q=r.p[s],dx=Q[0]-P0[0],dz=Q[1]-P0[1],l2=dx*dx+dz*dz||1;for(let J=Math.max(0,Math.ceil((Math.min(P0[1],Q[1])-b-GZ)/fg));J<=Math.min(FZN-1,(Math.max(P0[1],Q[1])+b-GZ)/fg);J++)for(let I=Math.max(0,Math.ceil((Math.min(P0[0],Q[0])-b-GX)/fg));I<=Math.min(FX-1,(Math.max(P0[0],Q[0])+b-GX)/fg);I++){const x=GX+I*fg,z=GZ+J*fg,t=clamp(((x-P0[0])*dx+(z-P0[1])*dz)/l2,0,1),d=Math.hypot(x-P0[0]-dx*t,z-P0[1]-dz*t);if(d>b)continue;const k=J*FX+I,e=Math.max(0,d-r.w/2),m=1-sm(a,b,d),w=(m*m+1e-5)/(1+e*e*.35)*(r.w>12?2.5:1);S[k]+=w*lerp(y[s-1],y[s],t);W[k]+=w;if(m>M[k])M[k]=m}}}
 // ince düğümler: önce düz ara değer, sonra yol kotu
 for(let j=0;j<NZ-1;j++)for(let i=0;i<NX-1;i++){let u=0;for(let q=0;q<=FN;q++)for(let p=0;p<=FN;p++)if(M[(j*FN+q)*FX+i*FN+p]>.01)u=1;const x=GX+(i+.5)*G,z=GZ+(j+.5)*G;if(u&&!(x<SX0+1290&&x>SX0-40&&z>SZ0-40&&z<SZ0+1315))FT[j*NX+i]=1}
 for(let j=0;j<NZ-1;j++)for(let i=0;i<NX-1;i++)if(FT[j*NX+i])for(let q=0;q<=FN;q++)for(let p=0;p<=FN;p++){const J=j*FN+q,I=i*FN+p,k=J*FX+I;if(A[k])continue;const x=GX+I*fg,z=GZ+J*fg,h=hAt(x,z);let v=h;if(M[k]>0&&!sabit(x,z))v=lerp(h,S[k]/W[k],M[k]);A[k]=v||1e-4}
 for(let j=0;j<NZ-1;j++)for(let i=0;i<NX-1;i++)if(FT[j*NX+i])for(const[a,b]of[[0,0],[1,0],[0,1],[1,1]])H[(j+b)*NX+i+a]=A[(j+b)*FN*FX+(i+a)*FN];
 // kaba hücreye komşu kenarlar doğrusal: çatlak kalmasın
 for(let j=0;j<NZ-1;j++)for(let i=0;i<NX-1;i++){if(!FT[j*NX+i])continue;const o=(j*FN)*FX+i*FN,nb=(a,b)=>i+a>=0&&j+b>=0&&i+a<NX-1&&j+b<NZ-1&&FT[(j+b)*NX+i+a],L_=(s,d)=>{for(let q=1;q<FN;q++)A[s+q*d]=lerp(A[s],A[s+FN*d],q/FN)};if(!nb(0,-1))L_(o,1);if(!nb(0,1))L_(o+FN*FX,1);if(!nb(-1,0))L_(o,FX);if(!nb(1,0))L_(o+FN,FX)}
 FH=A}
/* Erdoğdu üst geçidi: döşeme, iki merdiven ve Lise Sokak rampası (üstüne bisikletle çıkılır) */
const UGX=-1659.3,UGZ=[692.6,754],UG=(()=>{const x=UGX,Y=Math.max(...[700,705.5,711,716,720.5,725].map(z=>hAt(x,z)))+6,o=[{a:[x,UGZ[0]],b:[x,UGZ[1]],ya:Y,yb:Y,w:3.8}];
 for(const z of[693.7,728.2]){const X=x+1.9,yb=hAt(X+1,z+2.2)+.3,m=(Y+yb)/2;o.push({a:[X,z],b:[X+6.2,z],ya:Y,yb:m,w:2,m:1},{a:[X+6.2,z+1.1],b:[X+8.1,z+1.1],ya:m,yb:m,w:4.2,s:1},{a:[X+6.2,z+2.2],b:[X,z+2.2],ya:m,yb,w:2,m:1})}
 o.push({a:[x-1.9,752.2],b:[-1673,753.1],ya:Y,yb:hAt(-1673,753.1)+.32,w:3,r:1});return o})(),
 ugY=(x,z,y)=>{let e=null;for(const s of UG){const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],l=Math.hypot(dx,dz),t=((x-s.a[0])*dx+(z-s.a[1])*dz)/l;if(t<-.05||t>l+.05||Math.abs((x-s.a[0])*dz-(z-s.a[1])*dx)/l>s.w/2)continue;const h=lerp(s.ya,s.yb,clamp(t/l,0,1));if(y>h-1.9&&(e===null||h>e))e=h}return e};
function ground(x,z,y=1e9){if(y<1e8&&x>-1690&&x<-1640&&z>685&&z<765){const e=ugY(x,z,y);if(e!==null)return e}if(SOK&&x<SX0+1250&&inSr(x,z)){if(golD(x,z)>-9&&inIsk(x,z))return LY+.82;return hAt(x,z)+(inYp(x,z)?.09:0)}if(Math.abs(x-OKC[0])<60&&inOk(x,z))return hAt(x,z)+.09;if(inTs(x,z))return TSY;if(z<-502&&kalD(x,z)){const e=hnY(x,z);if(e!==null)return e}if(x<-9950||inKv(x,z)||kalD(x,z))for(const p of PLT)if(p.d(x,z)>0)return p.y;if(near0(x,z,230,1500,-520,600)){if(y>GZY-1.9&&inGz(x,z,-.5))return GZY+.1;if(inPort(x,z))return Math.max(PQY+.15,hAt(x,z)+.3)}if(Math.abs(x-L.stat.p[0])<260&&Math.abs(z-L.stat.p[1])<260){const[u,v]=sL(x,z);for(const d of DK)if(u>d.x0&&u<d.x1&&v>d.z0&&v<d.z1){const e=lerp(d.a,d.b,(v-d.z0)/(d.z1-d.z0));if(y>e-1.9)return e}}for(const b of BR){const dx=x-b.x,dz=z-b.z,u=dx*b.c+dz*b.s,v=-dx*b.s+dz*b.c;if(Math.abs(u)<b.L/2&&Math.abs(v)<b.w/2){const e=lerp(b.ya,b.yb,clamp(u/b.L+.5,0,1));if(y>e-4)return e}}return hAt(x,z)+.3}
/* ---- çarpışma kutuları ---- */
const BX=new Map(),BC=40;
function block(x,z,hx,hz,c,s,top,bot=-1e9){const o={x,z,hx,hz,c,s,top,bot},R=Math.hypot(hx,hz);for(let i=Math.floor((x-R)/BC);i<=Math.floor((x+R)/BC);i++)for(let j=Math.floor((z-R)/BC);j<=Math.floor((z+R)/BC);j++){const k=i*4096+j;(BX.get(k)||BX.set(k,[]).get(k)).push(o)}}
function hit(x,z,r,y=0){for(const o of BX.get(Math.floor(x/BC)*4096+Math.floor(z/BC))||[]){if(y>o.top||y<o.bot)continue;const dx=x-o.x,dz=z-o.z,u=dx*o.c+dz*o.s,v=-dx*o.s+dz*o.c,pu=o.hx+r-Math.abs(u),pv=o.hz+r-Math.abs(v);if(pu>0&&pv>0){if(pu<pv){const k=pu*Math.sign(u);return[k*o.c,k*o.s]}const k=pv*Math.sign(v);return[-k*o.s,k*o.c]}}return null}

/* ---- dokular ---- */
const cvs=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t};
const lit=[];for(let i=0;i<64;i++)lit.push(rng()<.42);
// yatay bant pencereli iş hanı cephesi
const office=night=>cvs(512,512,(g,w)=>{g.fillStyle=night?'#000':'#fff';g.fillRect(0,0,w,w);for(let r=0;r<4;r++)for(let c=0;c<8;c++){const x=c*64,y=r*128;if(night){if(h2(r*3+1,c*5+2)<.45){g.fillStyle=['#ffdf9e','#eef3ff','#ffc871'][(r+c)%3];g.fillRect(x+4,y+34,56,58)}continue}
  const q=g.createLinearGradient(0,y+30,0,y+94);q.addColorStop(0,'#7f98a8');q.addColorStop(1,'#2e3d49');g.fillStyle=q;g.fillRect(x,y+32,64,62);g.fillStyle='rgba(235,232,224,.95)';g.fillRect(x,y+32,4,62);g.fillRect(x+30,y+32,3,62);if((r*5+c*3)%7===0){g.fillStyle='#dcdcd6';g.fillRect(x+14,y+98,28,18);g.fillStyle='#8f9599';g.fillRect(x+18,y+101,14,12)}g.fillStyle='rgba(0,0,0,.14)';g.fillRect(x,y+94,64,4);g.fillRect(x,y+28,64,4)}});
const SH=['EKMEK FIRINI','PİDE SALONU','KUYUMCU','ÇAY OCAĞI','BALIKÇI','ECZANE','BERBER','KURUYEMİŞ','KİTABEVİ','AKÇAABAT KÖFTE','PEYNİRCİ','TERZİ','LAHANA SARMA','MANAV','HAMSİ PİLAV','AYAKKABI'];
const shops=night=>cvs(1024,1024,(g)=>SH.forEach((n,i)=>{const x=i%4*256,y=(i>>2)*256,c=['#7a1632','#1f5f8f','#2d6b46','#a8741c','#2c2c34','#8c3a1e'][i%6];
 g.fillStyle=night?'#000':'#cfc8bb';g.fillRect(x,y,256,256);g.fillStyle=c;g.fillRect(x+6,y+10,244,62);
 g.fillStyle='#fff';g.font='700 '+(n.length>11?27:34)+'px Archivo,Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(n,x+128,y+42);
 g.fillStyle=night?'#ffdc96':'#33424c';g.fillRect(x+14,y+84,140,140);g.fillRect(x+172,y+84,68,172);
 if(!night){for(let k=0;k<7;k++)for(let r=0;r<3;r++){g.fillStyle=['#e2a13a','#c94a3a','#7fa650','#e9dfc4','#8a5a34'][(k*2+r+i)%5];g.fillRect(x+20+k*19,y+116+r*36,14,18)}g.fillStyle='rgba(255,255,255,.14)';g.fillRect(x+14,y+84,60,140);g.fillStyle='#8a8478';g.fillRect(x,y+224,160,32)}
 if(i%2)for(let k=0;k<8;k++){g.fillStyle=night?'#221':k%2?'#fff':c;g.fillRect(x+6+k*31,y+72,30,22)}}));
// gerçekçi asfalt: agrega dokusu, lastik izi, çatlak, yama, rögar, aşınmış çizgi (boyu 24 m)
const asphalt=t=>{const M=t==='main',tx=cvs(M?1024:512,1024,(g,w,h)=>{const mw=M?21:t==='street'?9:5,px=w/mw,im=g.createImageData(w,h),D=im.data,B=t==='lane'?124:112;let sd=t.length*7919+13;const R=()=>(sd=(sd*1103515245+12345)&2147483647)/2147483647;
  const gx=17,gy=33,N=new Float32Array(gx*gy);for(let i=0;i<N.length;i++)N[i]=R();for(let i=0;i<gx;i++)N[(gy-1)*gx+i]=N[i];
  for(let y=0;y<h;y++){const fy=y/h*(gy-1),y0=fy|0,ty=fy-y0;for(let x=0;x<w;x++){const fx=x/w*(gx-1.01),x0=fx|0,q=fx-x0,k=y0*gx+x0,n=lerp(lerp(N[k],N[k+1],q),lerp(N[k+gx],N[k+gx+1],q),ty),r=R(),v=B+(n-.5)*20+(r-.5)*17+(r>.97?20:r<.025?-20:0),p=(y*w+x)*4;D[p]=v+1;D[p+1]=v+1;D[p+2]=v+4;D[p+3]=255}}g.putImageData(im,0,0);
  const band=(x,wd,c)=>{const q=g.createLinearGradient((x-wd/2)*px,0,(x+wd/2)*px,0);q.addColorStop(0,c+',0)');q.addColorStop(.5,c+',.2)');q.addColorStop(1,c+',0)');g.fillStyle=q;g.fillRect((x-wd/2)*px,0,wd*px,h)};
  const lanes=M?[2.6,6,15,18.4]:t==='street'?[2.45,6.55]:[2.5];for(const l of lanes){for(const o of[-.78,.78])band(l+o,.75,'rgba(18,18,20');band(l,.7,'rgba(30,26,22')}
  // yamalar
  for(let i=0;i<(M?5:t==='street'?4:6);i++){const a=.4+R()*(mw-2.4),b=40+R()*(h-260),c=(.7+R()*1.5)*px,e=60+R()*150,dk=R()<.7;g.fillStyle=dk?'rgba(52,53,57,.36)':'rgba(150,150,147,.2)';g.fillRect(a*px,b,c,e);g.strokeStyle='rgba(28,28,31,.45)';g.lineWidth=1.5;g.strokeRect(a*px,b,c,e)}
  // çatlaklar ve zift dolgu
  for(let i=0;i<(M?16:14);i++){let x=R()*w,y=50+R()*(h-240),a=R()<.5?1.4+R()*.4:R()*6.28;g.strokeStyle=i%5?'rgba(30,30,33,.5)':'rgba(26,26,29,.6)';g.lineWidth=i%5?1.1:2;g.beginPath();g.moveTo(x,y);for(let k=0;k<9+R()*10;k++){a+=(R()-.5)*1.1;x+=Math.cos(a)*11;y+=Math.sin(a)*11;if(y<8||y>h-8)break;g.lineTo(x,y)}g.stroke()}
  for(let i=0;i<7;i++){const x=lanes[i%lanes.length]*px+(R()-.5)*30,y=60+R()*(h-120),r=8+R()*18,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(20,20,23,.3)');q.addColorStop(1,'rgba(12,12,14,0)');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)}
  // rögar kapağı ve yağmur ızgarası
  const mh=(x,y)=>{const r=.33*px,e=.33*h/24;g.fillStyle='#2d2e30';g.beginPath();g.ellipse(x,y,r*1.25,e*1.25,0,0,7);g.fill();g.fillStyle='#6b6862';g.beginPath();g.ellipse(x,y,r,e,0,0,7);g.fill();g.strokeStyle='#3a3a3b';g.lineWidth=1.6;for(let k=-2;k<3;k++){g.beginPath();g.moveTo(x-r*.7,y+k*e*.3);g.lineTo(x+r*.7,y+k*e*.3);g.stroke()}};
  mh(mw*(M?.31:.34)*px,330);if(t!=='street')mh(mw*.63*px,790);
  for(const x of[.12,mw-.62]){g.fillStyle='#1d1e20';g.fillRect(x*px,560,.5*px,30);g.fillStyle='#77756f';for(let k=0;k<6;k++)g.fillRect((x+.04+k*.08)*px,563,.035*px,24)}
  // kenarda toz ve su yolu
  for(const s of[0,1]){const q=g.createLinearGradient(s?w:0,0,s?w-.9*px:.9*px,0);q.addColorStop(0,'rgba(150,140,120,.5)');q.addColorStop(.35,'rgba(60,56,50,.35)');q.addColorStop(1,'rgba(90,84,74,0)');g.fillStyle=q;g.fillRect(s?w-.9*px:0,0,.9*px,h)}
  // çizgiler
  const ln=(x,wd,y,l)=>{g.fillStyle='rgba(228,226,216,.86)';g.fillRect((x-wd/2)*px,y,wd*px,l);for(let k=0;k<l*wd*1.6;k++){g.fillStyle='rgba(84,85,88,'+(.35+R()*.6)+')';g.fillRect((x-wd/2+R()*wd)*px,y+R()*l,1+R()*3.5,1+R()*4)}};
  if(t==='street'){for(let k=0;k<4;k++)ln(mw/2,.13,k*256+20,128)}
  if(M){g.fillStyle='#5f7a49';g.fillRect(9.5*px,0,2*px,h);for(let k=0;k<2600;k++){g.fillStyle=['#4d683b','#728f56','#86a061','#57502f'][k%4];g.fillRect((9.5+R()*2)*px,R()*h,2+R()*4,2+R()*4)}for(const x of[9.2,11.5]){g.fillStyle='#b9b4a8';g.fillRect(x*px,0,.3*px,h);g.fillStyle='#6b675f';for(let y=0;y<h;y+=42.67)g.fillRect(x*px,y,.3*px,2)}for(const x of[.55,8.85,12.15,20.45])ln(x,.14,0,h);for(const x of[4.3,16.7])for(let k=0;k<3;k++)ln(x,.14,k*341+30,170)}});tx.anisotropy=8;return tx};
// kaldırım: beton bordür (yüz + üst) ve kilitli parke; genişliği 2,42 m, boyu 4,8 m
const paving=()=>{const tx=cvs(512,1024,(g,w,h)=>{const m=w/2.42;let sd=77;const R=()=>(sd=(sd*1103515245+12345)&2147483647)/2147483647;g.fillStyle='#6d6b66';g.fillRect(0,0,w,h);
  const bw=h/48,bl=h/24;for(let r=0;r<48;r++)for(let c=-1;c<22;c++){const x=.4*m+c*bl*.5*2+(r%2?bl*.5:0),red=(r%24<3)||x<.4*m+bl*.6,v=(R()-.5)*26;g.fillStyle=red?`rgb(${156+v},${92+v*.7},${80+v*.6})`:`rgb(${158+v},${155+v},${147+v})`;g.fillRect(x+1,r*bw+1,bl-2,bw-2)}
  g.fillStyle='#a9a69d';g.fillRect(0,0,.4*m,h);for(let i=0;i<9000;i++){const v=120+R()*90;g.fillStyle=`rgba(${v},${v-2},${v-8},.35)`;g.fillRect(R()*.4*m,R()*h,2,2)}g.fillStyle='rgba(60,56,50,.45)';g.fillRect(0,0,.06*m,h);g.fillStyle='rgba(235,232,222,.5)';g.fillRect(.2*m,0,.03*m,h);g.fillStyle='rgba(50,48,45,.8)';g.fillRect(.4*m-2,0,3,h);for(let y=0;y<h;y+=h/5)g.fillRect(0,y,.4*m,3);
  for(let i=0;i<60;i++){const x=(.45+R()*1.9)*m,y=R()*h,r=6+R()*26,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(40,38,34,.22)');q.addColorStop(1,'rgba(40,38,34,0)');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)}});tx.anisotropy=8;return tx};
const RMAT=[],roadMat=(map,f,b=.6,nm)=>{const m=MKIND('yol',{map,...(nm?{normalMap:nm}:{}),polygonOffset:true,polygonOffsetFactor:f,polygonOffsetUnits:f});RMAT.push(m);return m};
const wetRoads=w=>{G_.wet.value=w?1:0};
/* bir harita parçasının kaldırım ve yaya geçitleri: yaklaşınca kurulur */
// liman rıhtımında yol betonun altında kalmasın
const yH=(x,z)=>{const h=hAt(x,z);return near0(x,z,230,1500,-520,600)&&inPort(x,z)?Math.max(h,PQY-.12):h};
function buildSide(C){const P=[],N=[],U=[],I=[],zp=[],zi=[];const own=new Map();
 for(const[ri,i]of C.sg){const r=RD[ri],A=r.p[i],B=r.p[i+1],ta=r.tan[i],tb=r.tan[i+1],sw=SWW[r.t],e=r.w/2,o=({lane:.2,street:.25,walk:.27,main:.29})[r.t],mid=[(A[0]+B[0])/2,(A[1]+B[1])/2],nr=roadGap(mid[0],mid[1],ri),n=nr.d<e+sw+7?5:1;
  for(const s of[-1,1]){let pr=-1;for(let k=0;k<=n;k++){const f=k/n,tx=lerp(ta[0],tb[0],f),tz=lerp(ta[1],tb[1],f),l=Math.hypot(tx,tz)||1,X=lerp(A[0],B[0],f),Z=lerp(A[1],B[1],f),at=q=>[X-tz/l*q*s,Z+tx/l*q*s];
    if(n>1){const a=at(e+.1),b=at(e+sw*.6);const ga=roadGap(a[0],a[1],ri),gb=roadGap(b[0],b[1],ri),gy=g=>g.ri>=0&&g.d<(RD[g.ri].t==='walk'&&!RD[g.ri].tex?4.3:.2);if(gy(ga)||gy(gb)){pr=-1;continue}}
    const a=at(e),b=at(e+sw),d_=at(e+sw+.9),ya=yH(a[0],a[1])+o,yb=yH(b[0],b[1])+o,v=(i+f)*r.st/4.8,q=P.length/3,nx=tz/l*s,nz=-tx/l*s,ue=.09+sw/2.42;
    P.push(a[0],ya-.06,a[1],a[0],ya+.15,a[1],a[0],ya+.15,a[1],b[0],yb+.17,b[1],b[0],yb+.17,b[1],d_[0],yH(d_[0],d_[1])-.06,d_[1]);N.push(nx,0,nz,nx,0,nz,0,1,0,0,1,0,-nx*.45,.89,-nz*.45,-nx*.45,.89,-nz*.45);U.push(0,v,.09,v,.09,v,ue,v,.15,v,.03,v);
    if(pr>=0)for(const[x,y]of[[0,1],[2,3],[4,5]])s<0?I.push(pr+x,q+x,pr+y,pr+y,q+x,q+y):I.push(pr+x,pr+y,q+x,pr+y,q+y,q+x);pr=q}}
  // yaya geçidi: cadde kesişimlerinin ağzında
  if(r.t==='street'&&n>1)for(const[a,b]of[[A,B],[B,A]]){const g0=roadGap(a[0],a[1],ri),g1=roadGap(b[0],b[1],ri);if(g0.ri<0||RD[g0.ri].t==='lane'||g0.d>-.5||g1.d<1)continue;const l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,ot=RD[g0.ri].tan[g0.i];if(Math.abs(ot[0]*dx+ot[1]*dz)>.6)continue;let f=0;while(f<l&&roadGap(a[0]+dx*f,a[1]+dz*f,ri).d<1.6)f+=.4;for(let u=-e+.5;u<e-.3;u+=.95){const q=zp.length/3;for(const[p,w]of[[f,u],[f+2.8,u],[f+2.8,u+.5],[f,u+.5]]){const X=a[0]+dx*p-dz*w,Z=a[1]+dz*p+dx*w;zp.push(X,yH(X,Z)+.3,Z)}zi.push(q,q+2,q+1,q,q+3,q+2)}}}
 for(const f of C.cep||[])f(P,N,U,I);
 const mk=(p,n,u,ix,m)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));if(u)g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);const o=new THREE.Mesh(g,m);o.receiveShadow=true;return o};
 C.side=new THREE.Group();if(I.length)C.side.add(mk(P,N,U,I,MAT.pave));if(zi.length)C.side.add(mk(zp,zp.map((_,k)=>k%3===1?1:0),null,zi,MAT.zebra));C.g.add(C.side);C.sg=null}
const roadTex=t=>cvs(256,256,(g,w)=>{
 // Uzun Sokak: koyu granit karolar, krem şeritler (2020 fotoğrafları)
 if(t==='walk'){g.fillStyle='#4c4e50';g.fillRect(0,0,w,w);for(let r=0;r<16;r++)for(let c=-1;c<16;c++){const v=96+h2(r,c)*30|0;g.fillStyle=`rgb(${v},${v+1},${v+2})`;g.fillRect(c*17+(r%2)*8,r*16+1,16,14)}
  g.strokeStyle='#c9b995';g.lineWidth=7;g.beginPath();for(const x of[26,230]){g.moveTo(x,0);g.lineTo(x,w)}g.moveTo(26,0);g.lineTo(230,0);g.moveTo(26,w);g.lineTo(230,w);g.moveTo(26,0);g.lineTo(230,w);g.moveTo(230,0);g.lineTo(26,w);g.stroke();return}
 // Vadi parkı: gri parke, kiremit rengi şeritler
 if(t==='park'){g.fillStyle='#8d9088';g.fillRect(0,0,w,w);for(let i=0;i<1500;i++){const v=118+h2(i,31)*60|0;g.fillStyle=`rgb(${v},${v+2},${v-6})`;g.fillRect(h2(i,32)*w,h2(i,33)*w,7,5)}g.fillStyle='#b5655a';for(const x of[0,78,164,242])g.fillRect(x,0,14,w);g.fillRect(0,0,w,20);g.fillRect(0,128,w,14);return}
 // Meydan çevresi ve eski çarşı: arnavut kaldırımı
 if(t==='cobble'){g.fillStyle='#3d3e40';g.fillRect(0,0,w,w);for(let r=0;r<21;r++)for(let c=-1;c<17;c++){const v=92+h2(r+40,c)*44|0;g.fillStyle=`rgb(${v},${v-1},${v-3})`;g.beginPath();g.ellipse(c*16+(r%2)*8+8,r*12.2+6,7.4,5.4,0,0,7);g.fill();g.fillRect(c*16+(r%2)*8+2,r*12.2+2,12,8)}return}
return});

/* ---- parça (chunk) sistemi ---- */
const CS=500,CH=new Map();
const chunk=(x,z)=>{const i=Math.floor((x-GX)/CS),j=Math.floor((z-GZ)/CS),k=i*100+j;let c=CH.get(k);if(!c){c={x:GX+(i+.5)*CS,z:GZ+(j+.5)*CS,g:new THREE.Group(),w:mb(),w2:mb(),r:mb(),rt:mb(),s:mb(),t1:[],t2:[],near:[]};CH.set(k,c)}return c};
const mb=()=>({p:[],n:[],c:[],u:[],i:[]});
function quad(m,a,b,c,d,n,col,uv,dk=1){const k=m.p.length/3;m.p.push(...a,...b,...c,...d);for(let q=0;q<4;q++)m.n.push(...n);m.c.push(col[0]*dk,col[1]*dk,col[2]*dk,col[0]*dk,col[1]*dk,col[2]*dk,...col,...col);m.u.push(...uv);m.i.push(k,k+1,k+2,k,k+2,k+3)}
function mesh(m,mat){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(m.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(m.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(m.c,3));if(m.u.length)g.setAttribute('uv',new THREE.Float32BufferAttribute(m.u,2));if(m.i.length)g.setIndex(m.i);const o=new THREE.Mesh(g,mat);o.receiveShadow=true;return o}
const rgb=h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]};
const WALL=['#d3ccbd','#d9d3c6','#c6b494','#b8986f','#a87a5c','#cdbf95','#a9adaa','#929ca1','#dcd9d1','#b7a48f','#a3a48f','#b08672','#cbc8c0','#bdb1a0'].map(rgb),ROOF=['#84432f','#94503a','#743a2a','#9c5c45','#86472f','#642d2b','#71372f','#8e4f38','#585049','#6f7072'].map(rgb),FLATR=['#7d7972','#6c6963','#8b867d'].map(rgb),WHITE=[1,1,1];
/* çatı eşyası: güneş enerjili su ısıtıcı, baca, su deposu, çanak: [x,y,z,dönüş,boy] */
function catiEsya(C,x,z,c,s,w,d,top,hip,o){const E=C.ce??=[[],[],[]],H_=k=>h2(x*.37+k*3.1,z*.41-k*7.7),e=.7,rh=Math.min(w,d)*.24,rl=Math.max(0,(w-d)/2),yk=(u,v)=>hip?top+rh*Math.min(1,(w/2+e-Math.abs(u))/(w/2+e-rl),(d/2+e-Math.abs(v))/(d/2+e)):top-.75,at=(t,u,v,dy,r,k)=>E[t].push([x+u*c-v*s,yk(u,v)+dy,z+u*s+v*c,r,k]);
 const n=Math.min(5,Math.round(w*d/110*(.4+H_(1)*1.2)));if(!o.sade)for(let i=0;i<n;i++)at(0,(H_(i+2)-.5)*w*.62,(H_(i+9)-.5)*d*.62,hip?.12:0,(H_(i+20)-.5)*.5,.85+H_(i+30)*.3);
 for(let i=0,m=1+(w*d>160)+(H_(40)<.4);i<m;i++)at(1,(H_(i+41)-.5)*w*.7,(H_(i+51)-.5)*d*.7,hip?-.35:0,-Math.atan2(s,c),.8+H_(i+60)*.5);
 if(H_(70)<.55)at(2,(H_(71)-.5)*w*.7,(H_(72)-.5)*d*.7,hip?.1:0,H_(73)*6.28,.8+H_(74)*.4)}
let CEG=null;function catiKur(C,scene){if(!C.ce)return;if(!CEG){const g=[new Build(0,0,0,0),new Build(0,0,0,0),new Build(0,0,0,0)];
  g[0].add(new THREE.BoxGeometry(1.9,.09,1.75).rotateX(.72),'#16222e',0,.72,.25).add(new THREE.BoxGeometry(2.0,.05,1.85).rotateX(.72),'#8f9498',0,.68,.22).add(new THREE.CylinderGeometry(.27,.27,2.0,8).rotateZ(1.5708),'#c9ccce',0,1.52,-.62).box(.07,1.3,.07,'#70757a',-.8,0,-.62).box(.07,1.3,.07,'#70757a',.8,0,-.62);
  g[1].box(.7,1.9,.55,'#8d7f72',0,0,0).box(.86,.12,.7,'#5f5a55',0,1.9,0).box(.5,.22,.36,'#2b2927',0,2.02,0);
  g[2].add(new THREE.CylinderGeometry(.42,.42,.07,10).rotateX(1.05),'#b4b7b8',0,.95,.1).box(.06,.9,.06,'#6c7073',0,0,0);
  const m=SM_({vertexColors:true,roughness:.5,metalness:.15});CEG=[g.map(b=>{const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(b.P,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(b.N,3));G.setAttribute('color',new THREE.Float32BufferAttribute(b.C,3));return G}),m]}
 C.cat=new THREE.Group();const M=new THREE.Matrix4,q=new THREE.Quaternion,Y=new THREE.Vector3(0,1,0),v=new THREE.Vector3,k=new THREE.Vector3;C.ce.forEach((a,t)=>{if(!a.length)return;const o=new THREE.InstancedMesh(CEG[0][t],CEG[1],a.length);a.forEach((e,i)=>o.setMatrixAt(i,M.compose(v.set(e[0],e[1],e[2]),q.setFromAxisAngle(Y,e[3]),k.set(e[4],e[4],e[4]))));o.receiveShadow=o.castShadow=true;C.cat.add(o)});C.g.add(C.cat);delete C.ce}
let NB=0;const BREC=[];
function building(x,z,c,s,w,d,fl,front,old,o={}){
 // yerel x: yola paralel (c,s). ön yüz: front=±1 (yerel -z*front)
 const q=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([a,b])=>[x+a*c-b*s,z+a*s+b*c]);
 const hs=q.map(p=>hAt(...p)),lo=Math.min(...hs),hi=Math.max(...hs);if(hi-lo>22||lo<1.5)return 0;
 const yg=o.yg??hAt(x,z)+.3,top=yg+fl*3+.8,base=lo-1.5,C=chunk(x,z),m=o.of?C.w2:C.w,col=o.col?rgb(o.col):WALL[rng()*WALL.length|0],uo=(rng()*8|0)/8;
 for(let k=0;k<4;k++){const A=q[k],B=q[(k+1)%4],l=k%2?d:w,nx=(B[1]-A[1])/l,nz=-(B[0]-A[0])/l,U=Math.max(1,Math.round(l/3.2))/8;
  const ky=top-.8;quad(m,[B[0],base,B[1]],[A[0],base,A[1]],[A[0],ky,A[1]],[B[0],ky,B[1]],[nx,0,nz],col,[uo,(base-yg)/24,uo+U,(base-yg)/24,uo+U,(ky-yg)/24,uo,(ky-yg)/24],.62);quad(m,[B[0],ky,B[1]],[A[0],ky,A[1]],[A[0],top,A[1]],[B[0],top,B[1]],[nx,0,nz],col,[uo,.992,uo+U,.992,uo+U,.997,uo,.997]);if(!o.of&&fl>1)BREC.push([B[0],B[1],A[0],A[1],yg,fl,nx,nz,uo*8,U*8,col,front&&(-s*front*nx+c*front*nz)>.9?1:0])}
 const R=C.r,hip=o.hip??(old||w*d<420&&rng()<.62),up=[0,1,0];
 if(hip){const e=.7,rc=o.rc||ROOF[rng()*10|0],Q=[[-w/2-e,-d/2-e],[w/2+e,-d/2-e],[w/2+e,d/2+e],[-w/2-e,d/2+e]].map(([a,b])=>[x+a*c-b*s,top,z+a*s+b*c]),rh=Math.min(w,d)*.24,rl=Math.max(0,(w-d)/2),r1=[x-rl*c,top+rh,z-rl*s],r2=[x+rl*c,top+rh,z+rl*s];
  const nn=(a,b)=>{const l=Math.hypot(a,1);return[(b[0]*a)/l,1/l,(b[1]*a)/l]},f=.48;
  const K=C.rt,Wd=(w+2*e)/3.6,Dd=(d+2*e)/3.6,rk_=rl/3.6,sa=Math.hypot(d/2+e,rh)/3.6,sb=Math.hypot(w/2+e-rl,rh)/3.6,j=rng();
  quad(K,Q[1],Q[0],r1,r2,nn(f,[s,-c]),rc,[j,j,j+Wd,j,j+Wd/2+rk_,j+sa,j+Wd/2-rk_,j+sa]);quad(K,Q[3],Q[2],r2,r1,nn(f,[-s,c]),rc,[j,j,j+Wd,j,j+Wd/2+rk_,j+sa,j+Wd/2-rk_,j+sa]);quad(K,Q[2],Q[1],r2,r2,nn(f,[c,s]),rc,[j,j,j+Dd,j,j+Dd/2,j+sb,j+Dd/2,j+sb]);quad(K,Q[0],Q[3],r1,r1,nn(f,[-c,-s]),rc,[j,j,j+Dd,j,j+Dd/2,j+sb,j+Dd/2,j+sb]);
  // saçak altı ve oluk
  quad(R,[Q[0][0],top-.02,Q[0][2]],[Q[1][0],top-.02,Q[1][2]],[Q[2][0],top-.02,Q[2][2]],[Q[3][0],top-.02,Q[3][2]],[0,-1,0],[.55,.52,.46],[0,0,0,0,0,0,0,0]);
  for(let k=0;k<4;k++){const A=Q[k],B=Q[(k+1)%4],l=Math.hypot(B[0]-A[0],B[2]-A[2]);quad(R,[B[0],top-.2,B[2]],[A[0],top-.2,A[2]],[A[0],top+.03,A[2]],[B[0],top+.03,B[2]],[(B[2]-A[2])/l,0,-(B[0]-A[0])/l],[.72,.69,.62],[0,0,0,0,0,0,0,0])}}
 else{const rc=FLATR[rng()*3|0],T=q.map(p=>[p[0],top-.75,p[1]]);quad(R,T[3],T[2],T[1],T[0],up,rc,[0,0,0,0,0,0,0,0]);
  for(let k=0;k<4;k++){const A=q[k],B=q[(k+1)%4],l=k%2?d:w;quad(R,[A[0],top-.75,A[1]],[B[0],top-.75,B[1]],[B[0],top,B[1]],[A[0],top,A[1]],[-(B[1]-A[1])/l,0,(B[0]-A[0])/l],[.42,.40,.37],[0,0,0,0,0,0,0,0])}
  const bx=x+(rng()-.5)*w*.4,bz=z+(rng()-.5)*d*.3,Z=[[-2,-1.6],[2,-1.6],[2,1.6],[-2,1.6]].map(([a,b])=>[bx+a*c-b*s,bz+a*s+b*c]);
  for(let k=0;k<4;k++){const A=Z[k],B=Z[(k+1)%4],l=k%2?3.2:4;quad(R,[B[0],top,B[1]],[A[0],top,A[1]],[A[0],top+2.4,A[1]],[B[0],top+2.4,B[1]],[(B[1]-A[1])/l,0,-(B[0]-A[0])/l],[.52,.49,.45],[0,0,0,0,0,0,0,0])}
  quad(R,...[3,2,1,0].map(k=>[Z[k][0],top+2.4,Z[k][1]]),up,[.24,.235,.225],[0,0,0,0,0,0,0,0])}
 catiEsya(C,x,z,c,s,w,d,top,hip,o);
 if(front){const n=Math.max(1,Math.round(w/6.5)),sg=front;for(let k=0;k<n;k++){const a0=-w/2+w*k/n,a1=-w/2+w*(k+1)/n,b=sg*(d/2+.12);let A=[x+a0*c-b*s,z+a0*s+b*c],B=[x+a1*c-b*s,z+a1*s+b*c];const nrm=[-s*sg,0,c*sg];if(sg<0)[A,B]=[B,A];
   const ya=hAt(...A)+.2,yb=hAt(...B)+.2,yt=Math.max(ya,yb)+3.5,i=rng()*16|0,u=(i%4)/4,v=1-((i>>2)+1)/4;quad(C.s,[A[0],ya,A[1]],[B[0],yb,B[1]],[B[0],yt,B[1]],[A[0],yt,A[1]],nrm,WHITE,[u,v,u+.25,v,u+.25,v+.249,u,v+.249]);quad(C.r,[A[0],ya-2.4,A[1]],[B[0],yb-2.4,B[1]],[B[0],yb+.02,B[1]],[A[0],ya+.02,A[1]],nrm,[.5,.48,.45],[0,0,0,0,0,0,0,0])}}
 block(x,z,w/2,d/2,c,s,top);NB++;if(inEr(x,z))ERB.push([x,z,w,d,c,s,top,hip]);return top}
/* göl çevresi yapılarının yerleri: [ad, x, z, açı, yarı en, yarı boy] */
const GYP=[['r1',...GA(640,585),-.35,15,9],['r2',...GA(1002,338),-.45,13,8],['r3',...GA(1080,436),1.15,12,8],['tes',...GC(330,712),-.55,13,6],['p1',...GA(600,512),.45,17,10],['p2',...GD_(402,262),-1.08,40,8]].map(([n,x,z,a,hw,hd])=>({n,x,z,a,c:Math.cos(a),s:Math.sin(a),hw,hd}));
function inTsG(x,z,m){if(!inSr(x,z))return false;return GYP.some(p=>{const a=x-p.x,b=z-p.z;return Math.abs(a*p.c+b*p.s)<p.hw+m+1&&Math.abs(-a*p.s+b*p.c)<p.hd+m+1})}
const inYp=(x,z)=>GYP.some(p=>{const a=x-p.x,b=z-p.z;return Math.abs(a*p.c+b*p.s)<p.hw&&Math.abs(-a*p.s+b*p.c)<p.hd});
const ERB=[],ERM=new Map();for(const b of OSM.blds)if(inEr(b[0],b[1],40)||inYz(b[0])){const k=Math.floor(b[0]/40)+','+Math.floor(b[1]/40);ERM.set(k,(ERM.get(k)||0)+1)}
const ERD=(x,z)=>{let s=0;for(const a of[-20,20])for(const b of[-20,20])s+=ERM.get(Math.floor((x+a)/40)+','+Math.floor((z+b)/40))||0;return Math.min(1,s/4)};

// mahalle camileri: yerleri temsilî, yola değmeyen en yakın noktaya oturur
const MOSQ=[[...TC(1130,195),7],[...TA(687,546),5.5],[...T('A',55,262),7],[...EP(884,452),7],...[[40.9990,39.7075,7],[41.0012,39.6860,7],[40.9975,39.6740,7],[40.9952,39.6610,7],[40.9915,39.7605,6],[40.9900,39.7830,7],[40.9925,39.7265,6],[40.9905,39.7085,6],[40.9905,39.7395,6]].map(([a,o,r])=>[...P(a,o),r])].map(([x,z,r])=>[clearOf([x,z],r*1.5+3),r]).filter(([p,r])=>nearRoad(...p).d>r);
/* yol kenarına gerçek uzaklık (parça parça) ve binayı yol + kaldırım dışına taşıma */
const SWW={main:2.1,street:2,lane:1.3,walk:.15,bridge:1};
function roadGap(x,z,skip=-1){let m=1e9,ri=-1,ii=0,nx=0,nz=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const s of RH.get(rk(x+a*RC,z+b*RC))||[]){if(s[2]===skip)continue;const r=RD[s[2]],h=r.w/2;if(Math.abs(s[0]-x)>h+14||Math.abs(s[1]-z)>h+14)continue;const i=s[3];for(let k=i-1;k<=i;k++){const A=r.p[k],B=r.p[k+1];if(!A||!B)continue;const dx=B[0]-A[0],dz=B[1]-A[1],t=clamp(((x-A[0])*dx+(z-A[1])*dz)/(dx*dx+dz*dz||1),0,1),X=A[0]+dx*t,Z=A[1]+dz*t,d=Math.hypot(x-X,z-Z)-h;if(d<m){m=d;ri=s[2];ii=k;nx=X;nz=Z}}}return{d:m,ri,i:ii,x:nx,z:nz}}
function fitBox(x,z,c,s,w,d){const x0=x,z0=z;for(let it=0;it<16;it++){let worst=0,W=null;const nu=Math.max(1,Math.ceil(w/3.2)),nv=Math.max(1,Math.ceil(d/3.2));
  for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){if(i&&j&&i<nu&&j<nv&&(i+j)%2)continue;const a=(i/nu-.5)*w,b=(j/nv-.5)*d,X=x+a*c-b*s,Z=z+a*s+b*c,g=roadGap(X,Z);if(g.ri<0)continue;const v=g.d-SWW[RD[g.ri].t]-.12;if(v<worst){worst=v;W=g}}
  if(!W)return[x,z,w,d];if(it>2&&it%2||Math.hypot(x-x0,z-z0)>8){w*=.88;d*=.88;if(w<4.2||d<4.2)return null;if(it%2)continue}
  const r=RD[W.ri],A=r.p[W.i],B=r.p[W.i+1],l=Math.hypot(B[0]-A[0],B[1]-A[1])||1;let nx=-(B[1]-A[1])/l,nz=(B[0]-A[0])/l;if((x-W.x)*nx+(z-W.z)*nz<0){nx=-nx;nz=-nz}const k=Math.min(-worst+.06,3.5);x+=nx*k;z+=nz*k}return null}
const BDM=new Map(),yapi=(x,z)=>{const i=(x-GX)/50-.5,j=(z-GZ)/50-.5,I=Math.floor(i),J=Math.floor(j),g=(a,b)=>BDM.get(b*1000+a)||0;return Math.min(1,lerp(lerp(g(I,J),g(I+1,J),i-I),lerp(g(I,J+1),g(I+1,J+1),i-I),j-J)*2.6)};
const ormn=(x,z,y,e)=>{const n=.52*noise(x*.0026+3,z*.0026)+.30*noise(x*.0085,z*.0085+5)+.18*noise(x*.024+9,z*.024);let v=sm(.40,.60,n+.42*sm(.12,.5,e)+.14*sm(60,320,y)-.05);if(isGreen(x,z))v=Math.max(v,.85*sm(.25,.5,n+.12));v=Math.max(v,.8*sm(.3,.7,ravine(x,z)));return v*(1-.95*sm(.04,.30,yapi(x,z)))};
for(const b of OSM.blds){const i=(b[0]-GX)/50-.5,j=(b[1]-GZ)/50-.5,a=b[2]*b[3]/900;for(const p of[0,1])for(const q of[0,1]){const I=Math.floor(i)+p,J=Math.floor(j)+q;if(I>=0&&J>=0&&I<400)BDM.set(J*1000+I,(BDM.get(J*1000+I)||0)+a*(1-Math.abs(i-I))*(1-Math.abs(j-J)))}}
const FREE=(x,z,m=0)=>{if(x<SX0+1250&&golD(x,z)>-m-2||x<SX0+1250&&inTsG(x,z,m)||inOk(x,z,m)||inTs(x,z,m*.8)||inTk(x,z,m+2)||inPl(x,z,m))return false;for(const[p,r]of MOSQ)if(Math.hypot(x-p[0],z-p[1])<r*1.9+m)return false;for(const l of LM)if(l.r&&Math.hypot(x-l.p[0],z-l.p[1])<l.r+m)return false;if(Math.hypot(x-YZ0[0],z-YZ0[1])<150||inPort(x,z,4)||inGz(x,z,8)||inPod(x,z,8)||inPitch(x,z,5+m)||inLot(x,z,3))return false;return segDist(x,z,RW[0],RW[1])>60};
// fotoğraflardan okunan binalar: [nokta, kat, renk, iş hanı cephesi, kırma çatı]
const PHOTO=[[T('A',474,408),7,'#efe7e2',1,0],[T('A',526,384),3,'#d8c9ab',0,1],[T('A',508,383),6,'#b9b1a4',1,0],[T('A',492,384),6,'#dfe6ea',1,0],[T('A',478,392),6,'#8d887f',1,0],[T('A',378,402),4,'#b3a68c',0,0],[T('A',388,417),5,'#e9ebec',1,0],[T('A',400,408),5,'#8e867a',1,0]];
const OZ={};PHOTO.push([[-149,-36],0,'#e9d9c0',0,0,'zorlu'],[[-69,-74],6,'#c9c4b8',1,0,'barikat'],[[-56,11],4,'#d8cfc0',1,0,'lara'],[[-62,-13],3,'#e4d8c4',1,0,'simit'],[[-219,12],4,'#bfb8ae',1,0,'royal'],[LPX(395,832),4,'#e6e2da',1,0,'ts2']);
const UZUN=['#a59d90','#b7ad9b','#8f9498','#cfc7b8','#a4553f','#d9dcdd','#7d8a92','#c9b48f','#b98f78'];
const keep=[T('A',571,403),T('A',596,416)],TBK=clearOf(P(41.00525,39.72275),13);LM.push({id:'kpz',n:'Moloz Kadınlar Pazarı',s:'Kadınlar Hali: köylü kadınların lahana, tereyağı, peynir ve fındık tezgâhları. Dereboyu Sokak’taki kapıdan içeri girip dolaşabilirsin.',p:KPZ.W(KPW(0)-2,0),r:0});L.kpz=LM.at(-1);LM.push({id:'hanife',n:'Hanife Hatun Camii',s:'Moloz’da, denize bakan 2025 yapımı büyük cami: 22 metrelik ana kubbe, üçer şerefeli dört minare. Merdivenlerden çıkıp avluya girebilirsin.',p:HNP.W(27,40),r:0});L.hanife=LM.at(-1);LM.push({id:'star',n:'Yıldızlı Star Konutları',s:'Sekiz bloklu, on iki katlı site: havuz, basketbol ve futbol sahası, çocuk parkı, kameriye. Kapısı 1312. Sokak’ın ucunda; içeri girip dolaşabilirsin.',p:STK.W(60,3),r:0},{id:'coban',n:'Çoban Ev',s:'Star Konutları’nın hemen arkasında, mısır tarlasının içindeki pembe ev.',p:CBE.W(6,13),r:0});L.star=LM.at(-2);L.coban=LM.at(-1);LM.push({id:'tabakhane',n:'Tabakhane Camii',s:'Kesme taş cepheli, kubbeli cami; vadinin hemen kıyısında.',p:TBK,r:19},{id:'vadi',n:'Zağnos Vadisi Parkı',s:'Surların altında havuzlar, köşkler ve taş döşeli yürüyüş yolu.',p:VP[2],r:0});L.tabakhane=LM.at(-2);L.vadi=LM.at(-1);LM.push({id:'bedesten',n:'Bedesten ve çarşı',s:'Kalın taş duvarlı eski kapalı çarşı; çevresinde kumaş ve bakır tezgâhları.',p:clearOf(P(41.0073,39.7236),14),r:18},{id:'ahievren',n:'Ahi Evren Dede Camii',s:'Boztepe’de, beyaz avlu duvarlarının arkasında iki kubbeli küçük cami.',p:clearOf([L.boztepe.p[0]+70,L.boztepe.p[1]+75],15),r:16});LM.push({id:'kanuni',n:'Kanuni İlköğretim Okulu',s:'Pazarkapı’da, Islahane Caddesi üzerinde; bugünkü adı Kanuni Ortaokulu. Kapı açık, bahçeye girebilirsin.',p:okW(-25,12),r:0});L.kanuni=LM.at(-1);LM.push({id:'erdogdulisesi',n:'Erdoğdu Lisesi',s:'Bugünkü adı 15 Temmuz Şehitleri Anadolu Lisesi; futbol takımıyla tanınır. Lise Sokak’taki kapısı açık.',p:LSE.W(-6,14),r:0},{id:'ustgecit',n:'Erdoğdu üst geçidi',s:'Soğuksu Caddesi’nin üstünden İsmetpaşa İlkokulu’nu Lise Sokak’a bağlar. Lise Sokak’taki rampadan bisikletle çıkabilirsin.',p:[UGX,718],r:0},{id:'ismetpasa',n:'İsmetpaşa İlkokulu',s:'Erdoğdu’da, Şehit Osman Ertosun Caddesi üzerinde; bitişiğinde 1911 tarihli iki katlı eski mektep durur.',p:IPO.W(0,12),r:0});LM.push({id:'kal',n:'Kanuni Anadolu Lisesi',s:'1902’de Rum okulu (Frontistirion) olarak yapılan, denize bakan taş lise. Avlusuna Öğretmen Sokak’tan girilir.',p:KAL.W(0,8),r:0},{id:'zorlu',n:'Zorlu Grand Hotel',s:'Maraş Caddesi ile Uzun Sokak arasında, camlı kubbeli lobisiyle bilinen 160 odalı otel.',p:ZQ(690,398),r:0},{id:'tsclub',n:'TS Club Meydan',s:'Meydandaki tarihî belediye binasında Trabzonspor mağazası.',p:DP(505,235),r:0},{id:'tsclub2',n:'TS Club Halkevi',s:'Halkevi Sokak 14 numaradaki merkez mağaza.',p:LPX(405,845),r:0},{id:'lara',n:'Lara Sineması',s:'Uzun Sokak’ta, Saray Çarşısı’nda; 1954’te açılan Saray Sineması’nın yerinde.',p:ZQ(1085,702),r:0},{id:'royal',n:'Royal Sineması',s:'Cudibey Mektep Sokak’ta, Uzun Sokak’ın hemen altında.',p:ZQ(474,745),r:0},{id:'simit',n:'Simit Sarayı',s:'Uzun Sokak’ta simit ve çay molası.',p:ZQ(1066,696),r:0},{id:'barikat',n:'Barikat Bar',s:'Maraş Caddesi ile Ahmet Selim Teymur Sokak köşesinde, Bordo İş Hanı’nın çatı katında.',p:ZQ(1000,446),r:0});LM.push({id:'tevfik',n:'Tevfik Serdar Anadolu Lisesi',s:'1 Nolu Erdoğdu’da, 2001’de açılan mozaik seramik kaplı lise. Kapısı Ulaşım Sokak’ta açık.',p:tsW(3,37),r:0});L.tevfik=LM.at(-1);LM.push({id:'sera',n:'Sera Gölü',s:'1950 heyelanının vadiyi kapatmasıyla doğan göl. Taş döşeli kıyı yolu bütün batı kıyısını dolaşır.',p:GB(720,512),r:0},{id:'seratesis',n:'Sera Gölü Tesisleri',s:'Göle iskeleyle açılan kahvaltı ve köfte bahçesi; pedallı kuğular buradan kalkar.',p:GA(1045,335),r:0},{id:'seradin',n:'Sera Gölü Dinlenme Yeri',s:'Gölün güney ucunda, dere kenarında kamelyalar, piknik masaları ve oyun parkı.',p:GC(300,642),r:0});for(const k of['sera','seratesis','seradin'])L[k]=LM.find(l=>l.id===k);LM.push({id:'ylise',n:'Yıldızlı Anadolu Lisesi',s:'2 No.lu TOKİ’nin üst ucunda, avlusu kuzeye açılan U planlı lise.',p:YL.W(-50,-34),r:0},{id:'toki',n:'Yıldızlı TOKİ Evleri',s:'TOKİ Caddesi boyunca yamaca dizilen 22 blok; camisi, marketi ve iç yolları.',p:TB(1218,585),r:0},{id:'restoran',n:'Yıldızlı TOKİ Restoran',s:'TOKİ Caddesi’nin vadi tarafında, geniş teraslı köfte ve kahvaltı durağı. Hemen karşısında çay ocağı var.',p:RST.W(0,-15),r:0},{id:'cayocagi',n:'TOKİ Çay Ocağı',s:'2 No.lu TOKİ’nin girişinde, asma altında tavşankanı çay.',p:CO2.W(0,19),r:0});for(const k of['ylise','toki','restoran','cayocagi'])L[k]=LM.find(l=>l.id===k);L.bedesten=LM.find(l=>l.id==='bedesten');L.ahievren=LM.find(l=>l.id==='ahievren');
const inOH=(x,z)=>{const a=T('C',1376,400),b=T('C',1448,720);return x>a[0]&&x<b[0]&&z>a[1]&&z<b[1]};
function fillCity(){
 const spec=new Map();for(const p of PHOTO){let b=null,m=34;for(const q of OSM.blds){const d=Math.hypot(q[0]-p[0][0],q[1]-p[0][1]);if(d<m&&!spec.has(q)&&q[2]*q[3]>(p[5]?40:70)){m=d;b=q}}if(b)spec.set(b,p)}
 for(const B of OSM.blds){let[x,z,w,d,a]=B;if(inTA(x,z))continue;if(!spec.has(B)){const e=x+148.65,g=z+37.17;if(Math.abs(e*.982+g*.189)<30&&Math.abs(g*.982-e*.189)<30)continue}if(inSC(x,z)||inPort(x,z,3)||[[1,1],[1,-1],[-1,1],[-1,-1]].some(([i,j])=>{const t=a*Math.PI/180,c=Math.cos(t),e=Math.sin(t);return inPort(x+i*w/2*c-j*d/2*e,z+i*w/2*e+j*d/2*c,2)})||inGz(x,z,5)||Math.hypot(x-keep[0][0],z-keep[0][1])<24||Math.hypot(x-keep[1][0],z-keep[1][1])<19)continue;
  if(!FREE(x,z,Math.min(12,Math.min(w,d)/2))||inland(x,z)<9)continue;let R=nearRoad(x,z,1);if(R.d<-2.4||BR.some(b=>Math.hypot(b.x-x,b.z-z)<b.L/2+4)||degDist(x,z)<16)continue;
  const RU=nearRoad(x,z,1,s=>RD[s[2]].n!=='Uzun Sokak');if(RU.o&&RU.d<Math.min(w,d)/2+9)R=RU;let q=a*Math.PI/180,front=0,uz=0;const A=w*d,dl=inland(x,z),old=x>-1500&&x<-150&&dl>150&&dl<1100;
  if(R.o){const r=RD[R.o[2]];uz=r.n==='Uzun Sokak'&&R.d<d/2+w/2+6;const dx=R.o[0]-x,dz=R.o[1]-z;let u=dx*Math.cos(q)+dz*Math.sin(q),v=-dx*Math.sin(q)+dz*Math.cos(q);if(Math.abs(u)/w>Math.abs(v)/d){q+=Math.PI/2;[w,d]=[d,w];v=-u}
   if((r.t==='walk'||(r.t==='street'&&dl<1300)||(r.t==='lane'&&old)||(inEr(x,z)&&(r.t==='street'||h2(x|0,z|0)<.3)))&&R.d<d/2+(inEr(x,z)&&r.t==='street'?16:9)&&(A<900||uz))front=Math.sign(v)}
  const fl=A>2500?2+rng()*2|0:A>900?3+rng()*3|0:old?2+rng()*3.4|0:A<90?1+rng()*2|0:dl>2000?2+rng()*4|0:4+rng()*5|0;
  const sp=spec.get(B),md=Math.hypot(x-L.meydan.p[0],z-L.meydan.p[1])<190,oh=inOH(x,z),o=oh?{col:['#f4f1e8','#efe6cf','#e8d3a6','#f1ece2','#d9b8a4'][rng()*5|0],hip:rng()<.88}:sp?{col:sp[2],of:sp[3],hip:!!sp[4]}:uz?{col:UZUN[rng()*9|0],of:rng()<.6,hip:rng()<.12}:md?{of:rng()<.45,hip:rng()<.25}:{of:A>200&&dl<1300&&rng()<.16};
  if(R.d<Math.hypot(w,d)/2+5){const f=fitBox(x,z,Math.cos(q),Math.sin(q),w,d);if(!f)continue;[x,z,w,d]=f}
  if(Math.hypot(x-OKC[0],z-OKC[1])<70||tsD(x,z)>-40||inPl(x,z,40)){let u=0;for(let i=-3;i<4;i++)for(let j=-3;j<4;j++){const a=i*w/6,b=j*d/6;{const X=x+a*Math.cos(q)-b*Math.sin(q),Z=z+a*Math.sin(q)+b*Math.cos(q);u|=inOk(X,Z,1.3)||inTs(X,Z,1.3)||inPl(X,Z,1.3)}}if(u)continue}
  if(sp&&sp[5]){OZ[sp[5]]={x,z,q,w,d,fl:sp[1],yg:hAt(x,z)+.3};front=0;if(!sp[1])continue}
  building(x,z,Math.cos(q),Math.sin(q),w,d,sp?sp[1]:oh?2+rng()*2.4|0:uz?A<90?3:3+rng()*4|0:md?4+rng()*4|0:fl,front,A<450&&(old&&rng()<.8||fl<4),o)}
 // ağaçlar
 const tree=(x,z,pine,k)=>{const C=chunk(x,z);(pine?C.t1:C.t2).push([x,hAt(x,z),z,k,rng()])};
 for(let i=0;i<100000;i++){const x=GX+300+rng()*(NX*G-900),z=GZ+60+rng()*(NZ*G-160),d=inland(x,z);if(d<14)continue;
  if(rng()>(isGreen(x,z)?1:.17)+.3*(ravine(x,z)>.3))continue;const R=nearRoad(x,z,1);if(R.d<2.6||!FREE(x,z,2)||hit(x,z,2)||degDist(x,z)<17||segDist(x,z,RW[0],RW[1])<130||BR.some(b=>Math.hypot(b.x-x,b.z-z)<30))continue;
  tree(x,z,rng()<.15+.45*sm(150,300,hAt(x,z)),.8+rng()*.6)}
 // orman, fındıklık ve bahçe ağaçları: yoğunluk haritasına göre, sabit ızgara üstünde dağınık
 {const st=TEL?25:13.5;let k=0;for(let zz=GZ+60;zz<GZ+NZ*G-120;zz+=st)for(let xx=GX+300;xx<GX+NX*G-320;xx+=st){k++;const x=xx+(h2(k,1.7)-.5)*st*1.1,z=zz+(h2(k,2.9)-.5)*st*1.1,d=inland(x,z);if(d<18)continue;const y=hAt(x,z),e=(hAt(x+18,z)-hAt(x-18,z))/36,f=(hAt(x,z+18)-hAt(x,z-18))/36,o=ormn(x,z,y,Math.hypot(e,f)),b=yapi(x,z),p=Math.max(sm(.2,.62,o),b>.03?.10+.20*Math.min(1,b*2):.035);if(h2(k,4.3)>p)continue;
   if(!FREE(x,z,2)||hit(x,z,2.4)||roadGap(x,z).d<3.4||degDist(x,z)<17||segDist(x,z,RW[0],RW[1])<130||BR.some(b=>Math.hypot(b.x-x,b.z-z)<30))continue;
   const C=chunk(x,z),pn=h2(k,5.9)<.05+.55*sm(170,380,y)*sm(.4,.8,o);(pn?C.t1:C.t2).push([x,y,z,b>.12?.55+h2(k,6.1)*.4:(TEL?1.25:.95)+h2(k,6.1)*.55,h2(k,7.7)])}}
 const ring=(l,n,a,b,p)=>{for(let i=0;i<n;i++){const t=rng()*6.28,q=a+rng()*(b-a),x=l.p[0]+Math.cos(t)*q,z=l.p[1]+Math.sin(t)*q;if(l.id==='kosk'&&q<95&&t>3.6&&t<5.6)continue;if(l.id==='ayasofya'&&(Math.cos(t)<-.75&&q<46||q<33&&Math.abs(Math.sin(t))>.8))continue;if(nearRoad(x,z,1).d>2.5&&!hit(x,z,2))tree(x,z,p,p?1.2+rng()*.7:.9+rng()*.5)}};
 {const r=RD.find(r=>r.tex==='park');for(let i=0;i<190;i++){const k=rng()*r.p.length|0,q=r.p[k],t=r.tan[k],u=(17+rng()*30)*(rng()<.5?-1:1),x=q[0]-t[1]*u,z=q[1]+t[0]*u;if(nearRoad(x,z,1).d>3&&!hit(x,z,2)&&!BR.some(b=>Math.hypot(b.x-x,b.z-z)<20))tree(x,z,rng()<.22,.7+rng()*.6)}}
 ring(L.kosk,150,24,130,1);ring(L.boztepe,60,42,120,1);ring(L.ayasofya,45,28,60,0);ring(L.gulbahar,12,26,38,0);
 const m=L.meydan.p,mt=(q,w,k)=>tree(m[0]+q*Math.cos(.2)-w*Math.sin(.2),m[1]+q*Math.sin(.2)+w*Math.cos(.2),0,k);for(const[q,w,k]of[[-40,18,1.5],[-26,20,1.7],[-12,19,1.4],[4,20,1.6],[20,19,1.5],[37,17,1.6],[30,-3,1.3],[-38,-19,1.2]])mt(q,w,k);for(const[q,w,k]of[[-22,-19,1.5],[-6,-20,1.7],[10,-19,1.4],[26,-20,1.6],[39,-17,1.3],[-36,6,1.3]])tree(m[0]+q*Math.cos(.2)-w*Math.sin(.2),m[1]+q*Math.sin(.2)+w*Math.cos(.2),1,k);{const p=T('A',583,413);tree(p[0],p[1],0,2.3)}
 for(const r of RD)if(r.t==='main')for(let i=3;i<r.p.length;i+=5)for(const k of[-1,1]){const q=r.p[i],t=r.tan[i],x=q[0]-t[1]*k*15,z=q[1]+t[0]*k*15;if(inland(x,z)>10&&nearRoad(x,z,1).d>2&&!hit(x,z,1.5))tree(x,z,0,.75+rng()*.2)}
}

const MAT={},GRN=new Float32Array(NX*NZ);
const TKR=['#d68850','#c8a04c','#bb6c58','#8aa58d','#6f97b3'];
function tokiKur(){for(const b of TOKI){const r=(u,v,w,d,fl,col)=>building(b.x+u*b.c-v*b.s,b.z+u*b.s+v*b.c,b.c,b.s,w,d,fl,0,0,{yg:b.yg,col,hip:true,rc:ROOF[b.i*3%4]}),q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([m,n])=>hAt(b.x+m*b.hw*b.c-n*b.hd*b.s,b.z+m*b.hw*b.s+n*b.hd*b.c));b.yg=(Math.min(...q)+Math.max(...q)*2)/3+.3;b.top=b.yg+b.fl*3+.8;const A='#efe9dd',C=b.t==='D'?TKR[b.i%2?0:1]:TKR[b.i%5];
  if(b.t==='K'){r(0,0,28,17,b.fl,A);r(0,0,15.6,28,b.fl,C)}else if(b.t==='S'){r(0,0,22,13.6,b.fl,A);r(0,0,12.4,22,b.fl,C)}else if(b.t==='R'){r(0,-2,51,13,b.fl,A);for(let k=0;k<4;k++)r(-19.2+k*12.8,2,6.8,13,b.fl,C)}else{r(0,0,31.6,12.4,b.fl,A);for(const k of[-1,1])r(k*8,0,8.6,15.6,b.fl,C)}}
 for(const b of TKC)building(b.x,b.z,b.c,b.s,60,24,2,-1,0,{of:true,hip:false,col:'#e8e2d4'})}
function buildWorld(scene){
 const ct_=cepheTex();MAT.fac=MKIND('duvar',{map:ct_.map,emissiveMap:ct_.emissiveMap,emissive:0xffffff,emissiveIntensity:0,vertexColors:true,roughness:1,metalness:1,roughnessMap:ct_.orm,metalnessMap:ct_.orm,normalMap:ct_.normalMap,normalScale:new THREE.Vector2(.9,.9)});
 const oo=ormTex(512,g=>{for(let r=0;r<4;r++)for(let c=0;c<8;c++){g.fillStyle='rgb(0,18,62)';g.fillRect(c*64+4,r*128+33,26,60);g.fillRect(c*64+33,r*128+33,31,60)}});MAT.of=MKIND('duvar',{map:office(0),emissiveMap:office(1),emissive:0xffffff,emissiveIntensity:0,vertexColors:true,roughness:1,metalness:1,roughnessMap:oo,metalnessMap:oo});
 const so=ormTex(512,g=>{for(let i=0;i<16;i++){const x=i%4*128,y=(i>>2)*128;g.fillStyle='rgb(0,120,0)';g.fillRect(x+3,y+5,122,31);g.fillStyle='rgb(0,14,70)';g.fillRect(x+7,y+42,70,70);g.fillRect(x+86,y+42,34,86)}});MAT.shop=MKIND('dukkan',{map:shops(0),emissiveMap:shops(1),emissive:0xffffff,emissiveIntensity:0,vertexColors:true,roughness:1,metalness:1,roughnessMap:so,metalnessMap:so});
 MAT.col=MKIND('duz',{vertexColors:true});MAT.cati=MKIND('cati',{map:TX.kiremit,normalMap:TX.kiremitN,normalScale:new THREE.Vector2(1.3,1.3),vertexColors:true,roughness:.82});
 MAT.gnd=MKIND('zemin',{vertexColors:true});
 fillCity();tokiKur();seraDoldur();
 // arazi
 const gA=rgb('#5f8f3f'),gB=rgb('#3f6f36'),gC=rgb('#86a552'),ur=rgb('#a8a396'),ro=rgb('#8d8779'),sea=rgb('#3e5b57'),n=CS/G;
 for(let cj=0;cj*n<NZ-1;cj++)for(let ci=0;ci*n<NX-1;ci++){const m=mb();m.f=[];let mx=-99;const iN=Math.min(n,NX-1-ci*n),jN=Math.min(n,NZ-1-cj*n);
  for(let j=0;j<=jN;j++)for(let i=0;i<=iN;i++){const I=ci*n+i,J=cj*n+j,k=J*NX+I,x=GX+I*G,z=GZ+J*G,y=H[k];mx=Math.max(mx,y);
   const hx=(H[J*NX+Math.max(0,I-1)]-H[J*NX+Math.min(NX-1,I+1)])/(2*G),hz=(H[Math.max(0,J-1)*NX+I]-H[Math.min(NZ-1,J+1)*NX+I])/(2*G),l=Math.hypot(hx,1,hz);
   m.p.push(x,y,z);m.n.push(hx/l,1/l,hz/l);m.u.push(x/9,z/9);
   const d=inland(x,z),a=noise(x*.02,z*.02),b=noise(x*.005,z*.005);let c=gA.map((v,q)=>lerp(lerp(v,gB[q],b),gC[q],a*.5));
   const rd=nearRoad(x,z,1).d,er=inEr(x,z)||inYz(x)?ERD(x,z)*(inYz(x)?.8:1):0,u=er||(inYz(x)?.12:1)*(1-sm(20,75,rd))*(1-.6*sm(800,2000,d))*(isGreen(x,z)||inSC(x,z)||(x>-1400&&x<-850&&z>-120&&z<620&&nearRoad(x,z,2,s=>RD[s[2]].tex!=='park').d<52)?0.12:1);if(FREE(x,z,0))c=c.map((v,q)=>lerp(v,er?ur[q]*.86:ur[q],er?u*.95:u*.8));
   {const yb=yapi(x,z)*(isGreen(x,z)?.25:1)*(rd<60?1:.55);if(yb>.02&&FREE(x,z,0)&&!er)c=c.map((v,q)=>lerp(v,ur[q]*.62,Math.min(.97,yb*1.15)))}m.f.push(FREE(x,z,0)?ormn(x,z,y,Math.hypot(hx,hz))*sm(3,16,rd):0);if(inCEN(x,z)&&rd<34&&d>30)c=ur.map((v,q)=>v*(.76+.1*a)*[.98,1.02,1.1][q]);if(d<34)c=ro.map((v,q)=>lerp(sea[q],v,sm(-40,5,d)));const R=sm(.45,.85,Math.hypot(hx,hz));c=c.map((v,q)=>lerp(v,ro[q],R*.7));GRN[k]=clamp((c[1]-.5*(c[0]+c[2])-.02)*18,0,1);m.c.push(...c)}
  if(mx<-9)continue;const W=iN+1;for(let j=0;j<jN;j++)for(let i=0;i<iN;i++){if(inSr(GX+(ci*n+i+.5)*G,GZ+(cj*n+j+.5)*G))continue;const a=j*W+i;const I0=ci*n+i,J0=cj*n+j;if(!FT[J0*NX+I0]){m.i.push(a,a+W,a+1,a+1,a+W,a+W+1);continue}
   const id=[],A4=[a,a+1,a+W,a+W+1];for(let q=0;q<=FN;q++)for(let p=0;p<=FN;p++){const f=p/FN,g=q/FN,I=I0*FN+p,J=J0*FN+q,key=J*FX+I;if((f===0||f===1)&&(g===0||g===1)){id.push(A4[(g?2:0)+(f?1:0)]);continue}let v=(m.fm??=new Map()).get(key);if(v===undefined){v=m.p.length/3;m.fm.set(key,v);const x=GX+I*G/FN,z=GZ+J*G/FN,B=[(1-f)*(1-g),f*(1-g),(1-f)*g,f*g],mx_=(A,s,o)=>A4.reduce((t,k,c)=>t+A[k*s+o]*B[c],0),e=G/FN,hx=(hAt(x-e,z)-hAt(x+e,z))/(2*e),hz=(hAt(x,z-e)-hAt(x,z+e))/(2*e),l=Math.hypot(hx,1,hz);m.p.push(x,FH[key],z);m.n.push(hx/l,1/l,hz/l);m.c.push(mx_(m.c,3,0),mx_(m.c,3,1),mx_(m.c,3,2));m.u.push(x/9,z/9);m.f.push(mx_(m.f,1,0))}id.push(v)}
   for(let q=0;q<FN;q++)for(let p=0;p<FN;p++){const o=q*(FN+1)+p,b=id[o],c=id[o+1],d=id[o+FN+1],e=id[o+FN+2];m.i.push(b,d,c,c,d,e)}}
  if(!m.i.length)continue;const x=GX+(ci+.5)*CS,z=GZ+(cj+.5)*CS,C=chunk(x,z);C.terr=mesh(m,MAT.gnd);C.terr.geometry.setAttribute('aF',new THREE.Float32BufferAttribute(m.f,1));scene.add(C.terr)}
 // haritanın dışına uzanan tepeler: güney ve yanlarda boşluk deniz gibi görünmesin
 {const X0=GX,X1=GX+(NX-1)*G,Z1=GZ+(NZ-1)*G,Z0=GZ,xs=[],zs=[],m=mb(),aF=[];for(const q of[6400,5200,4100,3200,2400,1700,1150,750,450,220,70])xs.push(X0-q);for(let x=X0;x<=X1;x+=G*2)xs.push(x);if(xs.at(-1)<X1)xs.push(X1);for(const q of[70,220,450,750,1150,1700,2400,3200,4100,5200,6400])xs.push(X1+q);
  for(let z=Z0;z<=Z1;z+=G*2)zs.push(z);if(zs.at(-1)<Z1)zs.push(Z1);for(const q of[70,220,450,750,1150,1700,2400,3200,4100,5200,6400])zs.push(Z1+q);
  const id=new Map(),V=(i,j)=>{const k=i*1000+j;let v=id.get(k);if(v!=null)return v;const x=xs[i],z=zs[j],ex=clamp(x,X0,X1),ez=clamp(z,Z0,Z1),d=Math.hypot(x-ex,z-ez),nl=inland(ex,ez-1)+Math.max(0,z-Z1),h0=hAt(ex,ez-.01),t=noise(x*.0011+40,z*.0011)*.62+noise(x*.0031,z*.0031+9)*.38;
   let y=nl<0?-8:Math.max(4,lerp(h0,(60+Math.max(0,t-.25)*880)*sm(-50,2200,nl)+(nl>900?420*sm(4000,6400,d):0),sm(0,2600,d)));v=m.p.length/3;m.p.push(x,y-(d?0:.6),z);m.c.push(...gB.map((c,q)=>lerp(c,gA[q],noise(x*.004,z*.004)*.6)));m.u.push(0,0);aF.push(nl<0?0:.35+.65*sm(.3,.6,noise(x*.0022+3,z*.0022)));id.set(k,v);return v};
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){if(xs[i]>=X0&&xs[i+1]<=X1&&zs[j+1]<=Z1)continue;const a=V(i,j),b=V(i+1,j),c=V(i,j+1),d=V(i+1,j+1);if([a,b,c,d].every(k=>m.p[k*3+1]<-7))continue;m.i.push(a,c,b,b,c,d)}
  m.n=m.p.map((_,k)=>k%3===1?1:0);const o=mesh(m,MAT.gnd);o.geometry.computeVertexNormals();o.geometry.setAttribute('aF',new THREE.Float32BufferAttribute(aF,1));scene.add(o)}
 // yollar
 const RM={};for(const t of['walk','park'])RM[t]=roadMat(roadTex(t),-3,1.2);RM.cobble=roadMat(TX.parke,-3,1,TX.parkeN);for(const t of['main','street'])RM[t]=roadMat(asphalt(t),-3);
 MAT.pave=roadMat(paving(),-1,1);MAT.pave.side=THREE.DoubleSide;MAT.zebra=SM_({color:'#dedcd2',polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6});
 const SW=SM_({color:'#b9b3a7',polygonOffset:true,polygonOffsetFactor:-1.5,polygonOffsetUnits:-1.5});
 RM.lane=roadMat(asphalt('lane'),-2.4);
 const strip=(r,w,key,o)=>{const A=w>18?6:w>7?4:2,M=r.p.length,row=(m,i)=>{const q=r.p[i],t=r.tan[i];for(let k=0;k<=A;k++){const u=k/A-.5,x=q[0]-t[1]*u*w,z=q[1]+t[0]*u*w;m.p.push(x,yH(x,z)+o,z);m.n.push(0,1,0);m.c.push(1,1,1);m.u.push(k/A*(key==='cobble'?w/3.4:key==='swd'?w/4:1),i*r.st/(key==='swd'?4:key==='walk'?8:key==='cobble'?3.4:key==='park'?12:24))}};
  let C=null,m;for(let i=0;i<M-1;i++){const c=chunk(...r.p[i]);if(c!==C){C=c;m=(c.rd??={})[key]??=mb();row(m,i)}const a=m.p.length/3-A-1;row(m,i+1);for(let k=0;k<A;k++){const e=a+k;m.i.push(e,e+1,e+A+1,e+1,e+A+2,e+A+1)}}};
 RD.forEach((r,i)=>{if(r.t==='bridge')return;if(r.t==='walk'&&!r.tex)strip(r,r.w+9,'swd',.14);strip(r,r.w,r.tex||r.t,({lane:.2,street:.25,walk:.27,main:.29})[r.t]+(i%7)*.003)});
 // çıkmaz sokak uçları: dönüş cebi
 {const pm=[];RD.forEach((r,ri)=>{if(r.t!=='lane'&&r.t!=='street')return;for(const e of[0,1]){const q=e?r.p.at(-1):r.p[0],t=e?r.tan.at(-1):r.tan[0].map(v=>-v),R0=r.w/2+2.1,cx=q[0]+t[0]*1.2,cz=q[1]+t[1]*1.2,g=roadGap(cx,cz,ri);if(g.ri>=0&&g.d<R0+2.5||inSr(...q)||!FREE(cx,cz,3)||inland(cx,cz)<R0+4||hit(cx,cz,R0+1.4))continue;
   const C=chunk(...q),m=(C.rd??={}).lane??=mb(),b=m.p.length/3,N_=24,yk=(x,z)=>yH(x,z)+(r.t==='street'?.262:.212),pt=(k,R)=>{const a=k/N_*6.28318;return[cx+Math.cos(a)*R,cz+Math.sin(a)*R]};m.p.push(cx,yk(cx,cz),cz);m.n.push(0,1,0);m.c.push(1,1,1);m.u.push(.36,0);for(let k=0;k<=N_;k++){const p=pt(k,R0);m.p.push(p[0],yk(...p),p[1]);m.n.push(0,1,0);m.c.push(1,1,1);m.u.push(.36+.09*Math.cos(k/N_*6.283),.10*Math.sin(k/N_*6.283));if(k)m.i.push(b,b+k+1,b+k)}
   pm.push([C,(P,N,U,I)=>{let pr=-1;for(let k=0;k<=N_;k++){const a=k/N_*6.28318,c=Math.cos(a),s=Math.sin(a);if(c*t[0]+s*t[1]<-Math.sqrt(Math.max(0,1-((r.w/2-.1)/R0)**2))){pr=-1;continue}const A=pt(k,R0),B=pt(k,R0+1.3),D_=pt(k,R0+2.2),ya=yk(...A),yb=yk(...B),q_=P.length/3,v=k*.35;P.push(A[0],ya-.06,A[1],A[0],ya+.15,A[1],A[0],ya+.15,A[1],B[0],yb+.17,B[1],B[0],yb+.17,B[1],D_[0],yH(...D_)-.06,D_[1]);N.push(-c,0,-s,-c,0,-s,0,1,0,0,1,0,c*.45,.89,s*.45,c*.45,.89,s*.45);U.push(0,v,.09,v,.09,v,.55,v,.15,v,.03,v);if(pr>=0)for(const[x,y]of[[0,1],[2,3],[4,5]])I.push(pr+x,q_+x,pr+y,pr+y,q_+x,q_+y);pr=q_}}])}});
  for(const[C,f]of pm)(C.cep??=[]).push(f)}
 RD.forEach((r,ri)=>{if(r.t==='bridge'||(r.t==='walk'&&!r.tex)||r.tex==='park'||r.n==='Güzelhisar')return;for(let i=0;i<r.p.length-1;i++){const C=chunk(...r.p[i]);(C.sg??=[]).push([ri,i])}});
 RM.sw=SW;RM.swd=SM_({map:(()=>{const t=cvs(512,512,g=>{g.fillStyle='#77756f';g.fillRect(0,0,512,512);for(let r=0;r<8;r++)for(let c=-1;c<5;c++){const v=140+h2(r+3,c+9)*38|0;g.fillStyle=`rgb(${v},${v-2},${v-8})`;g.fillRect(c*128+(r%2)*64+2,r*64+2,124,60)}for(let i=0;i<9000;i++){const v=90+h2(i,1)*120|0;g.fillStyle=`rgba(${v},${v},${v-6},.22)`;g.fillRect(h2(i,2)*512,h2(i,3)*512,2,2)}});t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t})(),polygonOffset:true,polygonOffsetFactor:-1.2,polygonOffsetUnits:-1.2});for(const C of CH.values())if(C.rd){for(const k in C.rd)C.g.add(mesh(C.rd[k],RM[k]));delete C.rd}
 for(const C of CH.values()){if(C.w.i.length)C.w2.i.length&&C.near.push(C.g.add(mesh(C.w2,MAT.of)).children.at(-1)),C.near.push(C.g.add(mesh(C.w,MAT.fac)).children.at(-1),C.g.add(mesh(C.r,MAT.col)).children.at(-1));if(C.rt.i.length)C.near.push(C.g.add(mesh(C.rt,MAT.cati)).children.at(-1));if(C.s.i.length)C.g.add(C.shop=mesh(C.s,MAT.shop));
  {const a=[...C.t1.map(t=>[t[0],t[1]-.2,t[2],AGW[3]*t[3]*(.8+t[4]*.4),t[4],3]),...C.t2.map(t=>{const s=t[4]<.45?0:t[4]<.72?1:2;return[t[0],t[1]-.2,t[2],AGW[s]*t[3]*(.85+((t[4]*9.7)%1)*.35),(t[4]*5.3)%1,s]})];if(a.length){const o=agaclar(a);C.g.add(o);C.near.push(o)}}catiKur(C,scene);delete C.w;delete C.rt;delete C.r;delete C.s;scene.add(C.g)}
}
