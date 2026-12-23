(() => {
const root=document.querySelector("#vehicle-detail-root"), requested=new URLSearchParams(location.search).get("id");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const link=(url,label)=>url?'<a href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(label)+' ↗</a>':'<span>No disponible</span>';
function testCard(t){
const media=t.videoType==="youtube"?'<div class="test-video"><iframe src="https://www.youtube-nocookie.com/embed/'+esc(t.videoId)+'" title="'+esc(t.title)+' · '+esc(requested)+'" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>':t.videoType==="live"?'<div class="test-video-unavailable"><b>Archivo individual no localizado</b><small>Se conserva el enlace a la retransmisión de Starbase Live; no se atribuye un fragmento concreto sin verificarlo.</small></div>':'<div class="test-video-unavailable"><b>Vídeo individual no localizado en este expediente</b><small>Se conserva el registro original de la prueba.</small></div>';
const post=t.xPostId?'<div class="test-x-embed"><blockquote class="twitter-tweet" data-dnt="true"><a href="'+esc(t.xUrl)+'">Ver publicación original en X</a></blockquote></div>':'';
return '<article id="test-'+esc(t.id)+'" class="vehicle-test-card"><div class="vehicle-test-meta"><span>'+esc(t.date)+'</span><span>'+esc(t.evidence)+'</span></div><h3>'+esc(t.title)+'</h3><p>'+esc(t.detail)+'</p>'+media+post+'<div class="test-video-links">'+link(t.videoUrl,t.videoLabel||"Ver material original")+link(t.xUrl,"Publicación original en X")+(t.officialUrl?link(t.officialUrl,"Confirmación de SpaceX"):"")+(t.extraUrl?link(t.extraUrl,"Fuente independiente adicional"):"")+link(t.source,"Registro de la prueba")+'</div></article>';
}
async function render(){
if(!requested){root.innerHTML='<article class="notice"><b>Vehículo no especificado</b><p>Vuelve al inventario y selecciona una unidad.</p></article>';return;}
try{
const response=await fetch("./data/vehicles.json",{cache:"no-cache"});if(!response.ok)throw new Error("No se pudo consultar el catálogo.");
const catalogue=await response.json(),v=catalogue.vehicles.find(x=>x.id.toLowerCase()===requested.toLowerCase());
if(!v){root.innerHTML='<article class="notice"><b>Vehículo no encontrado</b><p>No existe una ficha para ese identificador.</p></article>';return;}
const milestones=(v.milestones||[]).slice().reverse().map(x=>'<article class="vehicle-history-card"><div class="history-symbol">·</div><div class="history-body"><div class="history-meta"><span>'+esc(x.date)+'</span><span>'+esc(x.level)+'</span></div><h4>'+esc(x.event)+'</h4></div></article>').join("");
const flights=(v.flights||[]).map(x=>{const match=x.name.match(/Flight (\d+)/);const compare=match&&Number(match[1])<=16?'<a href="./compare.html?a='+match[1]+'&b=15">Comparar esta misión ↗</a>':'';return '<article class="vehicle-history-card"><div class="history-body"><h4>'+esc(x.name)+'</h4><p>'+esc(x.role)+'</p>'+link(x.url,"Consultar página oficial de misión")+compare+'</div></article>'}).join("")||'<p class="data-note">No hay una asignación de vuelo registrada con evidencia suficiente.</p>';
const tests=(v.tests||[]).map(testCard).join("")||'<p class="data-note">Todavía no hay pruebas vinculadas a esta unidad en el catálogo. Esto no significa que no haya realizado ensayos.</p>';
root.innerHTML='<div class="vehicle-detail-heading" data-stage="'+esc(v.type)+'"><div class="symbol">'+(v.type==="booster"?"B":"S")+'</div><div><p class="eyebrow">'+(v.type==="booster"?"SUPER HEAVY · BOOSTER":"STARSHIP · SHIP")+'</p><h1>'+esc(v.id)+'</h1><p class="section-lead">'+esc(v.summary)+'</p><span class="state">'+esc(v.status)+'</span></div></div><div class="vehicle-detail-stats"><article><span>Fase registrada</span><strong>'+esc(v.phase)+'</strong></article><article><span>Última ubicación registrada</span><strong>'+esc(v.location)+'</strong></article><article><span>Estado de ensamblaje</span><strong>'+(v.built?"Ensamblaje completo / vehículo integrado":"Fabricación o estructura incompleta")+'</strong></article><article><span>Nivel de evidencia</span><strong>'+esc(v.evidence)+'</strong></article></div><section class="vehicle-detail-section"><p class="eyebrow">VEHICLE TIMELINE</p><h2>Historial de fabricación y pruebas</h2><div class="vehicle-detail-timeline">'+(milestones||'<p class="data-note">No hay hitos registrados.</p>')+'</div></section><section class="vehicle-detail-section"><p class="eyebrow">TEST ARCHIVE</p><h2>Pruebas vinculadas a '+esc(v.id)+'</h2><p class="section-lead">Ensayos asociados a esta unidad, con enlaces a las publicaciones originales y distinción entre confirmación oficial y seguimiento independiente.</p><div class="vehicle-tests">'+tests+'</div></section><section class="vehicle-detail-section"><p class="eyebrow">MISSION RECORD</p><h2>Vuelos y asignaciones</h2><div class="vehicle-detail-timeline">'+flights+'</div></section><section class="vehicle-detail-section"><p class="eyebrow">SOURCE TRACEABILITY</p><h2>Fuentes y fiabilidad</h2><div class="notice"><b>Cómo interpretar esta ficha</b><p>'+esc(catalogue.disclaimer)+'</p><p>La ausencia de un evento en esta ficha no demuestra que no haya ocurrido.</p><p>'+link(v.source,"Abrir fuente de seguimiento")+'</p><p>Última revisión del catálogo: '+esc(catalogue.updated_at)+'</p></div></section>';
document.title=v.id+" · STARSHIP TRACKER";
const panel=document.createElement("section");
panel.className="notice";
panel.textContent="Buscando menciones oficiales…";
root.append(panel);
async function updateActivity(){
 try{
  const feed=await window.trackerData("updates");
  const rows=feed.items.filter(item=>activity(item)?.ids.includes(v.id)&&/^https:\/\//.test(item.url));
  panel.innerHTML="<h3>Menciones oficiales · "+esc(v.id)+"</h3><p>Registro del "+esc(feed.generated_at?.slice(0,10))+" · "+esc(feed.status)+". Una mención puede referirse a un plan o a una operación anterior.</p>"+
    (rows.slice(0,6).map(item=>"<p>"+esc(activity(item).label)+" · "+esc(item.source)+" · "+esc(item.date)+"<br>"+link(item.url,item.title)+"</p>").join("")||"<p>Sin coincidencias en este registro.</p>");
 }catch{panel.textContent="No se pudo consultar la actividad oficial.";}
}
updateActivity();
document.addEventListener("visibilitychange",()=>{if(!document.hidden)updateActivity();});
if(location.hash){requestAnimationFrame(()=>document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}));}
if(v.tests?.some(t=>t.xPostId)){const load=()=>{if(window.twttr?.widgets?.load)window.twttr.widgets.load(root);};if(window.twttr?.widgets){load();}else{const script=document.createElement("script");script.src="https://platform.twitter.com/widgets.js";script.async=true;script.onload=load;document.head.appendChild(script);}}
}catch(e){root.innerHTML='<article class="notice"><b>No se pudo cargar el expediente</b><p>'+esc(e.message)+'</p><p>Comprueba la conexión e inténtalo de nuevo.</p></article>';}
}
render();
})();