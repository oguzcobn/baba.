const version='baba-roman-kiyi-v14',root=new URL('./',self.location).href;
const files=['','index.html','kitaplik.html','oku.html','catalog.css','falezde-sabah.html','netflix.css?v=13',...Array.from({length:10},(_,i)=>'falez/s2-'+String(i+1).padStart(2,'0')+'.jpg'),...['hero','poster','01','02','03','04','05','06','07','08','09','10'].map(n=>'falez/'+n+'.jpg'),'netflix.js?v=14','catalog.js?v=13','film/cover.webp','language.js?v=12','book-en.js?v=12','book.js?v=12','book-id.js','edition-reader.js?v=9','editions.js?v=8','editions.css',...Array.from({length:196},(_,i)=>'film/'+String(i+1).padStart(3,'0')+'.webp')];
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files.map(f=>new Request(root+f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('baba-roman-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET'||!req.url.startsWith(root))return;
 e.respondWith((async()=>{
 const cache=await caches.open(version);
 if(req.mode==='navigate'){
 try{const res=await fetch(req,{cache:'no-cache'});if(res.ok)return res}catch{}
 return await cache.match(req,{ignoreSearch:true})||Response.error();
 }
 return await cache.match(req)||fetch(req);
 })());
});
