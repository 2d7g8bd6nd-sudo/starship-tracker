const fs = require("node:fs");
const assert = require("node:assert/strict");

const read = (path) => fs.readFileSync(path, "utf8");
const vehicles = JSON.parse(read("data/vehicles.json"));
const flights = JSON.parse(read("data/flights.json"));
const platforms = JSON.parse(read("data/platforms-index.json"));
const path = require("node:path");

assert.ok(Array.isArray(vehicles.vehicles) && vehicles.vehicles.length > 0, "vehicle catalogue must not be empty");
assert.ok(Array.isArray(flights.flights) && flights.flights.length > 0, "flight catalogue must not be empty");
assert.ok(Array.isArray(platforms.records) && platforms.records.length > 0, "platform index must not be empty");

const vehicleIds = new Set();
const testIds = new Set();
for (const vehicle of vehicles.vehicles) {
  assert.ok(vehicle.id && vehicle.type && vehicle.phase, "each vehicle needs id, type and phase");
  assert.ok(["booster", "ship"].includes(vehicle.type), "vehicle type must be booster or ship");
  assert.ok(!vehicleIds.has(vehicle.id), "vehicle ids must be unique");
  vehicleIds.add(vehicle.id);
  for (const test of vehicle.tests || []) {
    assert.ok(test.id && test.date && test.title, "each test needs a stable id, date and title");
    assert.ok(!testIds.has(test.id), "test ids must be unique");
    testIds.add(test.id);
  }
}
assert.equal(flights.flights.find(f => f.id === 13).stages.find(s => s.type === "booster").recovery, "No recuperado", "Flight 13 booster result must match SpaceX primary report");
assert.equal(flights.flights.find(f => f.id === 15).stages.find(s => s.type === "booster").recovery, "No recuperado · amerizaje en el Golfo", "Flight 15 Booster must be recorded as not recovered");
assert.equal(flights.flights.find(f => f.id === 15).stages.find(s => s.type === "ship").recovery, "Capturada por la torre", "Flight 15 Ship capture must be represented");
for (const flight of flights.flights.filter(item => item.comparison)) for (const stage of flight.stages) assert.equal(flight.comparison[stage.type].recovery, stage.recovery, `Flight ${flight.id} ${stage.type} recovery must match comparison data`);
assert.ok(flights.flights.find(f => f.id === 12).comparison.timeline.length > 0, "Flight 12 official timeline must be present");
assert.equal(flights.flights.find(f => f.id === 16).evidence_level, "official");
assert.deepEqual(flights.flights.find(f => f.id === 16).stages.map(s => s.recovery), ["Capturado por la torre","Capturada por la torre"]);
for (const flight of flights.flights) {
  assert.ok(Number.isInteger(flight.id) && flight.name && flight.date && flight.url, "each flight needs id, name, date and source");
  assert.ok(Array.isArray(flight.stages), "each flight needs a stages array");
  for (const stage of flight.stages) assert.ok(["booster", "ship"].includes(stage.type), "stage type must be booster or ship");
}
const app = read("app.js");
const history = read("history.js");
const detail = read("vehicle-detail.js");
const compare = read("compare.js");
const sw = read("service-worker.js");
const alerts = read("alertas.js");
const quality = read("data-quality.js");
assert.ok(app.includes('fetch("./data/vehicles.json"'), "home fleet must use the shared vehicle catalogue");
assert.ok(app.includes('fetch("./data/flights.json"'), "home flight list must use the shared flight catalogue");
assert.ok(history.includes('fetch("./data/flights.json"'), "stage history must use the shared flight catalogue");
assert.ok(history.includes("id:flight.id") && history.includes("r.id===15?14:15"), "history comparison links must carry valid flight ids");
assert.ok(detail.includes('id="test-'), "vehicle test cards must expose deep-link anchors");
assert.ok(compare.includes("new URLSearchParams(location.search)"), "comparison must support deep-link query parameters");
assert.ok(compare.includes('fetch("./data/flights.json"') && !compare.includes("const flights = {"), "comparison must consume the shared flight catalogue");
for (const flight of flights.flights.filter(item => item.id >= 12 && item.id <= 16)) assert.ok(flight.comparison && flight.comparison.timeline && flight.comparison.stats, "comparison details must live in shared flight catalogue");
assert.ok(sw.includes('"./data/vehicles.json"') && sw.includes('"./data/flights.json"'), "PWA cache must include both shared catalogues");
assert.ok(sw.includes('fetch(event.request,{cache:"no-store"})') && sw.includes("caches.match(event.request)"), "PWA must refresh same-origin resources online and fall back to cache offline");
assert.ok(sw.includes('url.pathname.endsWith("/data/countdown.json")') && sw.includes('fetch(event.request,{cache:"no-store"}).catch'), "live countdown JSON must bypass Cache Storage and use the network first");
assert.ok(read("platforms.js").includes("platform-data-updated") && read("platforms.html").includes('id="platform-data-updated"'), "platform page must display catalogue review date");
assert.ok(app.includes("fleet-catalogue-updated") && read("explorar.html").includes('id="fleet-catalogue-updated"'), "fleet inventory must display catalogue review date");
assert.ok(alerts.includes('["infrastructure","sites"]'), "infrastructure alerts must respect the sites preference");
assert.ok(quality.includes("#hero-feed-updated"), "home freshness label must use the latest feed timestamp");
for (const htmlFile of ["index.html", "explorar.html", "vehiculo.html", "historial.html", "mission.html", "compare.html", "platforms.html", "alertas.html", "intelligence.html"]) {
  const html = read(htmlFile);
  for (const match of html.matchAll(/(?:href|src)="(\.\/[^"#?]+)(?:[?#][^"]*)?"/g)) {
    const target = path.normalize(path.join(path.dirname(htmlFile), match[1]));
    assert.ok(fs.existsSync(target), `${htmlFile} references missing local asset ${target}`);
  }
}
console.log(`Catalog checks passed: ${vehicles.vehicles.length} vehicles, ${testIds.size} tests, ${flights.flights.length} flights, ${platforms.records.length} platforms.`);

assert.ok(detail.includes("x.name.match(/Flight (\\d+)/)"), "vehicle detail must correctly parse flight numbers for compare links");
assert.equal((app.match(/renderVehicleHistory\(button\.dataset\.history\)/g)||[]).length, 1, "home history filter must have only one event listener");

const home = read("explorar.html");
const design = read("styles.css");
assert.ok(home.includes('<body class="home-page">'), "home page must opt into the scoped Mission Control refresh");
assert.ok(read("index.html").includes("./home.css") && !read("index.html").includes("fleet-list"), "compact homepage");
assert.ok(design.includes(".home-page #vehiculos .fleet-group-list{grid-template-columns:repeat(3,minmax(0,1fr))}"), "fleet inventory must use a compact desktop grid");
assert.ok(design.includes("@media(max-width:680px)") && design.includes(".home-page #vehiculos .fleet-group-list{grid-template-columns:1fr}"), "fleet inventory must adapt to mobile");
assert.ok(/starship-tracker-v\d+/.test(sw) && !sw.includes("starship-tracker-v60"), "service worker cache version must be current after the visual refresh");

const alertsPage = read("alertas.html");
const alertsScript = read("alertas.js");
assert.ok(alertsPage.includes('<body class="alerts-redesign">'), "alerts page must opt into simplified redesign");
assert.ok(alertsPage.includes("AUTO-GUARDADO") && !alertsPage.includes('id="save-alert-prefs"'), "alert preferences must auto-save without a redundant save button");
assert.ok(alertsScript.includes('input.addEventListener("change"') && alertsScript.includes("localStorage.setItem(STORAGE_KEY,JSON.stringify(prefs))") && alertsScript.includes("updatePreferenceSummary"), "alert preferences must auto-save and summarize selection on change");
assert.ok(read("styles.css").includes(".alerts-redesign .alerts-grid{grid-template-columns:1.05fr .95fr;"), "alert center must use a clear desktop layout");
const release=JSON.parse(read("version.json"));
assert.ok(read("nav.js").includes('version="'+release.version+'"') && read("nav.js").includes('build='+release.build+','));
assert.ok(sw.includes('starship-tracker-v'+release.build+'"'));
assert.ok(sw.includes('"./mission-tools.js"') && sw.includes('"./mission-tools.css"'));
