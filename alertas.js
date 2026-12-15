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
function escapeHTML(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
function formatDate(value){
 if(!value)return "Fecha no indicada por la fuente";
 const date=new Date(value);
 return Number.isNaN(date.getTime())?escapeHTML(value):date.toLocaleString("es-ES",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Madrid"});
}
applyPrefs(loadPrefs());
document.querySelector("#save-alert-prefs").addEventListener("click",()=>{
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(currentPrefs()));feedback.textContent="Preferencias guardadas en este dispositivo.";renderFeed();}
 catch{feedback.textContent="No se pudieron guardar las preferencias en este navegador.";}
});
document.querySelector("#reset-alert-prefs").addEventListener("click",()=>{
 applyPrefs(defaults);
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(defaults));feedback.textContent="Preferencias restablecidas.";renderFeed();}
 catch{feedback.textContent="No se pudieron guardar los cambios.";}
});
async function renderFeed(){
 const target=document.querySelector("#alerts-feed-list");
 if(!target)return;
 try{
  const response=await fetch("./data/updates.json?ts="+Date.now(),{cache:"no-store"});
  if(!response.ok)throw new Error("Feed no disponible");
  const feed=await response.json();
  const updated=document.querySelector("#feed-updated");
  const count=document.querySelector("#feed-count");
  if(updated)updated.textContent=feed.generated_at?("Última comprobación: "+formatDate(feed.generated_at)):"Primera comprobación pendiente";
  const prefs=loadPrefs();
  const items=(feed.items||[]).filter(item=>prefs[item.category]!==false);
  if(count)count.textContent=items.length+" NOVEDADES";
  if(!items.length){
   target.innerHTML='<div class="empty-alerts"><span>◎</span><h3>No hay novedades para tus filtros</h3><p>El feed está disponible, pero no contiene entradas que coincidan con los temas seleccionados.</p></div>';
   return;
  }
  target.innerHTML=items.slice(0,30).map(item=>`
   <article class="alert-feed-item">
    <div class="alert-feed-meta"><span>${escapeHTML(item.source)}</span><span>${escapeHTML(item.level||"FUENTE")}</span><time>${formatDate(item.date)}</time></div>
    <h3>${escapeHTML(item.title)}</h3>
    <p>${escapeHTML(item.summary)}</p>
    ${item.url?'<a href="'+escapeHTML(item.url)+'" target="_blank" rel="noopener">Consultar fuente original ↗</a>':""}
   </article>`).join("");
 }catch(error){
  const count=document.querySelector("#feed-count");
  if(count)count.textContent="SIN CONEXIÓN";
  target.innerHTML='<div class="empty-alerts"><span>!</span><h3>No se pudo cargar el registro</h3><p>Comprueba tu conexión o vuelve a intentarlo más tarde. La actualización programada puede seguir funcionando en GitHub.</p></div>';
 }
}
renderFeed();
