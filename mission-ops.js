/* Secuencia operativa de Flight 16 sincronizada con el T-0 oficial de SpaceX.
   Los hitos son tiempos nominales publicados; el reloj NO los convierte en confirmaciones reales. */
(() => {
  "use strict";
  const FLIGHT_ID = "93654B454B7BC1EEA6739E8CA279D028A9F2650C4F3E8843ABC47FC5A8893300";
  const API = "https://content.spacex.com/cms-assets/future_missions.json";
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
    if (!t0) {
      root.innerHTML = '<div class="ops-feed-state">No se ha podido leer el T-0 oficial. La secuencia no se estima con una fecha antigua.</div>';
      return;
    }
    const now = Date.now(), elapsed = Math.floor((now-t0)/1000);
    const dateNode=document.getElementById("mission-target-date");
    const timeNode=document.getElementById("mission-target-window");
    if(dateNode) dateNode.textContent=new Intl.DateTimeFormat("es-ES",{timeZone:"Europe/Madrid",day:"2-digit",month:"short",year:"numeric"}).format(new Date(t0)).toUpperCase();
    if(timeNode) timeNode.textContent=clock(t0)+" · HORA PENINSULAR ESPAÑOLA";
    const current = milestones.filter(m=>elapsed>=m.t).length;
    const active = milestones.find(m=>elapsed<m.t);
    const phase = elapsed < -3000 ? "A la espera de autorización para carga"
      : elapsed < -1300 ? "Ventana nominal de carga de propelentes"
      : elapsed < -170 ? "Preparación final y enfriamiento de motores"
      : elapsed < 0 ? "Secuencia final de lanzamiento"
      : "T-0 alcanzado · comprobar retransmisión oficial";
    root.innerHTML = '<div class="ops-overview"><div><small>FASE SEGÚN SECUENCIA OFICIAL</small><strong>'+esc(phase)+'</strong><span>Actualizado '+clock(now)+' · hora peninsular</span></div><div class="ops-t0"><small>T-0 OFICIAL</small><strong>'+clock(t0)+'</strong><span>'+esc(sourceState)+'</span></div></div>'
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

  async function refresh() {
    try {
      const r=await fetch(API+"?_="+Date.now(),{cache:"no-store"});
      if(!r.ok) throw new Error("HTTP "+r.status);
      const data=await r.json();
      const mission=Array.isArray(data)?data.find(x=>x&&(x.correlationId===FLIGHT_ID||x.correlationID===FLIGHT_ID)):data?.[FLIGHT_ID];
      const raw=mission?.TZeroLaunchDate??mission?.PrimaryLaunchDate;
      const seconds=typeof raw==="number"?raw:typeof raw==="string"&&Number.isFinite(Number(raw))?Number(raw):raw&&Number.isFinite(Number(raw.Seconds))?Number(raw.Seconds):null;
      if(!seconds||seconds<1700000000) throw new Error("T-0 no publicado");
      t0=seconds*1000;
      sourceState=mission.TZeroPaused===true?"Cuenta atrás oficial en pausa":"Feed oficial consultado";
      render();
    } catch(e) {
      sourceState="Feed oficial no disponible";
      if(!t0) root.innerHTML='<div class="ops-feed-state">No hay T-0 oficial verificable en este momento. No se mostrarán horas estimadas a partir de datos obsoletos.</div>';
    }
  }

  const style=document.createElement("style");
  style.textContent='.propellant-panel{margin:18px 0 24px;padding:20px;border:1px solid rgba(112,215,193,.22);border-radius:16px;background:linear-gradient(145deg,rgba(13,36,52,.96),rgba(7,19,33,.98))}.ops-overview{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}.ops-overview>div{display:grid;gap:5px}.ops-overview small,.ops-time small{color:#8faabd;font-size:.7rem}.ops-overview strong{font-size:1.05rem;color:#70d7c1}.ops-overview span{font-size:.76rem;color:#a8bdca}.ops-disclaimer{font-size:.78rem;line-height:1.55;color:#a8bdca;margin:16px 0}.ops-progress{height:5px;background:#1a3041;border-radius:8px;overflow:hidden}.ops-progress span{display:block;height:100%;background:#70d7c1}.ops-events{display:grid;gap:0;margin-top:12px}.ops-event{display:grid;grid-template-columns:12px minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid rgba(143,170,189,.12)}.ops-event>div:nth-child(2){display:grid;gap:4px}.ops-event b{font-size:.85rem;color:#e5f1f7}.ops-event small{font-size:.73rem;color:#8faabd}.ops-dot{width:9px;height:9px;border-radius:50%;background:#526575}.ops-event.reached .ops-dot{background:#70d7c1;box-shadow:0 0 10px #70d7c155}.ops-event.next .ops-dot{background:#e8bd6c;box-shadow:0 0 10px #e8bd6c66}.ops-time{text-align:right;display:grid;gap:4px}.ops-time strong{font-size:.8rem;color:#d4e4ee;font-variant-numeric:tabular-nums}.ops-event.next .ops-time strong{color:#e8bd6c}.ops-feed-state{padding:18px;color:#e8bd6c}.ops-t0{min-width:140px}.ops-t0 strong{color:#f2f7fa}.ops-event.pending{opacity:.62}@media(max-width:600px){.ops-event{grid-template-columns:10px minmax(0,1fr)}.ops-time{grid-column:2;text-align:left;display:flex;gap:8px;align-items:center}.ops-overview strong{font-size:.95rem}}';
  document.head.appendChild(style);
  refresh();
  setInterval(render,1000);
  setInterval(refresh,15000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});
})();