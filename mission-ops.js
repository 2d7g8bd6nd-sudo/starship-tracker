/* Secuencia operativa de Flight 16 sincronizada con el T-0 oficial de SpaceX.
   Los hitos son tiempos nominales publicados; el reloj NO los convierte en confirmaciones reales. */
(() => {
  "use strict";
  const root = document.getElementById("propellant-sequence");
  if (!root) return;

  const milestones = [
    {t:-3000, name:"Autorización del director de vuelo", detail:"Verificación GO para iniciar la carga", stage:"Preparación"},
    {t:-2165, name:"Carga de LOX · Ship", detail:"Oxígeno líquido de la segunda etapa", stage:"Carga"},
    {t:-2153, name:"Carga de LOX · Booster", detail:"Oxígeno líquido de la primera etapa", stage:"Carga"},
    {t:-2094, name:"Carga de metano · Ship", detail:"Combustible de la segunda etapa", stage:"Carga"},
    {t:-2035, name:"Carga de metano · Booster", detail:"Combustible de la primera etapa", stage:"Carga"},
    {t:-1300, name:"Enfriamiento de motores Raptor", detail:"Acondicionamiento térmico de ambas etapas", stage:"Preparación"},
    {t:-170, name:"Carga de propelentes completada · Booster", detail:"Hito nominal de finalización", stage:"Finalización"},
    {t:-130, name:"Carga de propelentes completada · Ship", detail:"Hito nominal de finalización", stage:"Finalización"},
    {t:-30, name:"GO final del director de vuelo", detail:"Verificación final antes del lanzamiento", stage:"Lanzamiento"},
    {t:-17, name:"Activación del sistema de desvío de llamas", detail:"Hito de la secuencia de lanzamiento", stage:"Lanzamiento"},
    {t:-3, name:"Orden de encendido de motores Booster", detail:"Inicio nominal de la secuencia de ignición", stage:"Lanzamiento"}
  ];

  const pad = n => String(n).padStart(2,"0");
  const clock = ms => new Intl.DateTimeFormat("es-ES",{timeZone:"Europe/Madrid",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date(ms));
  const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let t0 = null, sourceState = "Conectando con el T-0 oficial de SpaceX…";

  function render() {
    const now = Date.now(), elapsed = Math.floor((now-t0)/1000);
    const current = milestones.filter(m=>elapsed>=m.t).length;
    const active = milestones.find(m=>elapsed<m.t);
    const phase = elapsed < -3000 ? "Antes de la secuencia nominal"
      : elapsed < -1300 ? "Ventana nominal de carga de propelentes"
      : elapsed < -170 ? "Preparación final y enfriamiento de motores"
      : elapsed < 0 ? "Secuencia final de lanzamiento"
      : "T-0 alcanzado · comprobar retransmisión oficial";
    root.innerHTML = '<div class="ops-overview"><div><small>REFERENCIA NOMINAL · PERFIL F16</small><strong>'+esc(phase)+'</strong><span>Actualizado '+clock(now)+' · hora peninsular</span></div><div class="ops-t0"><small>T-0 OFICIAL</small><strong>'+clock(t0)+'</strong><span>'+esc(sourceState)+'</span></div></div>'
      + '<p class="ops-disclaimer">Los hitos se calculan respecto al T-0 publicado por SpaceX y sus tiempos aproximados. El paso de la hora prevista no demuestra que una válvula se haya abierto ni que una operación haya terminado: la confirmación real requiere la retransmisión o una comunicación oficial.</p>'
      + '<div class="ops-progress"><span style="width:'+Math.round(current/milestones.length*100)+'%"></span></div>'
      + '<div class="ops-events">'+milestones.map((m,i)=>{
        const reached=elapsed>=m.t, next=active===m;
        const label=reached?"Hora prevista alcanzada":next?"Próximo hito":"Pendiente";
        const when=clock(t0+m.t*1000);
        const delta=m.t<0?"T−"+pad(Math.floor(Math.abs(m.t)/3600))+":"+pad(Math.floor(Math.abs(m.t)%3600/60))+":"+pad(Math.abs(m.t)%60):"T+"+pad(Math.floor(m.t/3600))+":"+pad(Math.floor(m.t%3600/60))+":"+pad(m.t%60);
        return '<article class="ops-event '+(reached?"reached":next?"next":"pending")+'"><span class="ops-dot"></span><div><b>'+esc(m.name)+'</b><small>'+esc(m.detail)+'</small></div><div class="ops-time"><strong>'+delta+'</strong><small>'+when+' · '+label+'</small></div></article>';
      }).join("")+'</div>';
  }

  const style=document.createElement("style");
  style.textContent='.propellant-panel{margin:18px 0 24px;padding:20px;border:1px solid rgba(112,215,193,.22);border-radius:16px;background:linear-gradient(145deg,rgba(13,36,52,.96),rgba(7,19,33,.98))}.ops-overview{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}.ops-overview>div{display:grid;gap:5px}.ops-overview small,.ops-time small{color:#8faabd;font-size:.7rem}.ops-overview strong{font-size:1.05rem;color:#70d7c1}.ops-overview span{font-size:.76rem;color:#a8bdca}.ops-disclaimer{font-size:.78rem;line-height:1.55;color:#a8bdca;margin:16px 0}.ops-progress{height:5px;background:#1a3041;border-radius:8px;overflow:hidden}.ops-progress span{display:block;height:100%;background:#70d7c1}.ops-events{display:grid;gap:0;margin-top:12px}.ops-event{display:grid;grid-template-columns:12px minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid rgba(143,170,189,.12)}.ops-event>div:nth-child(2){display:grid;gap:4px}.ops-event b{font-size:.85rem;color:#e5f1f7}.ops-event small{font-size:.73rem;color:#8faabd}.ops-dot{width:9px;height:9px;border-radius:50%;background:#526575}.ops-event.reached .ops-dot{background:#70d7c1;box-shadow:0 0 10px #70d7c155}.ops-event.next .ops-dot{background:#e8bd6c;box-shadow:0 0 10px #e8bd6c66}.ops-time{text-align:right;display:grid;gap:4px}.ops-time strong{font-size:.8rem;color:#d4e4ee;font-variant-numeric:tabular-nums}.ops-event.next .ops-time strong{color:#e8bd6c}.ops-feed-state{padding:18px;color:#e8bd6c}.ops-t0{min-width:140px}.ops-t0 strong{color:#f2f7fa}.ops-event.pending{opacity:.62}@media(max-width:600px){.ops-event{grid-template-columns:10px minmax(0,1fr)}.ops-time{grid-column:2;text-align:left;display:flex;gap:8px;align-items:center}.ops-overview strong{font-size:.95rem}}';
  document.head.appendChild(style);
  const q = sel=>document.querySelector(sel);
  function put(sel, text) {
    const node=q(sel);
    if(node && node.textContent!==text) node.textContent=text;
  }
  function update(){
    const s=window.missionClock;
    const archive=!s.flight;
    const flight=s.flight||16;
    const gps=window.gpsStatus?.flight===flight?window.gpsStatus:null;
    const done=archive || s.phase==="completed";
    const phase=done?"MISIÓN COMPLETADA":gps?.live?"GPS RECIENTE":gps?.lost?"SEÑAL PERDIDA · ESTADO SIN CONFIRMAR":s.label;
    put(".mission-summary h2","STARSHIP FLIGHT "+flight);
    put(".mission-summary h2 + p",archive?"Booster 23 y Ship 43 · series según seguimiento independiente":"Super Heavy · Starship");
    put(".orbital-map-head span:first-child","STARSHIP FLIGHT "+flight);
    put(".mission-window small:first-child",archive?"INFORME DE MISIÓN":"T-0 · DÍAS / HORAS / MIN / SEG");
    put("#mission-target-date",archive?"21–22 DIC 2026":s.clock||phase);
    put("#mission-target-window",archive?"Ambas etapas recuperadas":s.date||s.label);
    put("#mission-state",phase);
    put(".mission-status-panel .panel-tag",phase);
    const signal=gps?.live?"Muestras GPS recientes · "+gps.stages.join(" y ")+" · "+new Date(gps.last).toLocaleTimeString("es-ES",{timeZone:"Europe/Madrid"})+" Madrid":gps?.lost?"GPS interrumpido · resultados sin confirmar":"";
    put(".recent-events-head span",archive?"VERIFICADOS":signal?"SEÑAL GPS":"POR CONFIRMAR");
    put(".mission-status-panel .no-events span",archive?"21 dic · Captura del Booster y despliegue de 24 Starlink V3. 22 dic · Captura de la Ship.":signal||"Consulta el informe de SpaceX para confirmar los hitos.");
    put(".upcoming-panel h2",archive?"Hitos de Flight 16":"Hitos de misión");
    put(".upcoming-panel .panel-tag",archive?"CONFIRMADOS":"REFERENCIA");
    q(".mission-footer-actions a").href=archive?"https://www.spacex.com/launches/starship-flight-16":"https://www.spacex.com/launches/";
    document.querySelectorAll(".status-step").forEach((el,i)=>el.classList.toggle("active",archive || (i===0 && ["scheduled","hold","launched"].includes(s.phase)) || (i===1 && s.phase==="launched")));
    document.querySelectorAll(".upcoming-state").forEach(el=>el.textContent=archive?"Confirmado":"Sin verificar");
    document.querySelectorAll(".mission-event").forEach((el,i)=>{
      const verified=archive && [1,3,4,5,6,7,8].includes(i);
      el.classList.toggle("done",verified);
      el.classList.toggle("pending",!verified);
      el.querySelector(".event-state").textContent=verified?"CONFIRMADO POR SPACEX":"REFERENCIA NOMINAL";
    });
    if(!gps?.live){
      put("#last-event",archive?"22 dic · Captura de Starship":gps?.lost?"Última señal "+gps.last:"Sin evento confirmado");
      put(".mission-alert",archive?"Flight 16 finalizó con la captura de las dos etapas. La simulación es ilustrativa.":phase+" · Sin posiciones GPS recientes.");
      put("#telemetry-connection",done?"ARCHIVO · SIN DIRECTO":gps?.lost?"SEÑAL PERDIDA":"SIN GPS RECIENTE");
      for(const k of ["booster","ship"]){
        put("#"+k+"-telemetry-state",done?"Misión completada":"Sin señal reciente");
        put("#"+k+"-telemetry-recovery",archive?"Captura en Starbase":"Sin confirmar");
      }
    }
    t0=s.target;
    sourceState=s.label;
    if(t0 && s.loading){
      const checked=clock(s.checked);
      root.textContent="Flight "+flight+" · "+s.loading+" · Estado publicado por SpaceX · "+checked+" Madrid. Sin desglose por etapa.";
    }
    else if(t0 && flight===16)render();
    else if(t0)root.textContent="Flight "+flight+" · Carga sin confirmar. No hay un perfil de propelentes verificado para este vuelo.";
    else root.textContent=archive?"Operaciones finalizadas. "+s.label+".":s.label+" · Secuencia nominal detenida.";
  }
  window.addEventListener("missionclock",update);
  window.addEventListener("gpschange",update);
  update();
})();
