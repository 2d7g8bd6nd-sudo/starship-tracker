(()=>{
 "use strict";
 const $=id=>document.getElementById(id);
 const params=new URLSearchParams(location.search),requested=Number(params.get("flight"));
 function add(parent,tag,text=""){
   const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
 }
 function link(parent,title,href){const a=add(parent,"a",title);a.href=href;return a;}
 const date=t=>new Date(t).toLocaleString("es-ES",{timeZone:"Europe/Madrid"});
 const phase={scheduled:"Hora prevista",launched:"Despegue confirmado",hold:"Pausa",postponed:"Aplazado",cancelled:"Intento cancelado",completed:"Final oficial",pending:"Pendiente",unverified:"Sin verificar"};
 const api=window.flightJournal.endpoint;
 const local=n=>{
   try{return window.flightJournal.journal.get(n)||JSON.parse(localStorage.getItem("flight-log-"+n)||"[]");}catch{return [];}
 };
 async function get(query=""){
   const res=await fetch(api+query,{cache:"no-store",signal:AbortSignal.timeout(7000)});
   if(!res.ok)throw Error();
   return res.json();
 }
 function watch(fn){
   let key;
   function update(){
     const s=window.missionClock;
     const next=[s.flight,s.phase,s.lastCompleted,s.target,s.loading,s.disconnected].join("/");
     if(next!==key){key=next;fn(s);}
   }
   window.addEventListener("missionclock",update);update();
 }
 if($("records")){
   const picker=$("flight-picker"),out=$("flight-info");
   let catalog=[],serial=0,manual=requested>0;
   function option(n){
     if(!Number.isSafeInteger(n)||n<=0||[...picker.options].some(o=>+o.value===n))return;
     picker.add(new Option("Flight "+n,n),[...picker.options].find(o=>+o.value<n)||null);
   }
   async function show(){
     const n=+picker.value,token=++serial,report=catalog.find(f=>f.id===n);
     out.replaceChildren();
     if(report){
       add(out,"p",report.date+" · "+report.summary);
       for(const stage of report.stages)add(out,"p",stage.name+" · "+stage.result);
       link(out,"Informe de misión ↗",report.url);
     }
     const watchBox=add(out,"p");
     const message=add(out,"p","Consultando registro…");
     let after=0,stats=[],events=[],complete=false;
     try{
       do{
         const page=await get("?flight="+n+"&after="+after);
         if(token!==serial)return;
         if(page.flight!==n||!Array.isArray(page.events)||page.next!==null&&!(page.next>after))throw Error();
         events.push(...page.events);stats=page.stats;after=page.next;
       }while(after);
       complete=true;
     }catch{}
     if(token!==serial)return;
     // Keep both observation logs in the export. Never overwrite an earlier observation.
     const device=local(n),rows=events.length?events.slice():device.slice();
     if(events.length&&!rows.some(x=>x.phase==="completed"))rows.push(...device.filter(x=>x.phase==="completed"));
     message.textContent=(complete?"Registro consultado":"Servidor sin verificar")+(rows.length?
       (events.length?" · Historial del servidor":" · Historial local")+" · Horas de observación en Madrid":" · Sin cambios de reloj registrados.");
     const attempt=rows.at(-1);
     const savedMedia=attempt&&!["cancelled","postponed"].includes(attempt.phase)&&rows.slice().reverse().find(e=>e.id===attempt.id&&e.flight===n&&e.webcast?.url);
     const media=window.trackerMedia?.(report?.webcast_url||savedMedia?.webcast.url);
     if(media){
       const a=link(watchBox,media.mission?"Ficha de emisión ↗":"Abrir vídeo de la emisión ↗",media.url);
       a.target="_blank";a.rel="noopener noreferrer";
       if(media.id){
         const toggle=add(watchBox,"button","Ver aquí");
         toggle.onclick=()=>{
           const current=watchBox.querySelector("iframe");
           if(current){current.remove();toggle.textContent="Ver aquí";return;}
           const frame=add(watchBox,"iframe");
           frame.title="Vídeo de Flight "+n;frame.allowFullscreen=true;
           frame.src="https://www.youtube-nocookie.com/embed/"+media.id;
           toggle.textContent="Cerrar vídeo";
         };
       }
     }else watchBox.textContent="Sin enlace directo a una grabación verificada.";
     if(rows.length){
       const ol=add(out,"ol");
       for(const e of rows)add(ol,"li",date(e.at)+" · "+(phase[e.phase]||e.phase)+(e.target?" · T-0 "+date(e.target):"")+(e.loading?" · "+e.loading:""));
       link(out,"Fuente del reloj · SpaceX ↗","https://content.spacex.com/cms-assets/future_missions.json");
     }
     for(const r of stats)add(out,"p",r.stage+" · "+r.samples+" muestras · Máximos observados "+(r.altitude??"—")+" m · "+(r.speed??"—")+" m/s");
     const p=add(out,"p");
     if(report||rows.length||stats.length)add(p,"button","Descargar ficha JSON").onclick=()=>{
       const url=URL.createObjectURL(new Blob([JSON.stringify({flight:n,report,events,device,stats,complete},null,2)],{type:"application/json"}));
       const a=link(p,"",url);a.download="flight-"+n+".json";a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
     };
     link(p,"Exportar GPS privado →","./operaciones.html?flight="+n+"#account");
   }
   picker.onchange=()=>{manual=true;show();};
   watch(s=>{
     const n=manual?(+picker.value||requested):s.lastCompleted;
     option(s.lastCompleted);option(s.flight);option(n);picker.value=n;show();
   });
   trackerData("flights").then(d=>{catalog=d.flights;catalog.forEach(f=>option(f.id));show();}).catch(()=>{});
   get().then(d=>d.flights.forEach(option)).catch(()=>{});
   try{for(const key of Object.keys(localStorage))if(key.startsWith("flight-log-"))option(+key.slice(11));}catch{}
 }
 if($("manifest")){
   const root=$("manifest");let inventory=[];
   function render(s){
     const n=s.flight||s.lastCompleted+1;
     root.replaceChildren();
     add(root,"h3","Preparación · Flight "+n);
     add(root,"p",s.date||"Sin T-0 confirmado");
     const raw=local(n).at(-1)?.raw||{};
     for(const [type,title] of [["ship","Ship"],["booster","Booster"]]){
       const assigned=raw[title+"Name"];
       const valid=new RegExp("^"+title+" [0-9]+$","i").test(assigned);
       add(root,"strong",title+" · "+(valid?assigned:"Asignación pendiente"));
       const choices=inventory.filter(v=>v.type===type&&(valid?v.id===assigned:v.built&&!v.flights.length&&/prueba|ensamblaje/i.test(v.phase)));
       for(const v of choices){
         const btn=add(root,"button",v.id+" · "+v.phase+" · "+(v.tests?.length||0)+" pruebas registradas");
         btn.onclick=()=>{$("unit").value=v.id;$("unit").onchange();$("unit").focus();};
       }
       add(root,"br");
     }
     add(root,"p","Inventario orientativo. Pruebas pendientes y permisos sujetos a confirmación oficial.");
     link(root,"Historial de fechas →","./historial.html?flight="+n+"#records");
     link(root," · FAA y FCC","#regulatory");
   }
   watch(render);
   trackerData("vehicles").then(d=>{inventory=d.vehicles;render(window.missionClock);}).catch(()=>{});
   if(params.get("compact")==="cameras")document.body.classList.add("cameras-only");
 }
 if($("outcomes")){
   if(Number.isSafeInteger(requested)&&requested>0)$("gps-flight").value=requested;
   const root=$("outcomes");
   add(root,"h2","Resultados por generación");
   trackerData("flights").then(({flights})=>{
     const months="ene feb mar abr may jun jul ago sep oct nov dic".split(" ");
     function stamp(f){
       const [day,month,year]=f.date.split(" ");
       return Date.UTC(+year,months.indexOf(month.slice(0,3)),parseInt(day,10));
     }
     for(const [name,min,max] of [["V1",1,6],["V2",7,11],["V3",12,16]]){
       const list=flights.filter(f=>f.id>=min&&f.id<=max).sort((a,b)=>a.id-b.id);
       if(!list.length)continue;
       const block=add(root,"article");
       add(block,"strong",name+" · F"+min+"–F"+max+" · "+list.length+" vuelos");
       for(const kind of ["booster","ship"]){
         const stages=list.flatMap(f=>f.stages.filter(x=>x.type===kind));
         const rate=re=>{const n=stages.filter(s=>re.test(s.result)).length;return n+"/"+stages.length+" ("+Math.round(100*n/stages.length)+" %)";};
         add(block,"p",(kind==="ship"?"Ship":"Super Heavy")+" · Captura "+rate(/^captura/i)+" · Amerizaje "+rate(/amerizaje/i)+" · Pérdida "+rate(/^pérdida/i));
       }
       if(list.length>1)add(block,"small","Intervalo medio ≈ "+Math.round((stamp(list.at(-1))-stamp(list[0]))/86400000/(list.length-1))+" días");
     }
     add(root,"p","Proporción sobre todos los vuelos de cada generación, incluidos los que no intentaron captura. El amerizaje incluye impactos bruscos. Intervalos desde el primer día indicado.");
   }).catch(()=>add(root,"p","Historial sin conexión."));
   const records=add(root,"div");
   get().then(async d=>{
     const maxima={};
     for(const n of d.flights){
       const {stats}=await get("?flight="+n);
       for(const r of stats)for(const k of ["altitude","speed"]){
         const id=r.stage+" · "+(k==="speed"?"Velocidad":"Altitud");
         if(Number.isFinite(r[k])&&(!maxima[id]||r[k]>maxima[id].v))maxima[id]={v:r[k],n,unit:k==="speed"?"m/s":"m"};
       }
     }
     for(const [label,{n,v,unit}] of Object.entries(maxima))
       link(add(records,"p"),label+" · Máximo observado "+v+" "+unit+" · F"+n,"./historial.html?flight="+n+"#records");
   }).catch(()=>add(records,"p","Récords GPS sin verificar."));
 }
 if($("launchmode")){
   const tools=$("operations-tools");
   function revealTools(){
     if(location.hash==="#operations-tools")tools.open=true;
   }
   window.addEventListener("hashchange",revealTools);revealTools();
   for(const a of document.querySelectorAll('a[href="#operations-tools"]'))a.addEventListener("click",()=>tools.open=true);
   tools.ontoggle=()=>{
     if(!tools.open)tools.querySelector('[data-panel][aria-expanded="true"]')?.click();
   };
   const signatures={};
   window.renderStage=(kind,v)=>{
     const key=JSON.stringify([v?.engines,v?.ch4_pct,v?.lox_pct]);
     if(key===signatures[kind])return;
     signatures[kind]=key;
     const root=$("disk-"+kind),ship=kind==="ship",count=ship?6:33;
     const states=v?.engines?.length===count?v.engines:null;
     root.replaceChildren();
     add(root,"strong",(ship?"Ship":"Super Heavy")+" · "+(states?states.filter(Boolean).length:"—")+"/"+count);
     const disk=add(root,"div");disk.className="disk31";disk.setAttribute("aria-hidden","true");
     let i=0;
     for(const [n,r] of ship?[[3,14],[3,37]]:[[3,9],[10,25],[20,42]])for(let j=0;j<n;j++){
       const vacuum=ship && i>=3;
       const dot=add(disk,"i"),angle=j*Math.PI*2/n+(vacuum?Math.PI/3:0);
       if(vacuum)dot.style.width="22%";
       dot.style.left=50+r*Math.sin(angle)+"%";dot.style.top=50-r*Math.cos(angle)+"%";
       dot.className=states?(states[i]?"on":"off"):"";i++;
     }
     for(const [type,pct] of [["LOX",v?.lox_pct],["CH₄",v?.ch4_pct]]){
       add(root,"p",type+" · "+(pct==null?"Sin datos":pct.toFixed(1)+" %"));
       if(pct!=null){const bar=add(root,"progress");bar.max=100;bar.value=pct;bar.setAttribute("aria-label",type);}
     }
   };
   for(const kind of ["ship","booster"])window.renderStage(kind);
   const button=$("launchmode"),box=$("live-video"),video=$("video-form").closest("details");
   let manual=params.get("launch")==="1",skip,previous=window.missionClock.lastCompleted;
   const marker=document.createComment("retransmisión");video.before(marker);
   function clear(){marker.after(video);box.replaceChildren();}
   function mode(active){
     document.body.classList.toggle("launching",active);
     button.setAttribute("aria-pressed",String(active));button.textContent=active?"Salir del modo lanzamiento":"Modo lanzamiento";
     $("streams").hidden=!active;if(!active)clear();
   }
   function sync(){
     const s=window.missionClock;
     if(previous<s.lastCompleted){previous=s.lastCompleted;manual=false;clear();}
     const auto=s.flight&&s.flight!==skip&&!s.disconnected&&!s.cached&&
       (["launched","elapsed"].includes(s.phase)||s.phase==="scheduled"&&s.target-Date.now()<=3600000);
     if((manual||!!auto)===$("streams").hidden)mode(manual||!!auto);
   }
   button.onclick=()=>{manual=$("streams").hidden;skip=manual?null:window.missionClock.flight;mode(manual);};
   $("show-tv").onclick=()=>$("tv").click();
   $("show-video").onclick=()=>{clear();box.append(video);video.open=true;};
   $("show-cams").onclick=()=>{
     if(box.querySelector("iframe"))return clear();
     clear();const f=add(box,"iframe");f.title="Cámaras de Starbase";f.allowFullscreen=true;f.src="./starbase.html?compact=cameras#cameras";
   };
   window.addEventListener("missionclock",sync);sync();
 }
})();
