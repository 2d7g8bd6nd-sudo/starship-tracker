// STARSHIP TRACKER · T-0 sincronizado con el feed de cuenta atrás de SpaceX
(() => {
  const ids = {
    days: document.querySelector("#count-days"),
    hours: document.querySelector("#count-hours"),
    minutes: document.querySelector("#count-minutes"),
    seconds: document.querySelector("#count-seconds"),
    status: document.querySelector("#countdown-status-text"),
    window: document.querySelector("#countdown-window-label")
  };
  if (Object.values(ids).some(node => !node)) return;

  // Este identificador es el correlationId de Flight 16 publicado por el CMS oficial.
  const FLIGHT_ID = "93654B454B7BC1EEA6739E8CA279D028A9F2650C4F3E8843ABC47FC5A8893300";
  const API = "https://content.spacex.com/cms-assets/future_missions.json";
  const FALLBACK = "./data/countdown.json";
  let target = null;
  let refreshing = false;
  let lastVerified = null;
  let lastPaused = null;

  const pad = n => String(n).padStart(2, "0");

  function unixSeconds(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
    if (value && typeof value === "object" && Number.isFinite(Number(value.Seconds))) return Number(value.Seconds);
    return null;
  }

  function extractOfficialTarget(data) {
    // SpaceX's future_missions feed is keyed by correlation ID. Also accept
    // the newer array shape, should SpaceX migrate the feed format.
    const mission = Array.isArray(data)
      ? data.find(item => item && (item.correlationId === FLIGHT_ID || item.correlationID === FLIGHT_ID))
      : data && data[FLIGHT_ID];

    if (!mission) throw new Error("Flight 16 no aparece en future_missions.json.");
    const seconds = unixSeconds(mission.TZeroLaunchDate) ?? unixSeconds(mission.PrimaryLaunchDate);
    if (!seconds || seconds < 1_700_000_000) {
      throw new Error("SpaceX no ha publicado un T-0 válido para Flight 16.");
    }
    return { target: seconds * 1000, paused: typeof mission.TZeroPaused === "boolean" ? mission.TZeroPaused : null };
  }

  function formatTarget(timestamp) {
    return new Intl.DateTimeFormat("es-ES", {
      timeZone: "Europe/Madrid", weekday: "short", day: "2-digit",
      month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit",
      hour12: false
    }).format(new Date(timestamp)).replace(",", " ·");
  }

  function render() {
    if (!Number.isFinite(target)) {
      for (const key of ["days", "hours", "minutes", "seconds"]) ids[key].textContent = "--";
      return;
    }
    const remaining = Math.max(0, target - Date.now());
    const total = Math.floor(remaining / 1000);
    ids.days.textContent = pad(Math.floor(total / 86400));
    ids.hours.textContent = pad(Math.floor((total % 86400) / 3600));
    ids.minutes.textContent = pad(Math.floor((total % 3600) / 60));
    ids.seconds.textContent = pad(total % 60);
    if (remaining <= 0) ids.status.textContent = "T-0 ALCANZADO · COMPROBAR ESTADO OFICIAL";
  }

  async function fetchJson(url) {
    const response = await fetch(url, { cache: "no-store", mode: "cors" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
  }

  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    try {
      const data = await fetchJson(API + "?_=" + Date.now());
      const official = extractOfficialTarget(data);
      const changed = target !== official.target;
      target = official.target;
      lastPaused = official.paused;
      lastVerified = Date.now();
      ids.window.textContent = "T-0 oficial SpaceX: " + formatTarget(target) + " (España)";
      ids.status.textContent = lastPaused === true
        ? "CUENTA ATRÁS OFICIAL EN PAUSA · SPACE X"
        : changed
          ? "CAMBIO DE T-0 DETECTADO · SINCRONIZADO CON SPACEX"
          : "T-0 OFICIAL SPACEX · FEED DIRECTO VERIFICADO";
      render();
    } catch (officialError) {
      try {
        const data = await fetchJson(FALLBACK + "?_=" + Date.now());
        const timestamp = Date.parse(data.target_utc);
        const checkedAt = Date.parse(data.checked_at);
        const age = Date.now() - checkedAt;
        if (!Number.isFinite(timestamp) || !Number.isFinite(checkedAt) || age < -60000 || age > 6 * 60 * 1000) {
          throw new Error("El último T-0 publicado está obsoleto.");
        }
        target = timestamp;
        ids.status.textContent = "FEED DIRECTO DE SPACEX NO DISPONIBLE · DATO EN CACHÉ";
        ids.window.textContent = "Último T-0 oficial recibido: " + formatTarget(target);
      } catch (_) {
        target = null;
        ids.status.textContent = "SIN CONEXIÓN CON EL FEED T-0 DE SPACEX · CUENTA ATRÁS NO VERIFICADA";
        ids.window.textContent = "T-0 oficial no disponible";
      }
      render();
      console.warn("No se pudo consultar future_missions.json de SpaceX:", officialError);
    } finally {
      refreshing = false;
    }
  }

  refresh();
  window.setInterval(render, 1000);
  window.setInterval(refresh, 5000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
})();
