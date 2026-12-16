const CACHE='entrelineas-v2';
const FILES=['./','index.html','app.css','core.js','binder.js','editor.js','sheets.js','boards.js','views.js','export.js','ai.js','main.js','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k.startsWith('entrelineas-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==location.origin)return; // la API de Claude y demás: sin tocar
  // Primero la red (así llegan las mejoras); sin conexión, la copia guardada
  e.respondWith(fetch(req,{cache:'no-cache'}).then(r=>{
    if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(req,copy))}
    return r;
  }).catch(()=>caches.match(req,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))));
});
