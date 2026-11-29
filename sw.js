const prefix='lila-jardin-'+self.registration.scope+'-';
const cacheName=prefix+'13';
const files=['./','./index.html','./jeu.js?v=13','./install.js?v=13','./manifest.webmanifest','./icon192.png','./icon512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith((async()=>{const c=await caches.open(cacheName);if(e.request.mode==='navigate'){try{const r=await fetch(e.request,{cache:'no-store'});if(r.ok)await c.put('./index.html',r.clone());return r}catch{return (await c.match('./index.html'))||Response.error()}}return (await c.match(e.request))||fetch(e.request)})())});
