// STARSHIP TRACKER · inventario y cronología oficial
// Identificadores de serie: se distingue la información independiente de la confirmación oficial de SpaceX.
const FLEET = [
  {type:"booster",id:"Booster 23",built:true,phase:"Asignado a Flight 16",status:"Preparación de vuelo · prueba estática completada",location:"Mega Bay 1 · Starbase",summary:"Asignado a Flight 16 según seguimiento especializado. Prueba estática de 33 motores registrada el 11 de diciembre de 2026. La asignación y el número de serie no aparecen confirmados en la página de misión de SpaceX.",source:"https://nextspaceflight.com/starship/",verified:false},
  {type:"booster",id:"Booster 24",built:true,phase:"Traslado a Florida",status:"Pruebas criogénicas registradas · sin vuelo asignado",location:"Gigabay · Florida",summary:"Vehículo V3. Prueba criogénica registrada el 23 de noviembre y traslado a Florida; registrado en Gigabay el 13 de diciembre de 2026. Sin asignación de vuelo publicada.",source:"https://starshipdesk.com/vehicles/",verified:false},
  {type:"booster",id:"Booster 25",built:true,phase:"Ensamblaje",status:"Apilamiento completado · siguiente fase por confirmar",location:"Mega Bay 1 · Starbase",summary:"El registro de producción sitúa su apilamiento completo el 4 de diciembre de 2026. No consta una asignación de vuelo.",source:"https://starshipdesk.com/pipeline/",verified:false},
  {type:"booster",id:"Booster 26",built:false,phase:"Fabricación inicial",status:"Primer tramo registrado",location:"Mega Bay 1 · Starbase",summary:"Primer tramo de fabricación registrado el 4 de diciembre de 2026. Todavía no consta ensamblaje completo ni asignación de vuelo.",source:"https://starshipdesk.com/pipeline/",verified:false},
  {type:"ship",id:"Ship 43",built:true,phase:"Asignada a Flight 16",status:"Preparación de vuelo · pruebas estáticas comunicadas",location:"Mega Bay 2 · Starbase",summary:"Asignada a Flight 16 por seguimiento especializado. Se comunicaron pruebas estáticas de uno y seis motores los días 5 y 6 de diciembre. Número de serie no confirmado por SpaceX.",source:"https://nextspaceflight.com/starship/",verified:false},
  {type:"ship",id:"Ship 44",built:true,phase:"Pruebas",status:"Prueba criogénica / proof registrada",location:"Mega Bay 2 · Starbase",summary:"El registro de producción sitúa una prueba criogénica o de verificación el 20 de noviembre de 2026. Sin asignación de vuelo registrada.",source:"https://starshipdesk.com/pipeline/",verified:false},
  {type:"ship",id:"Ship 45",built:true,phase:"Pruebas criogénicas",status:"Dos pruebas criogénicas registradas",location:"Cryostation · Massey Outpost",summary:"Traslado desde Mega Bay 2 y dos pruebas criogénicas registradas los días 14 y 15 de diciembre de 2026. Sin asignación de vuelo registrada.",source:"https://nextspaceflight.com/starship/",verified:false},
  {type:"ship",id:"Ship 46",built:true,phase:"Ensamblaje",status:"Apilamiento completado",location:"Mega Bay 2 · Starbase",summary:"El registro de producción indica apilamiento completo el 8 de diciembre de 2026. Sin pruebas o asignación de vuelo posteriores confirmadas en el registro consultado.",source:"https://starshipdesk.com/pipeline/",verified:false},
  {type:"ship",id:"Ship 47",built:false,phase:"Fabricación inicial",status:"Primer tramo registrado",location:"Starfactory · Starbase",summary:"Primer tramo de fabricación registrado el 13 de diciembre de 2026 y traslado de secciones a Mega Bay 2 comunicado. Etapa inicial de producción.",source:"https://starshipdesk.com/pipeline/",verified:false},
  {type:"ship",id:"Ship 48",built:false,phase:"Fabricación inicial",status:"Estructura registrada en Starfactory",location:"Starfactory · Starbase",summary:"Registrada en Starfactory desde el 11 de abril de 2026. El registro consultado no detalla una fase de ensamblaje posterior.",source:"https://starshipdesk.com/vehicles/",verified:false},
  {type:"ship",id:"Ship 49",built:false,phase:"Fabricación inicial",status:"Estructura registrada en Starfactory",location:"Starfactory · Starbase",summary:"Registrada en Starfactory desde el 28 de abril de 2026. El registro consultado no detalla una fase de ensamblaje posterior.",source:"https://starshipdesk.com/vehicles/",verified:false},
  {type:"ship",id:"Ship 50",built:false,phase:"Fabricación inicial",status:"Estructura registrada en Starfactory",location:"Starfactory · Starbase",summary:"Registrada en Starfactory el 23 de octubre de 2026. Sin fase posterior documentada en el registro consultado.",source:"https://starshipdesk.com/vehicles/",verified:false},
  {type:"ship",id:"Ship 51",built:false,phase:"Fabricación inicial",status:"Estructura registrada en Starfactory",location:"Starfactory · Starbase",summary:"Registrada en Starfactory el 23 de octubre de 2026. Sin fase posterior documentada en el registro consultado.",source:"https://starshipdesk.com/vehicles/",verified:false},
  {type:"ship",id:"Ship 52",built:false,phase:"Fabricación inicial",status:"Estructura registrada en Starfactory",location:"Starfactory · Starbase",summary:"Registrada en Starfactory el 23 de octubre de 2026. Sin fase posterior documentada en el registro consultado.",source:"https://starshipdesk.com/vehicles/",verified:false}
];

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

