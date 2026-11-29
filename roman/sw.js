const cache='baba-roman-v1',root=new URL('./',self.location).href;
self.addEventListener('install',event=>event.waitUntil(caches.open(cache).then(c=>c.addAll([root,root+'index.html',root+'reader.js'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET'||!event.request.url.startsWith(root))return;event.respondWith(fetch(event.request).catch(async()=>await caches.match(event.request)||await caches.match(event.request.mode==='navigate'?root:event.request.url)||Response.error()))});
