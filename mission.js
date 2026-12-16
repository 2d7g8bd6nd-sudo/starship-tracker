// Reloj UTC de la consola. No representa telemetría de vuelo.
const clock=document.querySelector("#mission-clock");
function updateClock(){clock.textContent=new Intl.DateTimeFormat("es-ES",{timeZone:"UTC",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date())+" UTC";}
updateClock();setInterval(updateClock,1000);

// Mapa orbital esquemático e interactivo. Las posiciones son didácticas, no telemetría.
(() => {
  const stageButtons = [...document.querySelectorAll("[data-orbital-stage]")];
  const booster = document.querySelector("#booster-marker");
  const ship = document.querySelector("#ship-marker");
  const title = document.querySelector("#orbital-phase-title");
  const label = document.querySelector("#orbital-phase-label");
  const description = document.querySelector("#orbital-phase-description");
  const boosterPosition = document.querySelector("#booster-position");
  const shipPosition = document.querySelector("#ship-position");
  const playButton = document.querySelector("#orbital-play");
  const playStatus = document.querySelector("#orbital-play-status");
  if (!stageButtons.length || !booster || !ship || !playButton) return;

  const stages = [
    {label:"FASE 01 · ASCENSO",title:"Ascenso inicial",description:"Ambas etapas ascienden desde Starbase. Los marcadores se separan visualmente para distinguir cada vehículo; las posiciones son conceptuales.",b:[395,245],s:[414,230],bp:"STARBASE",sp:"ASCENSO"},
    {label:"FASE 02 · SEPARACIÓN",title:"Separación de etapas",description:"Tras la separación, el Booster inicia su perfil de regreso y Starship continúa su trayectoria hacia el espacio.",b:[420,270],s:[315,125],bp:"SEPARACIÓN",sp:"ASCENSO ORBITAL"},
    {label:"FASE 03 · RETORNO BOOSTER",title:"Regreso del Super Heavy",description:"El Booster ejecuta la maniobra de retorno hacia la zona de recuperación prevista. El dibujo no representa una trayectoria de navegación real.",b:[230,330],s:[455,82],bp:"REGRESO",sp:"CONTINÚA EL VUELO"},
    {label:"FASE 04 · VUELO SHIP",title:"Trayectoria de Starship",description:"La segunda etapa continúa su vuelo espacial y los objetivos de misión. El perfil exacto depende de la misión autorizada.",b:[145,330],s:[720,95],bp:"RECUPERACIÓN / FINAL",sp:"VUELO ESPACIAL"},
    {label:"FASE 05 · REENTRADA",title:"Reentrada atmosférica",description:"Starship inicia la fase de retorno atmosférico hacia el área de amerizaje o recuperación que corresponda al perfil de vuelo.",b:[145,330],s:[770,235],bp:"FINALIZADO / PREVISTO",sp:"REENTRADA"},
    {label:"FASE 06 · RECUPERACIÓN",title:"Final de la secuencia",description:"Se representa el final conceptual de ambas trayectorias. La captura de una etapa solo se marcaría como lograda tras confirmación verificable.",b:[145,315],s:[145,315],bp:"RESULTADO POR CONFIRMAR",sp:"RESULTADO POR CONFIRMAR"}
  ];
  let current = 0;
  let timer = null;
  const stop = () => {
    if (timer !== null) window.clearInterval(timer);
    timer = null;
    playButton.innerHTML = '<span aria-hidden="true">▶</span> Reproducir secuencia';
  };
  function selectStage(index) {
    current = Math.max(0, Math.min(stages.length - 1, index));
    const stage = stages[current];
    booster.setAttribute("transform", `translate(${stage.b[0]} ${stage.b[1]})`);
    ship.setAttribute("transform", `translate(${stage.s[0]} ${stage.s[1]})`);
    title.textContent = stage.title;
    label.textContent = stage.label;
    description.textContent = stage.description;
    boosterPosition.textContent = stage.bp;
    shipPosition.textContent = stage.sp;
    stageButtons.forEach((button, i) => {
      const active = i === current;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    playStatus.textContent = `Fase ${current + 1} de ${stages.length} · representación conceptual`;
  }
  stageButtons.forEach(button => button.addEventListener("click", () => {
    stop();
    selectStage(Number(button.dataset.orbitalStage));
  }));
  playButton.addEventListener("click", () => {
    if (timer !== null) {
      stop();
      playStatus.textContent = "Secuencia pausada";
      return;
    }
    if (current >= stages.length - 1) selectStage(0);
    playButton.innerHTML = '<span aria-hidden="true">Ⅱ</span> Pausar secuencia';
    playStatus.textContent = "Reproduciendo fases simuladas · no es telemetría";
    timer = window.setInterval(() => {
      if (current >= stages.length - 1) {
        stop();
        playStatus.textContent = "Fin de la secuencia conceptual";
        return;
      }
      selectStage(current + 1);
    }, 2600);
  });

  // Los hitos de la cronología también seleccionan su fase correspondiente.
  const timelineStages = [0,0,0,1,2,2,3,4,5];
  document.querySelectorAll("#mission-timeline .mission-event").forEach((event, index) => {
    event.dataset.orbitalStage = String(timelineStages[index] ?? 0);
    event.tabIndex = 0;
    event.setAttribute("role", "button");
    event.setAttribute("aria-label", "Mostrar en el mapa: " + (event.querySelector("h3")?.textContent || "fase de misión"));
    const activate = () => {
      stop();
      selectStage(timelineStages[index] ?? 0);
      document.querySelector("#orbital-title")?.scrollIntoView({behavior:"smooth",block:"start"});
    };
    event.addEventListener("click", activate);
    event.addEventListener("keydown", eventKey => {
      if (eventKey.key === "Enter" || eventKey.key === " ") {
        eventKey.preventDefault();
        activate();
      }
    });
  });
  selectStage(0);
})();
