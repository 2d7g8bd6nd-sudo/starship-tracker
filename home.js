(()=>{
const byId=id=>document.getElementById(id);
function legacy(){
 if(location.hash==="#historial"){location.replace("./historial.html");return;}
 if(/^#(buscador|vehiculos|estado|vuelos|pruebas|avisos|fuentes|evidencia|calidad-datos|objetivos)$/.test(location.hash))
   location.replace("./explorar.html"+location.hash);
}
legacy();
window.addEventListener("hashchange",legacy);
const dialog=byId("dialog"),content=byId("content");
function show(title,...nodes){
 byId("heading").textContent=title;
 content.replaceChildren(...nodes);
 dialog.showModal();
 dialog.scrollTop=0;
}
byId("menu").onclick=()=>show("Menú",byId("links").content.cloneNode(true));
byId("credits").onclick=()=>show("Fotografías",byId("authors").content.cloneNode(true));
byId("search").onclick=()=>location.assign("./explorar.html#buscador");
byId("close").onclick=()=>dialog.close();
const details=["Después de unas 22 horas en el espacio, Starship regresó a Starbase. La torre capturó la nave y completó la recuperación de las dos etapas del vuelo 16.","La Ship puso en órbita 24 satélites Starlink V3 durante el vuelo 16. SpaceX confirmó el contacto con los 24 tras el despliegue.","Tras separarse de Starship, el Super Heavy encendió sus motores para volver a Starbase. Los brazos de la torre 2 capturaron el propulsor."];
const cards=[...document.querySelectorAll(".card")];
const archiveNews=cards.map((card,i)=>({
 title:card.querySelector("b").textContent,summary:details[i],source:"SpaceX",
 label:"Informe de SpaceX · Flight 16",url:"https://www.spacex.com/launches/starship-flight-16",
 date:i?"2026-12-21":"2026-12-22",image:card.querySelector("img").getAttribute("src")
}));
let news=archiveNews,busy=false,lastRefresh=0;
const madrid=new Intl.DateTimeFormat("es-ES",{timeZone:"Europe/Madrid",dateStyle:"short",timeStyle:"short"});
const day=new Intl.DateTimeFormat("es-ES",{timeZone:"Europe/Madrid",day:"numeric",month:"short"});
cards.forEach((card,i)=>{
 card.onclick=()=>{
  const entry=news[i];
  const text=document.createElement("p"),link=document.createElement("a");
  text.textContent=entry.summary||"Consulta la publicación original.";
  link.href=entry.url;
  link.textContent=entry.label||entry.source+" · Abrir publicación ↗";
  show(entry.title,text,link);
 };
});
function updateNews(feed){
 const seen=new Set(archiveNews.map(x=>x.url));
 const items=[];
 for(const x of feed.items){
   if(x?.evidence_level!=="official"||!x.title?.trim?.()||!x.source||!Number.isFinite(Date.parse(x.date))||Date.parse(x.date)>Date.now())continue;
   let url;
   try{url=new URL(x.url);}catch{continue;}
   if(url.protocol!=="https:"||!/(^|\.)(spacex\.com|nasa\.gov|faa\.gov|fcc\.gov|federalregister\.gov|uscg\.(gov|mil))$/i.test(url.hostname))continue;
   if(seen.has(url.href))continue;
   seen.add(url.href);
   const name=/booster|super heavy/i.test(x.title)?"booster":/starship|ship \d/i.test(x.title)?"ship":"earth";
   items.push({...x,url:url.href,image:"./photos/"+name+".jpg"});
 }
 news=[...items,...archiveNews].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,3);
 cards.forEach((card,i)=>{
   const x=news[i],time=card.querySelector("time");
   put(card.querySelector("b"),x.title);
   put(time,day.format(new Date(x.date)).toUpperCase()+" · "+x.source);
   time.dateTime=new Date(x.date).toISOString();
   if(card.querySelector("img").getAttribute("src")!==x.image)card.querySelector("img").src=x.image;
 });
 const at=Date.parse(feed.generated_at),stale=!Number.isFinite(at)||at>Date.now()+5000||feed.status==="actualización atrasada";
 const note=byId("news-age");
 note.dataset.issue=String(stale||feed.status==="error");
 const label=stale?"Actualización atrasada":feed.status==="error"?"Consulta fallida":feed.status==="partial"?"Cobertura parcial":"Última consulta";
 put(note,label+(Number.isFinite(at)?" · "+madrid.format(at)+" Madrid":" · fecha desconocida"));
}
async function refreshNews(){
 if(busy||document.hidden)return;
 busy=true;
 try{updateNews(await window.trackerData("updates"));lastRefresh=Date.now();}
 catch{
  byId("news-age").dataset.issue="true";
  put(byId("news-age"),"Sin conexión · "+(lastRefresh?"últimas noticias guardadas":"archivo del Flight 16"));
 }finally{busy=false;}
}
refreshNews();
setInterval(refreshNews,180000);
window.addEventListener("online",refreshNews);
document.addEventListener("visibilitychange",()=>{if(Date.now()-lastRefresh>60000)refreshNews();});
const facts=[...document.querySelectorAll(".fact small,.fact b")];

function put(el,text){if(el.textContent!==text)el.textContent=text;}
window.addEventListener("missionclock",({detail:s})=>{
 const last=s.lastCompleted||16,next=s.flight||last+1;
 byId("tick").hidden=true;byId("tick").style.display="none";
 const stamp=byId("clock-age");
 const direct=s.checked&&!s.cached&&!s.disconnected&&s.phase!=="offline"&&Date.now()-s.checked<=20000;
 stamp.dataset.issue=String(!direct);
 put(stamp,(direct?"SpaceX":s.cached?"Respaldo":"Sin lectura directa")+(s.checked?" · "+new Date(s.checked).toLocaleTimeString("es-ES",{timeZone:"Europe/Madrid"})+" Madrid":""));
 put(byId("title"),"Flight "+next);
 put(byId("status"),s.flight?s.label:"Próxima misión");
 put(byId("summary"),s.flight?(s.clock?"T− "+s.clock:s.phase==="elapsed"?"Esperando confirmación":"Seguimiento de misión"):"A la espera de SpaceX");
 put(byId("meta"),s.date||(s.flight&&s.clock?"Días · horas · minutos · segundos":s.phase==="offline"?"Fuente no disponible":"Último vuelo completado · Flight "+last));
 const data=["Último vuelo","Flight "+last,"Cierre","Oficial","Misión","Flight "+next,"Ventana",s.target?"Publicada":"Sin fecha"];
 document.getElementById("latest-report").href="./historial.html?flight="+last+"#records";
 document.getElementById("latest-report").textContent="Informe de Flight "+last+" →";
 const mode=s.phase==="launched"||s.phase==="elapsed"||(s.phase==="scheduled"&&!s.cached&&!s.disconnected&&s.target-Date.now()<=3600000);
 const launch=document.getElementById("on-air");
 launch.hidden=!mode;launch.style.display=mode?"inline-flex":"none";
 facts.forEach((el,i)=>put(el,data[i]));
});
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js", {updateViaCache:"none"}).then(registration => registration.update()).catch(() => {});
  });
}
})();
