// Both the service worker and the inbox use the same local records.
// Retain the previous cache for existing installations and storage failures.
(()=>{
 let opening;
 function db(){
   return opening ||= new Promise((resolve,reject)=>{
     const request=indexedDB.open("tracker-notices",1);
     request.onupgradeneeded=()=>request.result.createObjectStore("messages",{keyPath:"key"});
     request.onsuccess=()=>resolve(request.result);
     request.onerror=request.onblocked=()=>reject(Error("Historial no disponible"));
   });
 }
 async function transaction(mode,fn){
   const connection=await db();
   return new Promise((resolve,reject)=>{
     const tx=connection.transaction("messages",mode);
     const req=fn(tx.objectStore("messages"));
     tx.oncomplete=()=>resolve(req.result);
     tx.onabort=()=>reject(tx.error);
   });
 }
 async function cache(){return caches.open("tracker-inbox");}
 async function cached(key){
   const value=await (await cache()).match(key);
   if(value)return value.json();
 }
 async function get(key){
   const record=await transaction("readonly",s=>s.get(key)).catch(()=>null);
   return record?.data||await cached(key).catch(()=>null);
 }
 async function put(key,data){
   const writes=await Promise.allSettled([
     transaction("readwrite",s=>s.put({key,data})),
     cache().then(c=>c.put(key,Response.json(data)))
   ]);
   if(writes.every(x=>x.status==="rejected"))throw Error("No se pudo guardar el aviso");
 }
 async function all(){
   const [stored,legacy]=await Promise.allSettled([
     transaction("readonly",s=>s.getAll()),
     cache().then(async c=>Promise.all((await c.keys()).map(async k=>({key:k.url,data:await cached(k.url).catch(()=>null)}))))
   ]);
   if(stored.status==="rejected"&&legacy.status==="rejected")throw Error("Historial local no disponible");
   const merged=new Map();
   for(const {key,data} of [...legacy.value||[],...stored.value||[]]){
     if(typeof data?.path!=="string"||typeof data.title!=="string"||!Number.isFinite(data.at))continue;
     merged.set(key,{key,data:{...data,read:!!(merged.get(key)?.data.read||data.read)}});
   }
   return [...merged.values()];
 }
 globalThis.trackerNotices={get,put,all};
})();
