const prefix='lila-jardin-'+self.registration.scope+'-';
const cacheName=prefix+'12';
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(['./','./index.html','./jeu.js','./install.js','./manifest.webmanifest','./icon192.png','./icon512.png'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===self.location.origin)e.respondWith(caches.open(cacheName).then(async c=>(await c.match(e.request))||fetch(e.request).catch(err=>{if(e.request.mode==='navigate')return c.match('./index.html');throw err})))});
