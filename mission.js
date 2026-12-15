// Reloj UTC de la consola. No representa telemetría de vuelo.
const clock=document.querySelector("#mission-clock");
function updateClock(){clock.textContent=new Intl.DateTimeFormat("es-ES",{timeZone:"UTC",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date())+" UTC";}
updateClock();setInterval(updateClock,1000);