(()=>{
  "use strict";
  const $=id=>document.getElementById(id);
  const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
  const clock=t=>new Date(t).toLocaleString("es-ES",{timeZone:"Europe/Madrid",dateStyle:"short",timeStyle:"medium"});
  function age(ms){
    const sec=Math.max(0,Math.floor(ms/1000));
    return sec<60?sec+" s":sec<3600?Math.floor(sec/60)+" min":Math.floor(sec/3600)+" h "+Math.floor(sec/60)%60+" min";
  }
  const sources=new Map(),storage="tracker.incidents.1";
  let history=[],gpsTimes={},diskFailed=false;
  try{
    const saved=JSON.parse(localStorage.getItem(storage));
    if(Array.isArray(saved?.events))history=saved.events;
    for(const entry of saved?.sources||[])sources.set(entry.name,{...entry,inactive:true});
  }catch{}
  function report(name,status,detail="",issue=false){
    const now=Date.now(),prev=sources.get(name);
    const since=issue?(prev?.since||now):null;
    if(issue && !prev?.since)history.unshift({at:now,text:name+" · "+status});
    if(!issue && prev?.since)history.unshift({at:now,text:name+" · Respuesta recuperada tras "+age(now-prev.since)});
    history=history.slice(0,50);
    sources.set(name,{name,status,detail,since,at:now});
    try{localStorage.setItem(storage,JSON.stringify({events:history,sources:[...sources.values()]}));}catch{}
    paintHealth();
  }
  function paintHealth(){
    const active=[...sources.values()].filter(s=>!s.inactive);
    const failures=active.filter(s=>s.since).length;
    const label=$("health-summary");
    const text=diskFailed?"Registro GPS no disponible":failures?failures+(failures===1?" comprobación pendiente":" comprobaciones pendientes"):active.length?"Sin errores en "+active.length+" consultas":"Comprobando fuentes…";
    if(label.textContent!==text)label.textContent=text;
    label.dataset.issue=String(diskFailed||failures>0);
    const warnings=[];
    for(const [stage,t] of Object.entries(gpsTimes)){
      if(Date.now()-t>120000)warnings.push(stage+" · última muestra hace "+age(Date.now()-t)+" ("+clock(t)+")");
    }
    const state=window.missionClock;
    if(state?.disconnected || state?.phase==="offline" || state?.cached)
      warnings.push("T-0 sin conexión directa"+(state.checked?" · última lectura hace "+age(Date.now()-state.checked):""));
    $("gps-freshness").textContent=warnings.join(" · ");
    if($("health").hidden)return;
    const cards=[];
    for(const s of sources.values()){
      const card=el("div",""),line=el("span",(s.inactive?"Último estado · ":"")+s.status);
      line.dataset.issue=String(!!s.since);
      card.append(el("b",s.name),line,el("div",s.detail),el("small","Consulta local · "+clock(s.at)+(s.since?" · incidencia desde hace "+age(Date.now()-s.since):"")));
      cards.push(card);
    }
    $("source-list").replaceChildren(...cards);
    $("incident-list").replaceChildren(...(history.length?history.map(h=>el("li",clock(h.at)+" · "+h.text)):[el("li","Sin incidencias registradas.")]));
  }
  function freshness(name,date,limit,failed=false){
    const t=Date.parse(date);
    const valid=Number.isFinite(t)&&t<=Date.now()+5000;
    const stale=!valid||Date.now()-t>limit;
    report(name,failed?"Consulta fallida":stale?"Datos atrasados":"Consulta reciente",
      valid?"Último registro · "+clock(t):"Fecha sin verificar",failed||stale);
  }
  async function documents(){
    const data=await window.trackerData("updates");
    const late=data.status==="actualización atrasada";
    freshness("Registro documental",data.generated_at,11700000,data.status==="error");
    for(const src of data.sources){
      const label=({ok:"Disponible",error:"Error",blocked:"Bloqueada",partial:"Cobertura parcial",reference:"Referencia",not_configured:"Sin configurar",access_required:"Acceso pendiente"})[src.status]||"Sin determinar";
      const dated=["ok","partial"].includes(src.status);
      report(src.name+" · documentos",late&&dated?"Datos atrasados":label,
        "Registro · "+clock(data.generated_at),!["ok","reference"].includes(src.status)||late&&dated);
    }
  }
  let checking=false,lastCheck=0;
  async function inspect(){
    if(checking||document.hidden)return;
    checking=true;$("probe").disabled=true;
    const air=window.trackerData("airspace").then(data=>{
      freshness("FAA · espacio aéreo",data.checked_at,1800000,data.error);
      freshness("Starbase · carretera y playa",data.access?.checked_at,1800000,data.access?.error);
    }).catch(()=>{
      for(const name of ["FAA · espacio aéreo","Starbase · carretera y playa"])report(name,"Sin respuesta","",true);
    });
    try{
      await Promise.allSettled([
        documents().catch(()=>{
          for(const row of sources.values())if(row.name.endsWith(" · documentos"))row.inactive=true;
          report("Registro documental","Sin respuesta","",true);
        }),
        air,
        window.trackerData("countdown").then(data=>freshness("Respaldo de la cuenta atrás",data.checked_at,360000))
          .catch(()=>report("Respaldo de la cuenta atrás","Sin respuesta","",true)),
        window.probeTrackerSources?.()
      ]);
    }finally{
      checking=false;lastCheck=Date.now();$("probe").disabled=false;
    }
  }
  window.addEventListener("load",inspect);
  window.addEventListener("online",inspect);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&Date.now()-lastCheck>60000)inspect();});
  setInterval(inspect,180000);
  setInterval(paintHealth,1000);
  $("probe").onclick=inspect;
  // Only accepted, current samples from the live receiver enter this database.
  let dbPromise;
  function database(){
    return dbPromise ||= new Promise((resolve,reject)=>{
      const req=indexedDB.open("starship-tracker-gps",1);
      req.onupgradeneeded=()=>{
        const table=req.result.createObjectStore("samples",{keyPath:["flight","stage","gps"]});
        table.createIndex("flight","flight");
      };
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
      req.onblocked=()=>reject(Error("Archivo ocupado"));
    });
  }
  function diskError(){
    diskFailed=true;
    $("log-count").textContent="No se pudo acceder al historial local. Comprueba el espacio disponible y los permisos del navegador.";
    paintHealth();
  }
  async function record(flight,v,ms){
    window.flightReview?.receive(flight,v,ms);
    gpsTimes[v.kind==="ship"?"Ship":"Booster"]=ms;
    try{
      const db=await database();
      const tx=db.transaction("samples","readwrite");
      tx.onabort=diskError;
      tx.oncomplete=()=>{diskFailed=false;if(!$("archive").hidden)refreshArchive();};
      tx.objectStore("samples").put({flight,stage:v.kind,gps:v.gps,utc:new Date(ms).toISOString(),
        vehicle:v.name,lat:v.lat,lon:v.lon,alt_m:v.alt,speed_m_s:v.speed,source:v.source,lox_pct:v.lox_pct,ch4_pct:v.ch4_pct,engines:v.engines??null});
    }catch{diskError();}
  }
  const select=$("log-flight"),stage=$("log-stage");
  let selection=[],limit=50,request=0;
  async function refreshArchive(){
    const token=++request;
    try{
      const db=await database();
      const index=()=>db.transaction("samples").objectStore("samples").index("flight");
      const flights=await new Promise((resolve,reject)=>{
        const ids=[],cursor=index().openKeyCursor(null,"prevunique");
        cursor.onerror=()=>reject(cursor.error);
        cursor.onsuccess=()=>{const c=cursor.result;if(!c)return resolve(ids);ids.push(c.key);c.continue();};
      });
      if(token!==request)return;
      const previous=Number(select.value);
      if(flights.join()!==select.dataset.ids){
        select.replaceChildren(...flights.map(id=>new Option("Flight "+id,id)));
        select.dataset.ids=flights.join();
        if(flights.includes(previous))select.value=previous;
      }
      const rows=flights.length?await new Promise((resolve,reject)=>{
        const query=index().getAll(Number(select.value));
        query.onsuccess=()=>resolve(query.result);
        query.onerror=()=>reject(query.error);
      }):[];
      if(token!==request)return;
      selection=rows.filter(v=>!stage.value||v.stage===stage.value).sort((a,b)=>b.gps-a.gps);
      window.flightReview?.archive(selection);
      renderTable();
    }catch{diskError();}
  }
  function renderTable(){
    const n=selection.length;
    $("export-gps").disabled=!n;
    $("older").hidden=n<=limit;
    $("log-count").textContent=n?Math.min(limit,n)+" de "+n+" muestras · más recientes primero":"Sin muestras guardadas para esta selección.";
    const table=el("table","");
    function row(tag,values){const tr=el("tr","");tr.append(...values.map(x=>el(tag,x)));table.append(tr);}
    row("th",["Madrid","Etapa","Altitud (km)","Velocidad (km/s)","Latitud","Longitud","Fuente"]);
    for(const v of selection.slice(0,limit))row("td",[clock(v.utc),v.vehicle,(v.alt_m/1000).toFixed(2),v.speed_m_s==null?"—":(v.speed_m_s/1000).toFixed(3),v.lat,v.lon,v.source]);
    $("log-table").replaceChildren(...(n?[table]:[]));
  }
  select.onchange=stage.onchange=()=>{limit=50;refreshArchive();};
  $("older").onclick=()=>{limit+=50;renderTable();};
  $("export-gps").onclick=()=>{
    if(!selection.length)return;
    const keys=Object.keys(selection[0]);
    const lines=selection.map(v=>keys.map(k=>'"'+String(v[k]??"").replaceAll('"','""')+'"').join(","));
    const url=URL.createObjectURL(new Blob([[keys.join(","),...lines].join("\r\n")],{type:"text/csv;charset=utf-8"}));
    const a=el("a","");a.href=url;a.download="flight-"+selection[0].flight+"-"+(stage.value||"gps")+".csv";
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  window.trackerOps={report,record,reset(){
    gpsTimes={};
    window.flightReview?.reset();
    for(const s of sources.values())if(s.name.startsWith("GPS · "))s.inactive=true;
    paintHealth();
  }};
  // A separate playback state prevents simulated events reaching GPS storage or the real clock.
  const steps=[
    ["Intento 1 · T−15 min","Retraso del lanzamiento","En espera","En espera"],
    ["Intento 1 · T−10 min","Intento cancelado","Secuencia detenida","Sin despegue"],
    ["Intento 2 · T−50 min","Autorización de carga","En plataforma","Acoplada"],
    ["T−36 min","Carga de propelentes","Carga de oxígeno","Carga de oxígeno"],
    ["T−10 min","Pausa del contador","Espera","Espera"],
    ["T−10 min","Reanudación","Preparación final","Preparación final"],
    ["T+00:00","Despegue","Ascenso conjunto","Acoplada"],
    ["T+01:05","Máxima presión dinámica","Ascenso conjunto","Acoplada"],
    ["T+02:40","Separación","Giro de retorno","Encendido y ascenso"],
    ["T+03:30","Pérdida de conexión","Sin datos","Sin datos"],
    ["T+04:00","Señal recuperada","Retorno","Ascenso"],
    ["T+06:40","Captura del Booster","Recuperado","Ascenso"],
    ["T+09:00","Inserción orbital","Recuperado","En órbita"],
    ["T+01 h","Despliegue de carga","Recuperado","En órbita"],
    ["T+22 h","Reentrada","Recuperado","Descenso"],
    ["T+22 h 30 min","Captura de Starship","Recuperado","Recuperada"]
  ];
  let pos=0,timer;
  function draw(){
    const [time,title,b,s]=steps[pos];
    $("drill-jump").value=pos;
    $("drill-jump").setAttribute("aria-valuetext",time+" · "+title);
    $("drill-progress").max=steps.length-1;
    $("drill-progress").value=pos;
    $("drill-title").textContent=time+" · "+title;
    $("drill-b").textContent=b;$("drill-s").textContent=s;
    $("drill-link").textContent=pos===9?"GPS interrumpido · se ocultan las dos posiciones":pos===steps.length-1?"Fin del simulacro · ambas etapas recuperadas":"Secuencia simulada · "+(pos+1)+" de "+steps.length;
    $("step-drill").disabled=pos===steps.length-1;
    $("play-drill").textContent=timer?"Pausar":pos===steps.length-1?"Repetir":pos?"Continuar":"Iniciar simulacro";
  }
  function stop(){clearInterval(timer);timer=null;draw();}
  function advance(){
    if(++pos===steps.length-1)stop();else draw();
    if(pos===11||pos===15)window.dispatchEvent(new CustomEvent("drill-recovery",{detail:pos===11?"booster":"ship"}));
  }
  $("play-drill").onclick=()=>{if(timer)return stop();if(pos===steps.length-1)pos=0;timer=setInterval(advance,+$("drill-rate").value);draw();};
  $("drill-jump").oninput=e=>{pos=+e.target.value;stop();};
  $("drill-rate").onchange=()=>{if(timer){clearInterval(timer);timer=setInterval(advance,+$("drill-rate").value);}};
  $("step-drill").onclick=()=>{stop();advance();};
  $("reset-drill").onclick=()=>{pos=0;stop();};
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  const buttons=[...document.querySelectorAll("#operations-tools [data-panel]")];
  buttons.forEach(button=>{
    button.setAttribute("aria-controls",button.dataset.panel);
    button.setAttribute("aria-expanded","false");
    button.onclick=()=>{
      const open=$(button.dataset.panel).hidden;
      stop();
      for(const b of buttons){
        const active=b===button && open;
        $(b.dataset.panel).hidden=!active;
        b.setAttribute("aria-expanded",String(active));
      }
      if(!$("archive").hidden)refreshArchive();
      paintHealth();
    };
  });
  draw();
})();
