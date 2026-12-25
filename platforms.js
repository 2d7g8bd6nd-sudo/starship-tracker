// STARSHIP TRACKER · Estado de plataformas Starship
// Clasificación de seguimiento basada en documentación oficial de SpaceX, FAA y LED.
// "Operativa" indica uso para vuelos Starship, no garantía de disponibilidad en cada fecha.
const platforms=[
{id:"pad2",lat:25.996770,lng:-97.157990,coordNote:"Coordenada del emplazamiento",name:"Starbase · Pad 2",code:"OLP-B",region:"Boca Chica · Texas, EE. UU.",status:"operational",statusLabel:"OPERATIVA",tag:"PLATAFORMA DE VUELO ACTUAL",description:"Segunda plataforma orbital de Starbase y punto de salida de los vuelos más recientes de Starship V3. Dispone de torre de integración y captura, sistema de diluvio y deflector de llamas.",activity:"Despegue de Flight 16 el 21 de diciembre y recuperación de ambas etapas. La plataforma continúa siendo la instalación de lanzamiento activa mientras Pad 1 se reconstruye.",next:"Continuidad de operaciones y preparación de los siguientes vuelos.",regulatory:"Operaciones de vuelo Starship realizadas desde esta plataforma.",sources:[["SpaceX · Starship launches","https://www.spacex.com/launches/"],["Starship Desk · estado de plataformas (seguimiento independiente)","https://starshipdesk.com/"]]},
{id:"pad1",lat:25.9962,lng:-97.154423,coordNote:"Coordenada del emplazamiento",name:"Starbase · Pad 1",code:"OLP-A",region:"Boca Chica · Texas, EE. UU.",status:"repair",statusLabel:"RECONSTRUCCIÓN",tag:"MODERNIZACIÓN DE LA PLATAFORMA",description:"Primera plataforma orbital de Starship. Tras su último vuelo, está siendo reconstruida con una nueva configuración de deflector de llamas y zanja de evacuación para adaptarse a las operaciones de Starship V3.",activity:"Obras en la zanja y el sistema de deflexión de gases; componentes del nuevo deflector y del montaje orbital en proceso de preparación e instalación.",next:"Completar obras civiles, reinstalar el montaje orbital y finalizar sistemas de agua, torre y equipos de tierra antes de volver al servicio.",regulatory:"La reconstrucción física no implica por sí sola autorización para una nueva campaña de vuelos.",sources:[["SpaceX · Starship","https://www.spacex.com/vehicles/starship/"],["Seguimiento de hardware de plataforma · Starship Desk","https://starshipdesk.com/hardware/"]]},
{id:"lc39a",lat:28.6082,lng:-80.6041,coordNote:"Coordenada publicada para LC-39A",name:"Kennedy Space Center · LC-39A",code:"LAUNCH COMPLEX 39A",region:"Merritt Island · Florida, EE. UU.",status:"building",statusLabel:"EN CONSTRUCCIÓN",tag:"PRIMERA PLATAFORMA STARSHIP EN KENNEDY",description:"Instalación histórica del programa Apollo y del transbordador espacial que SpaceX está adaptando para operaciones Starship. El proyecto contempla lanzamiento, aterrizaje y recuperación de etapas.",activity:"Desarrollo de infraestructura específica Starship en LC-39A. SpaceX ha señalado la construcción de una plataforma con aprendizajes de Pad 1 y Pad 2 de Starbase.",next:"Completar infraestructura, integración de sistemas y los requisitos de licencia antes de comenzar vuelos Starship.",regulatory:"La FAA completó la evaluación ambiental y publicó su Record of Decision en enero de 2026. La decisión ambiental no equivale a una licencia de operaciones: SpaceX debe cumplir los requisitos de seguridad y licencia aplicables.",sources:[["FAA · Proyecto Starship en LC-39A","https://www.faa.gov/space/stakeholder_engagement/spacex_starship_ksc"],["SpaceX · Actualizaciones","https://www.spacex.com/updates/"]]},
{id:"slc37",lat:28.531986,lng:-80.566821,coordNote:"Coordenada aproximada del complejo",name:"Cape Canaveral · SLC-37",code:"SPACE LAUNCH COMPLEX 37",region:"Cape Canaveral Space Force Station · Florida, EE. UU.",status:"building",statusLabel:"EN CONSTRUCCIÓN",tag:"COMPLEJO DE DOS PLATAFORMAS PREVISTO",description:"Antiguo complejo de lanzamiento Delta IV que SpaceX está transformando para operaciones Starship-Super Heavy. El proyecto contempla dos plataformas orbitales y hasta dos torres.",activity:"Desarrollo de infraestructura en el complejo, con trabajos de preparación del terreno y construcción de instalaciones de soporte.",next:"Avanzar en las obras y completar la evaluación ambiental suplementaria y la modificación de licencia FAA antes de operar vuelos comerciales.",regulatory:"La Fuerza Aérea emitió una decisión ambiental que permite determinadas obras y operaciones preparatorias. La FAA mantiene en curso la evaluación suplementaria y SpaceX necesita una modificación de licencia para realizar operaciones Starship.",sources:[["FAA · Proyecto Starship en SLC-37","https://www.faa.gov/space/stakeholder_engagement/spacex_starship_ccsfs"],["Permitting Dashboard · SLC-37","https://www.permits.performance.gov/permitting-project/dot-projects/spacex-starship-super-heavy-operations-cape-canaveral-space-force"]]},
{id:"louisiana",lat:29.6444,lng:-92.4448,coordNote:"Zona aproximada de Pecan Island",name:"Starbase · Louisiana",code:"VERMILION PARISH · PECAN ISLAND",region:"Costa del Golfo · Luisiana, EE. UU.",status:"planned",statusLabel:"PROYECTO ANUNCIADO",tag:"NUEVO ESPACIOPUERTO · GRAN ESCALA",description:"Nuevo espacioport anunciado por SpaceX para la costa de Luisiana. El plan contempla un complejo autosuficiente con múltiples complejos de lanzamiento, producción de propelentes, generación eléctrica, transporte marítimo de gran calado e instalaciones de procesamiento de vehículos.",activity:"Proyecto anunciado el 25 de agosto de 2026. SpaceX y el estado de Luisiana han presentado la iniciativa y el marco de inversión; todavía no corresponde clasificar sus plataformas como construidas u operativas.",next:"La construcción está prevista para comenzar en 2027. El primer lanzamiento se plantea para 2029, sujeto a desarrollo, permisos y ejecución del proyecto.",regulatory:"Proyecto anunciado. La planificación y las autorizaciones ambientales, costeras y de infraestructura deberán avanzar antes de la construcción y las operaciones.",sources:[["SpaceX · Starbase, LA","https://www.spacex.com/sites/starbase-la"],["Louisiana Economic Development · anuncio del proyecto","https://www.opportunitylouisiana.gov/"]]}
];
const list=document.querySelector("#platform-list");
const buttons=[...document.querySelectorAll(".platform-filter")];
const commonsFile=name=>"https://commons.wikimedia.org/wiki/Special:FilePath/"+encodeURIComponent(name);
const platformPhotos={
pad2:{url:"https://cdn.mos.cms.futurecdn.net/phBFhfJEZogy8thKiBVfe5.jpg",alt:"Booster Super Heavy 22 suspendido a gran altura entre los brazos de captura de la torre Mechazilla en Pad 2",caption:"Super Heavy Booster 22 sujeto por los brazos de Mechazilla durante la prueba de captura previa a Flight 15 · noviembre de 2026",source:"SpaceX / Space.com"},
pad1:{url:"https://commons.wikimedia.org/wiki/Special:FilePath/Tower%20%2B%20Booster.jpg",alt:"Vista lateral de la torre de integración de Pad 1 junto a un vehículo Super Heavy en Starbase",caption:"Starbase Pad 1 · torre y Booster 7, marzo de 2023",source:"Jenny Hautmann / Supercluster · Wikimedia Commons"},
lc39a:{url:"https://commons.wikimedia.org/wiki/Special:FilePath/Kennedy%20Space%20Center%2C%20Launch%20Complex%2039A.jpg",alt:"Vista lateral a distancia de la torre de lanzamiento Starship y el hangar de SpaceX en LC-39A, sin personas visibles",caption:"LC-39A · vista lateral del complejo, enero de 2026",source:"Olga Ernst / Wikimedia Commons"},
slc37:{url:commonsFile("Aerial view of CCAFS LC-37 in 2000 (KSC-00PP-0432).jpg"),alt:"Vista aérea de SLC-37 antes de su desmantelamiento y reconversión",caption:"SLC-37 · vista aérea histórica",source:"NASA / Wikimedia Commons"},
louisiana:{url:commonsFile("Pecan Island, Louisiana, Shaded Reiief Map With 2005 NAIP Base.jpg"),alt:"Imagen aérea y cartográfica del entorno de Pecan Island, Luisiana",caption:"Pecan Island · imagen de referencia del entorno, no de una plataforma construida",source:"USDA NAIP / Wikimedia Commons"}
};
function card(p){const photo=platformPhotos[p.id];return '<article id="platform-'+p.id+'" data-search-type="Instalación" data-platform-card="'+p.id+'" class="platform-card '+p.status+'"><button class="favorite-toggle" type="button" data-favorite data-favorite-id="'+p.name+'" aria-label="Guardar '+p.name+'" aria-pressed="false">☆</button><div class="platform-card-top"><span class="platform-code">'+p.code+'</span><span class="platform-status '+p.status+'">'+p.statusLabel+'</span></div><p class="eyebrow">'+p.region+'</p><h2>'+p.name+'</h2><p class="platform-tag">'+p.tag+'</p><figure class="platform-photo"><img src="'+photo.url+'" alt="'+photo.alt+'" loading="lazy"><figcaption>'+photo.caption+' · <span>'+photo.source+'</span></figcaption></figure><p class="platform-description">'+p.description+'</p><div class="platform-activity"><b>ACTIVIDAD / SITUACIÓN</b><p>'+p.activity+'</p></div><div class="platform-next"><b>PRÓXIMO HITO</b><p>'+p.next+'</p></div><details class="platform-regulatory"><summary>Estado regulatorio</summary><p>'+p.regulatory+'</p></details><div class="platform-links">'+p.sources.map(s=>'<a href="'+s[1]+'" target="_blank" rel="noopener">'+s[0]+' ↗</a>').join("")+'</div></article>'}
function render(filter="all"){const visible=platforms.filter(p=>filter==="all"||p.status===filter);list.innerHTML=visible.map(card).join("");for(const key of ["operational","repair","building","planned"])document.querySelector("#count-"+key).textContent=platforms.filter(p=>p.status===key).length;}
buttons.forEach(b=>b.addEventListener("click",()=>{buttons.forEach(x=>x.classList.toggle("active",x===b));render(b.dataset.status);filterMap(b.dataset.status)}));
let launchMap;const markers={};let streetLayer,satelliteLayer;
function initMap(){const el=document.getElementById("launch-sites-map");if(!el||!window.L){if(el){
  el.textContent="Mapa sin conexión. Puedes consultar las fichas de las plataformas más abajo.";
  el.classList.add("map-offline");
  document.getElementById("map-reset").hidden=true;
}return;}
launchMap=L.map(el,{scrollWheelZoom:false}).setView([28.1,-87.5],4);
streetLayer=L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});satelliteLayer=L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,maxNativeZoom:19,attribution:'Tiles &copy; Esri — Sources: Esri, Maxar, Earthstar Geographics, and the GIS User Community'});streetLayer.addTo(launchMap);
platforms.forEach(p=>{const icon=L.divIcon({className:"launch-marker-wrap",html:'<span class="launch-marker '+p.status+'"></span>',iconSize:[22,22],iconAnchor:[11,11]});const m=L.marker([p.lat,p.lng],{icon}).addTo(launchMap);m.bindPopup('<div class="launch-popup"><b>'+p.name+'</b><span class="popup-status '+p.status+'">'+p.statusLabel+'</span><p>'+p.region+'</p><small>'+p.coordNote+'</small><br><button type="button" data-platform="'+p.id+'">Ver ficha</button></div>');m.on("popupopen",e=>{const btn=e.popup.getElement().querySelector("button");btn?.addEventListener("click",()=>document.querySelector('[data-platform-card="'+p.id+'"]')?.scrollIntoView({behavior:"smooth",block:"center"}));});markers[p.id]={marker:m,platform:p};});setTimeout(()=>launchMap.invalidateSize(),150);}
function setMapLayer(mode){
 const satellite=mode==="satellite";
 if(!launchMap||!streetLayer||!satelliteLayer)return;
 if(satellite){
  if(launchMap.hasLayer(streetLayer))launchMap.removeLayer(streetLayer);
  if(!launchMap.hasLayer(satelliteLayer))satelliteLayer.addTo(launchMap);
 }else{
  if(launchMap.hasLayer(satelliteLayer))launchMap.removeLayer(satelliteLayer);
  if(!launchMap.hasLayer(streetLayer))streetLayer.addTo(launchMap);
 }
 document.querySelectorAll(".map-layer-button").forEach(b=>{
  const active=b.dataset.mapLayer===mode;
  b.classList.toggle("active",active);
  b.setAttribute("aria-pressed",String(active));
 });
 const status=document.getElementById("map-layer-status");
 if(status)status.textContent=satellite?"Vista satélite · Imágenes Esri":"Vista mapa · OpenStreetMap";
 setTimeout(()=>launchMap.invalidateSize(),120);
}
function bindMapLayerButtons(){
 document.querySelectorAll(".map-layer-button").forEach(button=>{
  button.addEventListener("click",()=>setMapLayer(button.dataset.mapLayer));
 });
}
function filterMap(status){Object.values(markers).forEach(({marker,platform})=>{if(status==="all"||platform.status===status){if(!launchMap.hasLayer(marker))marker.addTo(launchMap);}else launchMap.removeLayer(marker);});}
document.getElementById("map-reset")?.addEventListener("click",()=>{buttons.forEach(x=>x.classList.toggle("active",x.dataset.status==="all"));render("all");filterMap("all");if(launchMap)launchMap.fitBounds(Object.values(markers).map(x=>x.marker.getLatLng()),{padding:[35,35]});});
bindMapLayerButtons();render();initMap();
(async()=>{
 const target=document.getElementById("platform-data-updated");
 if(!target)return;
 try{
  const response=await fetch("./data/platforms-index.json",{cache:"no-cache"});
  if(!response.ok)throw new Error("Catálogo no disponible");
  const catalogue=await response.json();
  const date=String(catalogue.updated_at||"").match(/^\d{4}-\d{2}-\d{2}$/);
  target.textContent=date?"Catálogo revisado · "+new Date(date[0]+"T00:00:00Z").toLocaleDateString("es-ES",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"}):"Fecha de revisión no disponible";
 }catch{target.textContent="No se pudo verificar la fecha del catálogo";}
})();
/* Favoritos compartidos con la portada mediante almacenamiento local del navegador. */
(()=>{
 const key="starship-tracker-favorites-v1";
 const read=()=>{try{return JSON.parse(localStorage.getItem(key)||"[]")}catch{return []}};
 const refresh=()=>document.querySelectorAll("[data-favorite]").forEach(b=>{const active=read().some(x=>x&&x.id===b.dataset.favoriteId);b.textContent=active?"★":"☆";b.setAttribute("aria-pressed",String(active));});
 document.addEventListener("click",event=>{const b=event.target.closest("[data-favorite]");if(!b)return;const id=b.dataset.favoriteId,items=read(),exists=items.some(x=>x&&x.id===id);try{localStorage.setItem(key,JSON.stringify(exists?items.filter(x=>x.id!==id):[...items,{id,label:id,type:"Instalación"}]));}catch{}refresh();});
 new MutationObserver(refresh).observe(list,{childList:true});
 window.addEventListener("storage",event=>{if(!event.key||event.key===key)refresh();});
 refresh();
})();
