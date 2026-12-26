(()=>{
 "use strict";
 const $=id=>document.getElementById(id);
 function add(root,tag,text=""){const el=document.createElement(tag);el.textContent=text;root.append(el);return el;}
 function link(root,text,url){if(/^https:\/\//.test(url))add(root,"a",text).href=url;}
 function date(ms,zone="Europe/Madrid"){
   return new Date(ms).toLocaleString("es-ES",{timeZone:zone,dateStyle:"short",timeStyle:"short"});
 }
 const fresh=(t,ttl)=>{const age=Date.now()-Date.parse(t);return age>=-5000&&age<ttl;};
 const states=new Map();
 function report(name,ok,label){
   if(states.get(name)?.label===label&&states.get(name)?.ok===ok)return;
   states.set(name,{ok,label});$("health").replaceChildren();
   for(const [key,value] of states){
     const el=add($("health"),"article");el.dataset.ok=value.ok;add(el,"b",key);add(el,"small",value.label);
   }
 }
 let air,registryData,clockState,signature,area,inventory=[];
 function readiness(){
   const out=$("readiness"),now=Date.now();
   const s=clockState||{},direct=!s.cached&&!s.disconnected&&s.phase==="scheduled"&&target>now;
   const sources=fresh(registryData?.generated_at,11700000)?registryData.sources:[];
   const row=(title,value)=>{const a=add(out,"article");add(a,"b",title);add(a,"small",value);};
   out.replaceChildren();
   row("Ventana de lanzamiento",direct?"Publicada por SpaceX":s.label||"Pendiente");
   row("Carga de propelentes",s.loading||"Sin confirmación de SpaceX");
   row("Accesos",!air?.access?.error&&fresh(air?.access?.checked_at,1800000)?"Aviso municipal reciente · ver carretera y playa":"Pendiente de verificar");
   row("Tiempo en T−0",target&&forecast?.periods.some(p=>Date.parse(p.startTime)<=target&&target<Date.parse(p.endTime))?"Previsión NWS disponible":"Sin previsión para esa hora");
   for(const name of ["FAA","FCC"]){
     const n=sources.filter(x=>x.name.startsWith(name)&&x.status==="ok").length;
     row(name+" · autorización sin confirmar",n?"Ver documentos más abajo":"Consulta pendiente o limitada");
   }
   add(out,"p","Estas comprobaciones no acreditan permiso para volar. Los avisos regionales pueden corresponder a otras operaciones.");
   const zones=$("zones-list");zones.replaceChildren();
   const valid=Array.isArray(air?.restrictions)&&!air.error&&fresh(air.checked_at,1800000);
   add(zones,"b",valid?"FAA · "+air.restrictions.length+" avisos regionales en el último registro":"FAA · sin registro reciente");
   if(valid)for(const r of air.restrictions)add(zones,"p",r.notam_id+" · "+r.description);
   const marine=sources.some(x=>/Coast Guard/.test(x.name)&&["ok","partial"].includes(x.status));
   add(zones,"b",marine?"USCG · cobertura parcial":"USCG · consulta pendiente");
   const notices=marine?registryData.items.filter(x=>/USCG|NAVCEN|Coast Guard/i.test(x.source)):[];
   for(const item of notices)link(add(zones,"p"),item.title,item.url);
   if(!notices.length)add(zones,"p","Sin avisos marítimos verificados aquí. Puede haber restricciones vigentes.");
 }
 let target=null,forecast=null,requested=0;
 function forecastView(){
   const out=$("weather");out.replaceChildren();
   if(!forecast){add(out,"p","Sin previsión horaria verificada.");return;}
   const at=target||Date.now();
   const h=forecast.periods.filter(p=>Date.parse(p.endTime)>at-3600000&&Date.parse(p.startTime)<at+7200000);
   if(!h.some(p=>Date.parse(p.startTime)<=at&&at<Date.parse(p.endTime))){
     add(out,"p","La previsión disponible no cubre esa hora.");return;
   }
   add(out,"b",target?"Tiempo en torno al T−0 · Starbase":"Tiempo actual y próximas horas · Starbase");
   for(const p of h){
     const row=add(out,"article"),t=Date.parse(p.startTime);
     const temp=p.temperatureUnit==="F"?(p.temperature-32)*5/9:p.temperature;
     add(row,"small",date(t)+" Madrid · "+date(t,"America/Chicago")+" Texas");
     add(row,"b",(Number.isFinite(temp)?Math.round(temp)+" °C":"—")+" · "+(p.windSpeed||"—")+" "+(p.windDirection||"")+" · Lluvia "+(p.probabilityOfPrecipitation?.value??"—")+" %");
   }
   add(out,"p","Previsión del NWS para Boca Chica. No evalúa la viabilidad de un lanzamiento ni cubre otras bases.");
 }
 function clock(s){
   if(!s)return;
   clockState=s;
   const key=JSON.stringify([s.flight,s.phase,s.target,s.loading,s.label,s.cached,s.disconnected]);
   const next=s.phase==="scheduled"&&s.target>Date.now()?s.target:null;
   if(next!==target){target=next;forecastView();}
   if(signature!==key){
     signature=key;readiness();
     const list=$("changes");
     if(s.phase!=="loading"){
       const li=document.createElement("li");
       li.textContent=date(Date.now())+" Madrid · "+(s.flight?"F"+s.flight+" · ":"")+s.label+(target?" · T−0 "+date(target):"")+(s.loading?" · "+s.loading:"");
       list.prepend(li);if(list.children.length>15)list.lastChild.remove();
     }
   }
   $("window").textContent=(s.flight?"Flight "+s.flight+" · ":"")+s.label;
   $("time").textContent=target?"T− "+s.clock+" · "+s.date+" · "+date(target,"America/Chicago")+" Texas":"";
   report("SpaceX",!s.disconnected&&!s.cached&&!["loading","offline","unverified"].includes(s.phase),s.label);
 }
 window.addEventListener("missionclock",e=>clock(e.detail));clock(window.missionClock);
 async function nws(){
   const get=async url=>{
     if(new URL(url).origin!=="https://api.weather.gov")throw Error();
     const res=await fetch(url,{signal:AbortSignal.timeout(8500),cache:"no-store"});
     if(!res.ok)throw Error();
     return (await res.json()).properties;
   };
   const point=await get("https://api.weather.gov/points/25.997,-97.156");
   const hourly=await get(point.forecastHourly);
   if(!hourly.periods?.length||!fresh(hourly.updateTime||hourly.generatedAt,12*3600000))throw Error();
   forecast=hourly;forecastView();report("NWS",true,"Previsión horaria");
 }
 function municipal(data){
   air=data;
   const el=$("municipal");el.replaceChildren();
   const a=data?.access;
   const valid=!!a&&!a.error&&fresh(a.checked_at,1800000);
   report("Ayuntamiento",valid,valid?"Consulta reciente":"Sin confirmar");
   const faaValid=!data?.error&&fresh(data?.checked_at,1800000);
   report("FAA · TFR",faaValid,faaValid?"Registro reciente":"Revisar vigencia");
   if(!valid)add(el,"p","Estado actual sin confirmar.").className="stale";
   if(!a?.checked_at)return;
   const root=valid?el:add(el,"details");
   if(!valid&&location.hash==="#access")root.open=true;
   if(!valid)add(root,"summary","Último registro disponible");
   add(root,"small",date(a.checked_at)+" Madrid");
   add(root,"p",({"Boca Chica Beach is open.":"Playa abierta según el aviso.","Boca Chica Beach is closed.":"Playa cerrada según el aviso."})[a.beach]||a.beach);
   add(root,"p",/^no road delays?\.?$/i.test(a.road?.trim())?"Sin demoras comunicadas en la carretera.":a.road);
   if(Array.isArray(a.orders)&&a.orders.length){
     const d=add(root,"details");add(d,"summary","Órdenes y revocaciones · hora de Texas");
     for(const line of a.orders)add(d,"p",/^no public notices at this time\.?$/i.test(line)?"Sin avisos publicados en esa consulta.":line);
   }
 }
 function registry(d){
   registryData=d;
   states.delete("FAA y FCC");
   const el=$("notices");el.replaceChildren();
   const recent=fresh(d.generated_at,11700000);
   for(const src of d.sources.filter(x=>/FAA|FCC|Coast Guard|NASA|Federal Register/.test(x.name))){
     report(src.name,recent&&src.status==="ok",!recent?"Registro antiguo":({ok:"Disponible",reference:"Referencia histórica",not_configured:"Sin configurar",access_required:"Acceso limitado",partial:"Cobertura parcial"})[src.status]||"Sin respuesta");
   }
   add(el,"p","Registro consultado el "+date(d.generated_at)+" Madrid");
   for(const x of d.items.filter(x=>/^(FAA|FCC)/.test(x.source))){
     const row=add(el,"article");add(row,"small",x.source+" · "+(x.date||"Sin fecha de publicación"));
     link(row,x.title,x.url);add(row,"p",x.summary);
   }
 }
 const digest=document.createElement("section");
 digest.className="f31";digest.id="base-brief";
 $("launch").before(digest);
 function brief(){
   digest.replaceChildren();
   add(digest,"small","STARBASE   /   FUENTES Y COBERTURA");
   add(digest,"h2","Parte de operaciones");
   const grid=add(digest,"div");grid.className="stages31";
   function entry(title,anchor,detail,stamp){
     const card=add(grid,"div"),a=add(card,"a",title+" →");a.href="#"+anchor;
     add(card,"p",detail);
     if(Number.isFinite(Date.parse(stamp)))add(card,"small",date(stamp)+" · Madrid");
   }
   const access=air?.access, regional=fresh(air?.checked_at,1800000)&&!air.error&&Array.isArray(air.restrictions);
   entry("Accesos","access",fresh(access?.checked_at,1800000)&&!access.error?[/^no road delays?\.?$/i.test(access.road?.trim())?"Carretera sin demoras comunicadas":access.road,({"Boca Chica Beach is open.":"Playa abierta","Boca Chica Beach is closed.":"Playa cerrada"})[access.beach]||access.beach].filter(Boolean).join(" · ")||"Sin detalle":"Sin consulta reciente",access?.checked_at);
   entry("Espacio aéreo","zones",regional?air.restrictions.length+" avisos en la región · comprobar vigencia":"Sin consulta reciente",air?.checked_at);
   const d=registryData,recent=fresh(d?.generated_at,11700000);
   for(const [name,re,anchor] of [["Mar","Coast Guard","zones"],["FAA y FCC","^(FAA|FCC)","regulatory"]]){
     const list=d?.sources.filter(s=>new RegExp(re).test(s.name))||[];
     entry(name,anchor,!recent||!list.length?"Sin consulta reciente":list.some(s=>s.status==="partial")?"Cobertura parcial · consultar avisos":list.filter(s=>s.status==="ok").length+" de "+list.length+" fuentes disponibles · consultar alcance",d?.generated_at);
   }
   entry("Meteorología","weather",forecast?"Ver previsión horaria del NWS":"Sin previsión disponible");
   entry("Vehículos","yard","Traslados, pruebas y vídeos del inventario");
 }
 let busy=false;
 async function refresh(){
   if(document.hidden||busy)return;
   busy=true;$("refresh").disabled=true;
   const tasks=[
     trackerData("airspace").then(municipal).catch(()=>municipal(null)),
     trackerData("updates").then(registry).catch(()=>{
       registryData=null;
       $("notices").textContent="Registro documental sin conexión.";
       for(const name of states.keys())if(/FAA |FCC|Coast Guard|NASA|Federal Register/.test(name)&&!name.includes("TFR"))states.delete(name);
       states.delete("FAA y FCC");report("FAA y FCC",false,"Sin registro");
     }),
     nws().catch(()=>{forecast=null;forecastView();report("NWS",false,"Sin previsión");})
   ];
   await Promise.allSettled(tasks);readiness();brief();requested=Date.now();
   $("last").textContent="Última comprobación · "+date(requested)+" Madrid";
   $("refresh").disabled=false;busy=false;
 }
 window.addEventListener("online",refresh);
 $("refresh").onclick=refresh;refresh();
 setInterval(refresh,300000);
 document.addEventListener("visibilitychange",()=>{if(Date.now()-requested>60000)refresh();});
 const places=[["Pad 1",25.9962,-97.154423],["Pad 2",25.99677,-97.15799],["Producción",25.985555,-97.187222]];
 function frame(root,src,title){
   root.replaceChildren();root.hidden=false;
   const f=add(root,"iframe");f.title=title;f.src=src;f.allowFullscreen=true;f.referrerPolicy="strict-origin-when-cross-origin";return f;
 }
 function nearby(){
   if(!area)return;
   const out=$("local-units");out.replaceChildren();
   const pattern=area==="Producción"?/Mega Bay|Starfactory/i:new RegExp(area,"i");
   const matches=inventory.filter(v=>pattern.test(v.location));
   add(out,"p",matches.length?"Última ubicación documentada en esta zona":"Sin vehículos asignados con precisión a esta zona.");
   for(const v of matches)add(out,"button",v.id).onclick=()=>{
     $("unit").value=v.id;$("unit").onchange();$("unit").focus();
   };
 }
 for(const [name,y,x] of places){
   const btn=add($("places"),"button",name);
   btn.onclick=()=>{
     for(const b of $("places").children)b.setAttribute("aria-pressed",b===btn);
     area=name;nearby();
     const box=[x-.004,y-.003,x+.004,y+.003].join(",");
     frame($("sat"),"https://www.openstreetmap.org/export/embed.html?bbox="+box+"&layer=mapnik&marker="+y+","+x,name);
     const toggle=add($("sat"),"button","Vista satélite");
     toggle.onclick=()=>{
       const f=$("sat").querySelector("iframe");
       if(toggle.getAttribute("aria-pressed")==="true"){btn.click();return;}
       f.src="https://www.google.com/maps?q="+y+","+x+"&z=17&t=k&output=embed";
       toggle.setAttribute("aria-pressed","true");toggle.textContent="Volver al mapa";
     };
     link($("sat"),"Abrir vista satélite ↗","https://www.google.com/maps/@"+y+","+x+",17z/data=!3m1!1e3");
   };
 }
 link($("places")," Zona de pruebas de Massey’s ↗","https://www.google.com/maps/search/?api=1&query=SpaceX+Masseys+Test+Site+Texas");
 trackerData("platforms-index").then(data=>{
   for(const p of data.records.filter(x=>x.id==="pad1"||x.id==="pad2")){
     const row=add($("pads"),"article");add(row,"small","Catálogo · "+data.updated_at);
     add(row,"b",p.name+" · "+p.status);add(row,"p",p.summary);
   }
 }).catch(()=>{$("pads").textContent="Inventario sin conexión.";});
 const cams=document.querySelectorAll("[data-cam]");
 const lastKnown={lab:"1_XLpEKtW8Y",rover:"inCQ49QGmqQ"};
 let selection=0,api;
 const players=new Map();
 function youtube(){
   if(window.YT?.Player)return Promise.resolve(window.YT);
   if(!api)api=new Promise((resolve,reject)=>{
     const script=document.createElement("script");
     window.onYouTubeIframeAPIReady=()=>resolve(window.YT);
     script.src="https://www.youtube.com/iframe_api";
     script.onerror=()=>{api=null;script.remove();reject(Error());};
     document.head.append(script);
   });
   return api;
 }
 function close(){
   selection++;
   for(const dispose of [...players.values()])dispose();
   players.clear();$("expand").hidden=true;
   $("cameras").classList.remove("wide");
   $("expand").textContent="Ampliar";
   $("dual").setAttribute("aria-pressed","false");$("multi").setAttribute("aria-pressed","false");
   for(const b of cams)b.setAttribute("aria-pressed","false");
   $("video").replaceChildren();$("stop-cam").hidden=true;
 }
 $("stop-cam").onclick=close;
 $("expand").onclick=()=>{
   const wide=$("cameras").classList.toggle("wide");
   $("expand").textContent=wide?"Reducir":"Ampliar";
 };
 document.addEventListener("keydown",e=>{
   if(e.key==="Escape"&&$("cameras").classList.contains("wide"))$("expand").click();
 });
 for(const btn of cams)btn.onclick=()=>openCameras([btn]);
 $("dual").onclick=()=>openCameras([...cams].slice(0,2));
 $("multi").onclick=()=>openCameras([...cams]);
 async function openCameras(buttons){
   close();
   const current=selection;
   $("dual").setAttribute("aria-pressed",String(buttons.length===2));
   $("multi").setAttribute("aria-pressed",String(buttons.length===cams.length));
   $("stop-cam").hidden=$("expand").hidden=false;
   for(const btn of buttons)btn.setAttribute("aria-pressed","true");
   $("video").textContent="Consultando las cámaras…";
   const directory=await cameraDirectory();
   if(current!==selection)return;
   $("video").replaceChildren();
   for(const btn of buttons)showCamera(add($("video"),"div"),btn,directory,current);
 }
 async function cameraDirectory(){
   try{
     const res=await fetch("https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev/cameras",
       {signal:AbortSignal.timeout(4500),cache:"no-store"});
     if(res.ok)return (await res.json()).cameras;
   }catch{}
 }
 const videoId=id=>typeof id==="string"&&/^[\w-]{11}$/.test(id);
 async function showCamera(out,btn,directory,current,replaced=false){
   players.get(out)?.();
   out.replaceChildren();
   const key=btn.dataset.cam,live=directory?.[key],id=videoId(live)?live:lastKnown[key];
   add(out,"strong",btn.textContent);
   const status=add(out,"p");
   status.setAttribute("role","status");
   const slot=add(out,"div");
   const active=()=>current===selection&&out.isConnected&&slot.isConnected;
   function retry(){
     add(slot,"button","Volver a consultar").onclick=async e=>{
       e.currentTarget.disabled=true;
       const fresh=await cameraDirectory();
       if(active())showCamera(out,btn,fresh,current);
     };
   }
   if(!id){status.textContent="Sin emisión verificada. Consulta el canal de Avid Space.";retry();return;}
   status.textContent=videoId(live)?"Pulsa reproducir para iniciar el vídeo.":"Se muestra el último enlace conocido. Emisión sin verificar.";
   const f=frame(slot,"https://www.youtube-nocookie.com/embed/"+id+
     "?playsinline=1&enablejsapi=1&origin="+encodeURIComponent(location.origin),btn.textContent);
   f.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";
   const direct=add(out,"a","Abrir "+btn.textContent+" en YouTube ↗");
   direct.href="https://www.youtube.com/watch?v="+id;
   direct.target="_blank";direct.rel="noopener";
   let timer,player,failed=false,buffering=false;
   function dispose(){
     clearTimeout(timer);
     players.delete(out);
     try{player?.destroy();}catch{}
   }
   players.set(out,dispose);
   async function unavailable(message){
     if(!active()||failed)return;
     failed=true;dispose();slot.replaceChildren();
     status.textContent=message+" Puedes abrir YouTube o cambiar de cámara.";
     retry();
     if(replaced)return;
     const fresh=await cameraDirectory();
     if(active()&&videoId(fresh?.[key])&&fresh[key]!==id)showCamera(out,btn,fresh,current,true);
   }
   function warn(){
     if(!active()||failed)return;
     status.textContent="No se ha podido comprobar el vídeo. Si sigue en negro, ábrelo en YouTube.";
     if(!slot.querySelector("button"))retry();
   }
   function watch(){
     clearTimeout(timer);
     timer=setTimeout(()=>unavailable("La reproducción no avanza."),12000);
   }
   function state(e){
     if(!active()||failed)return;
     if(e.data===0)return unavailable("La emisión ha terminado.");
     if(e.data===3){if(!buffering)watch();buffering=true;status.textContent="Cargando vídeo…";return;}
     clearTimeout(timer);
     buffering=false;
     if(e.data===1){
       status.textContent="Reproduciendo";
       slot.querySelector("button")?.remove();
       const start=e.target?.getCurrentTime?.();
       if(Number.isFinite(start))timer=setTimeout(()=>{
         if(active()&&!failed&&e.target.getPlayerState?.()===1&&e.target.getCurrentTime()===start)
           unavailable("La reproducción se ha detenido.");
       },12000);
     }else if(e.data===2)status.textContent="En pausa";
     else timer=setTimeout(warn,12000);
   }
   timer=setTimeout(warn,12000);
   try{
     const YT=await youtube();
     if(!active()||failed)return;
     player=new YT.Player(f,{events:{
       onReady:()=>{if(active()&&!failed&&!buffering)clearTimeout(timer);},
       onError:()=>unavailable("No se puede reproducir aquí."),
       onStateChange:state
     }});
   }catch{warn();}
 }
 trackerData("vehicles").then(d=>{
   $("asof").textContent="Inventario del "+d.updated_at+" · Sin seguimiento GPS de los traslados.";
   const unit=$("unit");
   for(const v of d.vehicles)unit.add(new Option(v.id,v.id));
   inventory=d.vehicles;nearby();
   unit.onchange=()=>{
     const v=d.vehicles.find(x=>x.id===unit.value),el=$("movement");el.replaceChildren();
     add(el,"h3",v.location||"Sin ubicación");add(el,"p",v.status+" · "+v.evidence);
     const filter=add(el,"select");filter.setAttribute("aria-label","Filtrar historial");
     for(const label of ["Todos los hitos","Traslados","Pruebas"])filter.add(new Option(label));
     filter.onchange=()=>{for(const r of el.querySelectorAll("article"))
       r.hidden=filter.selectedIndex===1?!/traslad|transporte|regres|salida|llegada/i.test(r.textContent):
       filter.selectedIndex===2?!/prueba|cri[oó]|encendido|static fire/i.test(r.textContent):false;};
     for(const m of [...v.milestones].reverse()){
       const row=add(el,"article");add(row,"small",m.date+" · "+m.level);add(row,"b",m.event);link(row,"Ver fuente ↗",m.url);
     }
     for(const test of v.tests||[]){
       const row=add(el,"article");
       add(row,"small",test.date+" · "+test.evidence);
       add(row,"b",test.title);add(row,"p",test.detail);
       link(row,"Publicación de SpaceX ↗",test.officialUrl);
       link(row,"Ver grabación ↗",test.videoUrl||test.xUrl);
       link(row,"Ficha de prueba ↗",test.source);
     }
     link(el,"Fuente de la ficha ↗",v.source);
   };
   unit.onchange();
 }).catch(()=>{$("asof").textContent="Sin inventario disponible.";});
})();
