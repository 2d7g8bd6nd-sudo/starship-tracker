// STARSHIP TRACKER · inventario y cronología oficial
// Identificadores de serie: se distingue la información independiente de la confirmación oficial de SpaceX.
let FLEET = [];

const GENERATIONS = [
  {
    type:"booster", name:"Super Heavy V3", tag:"PRIMERA ETAPA · GENERACIÓN V3",
    status:"Generación confirmada · serie individual no publicada",
    detail:"SpaceX confirmó que Flight 12 fue el primer vuelo de un Super Heavy V3. Flight 15 fue descrito por SpaceX como el primer intento de retorno y captura de un Booster V3.",
    source:"https://www.spacex.com/launches/starship-flight-12/"
  },
  {
    type:"ship", name:"Starship V3", tag:"SEGUNDA ETAPA · GENERACIÓN V3",
    status:"Generación confirmada · serie individual no publicada",
    detail:"SpaceX confirmó que Flight 12 fue el primer vuelo de una Starship V3. La ficha de Flight 15 describe objetivos de despliegue de satélites y retorno/captura de la nave.",
    source:"https://www.spacex.com/launches/starship-flight-12/"
  }
];




const fleetList = document.querySelector("#fleet-list");
const filterButtons = [...document.querySelectorAll("[data-filter]")];

function renderFleet(filter = "all") {
  const units = FLEET.filter(unit => filter === "all" || unit.type === filter);
  document.querySelector("#booster-count").textContent = FLEET.filter(unit => unit.type === "booster").length;
  document.querySelector("#ship-count").textContent = FLEET.filter(unit => unit.type === "ship").length;
  document.querySelector("#verified-count").textContent = FLEET.filter(unit => unit.verified).length;

  const order = {"Recuperación · Flight 16":0,"Traslado a Florida":1,"Pruebas":2,"Pruebas criogénicas":3,"Ensamblaje":4,"Fabricación inicial":5};
  units.sort((a,b)=>(order[a.phase]??9)-(order[b.phase]??9));
  const card = unit => `<article class="vehicle fleet-card" data-stage="${unit.type}" data-search-type="Vehículo"><button class="favorite-toggle" type="button" data-favorite data-favorite-id="${unit.id}" aria-label="Guardar ${unit.id}" aria-pressed="false">☆</button><div class="symbol">${unit.type === "booster" ? "B" : "S"}</div><div><p class="eyebrow">${unit.type === "booster" ? "SUPER HEAVY · BOOSTER" : "STARSHIP · SHIP"}</p><h3>${unit.id}</h3><p class="fleet-phase"><b>Fase:</b> ${unit.phase}</p><p><b>Última ubicación registrada:</b> ${unit.location}</p><p>${unit.summary}</p><span class="state">${unit.status}</span><details class="vehicle-milestones"><summary>Ver historial de fabricación y pruebas</summary><ul>${(unit.milestones || []).map(item => `<li>${item.date} · ${item.event}</li>`).join("")}</ul></details><p><a class="btn secondary" href="./vehiculo.html?id=${encodeURIComponent(unit.id)}">Abrir expediente individual ↗</a></p><p><a href="${unit.source}" target="_blank" rel="noopener">Consultar registro y fuentes ↗</a></p></div></article>`;
  const built = units.filter(unit => unit.built);
  const building = units.filter(unit => !unit.built);
  const section = (title, description, list) => list.length ? `<div class="fleet-group"><div class="subheading"><p class="eyebrow">INVENTARIO DE VEHÍCULOS</p><h3>${title} <span class="fleet-group-count">${list.length}</span></h3><p class="section-lead">${description}</p></div><div class="fleet-group-list">${list.map(card).join("")}</div></div>` : "";
  fleetList.innerHTML = section("Ya construidos","Vehículos que han alcanzado un ensamblaje completo o una fase de pruebas del vehículo integrado.",built) + section("En fabricación / incompletos","Unidades con secciones o estructuras identificadas, pero sin evidencia suficiente de ensamblaje completo.",building);
  if (!units.length) fleetList.innerHTML = '<article class="fleet-empty"><h3>Sin unidades registradas</h3><p>No hay registros para esta categoría en el inventario actual.</p></article>';
}

function renderGenerations() {
  const target = document.querySelector("#generation-list");
  target.innerHTML = GENERATIONS.map(item => `
    <article class="generation-card">
      <div class="symbol">${item.type === "booster" ? "B" : "S"}</div>
      <div><p class="eyebrow">${item.tag}</p><h3>${item.name}</h3>
      <p>${item.detail}</p><span class="state">${item.status}</span>
      <p class="source-link"><a href="${item.source}" target="_blank" rel="noopener">Fuente oficial SpaceX ↗</a></p></div>
    </article>`).join("");
}





