// Almacén de fotos y audios (lo usan la app y el service worker)
function idb(store,mode,fn){
  return new Promise((ok,ko)=>{
    const open=indexedDB.open('misnotas',1);
    open.onupgradeneeded=()=>{open.result.createObjectStore('files');open.result.createObjectStore('inbox',{autoIncrement:true})};
    open.onerror=()=>ko(open.error);
    open.onsuccess=()=>{
      const db=open.result,tx=db.transaction(store,mode),req=fn(tx.objectStore(store));
      tx.oncomplete=()=>{db.close();ok(req&&req.result)};
      tx.onabort=tx.onerror=()=>{db.close();ko(tx.error)};
    };
  });
}
