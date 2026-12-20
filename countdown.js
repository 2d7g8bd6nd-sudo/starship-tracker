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
  let lastChecked = null;
  let timer = null;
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
  }

  async function refresh() {
    try {
      const response = await fetch("./data/countdown.json", { cache: "no-store" });
      if (!response.ok) throw new Error("No se pudo consultar el dato publicado");
      const data = await response.json();
      const parsed = Date.parse(data.target_utc);
      if (!Number.isFinite(parsed) || data.status !== "target_published" || !data.source_url) {
        throw new Error("El dato oficial no tiene un formato válido");
      }
      target = parsed;
      lastChecked = data.checked_at ? new Date(data.checked_at) : null;
      ids.window.textContent = "Ventana: " + formatWindow(new Date(target)) + " (España)";
      ids.status.textContent = "OBJETIVO PUBLICADO POR SPACEX";
      if (lastChecked && !Number.isNaN(lastChecked.getTime())) {
        ids.status.textContent += " · verificado " + new Intl.DateTimeFormat("es-ES", {
          timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit"
        }).format(lastChecked);
      }
      render();
    } catch (error) {
      if (target === null) {
        ids.status.textContent = "SIN VERIFICACIÓN · ESPERANDO DATOS OFICIALES";
        ids.window.textContent = "Ventana oficial no disponible";
      } else {
        ids.status.textContent = "NO SE PUDO ACTUALIZAR · SE CONSERVA EL ÚLTIMO DATO";
      }
      render();
    }
  }

  refresh();
  timer = window.setInterval(render, 1000);
  window.setInterval(refresh, 5 * 60 * 1000);
})();
