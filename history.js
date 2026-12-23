// Historial de etapas alimentado por el catálogo compartido de vuelos.
(async()=>{
 const booster=document.querySelector("#booster-history"),ship=document.querySelector("#ship-history");
 const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 try{
  const response=await fetch("./data/flights.json",{cache:"no-cache"});if(!response.ok)throw new Error();
  const catalogue=await response.json();
  const byId=id=>document.getElementById("archive-"+id);
 const select=byId("flight"), rate=byId("rate"), play=byId("play"), seek=byId("seek");
 const available=catalogue.flights.filter(f=>f.comparison?.timeline?.length).reverse();
 let timer,events;
 function pause(){clearInterval(timer);timer=null;play.textContent="Reproducir";}
 function draw(){
   const i=Number(seek.value),[time,name,stage]=events[i];
   const label=[(i+1)+" / "+events.length,/^\d+:/.test(time)?"T+"+time:time,stage==="ambas"?"Conjunto":stage,name].join(" · ");
   byId("event").textContent=label;
   seek.setAttribute("aria-valuetext",label);
   if(i===events.length-1)pause();
 }
 function choose(){
   pause();
   events=available.find(f=>String(f.id)===select.value).comparison.timeline;
   seek.max=events.length-1;seek.value=0;
   byId("compare").href="./compare.html?a="+select.value+"&b="+(select.value==="16"?15:16);
   draw();
 }
 function start(){
   pause();
   if(+seek.value===events.length-1){seek.value=0;draw();}
   play.textContent="Pausar";
   timer=setInterval(()=>{seek.value=Number(seek.value)+1;draw();},Number(rate.value));
 }
 if(available.length){
   select.replaceChildren(...available.map(f=>new Option(f.name,f.id)));
   select.onchange=choose;play.onclick=()=>timer?pause():start();
   rate.onchange=()=>{if(timer)start();};
   seek.oninput=()=>{pause();draw();};
   document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
   choose();document.getElementById("replay").hidden=false;
 }
 const records=[...(catalogue.flights||[])].reverse().flatMap(flight=>(flight.stages||[]).map(stage=>({...stage,flight:flight.name,date:flight.date,url:flight.url,id:flight.id})));
  const card=r=>'<article class="vehicle-history-card"><div class="history-symbol">'+(r.type==="booster"?"B":"S")+'</div><div class="history-body"><div class="history-meta"><span>'+esc(r.flight)+'</span><span>'+esc(r.date)+'</span></div><h4>'+esc(r.name)+'</h4><p>'+esc(r.result)+'</p><p><b>Recuperación:</b> '+esc(r.recovery)+'</p><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">Consultar fuente ↗</a><a href="./compare.html?a='+encodeURIComponent(String(r.id))+'&b='+(r.id===15?14:15)+'">Comparar con el otro vuelo ↗</a><span class="history-caveat">Serie individual no identificada en la fuente</span></div></article>';
  if(booster)booster.innerHTML=records.filter(r=>r.type==="booster").map(card).join("")||'<p class="data-note">No hay etapas registradas.</p>';
  if(ship)ship.innerHTML=records.filter(r=>r.type==="ship").map(card).join("")||'<p class="data-note">No hay etapas registradas.</p>';
 }catch{if(booster)booster.textContent="No se pudo cargar el historial.";if(ship)ship.textContent="No se pudo cargar el historial.";}
})();
