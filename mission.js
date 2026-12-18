// Reloj UTC de la consola. No representa telemetría de vuelo.
const clock=document.querySelector("#mission-clock");
function updateClock(){if(clock)clock.textContent=new Intl.DateTimeFormat("es-ES",{timeZone:"UTC",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date())+" UTC";}
updateClock();if(clock)window.setInterval(updateClock,1000);

// Simulación didáctica: las dos etapas comparten trayectoria hasta el hot staging.
(()=>{
 const svg=document.querySelector(".orbital-map"),buttons=[...document.querySelectorAll("[data-orbital-stage]")];
 const booster=document.querySelector("#booster-marker"),ship=document.querySelector("#ship-marker");
 const stack=svg?.querySelector("#stack-route"),bp=svg?.querySelector("#booster-route"),sp=svg?.querySelector("#ship-route");
 const title=document.querySelector("#orbital-phase-title"),label=document.querySelector("#orbital-phase-label"),desc=document.querySelector("#orbital-phase-description"),bpos=document.querySelector("#booster-position"),spos=document.querySelector("#ship-position"),play=document.querySelector("#orbital-play"),status=document.querySelector("#orbital-play-status");
 if(!svg||!buttons.length||!booster||!ship||!stack||!bp||!sp||!play)return;
 const phases=[
  {label:"FASE 01 · ASCENSO CONJUNTO",title:"Ascenso con etapas acopladas",desc:"Super Heavy y Starship ascienden como un único conjunto. Ambos marcadores permanecen juntos durante esta fase.",b:"CONJUNTO ACOPLADO",s:"CONJUNTO ACOPLADO",route:"stack",p:0.72},
  {label:"FASE 02 · HOT STAGING",title:"Encendido y separación de etapas",desc:"Starship enciende sus motores mientras sigue acoplada; a continuación se separa del Super Heavy. Desde este punto comienzan las trayectorias independientes.",b:"SEPARACIÓN · BOOSTER",s:"SEPARACIÓN · SHIP",route:"split",p:1},
  {label:"FASE 03 · RETORNO BOOSTER",title:"Regreso del Super Heavy",desc:"Tras la separación, el Booster inicia su perfil conceptual de regreso mientras Starship continúa su ascenso espacial.",b:"REGRESO",s:"ASCENSO ESPACIAL",route:"independent",bp:.58,sp:.43},
  {label:"FASE 04 · VUELO SHIP",title:"Trayectoria de Starship",desc:"La segunda etapa continúa su perfil espacial conceptual. No se muestran altitud, velocidad ni posición reales.",b:"REGRESO / FINAL",s:"VUELO ESPACIAL",route:"independent",bp:.86,sp:.68},
  {label:"FASE 05 · REENTRADA",title:"Reentrada atmosférica",desc:"Starship recorre el tramo esquemático de reentrada hacia una zona de llegada ilustrativa.",b:"TRAYECTORIA BOOSTER",s:"REENTRADA",route:"independent",bp:1,sp:.88},
  {label:"FASE 06 · RECUPERACIÓN",title:"Resultado de la misión",desc:"La secuencia termina mostrando ambas etapas por separado. No se presupone amerizaje, aterrizaje ni captura.",b:"RESULTADO POR CONFIRMAR",s:"RESULTADO POR CONFIRMAR",route:"independent",bp:1,sp:1}
 ];
 const lengths={stack:stack.getTotalLength(),booster:bp.getTotalLength(),ship:sp.getTotalLength()};
 let current=0,raf=0,playing=false,last=0,progress=0;
 const point=(path,f)=>path.getPointAtLength(Math.max(0,Math.min(1,f))*path.getTotalLength());
 const move=(node,p)=>node.setAttribute("transform",`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
 const smooth=t=>t*t*(3-2*t);
 function positions(i){
  const q=phases[i];
  if(q.route==="stack"){const p=point(stack,q.p);return [p,p];}
  if(q.route==="split"){const p=point(stack,1);return [p,p];}
  return [point(bp,q.bp),point(sp,q.sp)];
 }
 function render(i){current=Math.max(0,Math.min(phases.length-1,i));const q=phases[current],[b,s]=positions(current);move(booster,b);move(ship,s);title.textContent=q.title;label.textContent=q.label;desc.textContent=q.desc;bpos.textContent=q.b;spos.textContent=q.s;buttons.forEach((x,n)=>{x.classList.toggle("active",n===current);x.setAttribute("aria-pressed",String(n===current));});status.textContent=`Fase ${current+1} de 6 · simulación conceptual, sin telemetría`;}
 function stop(msg="Secuencia pausada"){playing=false;if(raf)cancelAnimationFrame(raf);raf=0;last=0;play.innerHTML='<span aria-hidden="true">▶</span> Reproducir secuencia';if(msg)status.textContent=msg;}
 function frame(now){
  if(!playing)return;if(!last)last=now;progress+=Math.min(80,now-last)/3000;last=now;
  if(progress>=1){progress=0;current++;if(current>=phases.length){stop("Fin de la secuencia conceptual");return;}render(current);}
  else{
   const next=Math.min(phases.length-1,current+1),t=smooth(progress),a=phases[current],z=phases[next];
   if(a.route==="stack"&&z.route==="split"){const p=point(stack,a.p+(1-a.p)*t);move(booster,p);move(ship,p);}
   else if(a.route==="split"&&z.route==="independent"){move(booster,point(bp,z.bp*t));move(ship,point(sp,z.sp*t));}
   else if(a.route==="independent"&&z.route==="independent"){move(booster,point(bp,a.bp+(z.bp-a.bp)*t));move(ship,point(sp,a.sp+(z.sp-a.sp)*t));}
   else {const [b,s]=positions(current);move(booster,b);move(ship,s);}
  }
  raf=requestAnimationFrame(frame);
 }
 buttons.forEach(x=>x.addEventListener("click",()=>{stop("");render(Number(x.dataset.orbitalStage));}));
 play.addEventListener("click",()=>{if(playing){stop();return;}if(current===phases.length-1)render(0);playing=true;last=0;play.innerHTML='<span aria-hidden="true">Ⅱ</span> Pausar secuencia';status.textContent="Reproduciendo fases simuladas · no es telemetría";raf=requestAnimationFrame(frame);});
 const mapping=[0,0,0,1,2,2,3,4,5];
 document.querySelectorAll("#mission-timeline .mission-event").forEach((el,i)=>{const target=mapping[i]??0;el.tabIndex=0;el.setAttribute("role","button");el.setAttribute("aria-label","Mostrar en el mapa: "+(el.querySelector("h3")?.textContent||"fase de misión"));const activate=()=>{stop("");render(target);document.querySelector("#orbital-title")?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});};el.addEventListener("click",activate);el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();activate();}});});
 render(0);
})();
