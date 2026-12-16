// Estado de integridad del feed: la ausencia de resultados no equivale a ausencia de actividad.
(()=>{
 const summary=document.querySelector("#data-quality-summary"),list=document.querySelector("#data-quality-sources"),limits=document.querySelector("#data-quality-limitations"),updated=document.querySelector("#data-quality-updated");
 if(!summary||!list)return;
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const labels={ok:"Disponible",partial:"Parcial",blocked:"Bloqueada",error:"Error",not_configured:"Sin configurar",access_required:"Acceso pendiente",reference:"Documento de referencia"};
 const date=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?"Fecha no disponible":d.toLocaleString("es-ES",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Madrid"});};
 fetch("./data/updates.json?audit="+Date.now(),{cache:"no-store"})
  .then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json();})
  .then(feed=>{
   if(!Array.isArray(feed.sources))throw Error("Formato de fuentes no válido");
   const total=feed.sources.length,available=feed.sources.filter(s=>s.status==="ok").length,limited=total-available;
   summary.innerHTML='<div class="data-quality-metric"><b>'+total+'</b><span>Fuentes registradas</span></div><div class="data-quality-metric"><b>'+available+'</b><span>Consultas disponibles</span></div><div class="data-quality-metric"><b>'+limited+'</b><span>Con limitaciones o acceso pendiente</span></div><div class="data-quality-metric"><b>'+esc(feed.items?.length??0)+'</b><span>Registros en el último lote</span></div>';
   list.innerHTML=feed.sources.map(s=>'<article class="data-quality-source"><div><b>'+esc(s.name)+'</b><small>'+esc(s.note||s.error||((s.items_found??"—")+" registros encontrados"))+'</small></div><span class="data-quality-state '+esc(s.status||"pending")+'">'+esc(labels[s.status]||"Sin estado")+'</span><a href="'+esc(s.url||"#")+'" target="_blank" rel="noopener">Fuente ↗</a></article>').join("");
   if(limits&&feed.limitations)limits.innerHTML='<b>Limitaciones conocidas</b><p>'+esc(feed.limitations)+'</p>';
   if(updated)updated.textContent="Última comprobación del feed: "+date(feed.generated_at)+" · Intervalo previsto: "+esc(feed.interval_hours||"—")+" h · Estado general: "+esc(feed.status||"sin indicar")+".";
   const heroUpdated=document.querySelector("#hero-feed-updated");
   if(heroUpdated)heroUpdated.textContent="Seguimiento independiente · Feed comprobado: "+date(feed.generated_at);
  })
  .catch(error=>{
   summary.innerHTML='<p class="data-note">No se pudo verificar el estado del feed: '+esc(error.message)+'. No se muestran estados anteriores como si fueran actuales.</p>';
   list.innerHTML='<p class="data-note">Consulta directamente las fuentes oficiales.</p>';
   if(updated)updated.textContent="Estado de comprobación no disponible.";
  });
})();
