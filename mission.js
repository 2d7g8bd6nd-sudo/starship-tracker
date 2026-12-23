/* Modelo cinemático didáctico. No es un simulador aeroespacial validado.
   Las coordenadas y magnitudes son SIMULADAS; solo GPS fresco activa REAL. */
(() => {
"use strict";
const $=id=>document.getElementById(id), clock=$("mission-clock");
function tick(){if(clock)clock.textContent=new Intl.DateTimeFormat("es-ES",{timeZone:"UTC",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date())+" UTC";}
tick();if(clock)setInterval(tick,1000);
const svg=document.querySelector(".orbital-map"),buttons=[...document.querySelectorAll("[data-orbital-stage]")],bMark=$("booster-marker"),sMark=$("ship-marker"),stackMark=$("stack-marker"),play=$("orbital-play"),status=$("orbital-play-status");
if(!svg||!buttons.length||!bMark||!sMark||!stackMark||!play)return;
const center={x:465,y:235,r:177,lat:25.997,lon:-97.156},rad=Math.PI/180;
const phases=[
["FASE 01 · ASCENSO","Ascenso con etapas acopladas","Super Heavy y Starship comparten exactamente la misma posición hasta completar el hot staging.","CONJUNTO ACOPLADO","CONJUNTO ACOPLADO"],
["FASE 02 · HOT STAGING","Encendido y separación","La Ship enciende sus motores mientras sigue acoplada. Solo después se separan y comienzan las rutas independientes.","SEPARACIÓN · BOOSTER","SEPARACIÓN · SHIP"],
["FASE 03 · RETORNO BOOSTER","Maniobra de retorno del Booster","El Booster sigue un retorno modelado hacia el área de Starbase. No se presupone captura ni éxito de recuperación.","RETORNO MODELADO","ASCENSO ESPACIAL"],
["FASE 04 · VUELO SHIP","Vuelo espacial de Starship","La Ship continúa su trayectoria independiente. El recorrido es educativo y no una órbita calculada.","RESULTADO PENDIENTE","VUELO ESPACIAL"],
["FASE 05 · REENTRADA","Reentrada atmosférica","La Ship desciende por un corredor genérico. No se fija destino ni método de recuperación sin perfil oficial confirmado.","POR CONFIRMAR","REENTRADA MODELADA"],
["FASE 06 · FIN","Fin del modelo","La simulación termina sin declarar captura, aterrizaje o amerizaje. El resultado requiere evidencia verificable.","POR CONFIRMAR","POR CONFIRMAR"]];
// Perfil ilustrativo, sin asignación a una misión. Distancias en km.
const point=(t,lat,lon,alt)=>({t,lat,lon,alt});
const separation=point(1,25.9,-96.05,72);
const profile={
 stack:[point(0,25.997,-97.156,0),point(.35,25.995,-97.13,10),point(.7,25.967,-96.78,42),separation],
 booster:[separation,point(1.35,25.86,-95.55,97),point(1.75,25.91,-96.25,56),point(2.1,25.98,-97.03,9),point(2.42,25.997,-97.156,0)],
 ship:[separation,point(1.8,25.4,-90.5,160),point(2.5,24.5,-82,196),point(3,23,-75,208),point(3.5,-6,-22,215),point(4,-26,34,100),point(4.4,-25,57,65),point(4.7,-23,68,35),point(5,-22,69,0)]
};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Interpolación cúbica monótona. Pendiente cero en extremos de altura y posición.
function interp(keys,t){
 const time=seconds(t);
 if(t<=0||t>=keys.at(-1).t)return {...(t<=0?keys[0]:keys.at(-1)),v:0};
 let i=0;
 while(keys[i+1].t<t)i++;
 const a=keys[i],b=keys[i+1],dt=seconds(b.t)-seconds(a.t),u=(time-seconds(a.t))/dt;
 const p={t},velocity={};
 for(const k of ["lat","lon","alt"]){
   const slope=j=>(keys[j+1][k]-keys[j][k])/(seconds(keys[j+1].t)-seconds(keys[j].t));
   const tangent=j=>{
     if(!j||j===keys.length-1)return 0;
     if(keys[j]===separation){
       const after=profile.ship[1],l=slope(j-1),r=(after[k]-separation[k])/(seconds(after.t)-seconds(1));
       return l*r>0?2*l*r/(l+r):0;
     }
     const l=slope(j-1),r=slope(j);
     return l*r>0?2*l*r/(l+r):0;
   };
   const m=tangent(i),n=tangent(i+1),d=slope(i);
   p[k]=a[k]+dt*u*(m+u*(3*d-2*m-n+u*(m+n-2*d)));
   velocity[k]=m+2*u*(3*d-2*m-n)+3*u*u*(m+n-2*d);
 }
 const scale=(6371+p.alt)*rad;
 p.v=Math.hypot(velocity.alt,scale*velocity.lat,scale*Math.cos(p.lat*rad)*velocity.lon);
 return p;
}
const shipPath=profile.stack.concat(profile.ship.slice(1));
const boosterPath=profile.stack.concat(profile.booster.slice(1));
function project(lat,lon){return {x:450+lon*420/180,y:220-lat*210/90};}
function move(node,p){node.style.display=p?"":"none";if(p)node.setAttribute("transform","translate("+p.x.toFixed(1)+" "+p.y.toFixed(1)+")");}
function path(keys){return keys.map((k,i)=>{const p=project(k.lat,k.lon,k.alt);return p?(i?"L":"M")+p.x.toFixed(1)+" "+p.y.toFixed(1):""}).filter(Boolean).join(" ");}
function ensurePath(id,keys,color){let el=$(id);if(!el){el=document.createElementNS("http://www.w3.org/2000/svg","path");el.id=id;el.setAttribute("fill","none");el.setAttribute("stroke",color);el.setAttribute("stroke-width","2.7");el.setAttribute("stroke-dasharray","5 7");el.setAttribute("opacity",".95");svg.insertBefore(el,stackMark);}el.setAttribute("d",path(keys));}
ensurePath("model-booster-route",profile.booster,"#e8bd6c");ensurePath("model-ship-route",profile.ship,"#70d7c1");
// Escala didáctica no uniforme en segundos. La fase de vuelo libre se comprime.
function seconds(t){
 const anchors=[0,160,360,600,2400,3300],i=Math.min(4,Math.floor(t));
 return anchors[i]+(anchors[i+1]-anchors[i])*(t-i);
}
function state(t){
 const s=interp(shipPath,t);
 return {s,b:t<=1?s:interp(boosterPath,t)};
}
const fmt=(n,d=1)=>new Intl.NumberFormat("es-ES",{minimumFractionDigits:d,maximumFractionDigits:d}).format(n);
function rangeKm(lat,lon){const p1=25.997*rad,p2=lat*rad,dp=(lat-25.997)*rad,dl=(lon+97.156)*rad,a=Math.sin(dp/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2;return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));}
function render(value){
 if(window.gpsStatus?.live)return;
 t=clamp(value,0,5);
 $("orbit-seek").value=t;
 $("orbit-seek").setAttribute("aria-valuetext",phases[Math.floor(t)][1]);
 $("combined").hidden=t>1;
 $("key-ship").hidden=$("key-booster").hidden=t<=1;
const idx=Math.min(5,Math.floor(t)),p=phases[idx],v=state(t),together=t<=1;move(stackMark,together?project(v.s.lat,v.s.lon,v.s.alt):null);move(bMark,together?null:project(v.b.lat,v.b.lon,v.b.alt));move(sMark,together?null:project(v.s.lat,v.s.lon,v.s.alt));if(window.StarshipGlobe)window.StarshipGlobe.updateSimulation({ship:v.s,booster:v.b,together,phase:idx,time:t,profile});
$("orbital-phase-label").textContent=p[0];$("orbital-phase-title").textContent=p[1];$("orbital-phase-description").textContent=p[2];$("booster-position").textContent=p[3];$("ship-position").textContent=p[4];
$("sim-ship-altitude").textContent=fmt(v.s.alt)+" km · SIM";$("sim-ship-speed").textContent=fmt(v.s.v,2)+" km/s · SIM";$("sim-booster-altitude").textContent=fmt(v.b.alt)+" km · SIM";$("sim-booster-speed").textContent=fmt(v.b.v,2)+" km/s · SIM";$("sim-ship-distance").textContent=fmt(rangeKm(v.s.lat,v.s.lon),0)+" km · SIM";$("sim-booster-distance").textContent=fmt(rangeKm(v.b.lat,v.b.lon),0)+" km · SIM";$("sim-mission-time").textContent="T+"+String(Math.round(seconds(t))).padStart(4,"0")+" s · SIM";$("sim-ship-coords").textContent=fmt(v.s.lat,3)+"°, "+fmt(v.s.lon,3)+"°";$("sim-booster-coords").textContent=fmt(v.b.lat,3)+"°, "+fmt(v.b.lon,3)+"°";
buttons.forEach((el,i)=>{el.classList.toggle("active",i===idx);el.setAttribute("aria-pressed",String(i===idx));});
const head=document.querySelector(".orbital-map-head span:last-child");if(head)head.textContent="PERFIL EDUCATIVO";
const badge=document.querySelector(".simulation-badge");if(badge)badge.innerHTML="<i></i> MODELO SIMULADO";
const d=$("orbital-svg-desc");if(d)d.textContent="Coordenadas simuladas, sin GPS.";
document.body.classList.remove("has-live-telemetry");["stack-route","booster-route","ship-route"].forEach(id=>{if($(id))$(id).style.display="none";});
if($("model-booster-route"))$("model-booster-route").style.display="";if($("model-ship-route"))$("model-ship-route").style.display="";
if(status)status.textContent="Fase "+(idx+1)+" de 6";}
let t=0,raf=0,playing=false,last=0;
function stop(msg){playing=false;if(raf)cancelAnimationFrame(raf);raf=0;last=0;play.innerHTML='<span aria-hidden="true">▶</span> Reproducir';if(msg&&status)status.textContent=msg;}
function frame(now){if(!playing)return;if(!last)last=now;else if(now-last<33){raf=requestAnimationFrame(frame);return;}t+=Math.min(80,now-last)*Number($("sim-rate").value)/4000;last=now;if(t>=5){t=5;render(t);stop("Secuencia simulada finalizada · resultado no predicho");return;}render(t);raf=requestAnimationFrame(frame);}
$("orbit-seek").addEventListener("input",e=>{stop("");render(Number(e.target.value));});
buttons.forEach(el=>el.addEventListener("click",()=>{stop("");t=Number(el.dataset.orbitalStage);render(t===1?1.35:t);}));
play.addEventListener("click",()=>{if(playing){stop("Secuencia pausada");return;}if(t>=5)t=0;playing=true;last=0;play.innerHTML='<span aria-hidden="true">Ⅱ</span> Pausar';status.textContent="Modelo cinemático en reproducción · no es telemetría";raf=requestAnimationFrame(frame);});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&playing)stop("Secuencia pausada al cambiar de pestaña");});
const reduced=matchMedia("(prefers-reduced-motion: reduce)"),timelinePhase=[0,0,0,1,2,2,3,4,5];
document.querySelectorAll("#mission-timeline .mission-event").forEach((el,i)=>{const target=timelinePhase[i]??0;el.tabIndex=0;el.setAttribute("role","button");const activate=()=>{stop("");t=target;render(t);$("orbital-title")?.scrollIntoView({behavior:reduced.matches?"auto":"smooth",block:"start"});};el.addEventListener("click",activate);el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();activate();}});});

window.StarshipSimulation={render,stop,isPlaying:()=>playing};render(0);
})();