const name='baba-roman-kiyi-v3',root=new URL('./',self.location).href;
const files=['','index.html','book.js','reader.js','viewer.js','three.min.js',...Array.from({length:80},(_,i)=>'stills/'+String(i+1).padStart(2,'0')+'.jpg')];
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files.map(f=>root+f))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.delete('baba-roman-v1').then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(root))return;e.respondWith(caches.open(name).then(async c=>await c.match(e.request)||await fetch(e.request)))});
