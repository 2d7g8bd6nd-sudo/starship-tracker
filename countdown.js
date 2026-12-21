// STARSHIP TRACKER · sincronización directa con el CMS oficial de SpaceX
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

  const API = "https://content.spacex.com/api/spacex-website/missions/starship-flight-16";
  const FALLBACK = "./data/countdown.json";
  const ZONE = "America/Chicago";
  let target = null;
  let refreshing = false;
  let lastVerified = null;

  const pad = n => String(n).padStart(2, "0");
  const monthNumber = name => new Date(Date.parse(name + " 1, 2000")).getMonth() + 1;

  // Convierte una hora civil de una zona IANA a un instante UTC, incluidos DST.
  function zonedInstant(year, month, day, hour, minute) {
    const wanted = Date.UTC(year, month - 1, day, hour, minute, 0);
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
    });
    let guess = wanted;
    for (let i = 0; i < 3; i++) {
      const parts = Object.fromEntries(fmt.formatToParts(new Date(guess)).map(p => [p.type, p.value]));
      const represented = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
      guess += wanted - represented;
    }
    return guess;
  }

  function parseOfficial(data) {
    const text = (data.paragraphs || []).map(p => p.content || "").join(" ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ");
    const dateMatch = text.match(/preparing to launch on (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+([A-Z][a-z]+)\s+(\d{1,2})/i)
      || text.match(/launch on ([A-Z][a-z]+)\s+(\d{1,2})/i);
    const timeMatch = text.match(/window will open at\s+(\d{1,2})(?::(\d{2}))?\s*(a\.m\.|p\.m\.)\s*CT/i);
    if (!dateMatch || !timeMatch) throw new Error("La API oficial no publica una fecha y hora de ventana reconocibles.");

    const now = new Date();
    const chicagoNow = new Intl.DateTimeFormat("en-US", {
      timeZone: ZONE, year: "numeric", month: "numeric", day: "numeric"
    }).formatToParts(now);
    const local = Object.fromEntries(chicagoNow.map(p => [p.type, p.value]));
    const currentYear = +local.year;
    const baseMonth = monthNumber(dateMatch[1]);
    const baseDay = +dateMatch[2];
    let hour = (+timeMatch[1] % 12) + (timeMatch[3].toLowerCase().startsWith("p") ? 12 : 0);
    const minute = +(timeMatch[2] || 0);

    const dates = [{ month: baseMonth, day: baseDay }];
    const attempts = text.match(/launch attempts on\s+([A-Z][a-z]+)\s+(\d{1,2})\s+and\s+(\d{1,2})/i);
    if (attempts) {
      const m = monthNumber(attempts[1]);
      dates.push({ month: m, day: +attempts[2] }, { month: m, day: +attempts[3] });
    }
    const resume = text.match(/resume launch attempts on\s+([A-Z][a-z]+)\s+(\d{1,2})/i);
    if (resume) dates.push({ month: monthNumber(resume[1]), day: +resume[2] });

    const candidates = dates.map(d => {
      let year = currentYear;
      if (d.month < +local.month || (d.month === +local.month && d.day < +local.day)) year++;
      return zonedInstant(year, d.month, d.day, hour, minute);
    }).filter(t => t > Date.now()).sort((a, b) => a - b);
    if (!candidates.length) throw new Error("No hay una próxima ventana futura identificable en el contenido oficial.");
    return { target: candidates[0], mission: data.title || "Starship Flight 16" };
  }

  function formatWindow(date) {
    return new Intl.DateTimeFormat("es-ES", {
      timeZone: "Europe/Madrid", weekday: "short", day: "2-digit",
      month: "short", hour: "2-digit", minute: "2-digit", hour12: false
    }).format(date).replace(",", " ·");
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
    if (remaining <= 0) ids.status.textContent = "VENTANA ALCANZADA · COMPROBAR ESTADO OFICIAL";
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
      // La fuente primaria se consulta desde el navegador; no se espera al ciclo
      // de GitHub Actions ni al archivo JSON estático publicado.
      const official = await fetchJson(API + "?_=" + Date.now());
      const parsed = parseOfficial(official);
      const changed = target !== parsed.target;
      target = parsed.target;
      lastVerified = Date.now();
      ids.window.textContent = "Ventana: " + formatWindow(new Date(target)) + " (España)";
      ids.status.textContent = changed
        ? "CAMBIO DETECTADO · SINCRONIZADO DIRECTAMENTE CON SPACEX"
        : "FUENTE OFICIAL SPACEX · VERIFICADA DIRECTAMENTE";
      render();
    } catch (officialError) {
      // Fallback informativo: nunca se etiqueta como sincronización en directo.
      try {
        const data = await fetchJson(FALLBACK + "?_=" + Date.now());
        const parsed = Date.parse(data.target_utc);
        const checkedAt = Date.parse(data.checked_at);
        const age = Date.now() - checkedAt;
        if (!Number.isFinite(parsed) || !Number.isFinite(checkedAt) || age < -60000 || age > 6 * 60 * 1000) {
          throw new Error("El último dato publicado está obsoleto; no se mostrará como si estuviera sincronizado.");
        }
        target = parsed;
        ids.status.textContent = "API DIRECTA NO DISPONIBLE · FEED OFICIAL REVISADO HACE " + Math.max(0, Math.floor(age / 60000)) + " MIN";
        ids.window.textContent = "Última comprobación: " + formatWindow(new Date(target)) + " (España)";
      } catch (_) {
        ids.status.textContent = "SIN CONEXIÓN CON SPACEX · HORA NO VERIFICADA";
        ids.window.textContent = "Ventana oficial no verificada";
      }
      render();
      console.warn("No se pudo consultar directamente el CMS oficial de SpaceX:", officialError);
    } finally {
      refreshing = false;
    }
  }

  refresh();
  window.setInterval(render, 1000);
  window.setInterval(refresh, 15 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
})();
