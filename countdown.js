// STARSHIP TRACKER · cuenta atrás del objetivo publicado de Flight 16
// No es telemetría ni confirma que el lanzamiento vaya a producirse.
(() => {
  const target = new Date("2026-12-20T22:00:00+01:00").getTime();
  const ids = {
    days: document.querySelector("#count-days"),
    hours: document.querySelector("#count-hours"),
    minutes: document.querySelector("#count-minutes"),
    seconds: document.querySelector("#count-seconds"),
    status: document.querySelector("#countdown-status-text")
  };
  if (!ids.days || !ids.hours || !ids.minutes || !ids.seconds || !ids.status) return;
  const pad = value => String(value).padStart(2, "0");
  function tick() {
    const remaining = target - Date.now();
    if (remaining <= 0) {
      ids.days.textContent = "00";
      ids.hours.textContent = "00";
      ids.minutes.textContent = "00";
      ids.seconds.textContent = "00";
      ids.status.textContent = "OBJETIVO TEMPORAL ALCANZADO · VERIFICAR ESTADO";
      return;
    }
    const total = Math.floor(remaining / 1000);
    ids.days.textContent = String(Math.floor(total / 86400)).padStart(2, "0");
    ids.hours.textContent = pad(Math.floor((total % 86400) / 3600));
    ids.minutes.textContent = pad(Math.floor((total % 3600) / 60));
    ids.seconds.textContent = pad(total % 60);
  }
  tick();
  window.setInterval(tick, 1000);
})();