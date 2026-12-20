// STARSHIP TRACKER · contador sincronizado con la página oficial de SpaceX
(() => {
  const ids = {
    days: document.querySelector("#count-days"),
    hours: document.querySelector("#count-hours"),
    minutes: document.querySelector("#count-minutes"),
    seconds: document.querySelector("#count-seconds"),
    status: document.querySelector("#countdown-status-text"),
    window: document.querySelector("#countdown-window-label")
  };
  if (!ids.days || !ids.hours || !ids.minutes || !ids.seconds || !ids.status || !ids.window) return;

  let target = null;
  let checkedAt = null;
  let refreshInProgress = false;
  const pad = value => String(value).padStart(2, "0");
  const formatWindow = value => new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid", weekday: "short", day: "2-digit",
    month: "short", hour: "2-digit", minute: "2-digit", hour12: false
  }).format(value).replace(",", " ·");

  function render() {
    if (!Number.isFinite(target)) {
      for (const key of ["days", "hours", "minutes", "seconds"]) ids[key].textContent = "--";
      return;
    }
    const remaining = target - Date.now();
    if (remaining <= 0) {
      for (const key of ["days", "hours", "minutes", "seconds"]) ids[key].textContent = "00";
      ids.status.textContent = "VENTANA ALCANZADA · COMPROBAR ESTADO OFICIAL";
      return;
    }
    const total = Math.floor(remaining / 1000);
    ids.days.textContent = String(Math.floor(total / 86400)).padStart(2, "0");
    ids.hours.textContent = pad(Math.floor((total % 86400) / 3600));
    ids.minutes.textContent = pad(Math.floor((total % 3600) / 60));
    ids.seconds.textContent = pad(total % 60);

    const ageMinutes = checkedAt === null ? Infinity : (Date.now() - checkedAt) / 60000;
    if (ageMinutes > 7) {
      ids.status.textContent = "DATOS OFICIALES DESACTUALIZADOS · ÚLTIMA COMPROBACIÓN HACE " + Math.floor(ageMinutes) + " MIN · REVISIÓN AUTOMÁTICA CADA 5 MIN";
    }
  }

  async function refresh() {
    if (refreshInProgress) return;
    refreshInProgress = true;
    try {
      const response = await fetch("./data/countdown.json?ts=" + Date.now(), { cache: "no-store" });
      if (!response.ok) throw new Error("No se pudo consultar el dato publicado");
      const data = await response.json();
      const parsed = Date.parse(data.target_utc);
      const checked = Date.parse(data.checked_at);
      if (!Number.isFinite(parsed) || !Number.isFinite(checked) || data.status !== "target_published" || !data.source_url) {
        throw new Error("El dato oficial no tiene un formato válido");
      }
      const changed = target !== parsed;
      target = parsed;
      checkedAt = checked;
      ids.window.textContent = "Ventana: " + formatWindow(new Date(target)) + " (España)";
      ids.status.textContent = changed
        ? "CAMBIO DETECTADO · CONTADOR SINCRONIZADO CON SPACEX"
        : "FUENTE OFICIAL VERIFICADA · REVISIÓN AUTOMÁTICA CADA 5 MIN";
      render();
    } catch (error) {
      ids.status.textContent = target === null
        ? "SIN VERIFICACIÓN · ESPERANDO DATOS OFICIALES"
        : "SIN CONEXIÓN · SE CONSERVA EL ÚLTIMO DATO";
      if (target === null) ids.window.textContent = "Ventana oficial no disponible";
      render();
    } finally {
      refreshInProgress = false;
    }
  }

  refresh();
  window.setInterval(render, 1000);
  // El navegador lee el feed publicado con frecuencia; el origen se verifica desde GitHub Actions.
  window.setInterval(refresh, 10 * 1000);
})();