async function renderTests(catalogue) {
 const target=document.querySelector("#test-timeline"); if(!target)return;
 try {
  if(!catalogue)return;
  const events=(catalogue.vehicles||[]).flatMap(v=>(v.tests||[]).map(t=>({...t,vehicle:v.id,kind:t.kind||v.type})));
  const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  target.innerHTML=events.map(e=>{
   const deepLink="./vehiculo.html?id="+encodeURIComponent(e.vehicle)+"#test-"+encodeURIComponent(e.id);
   const video=e.videoType==="youtube"&&e.videoId?'<div class="test-video"><iframe src="https://www.youtube-nocookie.com/embed/'+esc(e.videoId)+'" title="'+esc(e.title)+' · '+esc(e.vehicle)+'" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>':'<div class="test-video-unavailable"><span>Vídeo individual no disponible</span><small>Consulta la publicación original o la retransmisión enlazada; no se atribuye un clip sin verificar.</small></div>';
   const post=e.xUrl?'<div class="test-x-embed"><blockquote class="twitter-tweet" data-dnt="true" data-theme="dark"><a href="'+esc(e.xUrl)+'">Ver publicación original en X</a></blockquote></div>':"";
   const extra=e.extraXUrl?'<a href="'+esc(e.extraXUrl)+'" target="_blank" rel="noopener noreferrer">Otra fuente en X ↗</a>':"";
   const official=e.officialUrl?'<a href="'+esc(e.officialUrl)+'" target="_blank" rel="noopener noreferrer">Confirmación de SpaceX ↗</a>':"";
   return '<article id="timeline-test-'+esc(e.id)+'" class="test-event" data-kind="'+esc(e.kind)+'" data-search-type="Prueba"><button class="favorite-toggle" type="button" data-favorite data-favorite-id="'+esc(e.vehicle+' · '+e.title)+'" aria-label="Guardar prueba '+esc(e.title)+'" aria-pressed="false">☆</button><div class="test-date">'+esc(e.date)+'</div><div class="test-marker '+esc(e.kind)+'">'+(e.kind==="booster"?"B":"S")+'</div><div class="test-detail"><div class="test-top"><b>'+esc(e.vehicle)+'</b><span>'+esc(e.evidence)+'</span></div><h4>'+esc(e.title)+'</h4><p>'+esc(e.detail)+'</p>'+video+post+'<div class="test-video-links">'+(e.videoUrl?'<a href="'+esc(e.videoUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(e.videoLabel||"Abrir material original")+' ↗</a>':"")+(e.xUrl?'<a href="'+esc(e.xUrl)+'" target="_blank" rel="noopener noreferrer">Abrir publicación original en X ↗</a>':"")+extra+official+(e.source?'<a href="'+esc(e.source)+'" target="_blank" rel="noopener noreferrer">Registro y fuentes del ensayo ↗</a>':"")+'<a class="btn secondary" href="'+esc(deepLink)+'">Abrir expediente de '+esc(e.vehicle)+' ↗</a></div></div></article>';
  }).join("")||'<p class="data-note">No hay pruebas registradas en el catálogo actual.</p>';
  const filters=document.querySelectorAll(".gallery-controls button");
  const applyFilter=kind=>{
    let count=0;
    for(const card of target.querySelectorAll(".test-event")){
      card.hidden=kind!=="all"&&card.dataset.kind!==kind;
      if(!card.hidden)count++;
    }
    for(const button of filters)button.setAttribute("aria-pressed",String(button.dataset.kind===kind));
    document.getElementById("gallery-count").textContent=count===1?"1 prueba":count+" pruebas";
  };
  filters.forEach(button=>button.onclick=()=>applyFilter(button.dataset.kind));
  applyFilter(filters.length?[...filters].find(x=>x.getAttribute("aria-pressed")==="true")?.dataset.kind||"all":"all");
  if(events.some(e=>e.xUrl)&&!document.querySelector('script[data-x-widgets="true"]')){const script=document.createElement("script");script.src="https://platform.twitter.com/widgets.js";script.async=true;script.charset="utf-8";script.dataset.xWidgets="true";script.onload=()=>window.twttr?.widgets?.load(target);document.body.appendChild(script);}else if(window.twttr?.widgets)window.twttr.widgets.load(target);
 }catch{target.innerHTML='<p class="data-note">No se pudo cargar la cronología de pruebas.</p>';}
}

async function renderFlights() {
  const target = document.querySelector("#flight-list");
  if (!target) return;
  try {
    const response = await fetch("./data/flights.json", {cache:"no-cache"});
    if (!response.ok) throw new Error("Catálogo de vuelos no disponible");
    const catalogue = await response.json();
    const flights = [...(catalogue.flights || [])].reverse();
    const count=document.getElementById("flight-count");
    if(count)count.textContent=String(flights.length);
    const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    target.innerHTML = flights.map(flight => '<article class="flight-card" data-search-type="Vuelo"><button class="favorite-toggle" type="button" data-favorite data-favorite-id="'+esc(flight.name)+'" aria-label="Guardar '+esc(flight.name)+'" aria-pressed="false">☆</button><div class="flight-number">F'+String(flight.id).padStart(2,"0")+'</div><div class="flight-content"><div class="flight-meta"><span>'+esc(flight.date)+'</span><span class="flight-status">'+esc(flight.status)+'</span></div><h3>'+esc(flight.name)+'</h3><p>'+esc(flight.summary)+'</p><a href="'+esc(flight.url)+'" target="_blank" rel="noopener noreferrer">Consultar fuente ↗</a>'+(flight.id<16?' <a href="./compare.html?a='+flight.id+'&b='+(flight.id+1)+'">Comparar con el siguiente vuelo ↗</a>':"")+"</div></article>").join("");
  } catch {
    target.innerHTML = '<p class="data-note">No se pudo cargar el catálogo de vuelos.</p>';
  }
}
async function renderVehicleHistory(filter = "all") {
  const target = document.querySelector("#vehicle-history");
  if (!target) return;
  const buttons = [...document.querySelectorAll("[data-history]")];
  buttons.forEach(button => button.classList.toggle("active", button.dataset.history === filter));
  try {
    const response = await fetch("./data/flights.json", {cache:"no-cache"});
    if (!response.ok) throw new Error();
    const catalogue = await response.json();
    const records = (catalogue.flights || []).flatMap(flight => (flight.stages || []).map(stage => ({...stage,flight:flight.name,date:flight.date,url:flight.url,id:flight.id}))).filter(item => filter === "all" || item.type === filter);
    const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    target.innerHTML = records.map(item => '<article class="vehicle-history-card"><div class="history-symbol">'+(item.type==="booster"?"B":"S")+'</div><div class="history-body"><div class="history-meta"><span>'+esc(item.flight)+'</span><span>'+esc(item.date)+'</span></div><h4>'+esc(item.name)+'</h4><p>'+esc(item.result)+'</p><a href="'+esc(item.url)+'" target="_blank" rel="noopener noreferrer">Ver informe oficial de SpaceX ↗</a><span class="history-caveat">Serie individual no identificada en la fuente</span></div></article>').join("") || '<p class="data-note">No hay registros para este filtro.</p>';
  } catch {
    target.innerHTML = '<p class="data-note">No se pudo cargar el historial de etapas.</p>';
  }
}
document.querySelectorAll("[data-history]").forEach(button => button.addEventListener("click", () => renderVehicleHistory(button.dataset.history)));

filterButtons.forEach(button => button.addEventListener("click", () => {
  filterButtons.forEach(item => item.classList.toggle("active", item === button));
  renderFleet(button.dataset.filter);
}));

let catalogueKey="",loadingFleet=false;
async function loadFleet() {
  if(loadingFleet)return;
  loadingFleet=true;
  try {
    const response = await fetch("./data/vehicles.json", {cache:"no-cache"});
    if (!response.ok) throw new Error("Catálogo no disponible");
    const catalogue = await response.json();
    if(!Array.isArray(catalogue.vehicles)||!catalogue.vehicles.length)throw Error();
    const signature=JSON.stringify(catalogue);
    if(signature===catalogueKey)return;
    FLEET = (catalogue.vehicles || []).map(unit => ({...unit, verified:unit.evidence === "Confirmado por SpaceX"}));
    const freshness=document.querySelector("#fleet-catalogue-updated");
    if(freshness){
      const date=String(catalogue.updated_at||"").match(/^\d{4}-\d{2}-\d{2}$/);
      const formatted=date?new Date(date[0]+"T00:00:00Z").toLocaleDateString("es-ES",{day:"2-digit",month:"long",year:"numeric",timeZone:"UTC"}):"fecha no disponible";
      freshness.textContent="Catálogo revisado: "+formatted+" · "+FLEET.length+" unidades · los números de serie se identifican como independientes cuando no hay confirmación oficial.";
    }
    renderFleet(document.querySelector(".fleet-tab.active")?.dataset.filter || "all");
    renderTests(catalogue);
    catalogueKey=signature;
  } catch {
    if(catalogueKey)return;
    if (fleetList) fleetList.innerHTML = '<article class="fleet-empty"><h3>Inventario temporalmente no disponible</h3><p>No se ha podido cargar el catálogo de vehículos. Inténtalo de nuevo cuando haya conexión.</p></article>';
  }finally{loadingFleet=false;}
}
window.addEventListener("hashchange",()=>{
  if(location.hash.startsWith("#timeline-test-"))document.querySelector('.gallery-controls [data-kind="all"]')?.click();
});
setInterval(()=>{if(!document.hidden)loadFleet();},300000);
window.addEventListener("online",loadFleet);
loadFleet();
renderGenerations();
renderFlights();
renderVehicleHistory();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js", {updateViaCache:"none"}).then(registration => registration.update()).catch(() => {});
  });
}


