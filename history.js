// Historial de etapas alimentado por el catálogo compartido de vuelos.
(async()=>{
 const booster=document.querySelector("#booster-history"),ship=document.querySelector("#ship-history");
 const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 try{
  const response=await fetch("./data/flights.json",{cache:"no-cache"});if(!response.ok)throw new Error();
  const catalogue=await response.json();
  const records=(catalogue.flights||[]).flatMap(flight=>(flight.stages||[]).map(stage=>({...stage,flight:flight.name,date:flight.date,url:flight.url,id:flight.id})));
  const card=r=>'<article class="vehicle-history-card"><div class="history-symbol">'+(r.type==="booster"?"B":"S")+'</div><div class="history-body"><div class="history-meta"><span>'+esc(r.flight)+'</span><span>'+esc(r.date)+'</span></div><h4>'+esc(r.name)+'</h4><p>'+esc(r.result)+'</p><p><b>Recuperación:</b> '+esc(r.recovery)+'</p><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">Ver informe oficial de SpaceX ↗</a><a href="./compare.html?a='+encodeURIComponent(String(r.id))+'&b='+(r.id===15?14:15)+'">Comparar con el otro vuelo ↗</a><span class="history-caveat">Serie individual no identificada en la fuente</span></div></article>';
  if(booster)booster.innerHTML=records.filter(r=>r.type==="booster").map(card).join("")||'<p class="data-note">No hay etapas registradas.</p>';
  if(ship)ship.innerHTML=records.filter(r=>r.type==="ship").map(card).join("")||'<p class="data-note">No hay etapas registradas.</p>';
 }catch{if(booster)booster.textContent="No se pudo cargar el historial.";if(ship)ship.textContent="No se pudo cargar el historial.";}
})();
