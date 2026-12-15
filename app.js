// STARSHIP TRACKER · inventario y cronología oficial
// Identificadores de serie: se distingue la información independiente de la confirmación oficial de SpaceX.
const FLEET = [
  {
    type:"booster", id:"Booster 23", verified:false,
    status:"Asignación reportada a Flight 16 · seguimiento independiente",
    summary:"Identificado por seguimiento especializado como el booster asociado a Flight 16. Se han comunicado pruebas estáticas de 33 motores el 11 de diciembre de 2026. SpaceX no ha publicado este número de serie en su página de misión.",
    source:"https://nextspaceflight.com/starship/"
  },
  {
    type:"ship", id:"Ship 43", verified:false,
    status:"Asignación reportada a Flight 16 · seguimiento independiente",
    summary:"Identificada por seguimiento especializado como la nave asociada a Flight 16. Se comunicaron una prueba estática de un motor el 5 de diciembre y otra de seis motores el 6 de diciembre de 2026. Identificador no confirmado por SpaceX.",
    source:"https://nextspaceflight.com/starship/"
  },
  {
    type:"ship", id:"Ship 45", verified:false,
    status:"Pruebas criogénicas reportadas · seguimiento independiente",
    summary:"Figura en registros especializados por dos pruebas criogénicas de verificación en Cryostation, Massey Outpost, los días 14 y 15 de diciembre de 2026. No se le atribuye una asignación de vuelo.",
    source:"https://nextspaceflight.com/starship/"
  }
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

const fleetList = document.querySelector("#fleet-list");
const filterButtons = [...document.querySelectorAll("[data-filter]")];

function renderFleet(filter = "all") {
  const units = FLEET.filter(unit => filter === "all" || unit.type === filter);
  const boosters = FLEET.filter(unit => unit.type === "booster").length;
  const ships = FLEET.filter(unit => unit.type === "ship").length;
  document.querySelector("#booster-count").textContent = boosters;
  document.querySelector("#ship-count").textContent = ships;
  document.querySelector("#verified-count").textContent = FLEET.filter(unit => unit.verified).length;

  if (!units.length) {
    const label = filter === "booster" ? "Boosters" : filter === "ship" ? "Ships" : "vehículos";
    fleetList.innerHTML = `<article class="fleet-empty"><span class="empty-mark">◎</span><h3>Sin unidades en esta categoría</h3><p>Cuando aparezcan nuevos registros respaldados por fuentes identificables, se incorporarán aquí.</p><span class="state">Sin registros disponibles de ${label}</span></article>`;
    return;
  }
  fleetList.innerHTML = units.map(unit => `<article class="vehicle fleet-card"><div class="symbol">${unit.type === "booster" ? "B" : "S"}</div><div><p class="eyebrow">${unit.type === "booster" ? "SUPER HEAVY · BOOSTER" : "STARSHIP · SHIP"}</p><h3>${unit.id}</h3><p>${unit.summary}</p><span class="state">${unit.status}</span><p><a href="${unit.source}" target="_blank" rel="noopener">Consultar seguimiento independiente ↗</a></p></div></article>`).join("");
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
  {date:"5 diciembre 2026",vehicle:"Ship 43",kind:"ship",test:"Prueba estática de un motor",detail:"Ensayo de encendido de un motor comunicado en la campaña de preparación de Flight 16.",source:"https://nextspaceflight.com/starship/",sourceLabel:"Next Spaceflight",level:"Seguimiento independiente"},
  {date:"6 diciembre 2026",vehicle:"Ship 43",kind:"ship",test:"Prueba estática de seis motores",detail:"Prueba estática de duración completa comunicada para Ship 43.",source:"https://nextspaceflight.com/starship/",sourceLabel:"Next Spaceflight",level:"Seguimiento independiente"},
  {date:"11 diciembre 2026",vehicle:"Booster 23",kind:"booster",test:"Prueba estática de 33 motores",detail:"Ensayo estático de duración completa en Starbase, dentro de la preparación para Flight 16.",source:"https://nextspaceflight.com/starship/",sourceLabel:"Next Spaceflight",level:"Seguimiento independiente"},
  {date:"14 diciembre 2026",vehicle:"Ship 45",kind:"ship",test:"Prueba criogénica de verificación #1",detail:"Prueba criogénica registrada en Cryostation, Massey Outpost (Texas). No se presenta como hardware asignado a Flight 16.",source:"https://nextspaceflight.com/starship/",sourceLabel:"Next Spaceflight",level:"Seguimiento independiente"},
  {date:"15 diciembre 2026",vehicle:"Ship 45",kind:"ship",test:"Prueba criogénica de verificación #2",detail:"Segundo ensayo criogénico registrado en Cryostation, Massey Outpost (Texas).",source:"https://nextspaceflight.com/starship/",sourceLabel:"Next Spaceflight",level:"Seguimiento independiente"}
];

function renderTests() {
  const target = document.querySelector("#test-timeline");
  if (!target) return;
  target.innerHTML = TEST_EVENTS.map(event => `
    <article class="test-event">
      <div class="test-date">${event.date}</div>
      <div class="test-marker ${event.kind}">${event.kind === "booster" ? "B" : "S"}</div>
      <div class="test-detail"><div class="test-top"><b>${event.vehicle}</b><span>${event.level}</span></div>
        <h4>${event.test}</h4><p>${event.detail}</p>
        <a href="${event.source}" target="_blank" rel="noopener">Consultar registro externo ↗</a>
      </div>
    </article>`).join("");
}

function renderFlights() {
  const target = document.querySelector("#flight-list");
  target.innerHTML = FLIGHTS.map((flight,index) => `
    <article class="flight-card">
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
