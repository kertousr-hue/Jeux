import {defineConfig} from 'vite';
import {readFileSync} from 'node:fs';
export default defineConfig({base:'./',build:{outDir:'dist'},plugins:[{name:'offline-kingdom',generateBundle(_,bundle){
 for(const name of ['icon192.png','icon512.png','manifest.webmanifest','secours.html'])this.emitFile({type:'asset',fileName:name,source:readFileSync(new URL('./'+name,import.meta.url))});
 const files=['./','./index.html','./icon192.png','./icon512.png','./manifest.webmanifest','./secours.html',...Object.keys(bundle).filter(x=>x.startsWith('assets/')).map(x=>'./'+x)];
 const version=Object.keys(bundle).filter(x=>x.startsWith('assets/')).join('|');
 const source=`const prefix='lila-jardin-'+self.registration.scope+'-';const name=prefix+${JSON.stringify(version)};const files=${JSON.stringify(files)};
 self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
 self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
 self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith((async()=>{const c=await caches.open(name);if(e.request.mode==='navigate'){try{return await fetch(e.request)}catch{return (await c.match('./index.html'))||Response.error()}}return (await c.match(e.request))||fetch(e.request)})())});
 `;
 this.emitFile({type:'asset',fileName:'sw.js',source});
}}]});
