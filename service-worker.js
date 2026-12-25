const CACHE="starship-tracker-v300";
const ASSETS=["./starbase.html","./base.css","./base.js","./stats.js","./lab.js","./account.js","./data/push-config.json","./raptor.html","./raptor.css","./raptor.js","./ship3d.js","./rehearsal.js","./operaciones.html","./operations.css","./operations.js","./review.js","./review.css","./earth-lite.js","./airspace.js","./data/airspace.json","./tracker.css","./push.js","./activity.js","./","./index.html","./explorar.html","./home.css","./home.js","./photos/ship.jpg","./photos/booster.jpg","./photos/tower.jpg","./photos/earth.jpg","./vehiculo.html","./vehicle-detail.js","./data/vehicles.json","./data/flights.json","./styles.css","./app.js","./public-data.js","./data-quality.js","./data/platforms-index.json","./manifest.webmanifest","./icon.svg","./historial.html","./history.js","./mission.html","./mission.js","./mission-tools.js","./mission-tools.css","./mission-ops.js","./telemetry-config.js","./telemetry.js","./globe3d.js","./compare.html","./compare.js","./nav.js","./countdown.js","./platforms.html","./platforms.js","./alertas.html","./alertas.js","./intelligence.html","./intelligence.js","./data/sources.json","./data/updates.json","./data/countdown.json"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(async cache=>{
  // Los fallos de descarga de una foto no bloquean la instalación de la aplicación.
  const optional=asset=>asset.startsWith("./photos/")||asset.startsWith("./data/");
  await cache.addAll(ASSETS.filter(asset=>!optional(asset)));
  await Promise.allSettled(ASSETS.filter(optional).map(asset=>cache.add(asset)));
}).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("starship-tracker-v")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET")return;
 const url=new URL(event.request.url);
 if(url.origin!==self.location.origin || url.pathname.endsWith("/version.json"))return;
 // La copia de instalación solo sirve de respaldo. El reloj comprueba su caducidad.
 if(url.pathname.endsWith("/data/countdown.json")){
  event.respondWith(fetch(event.request,{cache:"no-store"}).catch(()=>caches.match("./data/countdown.json")));
  return;
 }
 event.respondWith((async()=>{
  try{
   const response=await fetch(event.request,{cache:"no-store"});
   if(response.ok){
    try{
     const cache=await caches.open(CACHE);
     await cache.put(event.request,response.clone());
    }catch{ /* Un fallo de almacenamiento no invalida una respuesta de red. */ }
   }
   return response;
  }catch(error){
   const cached=await caches.match(event.request);
   if(cached)return cached;
   if(url.search && /\.(js|css|html|json)$/.test(url.pathname)){
    const asset=await caches.match(new URL(url.pathname,url.origin).href);
    if(asset)return asset;
   }
   if(event.request.mode==="navigate"){
    const home=await caches.match("./index.html");
    if(home)return home;
   }
   return new Response("Contenido no disponible sin conexión.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
  }
 })());
});
self.addEventListener("push",event=>{
 let data={};
 try{data=event.data?.json()||{};}catch{}
 event.waitUntil(self.registration.showNotification("Starship Tracker",{
  body:String(data.title||"Hay novedades en el centro de alertas.").slice(0,180),
  data:{starbase:data.target==="starbase"},tag:String(data.id||"tracker").slice(0,128),icon:"./icon.svg"
 }));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const target=new URL(event.notification.data?.starbase?"starbase.html":"alertas.html",self.registration.scope).href;
 event.waitUntil((async()=>{
   const pages=await self.clients.matchAll({type:"window",includeUncontrolled:true});
   const page=pages.find(p=>p.url===target);
   return page?page.focus():self.clients.openWindow(target);
 })());
});
