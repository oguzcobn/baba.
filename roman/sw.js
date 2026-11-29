const name='baba-roman-kiyi-v6',root=new URL('./',self.location).href;
const files=['','index.html','oku.html','catalog.css','catalog.js','book.js','edition-reader.js','editions.js','editions.css',...Array.from({length:80},(_,i)=>'stills/'+String(i+1).padStart(2,'0')+'.jpg')];
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files.map(f=>root+f))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all(['baba-roman-v1','baba-roman-kiyi-v2','baba-roman-kiyi-v3','baba-roman-kiyi-v4','baba-roman-kiyi-v5'].map(k=>caches.delete(k))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(root))return;e.respondWith(caches.open(name).then(async c=>await c.match(e.request,{ignoreSearch:e.request.mode==='navigate'})||await fetch(e.request)))});
