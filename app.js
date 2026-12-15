// STARSHIP TRACKER · inventario y cronología oficial
// Identificadores de serie: solo se publican si SpaceX los identifica en una fuente oficial.
const FLEET = [];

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
  {name:"Starship Flight 14",date:"28 septiembre 2026",summary:"Primer vuelo orbital de Starship y primer despliegue de carga útil significativa en órbita: 26 satélites Starlink V3. El booster terminó en amerizaje en el Golfo.",url:"https://www.spacex.com/launches/starship-flight-14/",source:"SpaceX",status:"Vuelo realizado"},
  {name:"Starship Flight 15",date:"13–14 noviembre 2026",summary:"SpaceX planificó el primer intento de retorno y captura de un Super Heavy V3 y de Starship. El listado oficial de misiones registra Mechazilla como lugar de aterrizaje.",url:"https://www.spacex.com/launches/starship-flight-15/",source:"SpaceX",status:"Vuelo realizado"}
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
    const label = filter === "booster" ? "Boosters" : filter === "ship" ? "Ships" : "Boosters y Ships";
    fleetList.innerHTML = `<article class="fleet-empty"><span class="empty-mark">◎</span><h3>${filter === "all" ? "Números de serie pendientes" : "Sin números de serie oficiales de " + label}</h3><p>SpaceX todavía no publica en sus páginas de misión un inventario completo con los números de serie individuales. Por eso no añadimos identificadores de terceros como si fueran oficiales.</p><span class="state">Identificación individual pendiente de fuente oficial</span></article>`;
    return;
  }
  fleetList.innerHTML = units.map(unit => `<article class="vehicle fleet-card"><div class="symbol">${unit.type === "booster" ? "B" : "S"}</div><div><p class="eyebrow">${unit.type === "booster" ? "SUPER HEAVY · BOOSTER" : "STARSHIP · SHIP"}</p><h3>${unit.id}</h3><p>${unit.summary}</p><span class="state">${unit.status}</span>${unit.source ? `<p><a href="${unit.source}" target="_blank" rel="noopener">Consultar fuente ↗</a></p>` : ""}</div></article>`).join("");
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

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}