/* Buscador global y favoritos locales: no requiere cuenta ni transmite datos. */
(()=>{
 const input=document.querySelector("#global-search-input"),results=document.querySelector("#global-search-results"),status=document.querySelector("#global-search-status"),favorites=document.querySelector("#favorite-items");
 if(!input||!results||!favorites)return;
 const key="starship-tracker-favorites-v1";
 const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
 const read=()=>{try{const data=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(data)?data.filter(x=>x&&typeof x.id==="string"&&typeof x.label==="string"&&typeof x.type==="string"):[]}catch{return []}};
 const write=items=>{try{localStorage.setItem(key,JSON.stringify(items))}catch{}};
 let platformRecords=[];
 fetch("./data/platforms-index.json").then(r=>r.ok?r.json():Promise.reject()).then(data=>{platformRecords=Array.isArray(data.records)?data.records:[];if(input.value.trim())renderSearch()}).catch(()=>{});
 const renderFavorites=()=>{
  const saved=read();
  favorites.innerHTML=saved.length?saved.map(item=>'<article class="favorite-item"><div><small>'+esc(item.type)+'</small><b>'+esc(item.label)+'</b></div><button type="button" data-remove-favorite="'+encodeURIComponent(item.id)+'" aria-label="Quitar de favoritos">Quitar</button></article>').join(""):'<p class="data-note">Todavía no has guardado ningún elemento. Usa ☆ en las fichas para añadir favoritos.</p>';
  document.querySelectorAll("[data-favorite]").forEach(button=>{const active=saved.some(item=>item.id===button.dataset.favoriteId);button.textContent=active?"★":"☆";button.setAttribute("aria-pressed",String(active))});
 };
 const renderSearch=()=>{
  const query=input.value.trim().toLocaleLowerCase("es");
  if(!query){results.innerHTML="";status.textContent="Busca por identificador, nombre o contenido.";return}
  const local=[...document.querySelectorAll("[data-search-type]")].filter(card=>card.innerText.toLocaleLowerCase("es").includes(query));
  const remote=platformRecords.filter(item=>[item.name,item.region,item.status,item.summary].join(" ").toLocaleLowerCase("es").includes(query));
  status.textContent=(local.length+remote.length)+" resultado(s) encontrado(s).";
  const localHtml=local.slice(0,30).map((card,index)=>{const title=card.querySelector("h3,h4,b")?.textContent?.trim()||"Registro";return '<button class="search-result" type="button" data-local-result="'+index+'"><small>'+esc(card.dataset.searchType)+'</small><b>'+esc(title)+'</b><span>'+esc(card.innerText.replace(/\s+/g," ").slice(0,190))+'</span></button>'}).join("");
  const remoteHtml=remote.map(item=>'<a class="search-result" href="./platforms.html#platform-'+encodeURIComponent(item.id)+'"><small>Instalación · '+esc(item.status)+'</small><b>'+esc(item.name)+'</b><span>'+esc(item.region+" · "+item.summary)+'</span></a>').join("");
  results.innerHTML=localHtml+remoteHtml||'<p class="data-note">No hay coincidencias en los registros cargados.</p>';
  results.querySelectorAll("[data-local-result]").forEach(button=>button.addEventListener("click",()=>local[Number(button.dataset.localResult)]?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"})));
 };
 input.addEventListener("input",renderSearch);
 document.addEventListener("click",event=>{
  const add=event.target.closest("[data-favorite]");
  if(add){const id=add.dataset.favoriteId,card=add.closest("[data-search-type]"),saved=read(),exists=saved.some(item=>item.id===id);write(exists?saved.filter(item=>item.id!==id):[...saved,{id,label:id,type:card?.dataset.searchType||"Elemento"}]);renderFavorites()}
  const remove=event.target.closest("[data-remove-favorite]");
  if(remove){const id=decodeURIComponent(remove.dataset.removeFavorite);write(read().filter(item=>item.id!==id));renderFavorites()}
 });
 // The catalogues arrive after the initial render and are rebuilt on filter changes.
 const observer=new MutationObserver(()=>{
   renderFavorites();
   if(input.value.trim())renderSearch();
 });
 document.querySelectorAll("#fleet-list,#test-timeline,#flight-list").forEach(list=>observer.observe(list,{childList:true}));
 window.addEventListener("storage",event=>{if(!event.key||event.key===key)renderFavorites();});
 renderFavorites();
})();