const FLIGHTS = [
  {name:"Starship Flight 12",date:"22 mayo 2026",summary:"Debut de Starship V3 y Super Heavy V3. Primer vuelo desde Pad 2 y despliegue de satélites Starlink modificados.",url:"https://www.spacex.com/launches/starship-flight-12/",source:"SpaceX",status:"Vuelo realizado"},
  {name:"Starship Flight 13",date:"24 julio 2026",summary:"Segundo vuelo de los vehículos Starship y Super Heavy V3. Primer vuelo en desplegar satélites Starlink V3 de nueva generación.",url:"https://www.spacex.com/launches/starship-flight-13/",source:"SpaceX",status:"Vuelo realizado"},
  {name:"Starship Flight 14",date:"28 septiembre 2026",summary:"Primer vuelo orbital de Starship y primer despliegue de carga útil significativa en órbita: 26 satélites Starlink V3. El booster terminó en amerizaje en el Golfo.",url:"https://www.spacex.com/launches/starship-flight-14",source:"SpaceX",status:"Vuelo realizado"},
  {name:"Starship Flight 15",date:"13–14 noviembre 2026",summary:"SpaceX planificó el primer intento de retorno y captura de un Super Heavy V3 y de Starship. El listado oficial de misiones registra Mechazilla como lugar de aterrizaje.",url:"https://www.spacex.com/launches/starship-flight-15",source:"SpaceX",status:"Vuelo realizado"},
  {name:"Starship Flight 16",date:"Objetivo: 20 diciembre 2026",summary:"SpaceX anuncia el intento de recuperar Booster y Ship en la torre. La ventana abre a las 15:00 CT (22:00 en España peninsular), sujeto a aprobación regulatoria.",url:"https://www.spacex.com/launches/starship-flight-16",source:"SpaceX",status:"Próximo · fecha objetivo oficial"}
];

const FLEET_MILESTONES = {
  "Booster 23":["14 ago 2026 · Primer tramo registrado","15 oct 2026 · Prueba criogénica","11 dic 2026 · Prueba estática de 33 motores","12 dic 2026 · Último registro en Mega Bay 1"],
  "Booster 24":["27 sep 2026 · Inicio de ensamblaje registrado","23 nov 2026 · Prueba criogénica","13 dic 2026 · Registro en Gigabay, Florida"],
  "Booster 25":["2 nov 2026 · Inicio de apilamiento","4 dic 2026 · Apilamiento completo"],
  "Booster 26":["4 dic 2026 · Primer tramo registrado","11 dic 2026 · Último registro en Mega Bay 1"],
  "Ship 43":["23 oct 2026 · Prueba criogénica","26 oct 2026 · Traslado hacia zona de lanzamiento registrado","5–6 dic 2026 · Pruebas estáticas comunicadas","13 dic 2026 · Registro en Mega Bay 2"],
  "Ship 44":["27 sep 2026 · Inicio de ensamblaje principal","20 nov 2026 · Prueba criogénica / proof registrada","24 nov 2026 · Registro en Mega Bay 2"],
  "Ship 45":["10 nov 2026 · Apilamiento completo","13 dic 2026 · Traslado a Massey's","14–15 dic 2026 · Dos pruebas criogénicas"],
  "Ship 46":["19 nov 2026 · Inicio de apilamiento","8 dic 2026 · Apilamiento completo","13 dic 2026 · Registro en Mega Bay 2"],
  "Ship 47":["13 dic 2026 · Primer tramo de fabricación registrado","13 dic 2026 · Secciones trasladadas hacia Mega Bay 2"],
  "Ship 48":["11 abr 2026 · Estructura registrada en Starfactory"],
  "Ship 49":["28 abr 2026 · Estructura registrada en Starfactory"],
  "Ship 50":["23 oct 2026 · Estructura registrada en Starfactory"],
  "Ship 51":["23 oct 2026 · Estructura registrada en Starfactory"],
  "Ship 52":["23 oct 2026 · Estructura registrada en Starfactory"]
};

