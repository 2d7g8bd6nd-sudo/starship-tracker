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
document.querySelectorAll(".card").forEach((card,i)=>{
 card.onclick=()=>{
  const text=document.createElement("p"),link=document.createElement("a");
  text.textContent=details[i];
  link.href="https://www.spacex.com/launches/starship-flight-16";
  link.textContent="Informe de SpaceX · Flight 16";
  show(card.querySelector("b").textContent,text,link);
 };
});
const facts=[...document.querySelectorAll(".fact small,.fact b")];
const archive=facts.map(el=>el.textContent);
function put(el,text){if(el.textContent!==text)el.textContent=text;}
window.addEventListener("missionclock",({detail:s})=>{
 const last=s.lastCompleted||16,next=s.flight||last+1;
 byId("tick").hidden=true;byId("tick").style.display="none";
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
