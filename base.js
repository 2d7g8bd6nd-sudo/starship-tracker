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
   const next=s.phase==="scheduled"&&s.target>Date.now()?s.target:null;
   if(next!==target){target=next;forecastView();}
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
   const el=$("municipal");el.replaceChildren();
   const a=data?.access;
   const valid=!!a&&!a.error&&fresh(a.checked_at,1800000);
   report("Ayuntamiento",valid,valid?"Consulta reciente":"Sin confirmar");
   const faaValid=!data?.error&&fresh(data?.checked_at,1800000);
   report("FAA · TFR",faaValid,faaValid?"Registro reciente":"Revisar vigencia");
   if(!valid)add(el,"p","Estado actual sin confirmar.").className="stale";
   if(!a?.checked_at)return;
   const root=valid?el:add(el,"details");
   if(!valid)add(root,"summary","Último registro disponible");
   add(root,"small",date(a.checked_at)+" Madrid");
   add(root,"p",({"Boca Chica Beach is open.":"Playa abierta según el aviso.","Boca Chica Beach is closed.":"Playa cerrada según el aviso."})[a.beach]||a.beach);
   add(root,"p",a.road==="No road delays."?"Sin demoras comunicadas en la carretera.":a.road);
   if(a.orders?.length){
     const d=add(root,"details");add(d,"summary","Órdenes y revocaciones · hora de Texas");
     for(const line of a.orders)add(d,"p",line);
   }
 }
 function registry(d){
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
 let busy=false;
 async function refresh(){
   if(document.hidden||busy)return;
   busy=true;$("refresh").disabled=true;
   const tasks=[
     trackerData("airspace").then(municipal).catch(()=>municipal(null)),
     trackerData("updates").then(registry).catch(()=>{
       $("notices").textContent="Registro documental sin conexión.";
       for(const name of states.keys())if(/FAA |FCC|Coast Guard|NASA|Federal Register/.test(name)&&!name.includes("TFR"))states.delete(name);
       states.delete("FAA y FCC");report("FAA y FCC",false,"Sin registro");
     }),
     nws().catch(()=>{forecast=null;forecastView();report("NWS",false,"Sin previsión");})
   ];
   await Promise.allSettled(tasks);requested=Date.now();
   $("last").textContent="Última comprobación · "+date(requested)+" Madrid";
   $("refresh").disabled=false;busy=false;
 }
 $("refresh").onclick=refresh;refresh();
 setInterval(refresh,300000);
 document.addEventListener("visibilitychange",()=>{if(Date.now()-requested>60000)refresh();});
 const places=[["Pad 1",25.9962,-97.154423],["Pad 2",25.99677,-97.15799],["Producción",25.985555,-97.187222]];
 function frame(root,src,title){
   root.replaceChildren();root.hidden=false;
   const f=add(root,"iframe");f.title=title;f.src=src;f.allowFullscreen=true;f.referrerPolicy="strict-origin-when-cross-origin";return f;
 }
 for(const [name,y,x] of places){
   const btn=add($("places"),"button",name);
   btn.onclick=()=>{
     for(const b of $("places").children)b.setAttribute("aria-pressed",b===btn);
     const box=[x-.004,y-.003,x+.004,y+.003].join(",");
     frame($("sat"),"https://www.openstreetmap.org/export/embed.html?bbox="+box+"&layer=mapnik&marker="+y+","+x,name);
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
 let selection=0,player,api;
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
   player?.destroy();player=null;
   for(const b of cams)b.setAttribute("aria-pressed","false");
   $("video").replaceChildren();$("stop-cam").hidden=true;
 }
 $("stop-cam").onclick=close;
 for(const btn of cams)btn.onclick=async()=>{
   close();btn.setAttribute("aria-pressed","true");$("stop-cam").hidden=false;
   const current=selection,out=$("video"),key=btn.dataset.cam;
   const status=add(out,"p","Consultando las cámaras…");
   status.setAttribute("role","status");
   let id;
   try{
     const res=await fetch("https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev/cameras",
       {signal:AbortSignal.timeout(4500),cache:"no-store"});
     if(res.ok)id=(await res.json()).cameras?.[key];
   }catch{}
   if(current!==selection)return;
   if(typeof id!=="string"||!/^[\w-]{11}$/.test(id)){
     id=lastKnown[key];
     status.textContent="No se pudo actualizar la cámara. Se muestra el último enlace conocido.";
   }else status.hidden=true;
   const slot=add(out,"div");
   const f=frame(slot,"https://www.youtube-nocookie.com/embed/"+id+
     "?playsinline=1&enablejsapi=1&origin="+encodeURIComponent(location.origin),btn.textContent);
   const direct=add(out,"a","Abrir "+btn.textContent+" en YouTube ↗");
   direct.href="https://www.youtube.com/watch?v="+id;
   direct.target="_blank";direct.rel="noopener";
   function unavailable(message){
     if(current!==selection||!slot.childElementCount)return;
     slot.replaceChildren();status.hidden=false;status.textContent=message;
     add(slot,"button","Volver a consultar").onclick=()=>btn.click();
   }
   try{
     const YT=await youtube();
     if(current!==selection)return;
     player=new YT.Player(f,{events:{
       onError:()=>unavailable("No se puede reproducir aquí. Prueba en YouTube o elige otra cámara."),
       onStateChange:e=>{if(e.data===0)unavailable("La emisión ha terminado. Consulta si hay otra disponible.");}
     }});
   }catch{ /* The iframe and direct link work independently of the control API. */ }
 };
 trackerData("vehicles").then(d=>{
   $("asof").textContent="Inventario del "+d.updated_at+" · Sin seguimiento GPS de los traslados.";
   const unit=$("unit");
   for(const v of d.vehicles)unit.add(new Option(v.id,v.id));
   unit.onchange=()=>{
     const v=d.vehicles.find(x=>x.id===unit.value),el=$("movement");el.replaceChildren();
     add(el,"h3",v.location||"Sin ubicación");add(el,"p",v.status+" · "+v.evidence);
     for(const m of [...v.milestones].reverse()){
       const row=add(el,"article");add(row,"small",m.date+" · "+m.level);add(row,"b",m.event);
     }
     link(el,"Fuente de la ficha ↗",v.source);
   };
   unit.onchange();
 }).catch(()=>{$("asof").textContent="Sin inventario disponible.";});
})();