const fleetList = document.querySelector("#fleet-list");
const filterButtons = [...document.querySelectorAll("[data-filter]")];

function renderFleet(filter = "all") {
  const units = FLEET.filter(unit => filter === "all" || unit.type === filter);
  document.querySelector("#booster-count").textContent = FLEET.filter(unit => unit.type === "booster").length;
  document.querySelector("#ship-count").textContent = FLEET.filter(unit => unit.type === "ship").length;
  document.querySelector("#verified-count").textContent = FLEET.filter(unit => unit.verified).length;

  const order = {"Asignada a Flight 16":0,"Traslado a Florida":1,"Pruebas":2,"Pruebas criogénicas":3,"Ensamblaje":4,"Fabricación inicial":5};
  units.sort((a,b)=>(order[a.phase]??9)-(order[b.phase]??9));
  const card = unit => `<article class="vehicle fleet-card" data-search-type="Vehículo"><button class="favorite-toggle" type="button" data-favorite data-favorite-id="${unit.id}" aria-label="Guardar ${unit.id}" aria-pressed="false">☆</button><div class="symbol">${unit.type === "booster" ? "B" : "S"}</div><div><p class="eyebrow">${unit.type === "booster" ? "SUPER HEAVY · BOOSTER" : "STARSHIP · SHIP"}</p><h3>${unit.id}</h3><p class="fleet-phase"><b>Fase:</b> ${unit.phase}</p><p><b>Última ubicación registrada:</b> ${unit.location}</p><p>${unit.summary}</p><span class="state">${unit.status}</span><details class="vehicle-milestones"><summary>Ver historial de fabricación y pruebas</summary><ul>${(FLEET_MILESTONES[unit.id] || []).map(item => `<li>${item}</li>`).join("")}</ul></details><p><a class="btn secondary" href="./vehiculo.html?id=${encodeURIComponent(unit.id)}">Abrir expediente individual ↗</a></p><p><a href="${unit.source}" target="_blank" rel="noopener">Consultar registro y fuentes ↗</a></p></div></article>`;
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

const VEHICLE_HISTORY = [
  {flight:"Flight 12",date:"22 mayo 2026",type:"booster",name:"Super Heavy V3 · vehículo de Flight 12",result:"Ascenso y separación completados. El intento de boostback terminó antes de tiempo y el booster sufrió un amerizaje brusco en el Golfo de América.",source:"https://www.spacex.com/launches/starship-flight-12/"},
  {flight:"Flight 12",date:"22 mayo 2026",type:"ship",name:"Starship V3 · vehículo de Flight 12",result:"Desplegó los satélites de demostración y completó reentrada y amerizaje en el océano Índico.",source:"https://www.spacex.com/launches/starship-flight-12/"},
  {flight:"Flight 13",date:"24 julio 2026",type:"booster",name:"Super Heavy V3 · vehículo de Flight 13",result:"Completó el ascenso y el boostback de alta potencia; el intento de encendido para aterrizaje terminó en amerizaje brusco en el Golfo.",source:"https://www.spacex.com/launches/starship-flight-13/"},
  {flight:"Flight 13",date:"24 julio 2026",type:"ship",name:"Starship V3 · vehículo de Flight 13",result:"Desplegó 20 satélites Starlink V3 y completó un amerizaje suave e intacto en el océano Índico.",source:"https://www.spacex.com/launches/starship-flight-13/"},
  {flight:"Flight 14",date:"28 septiembre 2026",type:"booster",name:"Super Heavy · vehículo de Flight 14",result:"Realizó el boostback y el perfil de ensayo de aterrizaje; terminó en amerizaje en el Golfo de América.",source:"https://www.spacex.com/launches/starship-flight-14"},
  {flight:"Flight 14",date:"28 septiembre 2026",type:"ship",name:"Starship · vehículo de Flight 14",result:"Alcanzó órbita, desplegó 26 satélites Starlink V3 y realizó el primer encendido de desorbitado; amerizó en el Pacífico norte.",source:"https://www.spacex.com/launches/starship-flight-14"},
  {flight:"Flight 15",date:"13–14 noviembre 2026",type:"booster",name:"Super Heavy V3 · vehículo de Flight 15",result:"La cronología oficial de SpaceX registra el apagado del aterrizaje y la captura del booster en la torre.",source:"https://www.spacex.com/launches/starship-flight-15"},
  {flight:"Flight 15",date:"13–14 noviembre 2026",type:"ship",name:"Starship · vehículo de Flight 15",result:"La cronología oficial de SpaceX registra el encendido de aterrizaje y la captura de la nave.",source:"https://www.spacex.com/launches/starship-flight-15"}
];

function renderVehicleHistory(filter = "all") {
  const target = document.querySelector("#vehicle-history");
  const buttons = [...document.querySelectorAll("[data-history]")];
  buttons.forEach(button => button.classList.toggle("active", button.dataset.history === filter));
  const records = VEHICLE_HISTORY.filter(item => filter === "all" || item.type === filter);
  target.innerHTML = records.map(item => `
    <article class="vehicle-history-card">
      <div class="history-symbol">${item.type === "booster" ? "B" : "S"}</div>
      <div class="history-body">
        <div class="history-meta"><span>${item.flight}</span><span>${item.date}</span></div>
        <h4>${item.name}</h4><p>${item.result}</p>
        <a href="${item.source}" target="_blank" rel="noopener">Ver informe oficial de SpaceX ↗</a>
        <span class="history-caveat">Número de serie no publicado en la fuente</span>
      </div>
    </article>`).join("");
}

document.querySelectorAll("[data-history]").forEach(button => button.addEventListener("click", () => renderVehicleHistory(button.dataset.history)));

const TEST_EVENTS = [
  {
    date:"5 diciembre 2026",vehicle:"Ship 43",kind:"ship",test:"Prueba estática de un motor",
    detail:"Ensayo de encendido de un motor en Massey's, comunicado por seguimiento especializado.",
    level:"Seguimiento independiente · SpaceX confirmó la prueba posteriormente",
    evidenceUrl:"https://starshipdesk.com/s/masseys/",
    videoUrl:"https://nextspaceflight.com/starship/hardware/84/?testId=418",
    videoId:null,videoLabel:"Consultar registro de la prueba",
    xPostUrl:"https://x.com/NASASpaceflight/status/2129005592698384886"
  },
  {
    date:"5 diciembre 2026",vehicle:"Ship 43",kind:"ship",test:"Prueba estática de seis motores",
    detail:"Ensayo de seis motores en Massey's. NASASpaceflight cubrió la prueba y SpaceX publicó posteriormente una confirmación.",
    level:"Prueba confirmada · vídeo independiente",
    evidenceUrl:"https://starshipdesk.com/tests/static-fires/",
    videoUrl:"https://www.youtube.com/watch?v=Ph2BmT81trw",
    videoId:"Ph2BmT81trw",videoLabel:"Ver vídeo original en YouTube",
    xPostUrl:"https://x.com/NASASpaceflight/status/2129278621407981867",
    extraXUrl:"https://x.com/SpaceX/status/2129625872361525345"
  },
  {
    date:"11 diciembre 2026",vehicle:"Booster 23",kind:"booster",test:"Prueba estática de 33 motores",
    detail:"Ensayo estático de los 33 motores en Pad 2. NASASpaceflight mostró la prueba y SpaceX publicó una confirmación al día siguiente.",
    level:"Prueba confirmada · vídeo independiente",
    evidenceUrl:"https://starshipdesk.com/tests/static-fires/",
    videoUrl:"https://www.youtube.com/watch?v=eTd0sdXRFqQ",
    videoId:"eTd0sdXRFqQ",videoLabel:"Ver vídeo original de NASASpaceflight",
    xPostUrl:"https://x.com/NASASpaceflight/status/2131500974233534973",
    extraXUrl:"https://x.com/SpaceX/status/2131794819584491979"
  },
  {
    date:"14 diciembre 2026",vehicle:"Ship 45",kind:"ship",test:"Prueba criogénica de verificación",
    detail:"Ship 45 comenzó sus pruebas criogénicas en Massey's. La evidencia audiovisual se difundió mediante observadores y la retransmisión de NASASpaceflight; no consta un vídeo oficial de SpaceX.",
    level:"Seguimiento independiente · varias fuentes",
    evidenceUrl:"https://starshipdesk.com/tests/cryo/",
    videoUrl:"https://nsf.live/starbase",
    videoId:null,videoLabel:"Abrir directo Starbase Live de NASASpaceflight",
    xPostUrl:"https://x.com/colleenadastra/status/2132601338508853262",
    extraXUrl:"https://x.com/VickiCocks15/status/2132650056482443513"
  },
  {
    date:"15 diciembre 2026",vehicle:"Ship 45",kind:"ship",test:"Continuación de pruebas criogénicas",
    detail:"La actividad criogénica continuó el 15 de diciembre. Los informes sugieren una posible segunda operación de llenado, pero no se presenta como un segundo ensayo confirmado.",
    level:"Seguimiento independiente · detalle parcial",
    evidenceUrl:"https://starshipdesk.com/tests/cryo/",
    videoUrl:"https://nsf.live/starbase",
    videoId:null,videoLabel:"Abrir directo Starbase Live de NASASpaceflight",
    xPostUrl:"https://x.com/Star_Tracked/status/2132688678229037135",
    extraXUrl:"https://x.com/VickiCocks15/status/2132650056482443513"
  }
];

function renderTests() {
  const target = document.querySelector("#test-timeline");
  if (!target) return;
  target.innerHTML = TEST_EVENTS.map(event => {
    const video = event.videoId
      ? `<div class="test-video"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(event.videoId)}" title="${event.test} · ${event.vehicle}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`
      : `<div class="test-video-unavailable"><span>Vídeo integrado no disponible</span><small>La grabación completa no está archivada en un reproductor verificable. Consulta la publicación original o la retransmisión.</small></div>`;
    const xEmbed = event.xPostUrl
      ? `<div class="test-x-embed"><blockquote class="twitter-tweet" data-dnt="true" data-theme="dark"><a href="${event.xPostUrl}">Ver publicación original en X</a></blockquote></div>`
      : "";
    const extraX = event.extraXUrl
      ? `<a href="${event.extraXUrl}" target="_blank" rel="noopener noreferrer">Otra fuente en X ↗</a>`
      : "";
    return `
    <article class="test-event" data-search-type="Prueba"><button class="favorite-toggle" type="button" data-favorite data-favorite-id="${event.vehicle} · ${event.test}" aria-label="Guardar prueba ${event.test}" aria-pressed="false">☆</button>
      <div class="test-date">${event.date}</div>
      <div class="test-marker ${event.kind}">${event.kind === "booster" ? "B" : "S"}</div>
      <div class="test-detail"><div class="test-top"><b>${event.vehicle}</b><span>${event.level}</span></div>
        <h4>${event.test}</h4><p>${event.detail}</p>
        ${video}
        ${xEmbed}
        <div class="test-video-links">
          <a href="${event.videoUrl}" target="_blank" rel="noopener noreferrer">${event.videoLabel} ↗</a>
          <a href="${event.xPostUrl}" target="_blank" rel="noopener noreferrer">Abrir publicación original en X ↗</a>
          ${extraX}
          <a href="${event.evidenceUrl}" target="_blank" rel="noopener noreferrer">Registro y fuentes del ensayo ↗</a>
        </div>
      </div>
    </article>`;
  }).join("");
  if (TEST_EVENTS.some(event => event.xPostUrl) && !document.querySelector('script[data-x-widgets="true"]')) {
    const script = document.createElement("script");
    script.src = "https://platform.twitter.com/widgets.js";
    script.async = true;
    script.charset = "utf-8";
    script.dataset.xWidgets = "true";
    script.onload = () => window.twttr?.widgets?.load(target);
    document.body.appendChild(script);
  } else if (window.twttr?.widgets) {
    window.twttr.widgets.load(target);
  }
}

function renderFlights() {
  const target = document.querySelector("#flight-list");
  target.innerHTML = FLIGHTS.map((flight,index) => `
    <article class="flight-card" data-search-type="Vuelo"><button class="favorite-toggle" type="button" data-favorite data-favorite-id="${flight.name}" aria-label="Guardar ${flight.name}" aria-pressed="false">☆</button>
      <div class="flight-number">F${String(index+12).padStart(2,"0")}</div>
      <div class="flight-content"><div class="flight-meta"><span>${flight.date}</span><span class="flight-status">${flight.status}</span></div>
      <h3>${flight.name}</h3><p>${flight.summary}</p>
      <a href="${flight.url}" target="_blank" rel="noopener">Informe oficial de SpaceX ↗</a></div>
    </article>`).join("");
}

filterButtons.forEach(button => button.addEventListener("click", () => {
  filterButtons.forEach(item => item.classList.toggle("active", item === button));
  renderFleet(button.dataset.filter);
}));

renderFleet();
renderGenerations();
renderFlights();
renderVehicleHistory();
renderTests();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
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
 renderFavorites();
})();
