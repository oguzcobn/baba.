'use strict';
const languageURL=new URL(location.href);
let romanLanguage='tr';
try{romanLanguage=localStorage.getItem('roman.language')||'tr'}catch{}
if(['en','tr'].includes(languageURL.searchParams.get('lang')))romanLanguage=languageURL.searchParams.get('lang');
if(romanLanguage!=='en')romanLanguage='tr';
try{localStorage.setItem('roman.language',romanLanguage)}catch{}
document.documentElement.lang=romanLanguage;
document.write(romanLanguage==='en'?'<script src="book-en.js?v=12"><\/script>':'<script src="book.js?v=12"><\/script>');
const labels={
 'Roman Kitaplığı':'Novel Library','Kitaplar':'Books','Okuma listem':'My reading list','Kitap rafı':'Bookshelf','Kitap ara':'Search books','Kitap seç':'Choose a book','Kitap ekle':'Add a book','Kıyı Boyu senaryo dosyasını seç (.html)':'Select a Kıyı Boyu manuscript (.html)','BABA.’ya dön ↗':'Back to BABA. ↗','Kitabı incele ↗':'Explore the book ↗','Romanı oku →':'Read the novel →','Listeme ekle':'Save to my list','Listemden çıkar':'Remove from my list','Gösterilecek kitap bulunamadı.':'No books found.','Kitap sayfasından “Listeme ekle” ile ilk kitabını seçebilirsin.':'Open a book and choose “Save to my list” to get started.','Çağdaş kurgu · Yolculuk':'Contemporary fiction · Travel','Sezonu oku ↗':'Read season ↗','Bölümler':'Episodes','Sezon seç':'Select season','Kıyı Boyu sezonları':'Kıyı Boyu seasons','Kapat':'Close','Kapat ×':'Close ×','Okuma odası':'Reading room','Gece modu':'Night mode','Gündüz modu':'Day mode','Sinema modu':'Cinema mode','Karakter albümü':'Character album','Karakter albümü ↗':'Character album ↗','Albümü kapat':'Close album','Karakter':'Character','Karakterin sahne fotoğrafları':'Character gallery','Bu sahneyi oku →':'Read this scene →','← Geri':'← Previous','İleri →':'Next →','Sade kitap':'Text only','Sinematik kitap':'Cinematic edition','Atmosferi aç':'Enable ambience','Atmosferi kapat':'Mute ambience','Sesli oku':'Read aloud','Anlatımı durdur':'Stop narration','Karakter ansiklopedisi':'Character guide','Hikâye haritası':'Story map','Şematik rota · Bir durağa dokunarak sahneye geç.':'Tap a stop on the route to open its scene.','Zaman çizelgesi':'Timeline','Çevrimdışı okumaya hazır.':'Ready to read offline.','Çevrimdışı kayıt bu tarayıcıda kullanılamıyor.':'Offline storage is unavailable in this browser.','Antalya’dan San Francisco’ya · Berk’in fotoğraf günlüğü':'From Antalya to San Francisco · Berk’s photographic journal','Bu tarayıcı tam ekranı desteklemiyor.':'Fullscreen is unavailable in this browser.','Cihazda konuşma desteği bulunamadı.':'Speech synthesis is unavailable on this device.','Türkçe anlatım için cihazın konuşma seslerini kontrol edin.':'Check the English voices installed on your device.'
};
function englishLabel(text){
 const s=text.trim();if(labels[s])return text.replace(s,labels[s]);
 return text.replace(/SEZON (?=\d)/g,'SEASON ').replace(/(\d+)\. sezon/g,'Season $1').replace(/(\d+) BÖLÜM/g,'$1 EPISODES').replace(/(\d+) SAHNE/g,'$1 SCENES').replace(/^KARE /,'FRAME ').replace(/^SAYFA /,'PAGE ').replace(/(\d+) sahne/g,'$1 scenes').replace('Çağdaş kurgu · Yolculuk','Contemporary fiction · Travel').replace(/(\/\s*)(Durgun|Yağmur|Rüzgâr|Sis|Kar)$/,(s,p,w)=>p+({Durgun:'Calm',Yağmur:'Rain',Rüzgâr:'Wind',Sis:'Fog',Kar:'Snow'})[w])
}
function localize(node){
 if(node.nodeType===3){const newText=englishLabel(node.data);if(newText!==node.data)node.data=newText;return}
 if(node.nodeType!==1||['STYLE','SCRIPT'].includes(node.tagName))return;
 for(const key of ['aria-label','placeholder'])if(node.hasAttribute(key))node.setAttribute(key,englishLabel(node.getAttribute(key)));
 node.childNodes.forEach(localize)
}
document.addEventListener('DOMContentLoaded',()=>{
 const toggle=document.createElement('button');toggle.type='button';toggle.textContent=romanLanguage==='en'?'Türkçe':'English';toggle.lang=romanLanguage==='en'?'tr':'en';toggle.className='roman-language';
 document.querySelector('body>header').append(toggle);
 toggle.onclick=()=>{const url=new URL(location.href);url.searchParams.set('lang',toggle.lang);if(url.pathname.endsWith('/oku.html')){const frame=document.querySelector('#counter')?.textContent.split('/')[0].trim();if(Number(frame)>0)url.searchParams.set('sahne',frame)}location.assign(url)};
 if(romanLanguage==='en'){
 localize(document.body);new MutationObserver(records=>records.forEach(r=>{if(r.type==='characterData')localize(r.target);else r.addedNodes.forEach(localize)})).observe(document.body,{childList:true,characterData:true,subtree:true})
 }
});
