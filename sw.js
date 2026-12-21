importScripts('db.js');
const CACHE='misnotas-v20';
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(url.origin!==location.origin) return;
  // Contenido que llega con "Compartir" desde WhatsApp, Telegram, la grabadora...
  if(e.request.method==='POST'&&url.pathname.endsWith('/share')){
    e.respondWith((async()=>{
      try{
        const f=await e.request.formData();
        const item={title:f.get('title')||'',text:[f.get('text'),f.get('url')].filter(Boolean).join(' '),files:f.getAll('files')};
        await idb('inbox','readwrite',s=>s.add(item));
        return Response.redirect('./',303);
      }catch(err){return Response.redirect('./?error=compartir',303)}
    })());
    return;
  }
  if(e.request.method!=='GET') return;
  // Primero la red (para recibir actualizaciones); sin conexión, la copia guardada
  e.respondWith(fetch(e.request.url,{cache:'no-cache'}).then(r=>{
    if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}
    return r;
  }).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
