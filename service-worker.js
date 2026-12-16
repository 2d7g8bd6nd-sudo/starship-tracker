const CACHE="starship-tracker-v52";
const ASSETS=["./","./index.html","./vehiculo.html","./vehicle-detail.js","./data/vehicles.json","./data/flights.json","./styles.css","./app.js","./data-quality.js","./data/platforms-index.json","./manifest.webmanifest","./icon.svg","./historial.html","./history.js","./mission.html","./mission.js","./compare.html","./compare.js","./nav.js","./countdown.js","./platforms.html","./platforms.js","./alertas.html","./alertas.js","./intelligence.html","./intelligence.js","./data/sources.json","./data/updates.json"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS))));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key))))));
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET")return;
 const url=new URL(event.request.url);
 if(url.pathname.endsWith("/data/updates.json")){
  event.respondWith(fetch(event.request,{cache:"no-store"}).then(response=>{
   if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}
   return response;
  }).catch(()=>caches.match(event.request)));
  return;
 }
 event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
});