// Motor compartido por la portada, Mission Control y GitHub Actions.
(() => {
  "use strict";
  const api = "https://content.spacex.com/cms-assets/future_missions.json";
  const completed = 16;
  const numberOf = m => {
    const label = [m.Name,m.name,m.Title,m.title,m.slug,m.Slug,m.Url,m.url,m.MissionName].join(" ");
    const match = /starship[\s_-]+(?:flight|ift)[\s_-]*(\d+)\b/i.exec(label);
    return Number(match?.[1] || (/^starship$/i.test(m.VehicleName) && m.FlightNumber) || 0);
  };
  const idOf = m => m.CorrelationId || m.correlationId || m.correlationID;
  function select(data, hint = {}, observe, floor=completed) {
    if (!data || typeof data !== "object") throw Error("Formato de SpaceX no válido");
    const entries=Object.entries(data);
    const recognized=m=>m && typeof m==="object" && ["TZeroLaunchDate","TZeroValue","TZeroPaused","PrimaryLaunchDate","Status","status","IsCancelled","Cancelled","IsCanceled"].some(key=>key in m);
    if(entries.length && !entries.some(([,m])=>recognized(m)))throw Error("Formato de SpaceX no válido");
    const choices = [],records=[];
    for (const [key,m] of Object.entries(data)) {
      if (!m || typeof m !== "object") continue;
      const id = idOf(m) || (Array.isArray(data) ? null : key);
      const anonymous = ![m.Name,m.name,m.Title,m.title,m.VehicleName,m.MissionName]
        .some(value=>String(value||"").trim());
      const flight = numberOf(m) || (anonymous && id && id === hint.id ? hint.flight : 0);
      if (!Number.isInteger(flight) || flight <= completed || !Number.isSafeInteger(flight)) continue;
      const status = String(m.Status || m.status || "").trim().toLowerCase();
      const raw = m.TZeroLaunchDate;
      const sec = Number(raw?.Seconds ?? raw);
      const target = sec >= 1700000000 && sec < 4102444800 && m.TZeroStale !== true ? sec*1000 : null;
      if((raw!=null && (!Number.isFinite(sec) || sec<1700000000 || sec>=4102444800)) ||
        (m.TZeroPaused!=null && typeof m.TZeroPaused!=="boolean") || !recognized(m))
        throw Error("Formato de SpaceX no válido");
      const phase = m.IsCancelled || m.IsCanceled || m.Cancelled || /^(cancelled|canceled|scrubbed)$/.test(status) ? "cancelled"
        : /^(completed|finished)$/.test(status) ? "completed"
        : /^(launched|in flight|in_flight)$/.test(status) ? "launched"
        : m.TZeroPaused === true || status === "hold" ? "hold"
        : status === "postponed" ? "postponed" : target ? "scheduled" : "pending";
      // Only a direct, explicit mission status can attest to loading.
      const loading=({
        "propellant loading started":"Carga iniciada",
        "propellant loading in progress":"Carga en curso",
        "propellant loading complete":"Carga completada",
        "propellant loading completed":"Carga completada",
        "propellant loading stopped":"Carga detenida"
      })[status.trim().replace(/[_-]+/g," ")];
      const verified=typeof loading==="string" && phase==="scheduled" && numberOf(m)===flight;
      const url=m.WebcastUrl??m.WebcastURL??m.webcastUrl??m.LiveStreamUrl??m.Webcast?.Url;
      const webcast=numberOf(m)===flight&&typeof url==="string"&&url.length<1024?
        {url,live:m.WebcastLive===true||m.Webcast?.IsLive===true||m.WebcastStatus==="LIVE"}:null;
      choices.push({flight,id,phase,...(webcast?{webcast}:{}),...(verified?{loading}:{}),target:phase==="scheduled" ? target : null,
        frozen:phase==="hold" && Number.isFinite(m.TZeroValue) ? Math.abs(m.TZeroValue) : null});
      records.push({item:choices.at(-1),raw:m});
    }
    // A finished flight and the next T-0 can be published in the same response.
    const closedFlights=new Set(choices.filter(x=>x.phase==="completed").map(x=>x.flight));
    for(const {item,raw} of records)if(observe && (!closedFlights.has(item.flight)||item.phase==="completed"))observe(item,raw);
    for(let i=choices.length-1;i>=0;i--){
      const x=choices[i];
      if(x.flight<=floor || x.flight<Math.max(floor,...closedFlights) || (closedFlights.has(x.flight)&&x.phase!=="completed"))choices.splice(i,1);
    }
    // A replacement attempt can coexist with its cancelled predecessor.
    const closed=m=>Number(["completed","cancelled","postponed"].includes(m.phase));
    const first=choices.sort((a,b)=>closed(a)-closed(b)||a.flight-b.flight)[0];
    if (!first) return {phase:"waiting"};
    const active=choices.filter(x=>x.flight===first.flight && !closed(x));
    if(active.length>1){
      const viable=active.filter(x=>x.phase!=="scheduled" || x.target>Date.now());
      if(viable.length===1)return viable[0];
      return {phase:"unverified",flight:first.flight};
    }
    return first;
  }
  function reconcile(next, previous, now) {
    // Publishing another mission is not evidence that the one in flight has finished.
    if(previous?.phase==="launched"&&next.flight>previous.flight)
      return {...previous,disconnected:true};
    // A cached snapshot must never undo a newer decision or restart a stopped clock.
    if (previous?.flight && (next.cached || next.phase==="offline")) {
      const same = next.flight===previous.flight;
      const locked = ["hold","postponed","cancelled","completed","launched","unverified"].includes(previous.phase);
      if (!next.flight || next.flight<previous.flight || (same && (locked ||
          (next.checked||0)<=(previous.checked||0)))) {
        return {...previous, disconnected:true};
      }
    }
    if (previous?.flight && previous.phase==="completed" &&
        (next.flight===previous.flight || !next.flight)) return previous;
    if (next.phase === "waiting" && previous?.flight) {
      if (["completed","cancelled","launched","hold","postponed"].includes(previous.phase)) return {...previous,disconnected:true};
      return {flight:previous.flight,id:previous.id,phase:"unverified",checked:now};
    }
    if (next.phase==="hold" && next.frozen==null && next.flight===previous?.flight)
      next.frozen = previous.frozen ?? (previous.target ? Math.max(0,Math.ceil((previous.target-now)/1000)) : null);
    return next;
  }
  // A ticking clock is not a new schedule. Keep the original payload for each actual change.
  function eventKey(item,raw){
    const {TZeroValue,checked_at,...fields}=raw||{};
    const {id,phase,target,frozen,loading}=item;
    return JSON.stringify([id,phase,target,frozen,loading,fields]);
  }
  if (typeof module !== "undefined") {
    module.exports = {select,numberOf,idOf,reconcile,api,completed,eventKey};
    return;
  }
  const labels = {waiting:"Sin próxima misión identificada",pending:"Pendiente de T-0",hold:"Cuenta atrás en pausa",
    cancelled:"Intento cancelado",postponed:"Lanzamiento aplazado",scheduled:"T-0 de SpaceX",
    elapsed:"T-0 alcanzado · despegue sin confirmar",unverified:"Intento sin confirmar",offline:"Fuente no disponible",
    completed:"Misión completada",launched:"Despegue confirmado",loading:"Consultando SpaceX"};
  const endpoint="https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev/flights";
  let latest=completed;
  const journal=new Map();
  function observe(item,raw){
    if(item.flight<=latest)return;
    const event={...item,at:new Date().toISOString(),raw};
    const key="flight-log-"+item.flight;
    if(!journal.has(item.flight)){
      let rows=[];
      try{rows=JSON.parse(localStorage.getItem(key))||[];}catch{}
      journal.set(item.flight,Array.isArray(rows)?rows:[]);
    }
    const rows=journal.get(item.flight),last=rows.findLast(e=>e.id===item.id);
    if(last?.phase!=="completed" && (!last||eventKey(last,last.raw)!==eventKey(item,raw))){
      rows.push(event);
      try{localStorage.setItem(key,JSON.stringify(rows));}catch{}
    }
    if(item.phase==="completed"&&item.flight>latest){
      latest=item.flight;
      try{localStorage.setItem("closedFlight",String(latest));}catch{}
    }
  }
  try{
    const n=Number(localStorage.getItem("closedFlight"));
    if(Number.isSafeInteger(n)&&n>latest)latest=n;
  }catch{}
  window.flightJournal={journal,endpoint};
  let state={phase:"loading"}, busy=false, backup={}, lastBackup=0;
  try {const stored=JSON.parse(sessionStorage.getItem("attempt"));
    if(stored && Date.now()-stored.savedAt<48*3600000) state=stored;} catch {}
  const q = s=>document.querySelector(s);
  function put(selector,value) {
    const el=q(selector);
    if(el && el.textContent!==value) el.textContent=value;
  }
  const madrid = new Intl.DateTimeFormat("es-ES",{timeZone:"Europe/Madrid",dateStyle:"medium",timeStyle:"medium"});
  function paint() {
    const now=Date.now();
    const s={...state,lastCompleted:latest};
    if((s.flight&&s.flight<=latest)||s.phase==="completed"){
      Object.assign(s,{phase:"waiting",flight:null,id:null,target:null,loading:null});
    }
    if(s.phase==="scheduled" && now-s.checked> (s.cached?360000:20000)) s.phase="offline";
    if(s.phase==="scheduled" && s.target<=now) s.phase="elapsed";
    if(s.phase!=="scheduled") s.target=null;
    if(!s.target || s.cached || s.disconnected || !s.checked || now-s.checked>15000 || now<s.checked)delete s.loading;
    const left=s.target ? Math.ceil((s.target-now)/1000) : s.phase==="hold"?s.frozen:null;
    const parts=[Math.floor(left/86400),Math.floor(left/3600)%24,Math.floor(left/60)%60,left%60]
      .map(n=>left==null?"--":String(Math.floor(n)).padStart(2,"0"));
    ["days","hours","minutes","seconds"].forEach((k,i)=>put("#count-"+k,parts[i]));
    s.label=(s.formatError?"Formato de SpaceX no reconocido":labels[s.phase])+(s.disconnected?" · sin actualización":s.cached?" · respaldo":"");
    if(s.phase==="waiting")s.label="A la espera del Flight "+(latest+1);
    s.clock=left==null?"":parts.join(":");
    s.date=s.target?madrid.format(s.target)+" · Madrid":"";
    put(".orbit-core strong",s.flight||"—");
    put("#next-flight",s.flight?"Flight "+s.flight:"Por anunciar");
    put("#next-date",s.date||s.label);
    put("#countdown-status-text",s.label);
    put("#countdown-window-label",s.date||"Sin T-0 activo");
    const link=q(".countdown-text-link");
    if(link){link.href="https://www.spacex.com/launches/";link.textContent="Lanzamientos de SpaceX";}
    window.missionClock=s;
    window.dispatchEvent(new CustomEvent("missionclock",{detail:s}));
  }
  async function json(url) {
    const r=await fetch(url+"?_="+Date.now(),{cache:"no-store",signal:AbortSignal.timeout(4200)});
    if(!r.ok) throw Error(String(r.status));
    return r.json();
  }
  async function refresh(){
    if(busy||document.hidden)return;
    busy=true;
    try{
      const [live,copy]=await Promise.allSettled([json(api),Date.now()-lastBackup>60000?window.trackerData("countdown"):backup]);
      if(copy.status==="fulfilled" && copy.value!==backup){backup=copy.value;lastBackup=Date.now();}
      const checked=Date.parse(backup.checked_at);
      const recent=checked<=Date.now()+5000 && Date.now()-checked<360000;
      let next;
      try{
        if(live.status!=="fulfilled")throw Error();
        next=select(live.value,recent && backup.flight && (!state.flight || backup.flight>=state.flight)?backup:state,observe,latest);
        if(next.phase==="completed")next={phase:"waiting"};
        if(next.phase==="waiting" && recent && backup.flight>latest && (!state.flight || backup.flight>state.flight)) {
          const phase=["completed","launched","cancelled","pending"].includes(backup.phase)?backup.phase:"unverified";
          next={flight:backup.flight,id:backup.id,phase};
        }
        next.checked=Date.now();
        window.trackerOps?.report("SpaceX · T-0","Conectada",next.flight?"Flight "+next.flight:"Sin próxima misión identificada");
      }catch(error){
        const reason=live.status==="rejected"?live.reason:error;
        const malformed=reason instanceof SyntaxError || /Formato/.test(reason?.message);
        window.trackerOps?.report("SpaceX · T-0",malformed?"Formato no reconocido":"Sin conexión",reason?.message||"Sin respuesta",true);
        next=recent && backup.phase ? {...backup,checked,cached:true} : {phase:"offline",flight:state.flight,id:state.id};
        if(malformed && !next.cached)next.formatError=true;
      }
      if((live.status==="rejected"||next.phase==="waiting"||next.phase==="completed"||next.flight>backup.flight)&&recent&&backup.phase==="completed"&&backup.flight>latest&&Number.isSafeInteger(backup.flight)&&backup.source===api)observe(backup,backup);
      if(next.phase==="completed"&&next.flight>latest)next={phase:"unverified",flight:next.flight};
      if(next.flight&&next.flight<=latest)next={phase:"waiting",checked:next.checked};
      state=reconcile(next,state.flight<=latest?{}:state,Date.now());
      try{sessionStorage.setItem("attempt",JSON.stringify({...state,savedAt:Date.now()}));}catch{}
    }finally{busy=false;paint();}
  }
  async function restore(){
    try{
      const response=await fetch(endpoint,{cache:"no-store",signal:AbortSignal.timeout(10000)});
      if(!response.ok)return;
      const {closed}=await response.json();
      if(Number.isSafeInteger(closed)&&closed>latest){
        latest=closed;paint();
        try{localStorage.setItem("closedFlight",String(latest));}catch{}
      }
    }catch{}
  }
  if(typeof localStorage!=="undefined"){restore();setInterval(()=>{if(!document.hidden)restore();},60000);}
  paint();refresh();setInterval(refresh,5000);setInterval(paint,1000);
  document.addEventListener("visibilitychange",()=>{paint();refresh();});
})();
