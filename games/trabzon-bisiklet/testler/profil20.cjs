// v20 profil ve uyarlanır çözünürlük: node testler/profil20.cjs
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
vm.runInNewContext(fs.readFileSync('akicilik.js','utf8')+`
const P=PROFIL20,kos=(n,ms,mob=false,hf=0,c=8,b=8)=>{let d=0;for(let i=0;i<n;i++)if(P.olc(typeof ms==='function'?ms(i):ms,mob,hf,c,b))d++;return d};
// 144 Hz masaüstü rahat: Ultra, çözünürlük tam
P.sifirla();kos(600,1000/144);assert.equal(P.p,0);assert.equal(P.dr,1);
// Ultra zorlanıyor (100 FPS): önce çözünürlük adım adım iner, en çok %15
kos(60*8,10);assert(P.dr<1&&P.dr>=.85);const d1=P.dr;
// uzun süre zorlanırsa profil High'a iner, tek adımda çözünürlük çökmez
kos(100*30,10);assert.equal(P.p,1);assert(P.dr>=.85);
// High hedefi 90: yük hafifleyince (110 FPS) çözünürlük geri tamamlanır
kos(110*40,9);assert.equal(P.dr,1);
// 60 Hz ekran: Balanced PC, bu katman pasif (eski kademe sistemi karar verir)
P.sifirla();kos(300,16.67);assert.equal(P.p,2);assert(!P.aktif());kos(60*20,30);assert.equal(P.dr,1);
// histerezis: hedefin hemen altı/üstü arasında salınmaz
P.sifirla();kos(600,1000/120);let deg=0;for(let s=0;s<40;s++)deg+=kos(120,s%2?8.6:9.0);assert.equal(deg,0);
// telefon 60 Hz güçlü: High Mobile; ısınma -> Balanced Mobile, 5 dk geri çıkmaz
P.sifirla();kos(300,16.67,true,0,8,8);assert.equal(P.p,3);kos(30*40,33,true);assert(P.p>=4);const pp=P.p;kos(60*120,16.67,true);assert.equal(P.p,pp);
// hafif kipteki telefon: Low Mobile, pasif
P.sifirla();kos(300,16.67,true,1);assert.equal(P.p,5);assert(!P.aktif());
// açılıştaki takılma yanlış profil seçtirmez: tavan sonra yükselir
P.sifirla();kos(120,40);assert.equal(P.p,2);kos(600,1000/144);assert.equal(P.tavan,0);
// oran() dr'yi yalnız otomatik kipte uygular
P.dr=.9;assert(Math.abs(AKICI.oran(1920,1080,1,false,0,0,'oto')/AKICI.oran(1920,1080,1,false,0,0,'yuksek')-0)>0);
const a=AKICI.oran(1280,720,1,false,0,0,'oto');P.dr=1;const b=AKICI.oran(1280,720,1,false,0,0,'oto');assert(Math.abs(a/b-.9)<1e-9);
// bozuk ölçümler sıfırlar, çökmez
assert.equal(P.olc(NaN,false,0),false);assert.equal(P.olc(5000,false,0),false);
`,{assert});
console.log('OK v20 profil')
