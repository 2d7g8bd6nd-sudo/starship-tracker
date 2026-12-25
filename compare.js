// STARSHIP TRACKER · Comparador alimentado por el catálogo compartido.
const $=selector=>document.querySelector(selector);
const a=$("#flight-a"),b=$("#flight-b"),output=$("#compare-output");
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
let flights={};
function stageCard(title,data,kind){return '<article class="stage-card '+kind+'"><div class="stage-card-head"><span>'+title+'</span><b>'+esc(data.grade||"Sin clasificación")+'</b></div><h3>'+esc(data.result||"Resultado no publicado")+'</h3><p>'+esc(data.detail||"La fuente consultada no aporta más detalle.")+'</p><small>RECUPERACIÓN: '+esc(data.recovery||"No publicada").toUpperCase()+'</small></article>';}
function timeline(f){if(!Array.isArray(f.timeline)||!f.timeline.length)return '<div class="timeline-unavailable">No hay una cronología T+ suficientemente documentada en el catálogo compartido para esta misión.</div>';return (f.timeline_note?'<p>'+esc(f.timeline_note)+'</p>':'')+'<div class="mini-timeline">'+f.timeline.map(e=>'<div class="mini-event '+(e[2]==="booster"?"booster":e[2]==="ship"?"ship":"both")+'"><time>'+esc(e[0])+'</time><span></span><p>'+esc(e[1])+'</p></div>').join("")+'</div>';}
function statRows(f){return (f.stats||[]).map(x=>'<div class="stat-row"><span>'+esc(x[0])+'</span><b>'+esc(x[1])+'</b></div>').join("")||'<p class="timeline-unavailable">No hay estadísticas estructuradas disponibles.</p>';}
function insight(A,B){if(A.id===B.id)return "Misma misión seleccionada en ambos paneles";if(B.ship.recovery.includes("Capturada")&&!A.ship.recovery.includes("Capturada"))return "La evolución de la recuperación de Starship: de "+A.name+" a la captura en torre de "+B.name;if(A.ship.recovery.includes("Capturada")&&!B.ship.recovery.includes("Capturada"))return "La comparación muestra una misión con recuperación de Ship frente a otra sin captura";return "Dos vuelos, dos resultados independientes para las etapas";}
function recoveryChart(f){
 const stages=[["Booster",f.booster],["Ship",f.ship]];
 const bars=stages.map(([label,stage])=>{
   const captured=/^Capturad[oa]/i.test(stage.recovery);
   return '<span class="'+(captured?'caught':'')+'">'+label+' · '+(captured?'Captura':/^No recuperad/.test(stage.recovery)?'Sin recuperación':'Sin confirmar')+'</span>';
 }).join("");
 return '<div class="recovery-bars"><b>'+esc(f.name)+'</b><div>'+bars+'</div></div>';
}
function render(){
 const A=flights[a.value],B=flights[b.value];if(!A||!B)return;
 $("#flight-a-date").textContent=A.date;$("#flight-b-date").textContent=B.date;
 const shared='<div class="compare-section-title"><p class="eyebrow">COMPARATIVA DE MISIÓN</p><h2>Resultados por etapa</h2><p>El rendimiento del Booster y de la Ship se evalúa por separado. Los registros no concluyentes se identifican como tales.</p></div>';
 output.innerHTML=shared+recoveryChart(A)+recoveryChart(B)+'<div class="mission-pair"><article class="mission-column"><div class="mission-column-title"><span>MISIÓN A</span><h2>'+esc(A.name)+'</h2><small>'+esc(A.date)+'</small></div>'+stageCard("SUPER HEAVY · PRIMERA ETAPA",A.booster,"booster")+stageCard("STARSHIP · SEGUNDA ETAPA",A.ship,"ship")+'</article><div class="mission-column"><div class="mission-column-title"><span>MISIÓN B</span><h2>'+esc(B.name)+'</h2><small>'+esc(B.date)+'</small></div>'+stageCard("SUPER HEAVY · PRIMERA ETAPA",B.booster,"booster")+stageCard("STARSHIP · SEGUNDA ETAPA",B.ship,"ship")+'</div></div>'+
 '<section class="compare-block"><div class="compare-section-title"><p class="eyebrow">DATOS TÉCNICOS</p><h2>Estadísticas de vuelo</h2></div><div class="stats-pair"><article><h3>'+esc(A.name)+'</h3>'+statRows(A)+'</article><article><h3>'+esc(B.name)+'</h3>'+statRows(B)+'</article></div></section>'+
 '<section class="compare-block"><div class="compare-section-title"><p class="eyebrow">SECUENCIA OPERATIVA</p><h2>Líneas de tiempo</h2><p>Tiempo T+ o fecha del evento si falta la hora exacta. Los resúmenes por etapa sin hora no establecen un orden temporal exacto.</p></div><div class="timeline-pair"><article><h3>'+esc(A.name)+'</h3>'+timeline(A)+'</article><article><h3>'+esc(B.name)+'</h3>'+timeline(B)+'</article></div></section>'+
 '<section class="compare-block"><div class="compare-section-title"><p class="eyebrow">EVOLUCIÓN DEL PROGRAMA</p><h2>Lectura comparativa</h2></div><div class="insight-card"><div class="insight-mark">✦</div><div><h3>'+esc(insight(A,B))+'</h3><p>'+esc(A.name)+' · '+esc(A.version)+'</p><p>'+esc(B.name)+' · '+esc(B.version)+'</p></div></div><div class="compare-source-links"><a href="'+esc(A.url)+'" target="_blank" rel="noopener">Fuente oficial '+esc(A.name)+' ↗</a><a href="'+esc(B.url)+'" target="_blank" rel="noopener">Fuente oficial '+esc(B.name)+' ↗</a></div></section>';
}
async function init(){
 try{
  const response=await fetch("./data/flights.json",{cache:"no-cache"});if(!response.ok)throw new Error("Catálogo de vuelos no disponible");
  const catalogue=await response.json();
  flights=Object.fromEntries((catalogue.flights||[]).filter(f=>f.comparison).map(f=>[String(f.id),{...f.comparison,version:f.comparison.version||f.summary||"Resumen pendiente",id:f.id,name:f.name,date:f.date,url:f.url}]));
  const ids=Object.keys(flights);if(ids.length<2)throw new Error("Todavía no hay dos vuelos con datos comparables.");
  const requested=new URLSearchParams(location.search);
  const valid=value=>Object.prototype.hasOwnProperty.call(flights,value)?value:null;
  const fill=(select,selected)=>{select.innerHTML=ids.slice().reverse().map(id=>'<option value="'+esc(id)+'" '+(id===selected?'selected':'')+'>'+esc(flights[id].name)+'</option>').join("");};
  fill(a,valid(requested.get("a"))||"15");fill(b,valid(requested.get("b"))||"16");
  a.addEventListener("change",render);b.addEventListener("change",render);render();
 }catch(error){output.innerHTML='<div class="timeline-unavailable">'+esc(error.message||"No se pudo cargar el comparador.")+'</div>';}
}
init();
