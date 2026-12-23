const CACHE="starship-tracker-v73";
const ASSETS=["./","./index.html","./vehiculo.html","./vehicle-detail.js","./data/vehicles.json","./data/flights.json","./styles.css","./app.js","./public-data.js","./data-quality.js","./data/platforms-index.json","./manifest.webmanifest","./icon.svg","./historial.html","./history.js","./mission.html","./mission.js","./mission-ops.js","./telemetry-config.js","./telemetry.js","./globe3d.js","./compare.html","./compare.js","./nav.js","./countdown.js","./platforms.html","./platforms.js","./alertas.html","./alertas.js","./intelligence.html","./intelligence.js","./data/sources.json","./data/updates.json","./data/countdown.json"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET")return;
 const url=new URL(event.request.url);
 if(url.origin!==self.location.origin)return;
 // El contador cambia durante la campaña: nunca guardar su JSON en Cache Storage.
 if(url.pathname.endsWith("/data/countdown.json")){
  event.respondWith(fetch(event.request,{cache:"no-store"}).catch(()=>caches.match("./data/countdown.json")));
  return;
 }
 event.respondWith((async()=>{
  try{
   const response=await fetch(event.request,{cache:"no-store"});
   if(response.ok){const cache=await caches.open(CACHE);await cache.put(event.request,response.clone());}
   return response;
  }catch(error){
   const cached=await caches.match(event.request);
   if(cached)return cached;
   if(event.request.mode==="navigate"){
    const home=await caches.match("./index.html");
    if(home)return home;
   }
   return new Response("Contenido no disponible sin conexión.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
  }
 })());
});
