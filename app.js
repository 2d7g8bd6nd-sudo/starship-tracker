// STARSHIP TRACKER · inventario de flota v0.2
// Una unidad solo se incorpora a FLEET cuando su identificador y estado
// pueden respaldarse con una fuente verificable.
const FLEET = [];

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
    fleetList.innerHTML = `<article class="fleet-empty"><span class="empty-mark">◎</span><h3>${filter === "all" ? "Inventario en preparación" : "Sin fichas verificadas de " + label}</h3><p>Esta categoría todavía no contiene unidades publicadas. No mostraremos identificadores, fases ni estados hasta poder respaldarlos con fuentes fiables.</p><span class="state">Pendiente de verificación</span></article>`;
    return;
  }

  fleetList.innerHTML = units.map(unit => `
    <article class="vehicle fleet-card">
      <div class="symbol">${unit.type === "booster" ? "B" : "S"}</div>
      <div><p class="eyebrow">${unit.type === "booster" ? "SUPER HEAVY · BOOSTER" : "STARSHIP · SHIP"}</p>
      <h3>${unit.id}</h3><p>${unit.summary}</p>
      <span class="state">${unit.status}</span>
      ${unit.source ? `<p><a href="${unit.source}" target="_blank" rel="noopener">Consultar fuente ↗</a></p>` : ""}</div>
    </article>`).join("");
}

filterButtons.forEach(button => button.addEventListener("click", () => {
  filterButtons.forEach(item => item.classList.toggle("active", item === button));
  renderFleet(button.dataset.filter);
}));

renderFleet();

// PWA: registro del service worker para caché básica.
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}
