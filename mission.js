/* Simulación conceptual de misión para STARSHIP TRACKER.
   No genera telemetría ni predicciones. Las posiciones son puntos ilustrativos
   dentro del globo esquemático y se separan únicamente tras el hot staging. */
(() => {
  "use strict";

  const clock = document.querySelector("#mission-clock");
  function updateClock() {
    if (clock) clock.textContent = new Intl.DateTimeFormat("es-ES", {
      timeZone: "UTC", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
    }).format(new Date()) + " UTC";
  }
  updateClock();
  if (clock) window.setInterval(updateClock, 1000);

  const svg = document.querySelector(".orbital-map");
  const buttons = [...document.querySelectorAll("[data-orbital-stage]")];
  const booster = document.querySelector("#booster-marker");
  const ship = document.querySelector("#ship-marker");
  const stackPath = svg?.querySelector("#stack-route");
  const boosterPath = svg?.querySelector("#booster-route");
  const shipPath = svg?.querySelector("#ship-route");
  const title = document.querySelector("#orbital-phase-title");
  const label = document.querySelector("#orbital-phase-label");
  const desc = document.querySelector("#orbital-phase-description");
  const boosterReadout = document.querySelector("#booster-position");
  const shipReadout = document.querySelector("#ship-position");
  const play = document.querySelector("#orbital-play");
  const status = document.querySelector("#orbital-play-status");

  if (!svg || !buttons.length || !booster || !ship || !stackPath || !boosterPath || !shipPath || !play) return;

  const phases = [
    {
      label: "FASE 01 · ASCENSO CONJUNTO",
      title: "Ascenso con etapas acopladas",
      desc: "Super Heavy y Starship ascienden como un único conjunto. Los dos marcadores permanecen superpuestos durante toda esta fase.",
      booster: "CONJUNTO ACOPLADO", ship: "CONJUNTO ACOPLADO",
      route: "stack", stack: 0.72
    },
    {
      label: "FASE 02 · HOT STAGING",
      title: "Encendido y separación de etapas",
      desc: "Starship enciende sus motores mientras sigue acoplada. Después se separa del Super Heavy: este es el punto a partir del cual comienzan las trayectorias independientes.",
      booster: "SEPARACIÓN · BOOSTER", ship: "SEPARACIÓN · SHIP",
      route: "split", stack: 1
    },
    {
      label: "FASE 03 · RETORNO BOOSTER",
      title: "Regreso del Super Heavy",
      desc: "El Booster sigue su recorrido ilustrativo de regreso. Starship continúa por su propia trayectoria; ninguna de las dos posiciones representa datos reales.",
      booster: "MANIOBRA DE REGRESO", ship: "ASCENSO ESPACIAL",
      route: "independent", b: 0.56, s: 0.28
    },
    {
      label: "FASE 04 · VUELO SHIP",
      title: "Trayectoria independiente de Starship",
      desc: "La Ship continúa su fase espacial mientras el recorrido del Booster se muestra por separado. El dibujo no representa una órbita calculada ni una trayectoria publicada.",
      booster: "TRAYECTORIA DE RETORNO", ship: "VUELO ESPACIAL",
      route: "independent", b: 0.82, s: 0.62
    },
    {
      label: "FASE 05 · REENTRADA",
      title: "Reentrada atmosférica",
      desc: "La Ship avanza por un tramo esquemático de reentrada hacia una zona de llegada ilustrativa. El resultado del Booster permanece independiente.",
      booster: "TRAYECTORIA DE RETORNO", ship: "REENTRADA",
      route: "independent", b: 1, s: 0.88
    },
    {
      label: "FASE 06 · RECUPERACIÓN",
      title: "Resultado de la misión",
      desc: "La secuencia termina con ambas etapas separadas. No se presupone amerizaje, aterrizaje ni captura: el resultado real dependerá del perfil de vuelo y de lo que se confirme.",
      booster: "RESULTADO POR CONFIRMAR", ship: "RESULTADO POR CONFIRMAR",
      route: "independent", b: 1, s: 1
    }
  ];

  let current = 0;
  let raf = 0;
  let playing = false;
  let lastFrame = 0;
  let progress = 0;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const point = (path, fraction) => path.getPointAtLength(
    Math.max(0, Math.min(1, fraction)) * path.getTotalLength()
  );
  const move = (node, p) => node.setAttribute("transform",
    `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
  const smooth = t => t * t * (3 - 2 * t);
  const positionFor = phase => {
    if (phase.route === "stack" || phase.route === "split") {
      const p = point(stackPath, phase.stack);
      return [p, p];
    }
    return [point(boosterPath, phase.b), point(shipPath, phase.s)];
  };

  function render(index) {
    current = Math.max(0, Math.min(phases.length - 1, index));
    const phase = phases[current];
    const [b, s] = positionFor(phase);
    move(booster, b);
    move(ship, s);
    title.textContent = phase.title;
    label.textContent = phase.label;
    desc.textContent = phase.desc;
    boosterReadout.textContent = phase.booster;
    shipReadout.textContent = phase.ship;
    buttons.forEach((button, i) => {
      const active = i === current;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    status.textContent = `Fase ${current + 1} de 6 · simulación conceptual, sin telemetría`;
  }

  function stop(message = "Secuencia pausada") {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastFrame = 0;
    play.innerHTML = '<span aria-hidden="true">▶</span> Reproducir secuencia';
    if (message) status.textContent = message;
  }

  function interpolate(from, to, t) {
    const a = positionFor(from);
    const b = positionFor(to);
    return [
      { x: a[0].x + (b[0].x - a[0].x) * t, y: a[0].y + (b[0].y - a[0].y) * t },
      { x: a[1].x + (b[1].x - a[1].x) * t, y: a[1].y + (b[1].y - a[1].y) * t }
    ];
  }

  function frame(now) {
    if (!playing) return;
    if (!lastFrame) lastFrame = now;
    progress += Math.min(80, now - lastFrame) / (reducedMotion.matches ? 900 : 3600);
    lastFrame = now;

    if (progress >= 1) {
      progress = 0;
      current += 1;
      if (current >= phases.length) {
        render(phases.length - 1);
        stop("Secuencia conceptual finalizada");
        return;
      }
      render(current);
    } else {
      const t = smooth(progress);
      const [b, s] = interpolate(phases[current], phases[current + 1], t);
      move(booster, b);
      move(ship, s);
    }
    raf = requestAnimationFrame(frame);
  }

  buttons.forEach(button => button.addEventListener("click", () => {
    stop("");
    render(Number(button.dataset.orbitalStage));
  }));

  play.addEventListener("click", () => {
    if (playing) {
      stop();
      return;
    }
    if (current === phases.length - 1) render(0);
    playing = true;
    progress = 0;
    lastFrame = 0;
    play.innerHTML = '<span aria-hidden="true">Ⅱ</span> Pausar secuencia';
    status.textContent = "Reproduciendo fases simuladas · no es telemetría";
    raf = requestAnimationFrame(frame);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing) stop("Secuencia pausada al cambiar de pestaña");
  });

  const timelinePhase = [0, 0, 0, 1, 2, 2, 3, 4, 5];
  document.querySelectorAll("#mission-timeline .mission-event").forEach((event, index) => {
    const target = timelinePhase[index] ?? 0;
    event.tabIndex = 0;
    event.setAttribute("role", "button");
    event.setAttribute("aria-label", "Mostrar en el mapa: " +
      (event.querySelector("h3")?.textContent || "fase de misión"));
    const activate = () => {
      stop("");
      render(target);
      document.querySelector("#orbital-title")?.scrollIntoView({
        behavior: reducedMotion.matches ? "auto" : "smooth",
        block: "start"
      });
    };
    event.addEventListener("click", activate);
    event.addEventListener("keydown", eventKey => {
      if (eventKey.key === "Enter" || eventKey.key === " ") {
        eventKey.preventDefault();
        activate();
      }
    });
  });

  render(0);
})();
