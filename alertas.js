const STORAGE_KEY="starshipTrackerAlertPrefs";
const defaults={launches:true,vehicles:true,tests:true,documents:true,sites:true};
const controls=[...document.querySelectorAll("[data-alert-pref]")];
const feedback=document.querySelector("#alerts-feedback");

function loadPrefs(){
 try{return {...defaults,...JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}")};}
 catch{return {...defaults};}
}
function applyPrefs(prefs){controls.forEach(input=>{input.checked=Boolean(prefs[input.dataset.alertPref]);});}
function currentPrefs(){return Object.fromEntries(controls.map(input=>[input.dataset.alertPref,input.checked]));}
function updatePreferenceSummary(prefs=currentPrefs()){
 const active=Object.values(prefs).filter(Boolean).length;
 const summary=document.querySelector("#alerts-selection-summary");
 if(summary)summary.textContent=active+" de "+controls.length+" temas activados · guardado en este dispositivo";
}
function escapeHTML(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
function formatDate(value){
 if(!value)return "Fecha no indicada por la fuente";
 const date=new Date(value);
 return Number.isNaN(date.getTime())?escapeHTML(value):date.toLocaleString("es-ES",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Madrid"});
}
function preferenceForCategory(category){
 if(["regulatory","notams","maritime_notices","documents"].includes(category))return "documents";
 if(["infrastructure","sites"].includes(category))return "sites";
 return category;
}
function statusLabel(status){
 return ({ok:"ACTIVA",partial:"PARCIAL",error:"ERROR",blocked:"ACCESO BLOQUEADO",not_configured:"REQUIERE CONFIGURACIÓN",access_required:"SOLICITUD DE ACCESO",reference:"DOCUMENTOS BASE"})[status]||"SIN ESTADO";
}
function renderSources(sources=[]){
 const target=document.querySelector("#feed-source-status");
 if(!target)return;
 if(!sources.length){
  target.innerHTML='<p class="empty-source-state">El feed todavía no incluye el estado de las fuentes.</p>';
  return;
 }
 target.innerHTML=sources.map(source=>{
  const status=source.status||"unknown";
  const detail=source.error||source.note||((source.items_found??0)+" registros detectados");
  return '<div class="feed-source-row"><div class="feed-source-copy"><b>'+escapeHTML(source.name)+'</b><small>'+escapeHTML(detail)+'</small></div><span class="source-state source-'+escapeHTML(status)+'">'+escapeHTML(statusLabel(status))+'</span><a href="'+escapeHTML(source.url)+'" target="_blank" rel="noopener" aria-label="Abrir fuente '+escapeHTML(source.name)+'">↗</a></div>';
 }).join("");
}
function savePrefs(prefs,message){
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(prefs));if(feedback)feedback.textContent=message;return true;}
 catch{if(feedback)feedback.textContent="No se pudieron guardar las preferencias en este navegador.";return false;}
}
function refreshPreferenceView(message){
 const prefs=currentPrefs();
 updatePreferenceSummary(prefs);
 if(message&&feedback)feedback.textContent=message;
 renderFeed();
}
applyPrefs(loadPrefs());
updatePreferenceSummary();
controls.forEach(input=>input.addEventListener("change",()=>{
 const prefs=currentPrefs();
 if(savePrefs(prefs,"Preferencias guardadas automáticamente en este dispositivo."))refreshPreferenceView();
}));
document.querySelector("#reset-alert-prefs")?.addEventListener("click",()=>{
 applyPrefs(defaults);
 if(savePrefs(defaults,"Selección inicial restaurada."))refreshPreferenceView();
 else updatePreferenceSummary(defaults);
});
async function renderFeed(){
 const target=document.querySelector("#alerts-feed-list");
 if(!target)return;
 try{
  const feed=await window.trackerData("updates");
  if(!Array.isArray(feed.items)||!Array.isArray(feed.sources))throw new Error("Formato de feed no válido");
  const updated=document.querySelector("#feed-updated");
  const count=document.querySelector("#feed-count");
  const monitor=document.querySelector(".monitor-indicator");
  if(updated)updated.textContent=feed.generated_at?("Última comprobación: "+formatDate(feed.generated_at)):"Fecha de comprobación no disponible";
  if(monitor){
   const heading=monitor.querySelector("b");
   const detail=monitor.querySelector("small");
   if(heading)heading.textContent=feed.status==="ok"?"Fuentes oficiales operativas":feed.status==="partial"?"Monitorización parcialmente operativa":"Revisar estado de monitorización";
   if(detail)detail.textContent="Estado del feed: "+String(feed.status||"desconocido").toUpperCase()+" · intervalo previsto: "+(feed.interval_hours||3)+" h";
  }
  renderSources(feed.sources);
  const coverage=document.querySelector("#coverage");
  const channels=feed.sources.filter(s=>/FAA|NAVCEN/.test(s.name));
  coverage.textContent=(feed.status==="actualización atrasada"?"Registro atrasado · ":"")+channels.map(s=>s.name+" · "+statusLabel(s.status)).join(" / ")+". La falta de avisos no confirma que la zona esté libre.";
  coverage.hidden=false;
  const prefs=loadPrefs();
  const items=feed.items.filter(item=>prefs[activity(item)?.category||preferenceForCategory(item.category)]!==false);
  if(count)count.textContent=items.length+" REGISTROS";
  if(!items.length){
   target.innerHTML='<div class="empty-alerts"><span>◎</span><h3>No hay novedades para tus filtros</h3><p>El feed está disponible, pero no contiene entradas que coincidan con los temas seleccionados.</p></div>';
   return;
  }
  target.innerHTML=items.slice(0,40).map(item=>
   '<article class="alert-feed-item"><div class="alert-feed-meta"><span>'+escapeHTML(item.source)+'</span><span>'+escapeHTML(activity(item)?.label||item.level||"FUENTE")+'</span><time>'+formatDate(item.date)+'</time></div><h3>'+escapeHTML(item.title)+'</h3><p>'+escapeHTML(item.summary)+'</p>'+(item.url?'<a href="'+escapeHTML(item.url)+'" target="_blank" rel="noopener">Consultar fuente original ↗</a>':"")+'</article>'
  ).join("");
 }catch(error){
  const count=document.querySelector("#feed-count");
  const updated=document.querySelector("#feed-updated");
  if(count)count.textContent="SIN CONEXIÓN";
  if(updated)updated.textContent="No se pudo verificar la última actualización";
  target.innerHTML='<div class="empty-alerts"><span>!</span><h3>No se pudo cargar el registro</h3><p>'+escapeHTML(error.message||"Comprueba tu conexión y vuelve a intentarlo.")+'</p></div>';
 }
}
renderFeed();
document.addEventListener("visibilitychange",()=>{if(!document.hidden)renderFeed();});
setInterval(()=>{if(!document.hidden)renderFeed();},300000);
