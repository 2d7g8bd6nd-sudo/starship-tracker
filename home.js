(()=>{
const byId=id=>document.getElementById(id);
function legacy(){
 if(/^#(buscador|vehiculos|estado|vuelos|pruebas|avisos|fuentes|evidencia|calidad-datos|objetivos|historial)$/.test(location.hash))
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
 const next=s.flight>16;
 byId("tick").hidden=next;
 byId("tick").style.display=next?"none":"";
 put(byId("title"),next?"Flight "+s.flight:"Flight 16");
 put(byId("status"),next?s.label:"Misión completada");
 put(byId("summary"),next?(s.clock?"T− "+s.clock:s.phase==="elapsed"?"Esperando confirmación":"Seguimiento de misión"):"Ambas etapas recuperadas");
 put(byId("meta"),next?(s.date||(s.clock?"Días · horas · minutos · segundos":"SpaceX · Starship")):"21–22 dic 2026 · Starbase, Texas");
 const data=next?["Último vuelo","Flight 16","Booster F16","Capturado","Ship F16","Capturada","Starlink F16","24 en órbita"]:[...archive];
 if(!next&&(s.phase==="offline"||s.cached||s.disconnected))data[7]="Sin verificar";
 facts.forEach((el,i)=>put(el,data[i]));
});
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js", {updateViaCache:"none"}).then(registration => registration.update()).catch(() => {});
  });
}
})();
