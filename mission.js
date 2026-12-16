// Reloj UTC de la consola. No representa telemetría de vuelo.
const clock=document.querySelector("#mission-clock");
function updateClock(){if(clock)clock.textContent=new Intl.DateTimeFormat("es-ES",{timeZone:"UTC",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date())+" UTC";}
updateClock();if(clock)window.setInterval(updateClock,1000);

// Simulación didáctica basada en rutas SVG; nunca representa telemetría real.
(()=>{
 const svg=document.querySelector(".orbital-map"),buttons=[...document.querySelectorAll("[data-orbital-stage]")];
 const booster=document.querySelector("#booster-marker"),ship=document.querySelector("#ship-marker"),bp=svg?.querySelector("#booster-route"),sp=svg?.querySelector("#ship-route");
 const title=document.querySelector("#orbital-phase-title"),label=document.querySelector("#orbital-phase-label"),desc=document.querySelector("#orbital-phase-description"),bpos=document.querySelector("#booster-position"),spos=document.querySelector("#ship-position"),play=document.querySelector("#orbital-play"),status=document.querySelector("#orbital-play-status");
 if(!svg||!buttons.length||!booster||!ship||!bp||!sp||!play)return;
 const phases=[
 ["FASE 01 · ASCENSO","Ascenso inicial","Ambas etapas ascienden desde Starbase. Las rutas son esquemáticas y no representan posiciones reales.","STARBASE","ASCENSO",0,0],
 ["FASE 02 · SEPARACIÓN","Separación de etapas","Las etapas se separan: el Booster inicia el perfil conceptual de regreso y Starship continúa su trayectoria espacial.","SEPARACIÓN","ASCENSO ORBITAL",.2,.2],
 ["FASE 03 · RETORNO BOOSTER","Regreso del Super Heavy","El Booster recorre su ruta ilustrativa de retorno mientras Starship continúa por una trayectoria independiente.","REGRESO","VUELO ESPACIAL",.58,.43],
 ["FASE 04 · VUELO SHIP","Trayectoria de Starship","La segunda etapa continúa su perfil espacial conceptual. No se muestran altitud, velocidad ni posición reales.","RETORNO EN CURSO","VUELO ESPACIAL",.86,.68],
 ["FASE 05 · REENTRADA","Reentrada atmosférica","Starship recorre el tramo esquemático de reentrada hacia una zona de llegada ilustrativa.","RESULTADO NO SIMULADO","REENTRADA",1,.88],
 ["FASE 06 · RECUPERACIÓN","Resultado de la misión","La secuencia termina mostrando ambas etapas por separado. No se presupone amerizaje, aterrizaje ni captura.","RESULTADO POR CONFIRMAR","RESULTADO POR CONFIRMAR",1,1]
 ];
 const bl=bp.getTotalLength(),sl=sp.getTotalLength();let current=0,raf=0,playing=false,last=0,progress=0;
 const place=(node,path,len,f)=>{const p=path.getPointAtLength(Math.max(0,Math.min(1,f))*len);node.setAttribute("transform",`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);};
 function render(i){current=Math.max(0,Math.min(5,i));const p=phases[current];place(booster,bp,bl,p[5]);place(ship,sp,sl,p[6]);title.textContent=p[1];label.textContent=p[0];desc.textContent=p[2];bpos.textContent=p[3];spos.textContent=p[4];buttons.forEach((x,n)=>{x.classList.toggle("active",n===current);x.setAttribute("aria-pressed",String(n===current));});status.textContent=`Fase ${current+1} de 6 · simulación conceptual, sin telemetría`;}
 function stop(msg="Secuencia pausada"){playing=false;if(raf)cancelAnimationFrame(raf);raf=0;last=0;play.innerHTML='<span aria-hidden="true">▶</span> Reproducir secuencia';if(msg)status.textContent=msg;}
 function frame(now){if(!playing)return;if(!last)last=now;progress+=Math.min(80,now-last)/3000;last=now;if(progress>=1){progress=0;current++;if(current>=6){stop("Fin de la secuencia conceptual");return;}render(current);}else{const a=phases[current],z=phases[Math.min(5,current+1)],t=progress*progress*(3-2*progress);place(booster,bp,bl,a[5]+(z[5]-a[5])*t);place(ship,sp,sl,a[6]+(z[6]-a[6])*t);}raf=requestAnimationFrame(frame);}
 buttons.forEach(x=>x.addEventListener("click",()=>{stop("");render(Number(x.dataset.orbitalStage));}));
 play.addEventListener("click",()=>{if(playing){stop();return;}if(current===5)render(0);playing=true;last=0;play.innerHTML='<span aria-hidden="true">Ⅱ</span> Pausar secuencia';status.textContent="Reproduciendo fases simuladas · no es telemetría";raf=requestAnimationFrame(frame);});
 const mapping=[0,0,0,1,2,2,3,4,5];
 document.querySelectorAll("#mission-timeline .mission-event").forEach((el,i)=>{const target=mapping[i]??0;el.tabIndex=0;el.setAttribute("role","button");el.setAttribute("aria-label","Mostrar en el mapa: "+(el.querySelector("h3")?.textContent||"fase de misión"));const activate=()=>{stop("");render(target);document.querySelector("#orbital-title")?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});};el.addEventListener("click",activate);el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();activate();}});});
 render(0);
})();