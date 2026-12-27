/* Live Starship telemetry for STARSHIP TRACKER.
   SpaceX public tracker first; StarDash is a CORS-enabled mirror fallback.
   No predicted trajectory is ever treated as a measured vehicle position. */
(() => {
  "use strict";
  // SpaceX's vehicle-tracker host is primary; Azure Edge is its official fallback.
  const OFFICIAL = "https://content.spacex.com/cms-assets/starship_tracker_public.json";
  const OFFICIAL_CDN = "https://sxcontent9668.azureedge.us/cms-assets/starship_tracker_public.json";
  // Community mirrors are fallbacks only; official SpaceX data always wins.
  const BEYOND_STAGE_ZERO = "https://starship.beyondstagezero.com/api/tracker";
  const MIRROR = "https://stardash.live/api/feed";
  const GPS_EPOCH_MS = Date.UTC(1980, 0, 6);
  const GPS_UTC_LEAP_S = 18;
  const EARTH_OMEGA = 7.2921151467e-5;
  const CENTER = { lat: 25.997, lon: -97.156 };
  const GLOBE = { x: 465, y: 235, r: 177 };
  const lastSamples = new Map();
  const trails = new Map();
  const lastGood = new Map();
  let pollBusy = false;
  let liveMode = false;

  const $ = (id) => document.getElementById(id);
  const num = (v) => {
    if (!["number","string"].includes(typeof v) || String(v).trim()==="") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const fmt = (v, digits = 1) => v == null ? "—" : new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  }).format(v);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
  const gpsDate = (gps) => new Date(GPS_EPOCH_MS + (gps - GPS_UTC_LEAP_S) * 1000);
  const ageSeconds = (gps) => Math.max(0, (Date.now() - gpsDate(gps).getTime()) / 1000);

  function percent(raw) {
    const n=num(raw);
    return n!=null && n>=0 && n<=100 ? n : null;
  }
  function ecefFrom(lat, lon, alt) {
    const a = 6378137, e2 = 6.69437999014e-3;
    const p = lat * Math.PI / 180, l = lon * Math.PI / 180;
    const sinP = Math.sin(p), cosP = Math.cos(p), n = a / Math.sqrt(1 - e2 * sinP * sinP);
    return [(n + alt) * cosP * Math.cos(l), (n + alt) * cosP * Math.sin(l), (n * (1 - e2) + alt) * sinP];
  }
  function derivedSpeed(previous, current) {
    if (!previous || !current || !(current.gps > previous.gps)) return null;
    const dt = current.gps - previous.gps;
    const a = previous.ecef, b = current.ecef;
    if (!a || !b || dt > 300) return null;
    // Convert the later ECEF vector into the earlier inertial frame.
    const angle = EARTH_OMEGA * dt, c = Math.cos(angle), s = Math.sin(angle);
    const bx = b[0] * c - b[1] * s, by = b[0] * s + b[1] * c, bz = b[2];
    return Math.hypot(bx-a[0], by-a[1], bz-a[2]) / dt;
  }
  function parseDocument(document) {
    // SpaceX may return an empty object outside flight operations. Mirrors can
    // wrap the same payload in data/result/feed or expose vehicles as arrays.
    // Visit each envelope before its children so identity cannot be discarded.
    const root = document;
    function flightOf(obj, parent) {
      const ids = new Set(parent ? [parent] : []);
      for (const raw of [obj.flight_number,obj.flightNumber,obj.FlightNumber,obj.mission?.flight_number,
          obj.mission?.flightNumber,obj.flight?.number,typeof obj.flight==="number"?obj.flight:null]) {
        if(raw==null || raw==="")continue;
        if(!Number.isSafeInteger(Number(raw)) || Number(raw)<1)return false;
        ids.add(Number(raw));
      }
      for(const field of [obj.name,obj.Name,obj.mission_name,obj.missionName,obj.mission,
          obj.mission?.name,obj.flight,obj.flight_name,obj.flight?.name,obj.metadata?.mission_name]) {
        if(typeof field!=="string")continue;
        for(const m of field.matchAll(/(?:flight|ift)[ _-]*(\d+)\b/gi))ids.add(Number(m[1]));
      }
      return ids.size>1 || ids.has(0) ? false : [...ids][0] ?? null;
    }
    if (!root || typeof root !== "object") throw new Error("Formato JSON no reconocido");
    const rows = [], seen = new Set();
    const typeFrom = (key, slot, inherited) => {
      for (const label of [slot.veh,slot.vehicle_id,slot.vehicleId,slot.type,slot.vehicle,
        slot.vehicle_name,slot.kind,slot.serial,slot.id,slot.key,key,slot.name]) {
        if(typeof label!=="string" || /starship[ _-]+flight/i.test(label))continue;
        const match=/^(ship|starship|booster|super[ _-]*heavy)[ _-]*(\d*)$/i.exec(label.trim());
        if(match)return {kind:/^(booster|super)/i.test(match[1])?"booster":"ship",number:match[2]};
      }
      return inherited || null;
    };
    const timestampToGps = value => {
      if (value == null || value === "") return null;
      if (typeof value === "string" && !/^\d+(\.\d+)?$/.test(value)) {
        const ms = Date.parse(value);
        return Number.isFinite(ms) ? (ms-GPS_EPOCH_MS)/1000+GPS_UTC_LEAP_S : null;
      }
      const n = num(value);
      if (n == null) return null;
      if (n > 1e12) return (n-GPS_EPOCH_MS)/1000+GPS_UTC_LEAP_S; // Unix ms
      if (n > 1.65e9) return (n*1000-GPS_EPOCH_MS)/1000+GPS_UTC_LEAP_S; // Unix seconds (2022+)
      return n; // GPS seconds (including current-era values around 1.4–1.6 billion)
    };
    const synthetic = value=>value?.simulated===true || value?.predicted===true ||
      value?.is_simulation===true || /simulat|predict|replay|forecast|synthetic/i.test([value?.mode,value?.source,value?.data_type].join(" "));
    const visit = (node, key="", inherited=null, depth=0, parentFlight=null) => {
      if (!node || typeof node!=="object" || depth>11 || synthetic(node)) return;
      if (Array.isArray(node)) {
        node.forEach((item,index)=>visit(item, item?.key || item?.name || item?.id || key+"_"+index, inherited, depth+1,parentFlight));
        return;
      }
      const envelope = flightOf(node,parentFlight);
      if(envelope===false)return;
      const identity = typeFrom(key,node,inherited);
      const candidate = node.current || node.latest || node.position || node.telemetry || node.state || node;
      if (identity && candidate && typeof candidate==="object" && !synthetic(candidate)) {
        const flight = candidate===node ? envelope : flightOf(candidate,envelope);
        if(flight===false)return;
        const lat = num(candidate.latitude ?? candidate.lat ?? candidate.latitude_deg);
        const lon = num(candidate.longitude ?? candidate.lon ?? candidate.longitude_deg);
        let alt = num(candidate.altitude_m ?? candidate.alt_m ?? candidate.altitude ?? candidate.alt);
        if (alt == null && num(candidate.alt_km) != null) alt = num(candidate.alt_km)*1000;
        const rawTime = candidate.gps_time ?? candidate.gps_s ?? candidate.gps ?? candidate.timestamp ?? candidate.utc ?? candidate.time ?? candidate.ts ?? node.gps_time ?? node.timestamp;
        const gps = timestampToGps(rawTime);
        if (lat != null && lon != null && alt != null && gps != null &&
            Math.abs(lat)<=90 && Math.abs(lon)<=180 && alt>=-10000 && alt<=2000000) {
          const number = identity.number || "unknown";
          const kind = identity.kind;
          const name = (kind==="ship" ? "Ship " : "Booster ")+number;
          const vehicleKey = kind+number;
          const signature = flight+":"+vehicleKey+":"+gps;
          if (!seen.has(signature)) {
            seen.add(signature);
            const ecefRaw = candidate.r_ecef || candidate.ecef;
            const ecef = Array.isArray(ecefRaw) && ecefRaw.length>=3 && ecefRaw.slice(0,3).every(v=>num(v)!=null)
              ? ecefRaw.slice(0,3).map(Number) : ecefFrom(lat,lon,alt);
            const speedKmh = num(candidate.speed_kmh ?? candidate.speed_km_h);
            const rawSpeed = speedKmh != null ? speedKmh/3.6 : num(candidate.speed_mps ?? candidate.spd ?? candidate.speed ?? candidate.velocity);
            const vehicle = {flight,key:vehicleKey,kind,number,name,lat,lon,alt,gps,
              mission:num(candidate.mission_time ?? candidate.mission_time_s ?? candidate.met),
              rawSpeed,ecef,
              lox_pct:percent(candidate.lox_pct ?? candidate.lox_percent),
              ch4_pct:percent(candidate.ch4_pct ?? candidate.methane_percent),
              engines:Array.isArray(candidate.engine_states) &&
                candidate.engine_states.length<=40 && candidate.engine_states.every(x=>typeof x==="boolean")
                ?candidate.engine_states:null};
            vehicle.age=ageSeconds(gps);
            if(Number.isFinite(vehicle.age) && gpsDate(gps).getTime()<=Date.now()+5000) rows.push(vehicle);
          }
        }
      }
      // Walk nested vehicle collections and wrappers without treating scalar
      // metadata or arbitrary predicted paths as measured positions.
      for (const [childKey,child] of Object.entries(node)) {
        if (!/traj|predict|simulat|forecast|planned|model/i.test(childKey) && child && typeof child==="object" && !["current","latest","position","telemetry","state"].includes(childKey)) {
          visit(child,childKey,identity,depth+1,envelope);
        }
      }
    };
    visit(root);
    return rows;
  }
  async function fetchJson(url, timeoutMs = 5500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url + (url.includes("?") ? "&" : "?") + "_=" + Date.now(), {
        method: "GET", cache: "no-store", mode: "cors",
        headers: { "Accept": "application/json" }, signal: controller.signal
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      if(response.headers?.get?.("X-Tracker-Status")?.toLowerCase()==="stale")
        throw Error("La pasarela señala que la copia ha caducado");
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function readFeed(flight,onPrimary) {
    // Optional edge gateway: configure window.STARSHIP_TELEMETRY_GATEWAY_URL
    // before this script is loaded. The gateway itself prioritizes SpaceX feeds.
    const gatewayUrl = typeof window!=="undefined" && typeof window.STARSHIP_TELEMETRY_GATEWAY_URL === "string"
      ? window.STARSHIP_TELEMETRY_GATEWAY_URL.trim() : "";
    const sources = [
      ...(gatewayUrl.startsWith("https://") ? [{ name: "Pasarela propia · fuentes priorizadas", url: gatewayUrl }] : []),
      { name: "SpaceX · oficial", url: OFFICIAL },
      { name: "SpaceX · CDN oficial", url: OFFICIAL_CDN },
      { name: "Beyond Stage Zero · espejo", url: BEYOND_STAGE_ZERO },
      { name: "StarDash · espejo", url: MIRROR }
    ];
    const reports=await Promise.all(sources.map(async ({name,url})=>{
      try {
        const doc=await fetchJson(url);
        const all=parseDocument(doc);
        const matches=all.filter(v=>!flight || v.flight===flight ||
          (!v.flight && [OFFICIAL,OFFICIAL_CDN].includes(url) &&
            ["elapsed","launched"].includes(globalThis.window?.missionClock?.phase)));
        const rows=matches.filter(v=>v.age<=120);
        // Show the newest direct sample even if a mirror is still waiting for a timeout.
        if(url===OFFICIAL && onPrimary && rows.length){
          const direct=new Map();
          for(const row of rows)if(!direct.has(row.kind)||row.gps>direct.get(row.kind).gps)
            direct.set(row.kind,{...row,source:name,rank:0});
          onPrimary([...direct.values()]);
        }
        const age=matches.reduce((min,v)=>Math.min(min,v.age),Infinity);
        const empty=Object.keys(doc).length===0 || ["samples","vehicles","data","result","feed","tracker","payload"]
          .some(k=>doc[k] && typeof doc[k]==="object" && !Object.keys(doc[k]).length);
        const unknown=!all.length && !empty;
        const stale=matches.length>0 && !rows.length;
        const status=unknown?"Formato no reconocido":stale?"Datos atrasados":rows.length?"GPS reciente":all.length?"Sin coincidencia de misión":"Sin muestras";
        const detail=rows.length+" válidas de "+all.length+(Number.isFinite(age)?" · antigüedad "+Math.round(age)+" s":"");
        return {name,url,rows,status,detail,issue:unknown||stale,message:name+": "+status+" · "+detail};
      }catch(e){
        const status=e.message==="La pasarela señala que la copia ha caducado"?"Datos atrasados":e instanceof SyntaxError?"JSON inválido":e.message==="Formato JSON no reconocido"?"Formato no reconocido":"Sin conexión";
        return {name,url,rows:[],issue:true,status,detail:/failed to fetch|load failed|networkerror/i.test(e.message)?"No se pudo contactar con la fuente.":e.message,message:name+": "+status};
      }
    }));
    const best=new Map();
    for(const result of reports){
      for(const row of result.rows){
        const prev=best.get(row.kind);
        const rank=[OFFICIAL,OFFICIAL_CDN,gatewayUrl,BEYOND_STAGE_ZERO,MIRROR].indexOf(result.url);
        // Prefer direct SpaceX samples within the current freshness window.
        const firstParty=rank<=1, previousFirst=prev?.rank<=1;
        if(!prev || (firstParty && !previousFirst) || (firstParty===previousFirst &&
            (row.gps>prev.gps || (row.gps===prev.gps && rank<prev.rank))))
          best.set(row.kind,{...row,source:result.name,rank});
      }
    }
    return {reports,rows:[...best.values()],diagnostics:reports.map(r=>r.message)};
  }

  if(typeof module!=="undefined" && module.exports){module.exports={readFeed,gpsDate,derivedSpeed};return;}
  function project(lat,lon){return {x:450+lon*420/180,y:220-lat*210/90};}
  function updateTrail(vehicle) {
    const id = vehicle.kind + "-live-trail";
    let line = $(id);
    if (!line) {
      line = document.createElementNS("http://www.w3.org/2000/svg", "path");
      line.id = id;
      line.setAttribute("fill", "none");
      line.setAttribute("stroke", vehicle.kind === "ship" ? "#70d7c1" : "#e8bd6c");
      line.setAttribute("stroke-width", "2.6");
      line.setAttribute("stroke-linecap", "round");
      line.setAttribute("stroke-linejoin", "round");
      line.setAttribute("opacity", ".95");
      const svg = document.querySelector(".orbital-map");
      const marker = $(vehicle.kind === "ship" ? "ship-marker" : "booster-marker");
      if (svg && marker) svg.insertBefore(line, marker);
    }
    let pathData = "", drawing = false;
    for (const sample of (trails.get(vehicle.key) || [])) {
      const point = project(sample.lat, sample.lon);
      if (!point) { drawing = false; continue; }
      pathData += (drawing ? "L" : "M") + point.x.toFixed(1) + " " + point.y.toFixed(1) + " ";
      drawing = true;
    }
    line.style.display="";
    line.setAttribute("d", pathData.trim());
  }
  function setMarker(vehicle) {
    if (window.StarshipGlobe) window.StarshipGlobe.updateVehicle(vehicle);
    const marker = $(vehicle.kind === "ship" ? "ship-marker" : "booster-marker");
    if (!marker) return;
    const point = project(vehicle.lat, vehicle.lon);
    marker.style.display = point ? "" : "none";
    if (point) marker.setAttribute("transform", "translate("+point.x.toFixed(1)+" "+point.y.toFixed(1)+")");
    updateTrail(vehicle);
  }
  function statusText(v) {
    if (v.stale) return "SEÑAL ANTIGUA";
    if (v.alt > 1000 || (v.speed != null && v.speed > 100)) return "EN VUELO";
    return "SEÑAL RECIBIDA";
  }
  function updateVehicleBlock(v) {
    const prefix = v.kind;
    const state = $(prefix + "-telemetry-state");
    const pos = $(prefix + "-telemetry-position");
    const recovery = $(prefix + "-telemetry-recovery");
    if (state) state.textContent = statusText(v) + " · " + v.name.toUpperCase();
    if (pos) pos.textContent = fmt(v.lat, 4) + "°, " + fmt(v.lon, 4) + "°";
    if (recovery) recovery.textContent = v.stale ? "Última posición recibida" : "Sin resultado de recuperación confirmado";
    const altitude = $(prefix + "-telemetry-altitude");
    const speed = $(prefix + "-telemetry-speed");
    if (altitude) altitude.textContent = fmt(v.alt / 1000, 2) + " km";
    if (speed) speed.textContent = v.speed == null ? "Calculando…" : fmt(v.speed / 1000, 3) + " km/s";
  }
  function render(rows, source, url, diagnostics = []) {
    window.__telemetryDiagnostics = diagnostics.join(" | ");
    const displayRows = rows.filter(v => !v.stale);
    const ship = displayRows.find(v => v.kind === "ship");
    const booster = displayRows.find(v => v.kind === "booster");
    const any = displayRows.length > 0;
    const fullLive = !!ship && !!booster;
    document.body.classList.toggle("has-live-telemetry", any);
    if (window.StarshipGlobe) window.StarshipGlobe.setMode(any ? "live" : "simulation");
    const tag = $("telemetry-connection");
    const alert = document.querySelector(".mission-alert");
    const mapTag = document.querySelector(".orbital-map-head span:last-child");
    const badge = document.querySelector(".simulation-badge");
    if (badge) badge.innerHTML = any ? '<i></i> POSICIONES GPS REALES' : '<i></i> SIMULACIÓN · SIN GPS RECIENTE';
    if (mapTag) mapTag.textContent = any ? "GPS RECIENTE" : "PERFIL EDUCATIVO";
    if (tag) {
      tag.textContent = any ? (fullLive ? "TELEMETRÍA GPS · AMBAS ETAPAS" : "TELEMETRÍA GPS · PARCIAL") : "ESPERANDO GPS DE VUELO";
      tag.title = source + " · " + url + (window.__telemetryDiagnostics ? " · " + window.__telemetryDiagnostics : "");
    }
    if (alert) {
      if(!any&&window.gpsStatus?.lost){
        alert.textContent="Señal GPS interrumpida · Último dato "+window.gpsStatus.last+" · El mapa ya no muestra posiciones en directo.";
      }else alert.innerHTML = any
        ? '<b><span>●</span> TELEMETRÍA GPS RECIENTE</b><p>Posiciones publicadas por el feed de seguimiento. La cadencia depende de SpaceX; la interfaz consulta cada 2,5 s en vuelo y cada 10 s durante la última hora y cada minuto antes. Las velocidades derivadas se calculan entre muestras GPS.</p>'
        : '<b><span>!</span> TELEMETRÍA DE VUELO AÚN NO DISPONIBLE</b><p>El feed público todavía no ha proporcionado posiciones GPS recientes. Durante la preparación y la carga no se inventan altitud, velocidad ni coordenadas; el seguimiento aparecerá cuando SpaceX publique muestras válidas.</p>';
    }
    const network = document.querySelector(".sidebar-bottom small");
    if (network) network.textContent = any ? source : "Fuente consultada · sin GPS reciente";
    const sourceMetric = document.querySelector(".dashboard-metrics article:nth-child(3) strong");
    if (sourceMetric) sourceMetric.textContent = source || "SpaceX · consultando";
    for(const kind of ["ship","booster"]){
      if(displayRows.some(v=>v.kind===kind))continue;
      window.StarshipGlobe?.hideVehicle(kind);
      for(const key of ["altitude","speed","position","recovery","state"]){
        const el=$(kind+"-telemetry-"+key);
        if(el)el.textContent=key==="state"?"Sin señal reciente":"—";
      }
      if(kind==="ship") for(const id of ["ship-altitude","ship-speed","ship-mission-time"])if($(id))$(id).textContent="—";
      if(any){
        for(const suffix of ["-marker","-live-trail"])if($(kind+suffix))$(kind+suffix).style.display="none";
        $(kind+"-position").textContent="Sin señal";
      }
    }
    for(const kind of ["ship","booster"]){
      const v=displayRows.find(row=>row.kind===kind);
      const info=document.querySelector("#signal-"+kind+" span");
      if(info)info.textContent=v ? fmt(v.lat,3)+"°, "+fmt(v.lon,3)+"° · "+fmt(v.alt/1000,1)+" km · "+gpsDate(v.gps).toISOString().slice(11,19)+" UTC" : "Sin señal reciente";
      window.renderStage?.(kind,v);
      const extra=$("systems-"+kind);
      if(extra){
        const pct=n=>n==null?"—":fmt(n,1)+" %";
        const engines=v?.engines;
        extra.textContent=v ? v.source+" · "+(v.speed==null?"Velocidad pendiente":fmt(v.speed,1)+" m/s"+(v.rawSpeed==null?" (derivada)":""))+
          " · Raptor "+(engines?.length?engines.filter(Boolean).length+"/"+engines.length+" activos":"sin datos")+
          " · LOX "+pct(v.lox_pct)+" · CH₄ "+pct(v.ch4_pct) : "";
      }
      if(any)$("key-"+kind).hidden=!v;
    }
    if (any) {
      $("combined").hidden=true;
      if(!ship){
        $("orbital-phase-title").textContent="Posición actual de "+booster.name;
        $("orbital-phase-label").textContent="GPS · SOLO BOOSTER";
        $("orbital-phase-description").textContent="Sin posición reciente de la Ship.";
      }
      window.StarshipSimulation?.stop("");
      $("stack-marker").style.display="none";
      liveMode = true;
      document.querySelectorAll(".orbital-stage-controls, .orbital-playback, .simulation-metrics").forEach(el => el.style.display = "none");
      ["stack-route","ship-route","booster-route","model-ship-route","model-booster-route"].forEach(id => { const el=$(id); if(el) el.style.display="none"; });
      const watermark = document.querySelector(".map-watermark");
      if (watermark) watermark.textContent = "DATOS GPS PUBLICADOS · NO ES UNA PREDICCIÓN";
      const desc = $("orbital-svg-desc");
      if (desc) desc.textContent = "Posiciones GPS recientes de las etapas recibidas desde el feed público.";
    } else {
      if (liveMode) {
        liveMode = false;
        document.querySelectorAll(".orbital-stage-controls, .orbital-playback, .simulation-metrics").forEach(el => el.style.display = "");
        ["ship-live-trail","booster-live-trail"].forEach(id => { const el=$(id); if(el) el.style.display="none"; });
        if (window.StarshipSimulation) window.StarshipSimulation.render(0);
      }
    }
    if (ship) {
      setMarker(ship); updateVehicleBlock(ship);
      if ($("ship-altitude")) $("ship-altitude").textContent = fmt(ship.alt/1000, 2);
      if ($("ship-speed")) $("ship-speed").textContent = ship.speed == null ? "Calculando…" : fmt(ship.speed/1000, 3);
      if ($("ship-mission-time")) $("ship-mission-time").textContent = ship.mission == null ? "—" : formatMission(ship.mission);
      if ($("ship-position")) $("ship-position").textContent = fmt(ship.lat,4)+"°, "+fmt(ship.lon,4)+"°";
      if ($("orbital-phase-title")) $("orbital-phase-title").textContent = "Posición actual de " + ship.name;
      if ($("orbital-phase-label")) $("orbital-phase-label").textContent = "ÚLTIMA MUESTRA GPS · " + gpsDate(ship.gps).toLocaleTimeString("es-ES",{timeZone:"UTC"}) + " UTC";
      if ($("orbital-phase-description")) $("orbital-phase-description").textContent = "Altitud y coordenadas procedentes de la muestra GPS recibida. La velocidad se calcula a partir de dos muestras si falta la velocidad de origen.";
      if ($("ship-position")) $("ship-position").textContent = fmt(ship.lat,4)+"°, "+fmt(ship.lon,4)+"°";
    }
    if (booster) {
      setMarker(booster); updateVehicleBlock(booster);
      if ($("booster-position")) $("booster-position").textContent = fmt(booster.lat,4)+"°, "+fmt(booster.lon,4)+"°";
    }
    if (ship && booster && $("booster-position")) $("booster-position").textContent = fmt(booster.lat,4)+"°, "+fmt(booster.lon,4)+"°";

    if ($("last-event")) $("last-event").textContent = any ? "Última muestra " + new Date(Math.max(...displayRows.map(v=>gpsDate(v.gps).getTime()))).toLocaleTimeString("es-ES",{timeZone:"UTC"}) + " UTC" : "Sin posición publicada";
    const foot = document.querySelector(".telemetry-footnote");
    if (foot) foot.textContent = any
      ? ("Fuente: " + source + ". Última consulta: " + new Date().toLocaleTimeString("es-ES") + ". Antigüedad de la muestra: " + fmt(Math.max(...displayRows.map(v => v.age)),0) + " s. Consulta automática cada 2,5 s en vuelo y cada 10 s durante la última hora y cada minuto antes. Si falta la velocidad, se estima entre muestras.")
      : ("Sin muestras GPS recientes. " + (diagnostics.length ? "Se han consultado " + diagnostics.length + " fuentes. " : "") + "Abre «Diagnóstico de conexión» para ver el resultado de cada intento.");
    const diagnosticOutput = $("telemetry-diagnostics-output");
    if (diagnosticOutput) diagnosticOutput.textContent = [
      "Estado: " + (any ? "muestras recientes recibidas" : "sin posiciones GPS recientes"),
      "Fuente seleccionada: " + (source || "ninguna"),
      "Hora local de consulta: " + new Date().toLocaleString("es-ES"),
      "Consultas cada 2,5 s en vuelo y cada 10 s durante la última hora y cada minuto antes",
      "",
      ...(diagnostics.length ? diagnostics : ["No hay información adicional de diagnóstico."])
    ].join("\n");
  }
  function formatMission(seconds) {
    const sign = seconds < 0 ? "T−" : "T+";
    const n = Math.abs(Math.floor(seconds));
    const h = Math.floor(n/3600), m = Math.floor((n%3600)/60), s=n%60;
    return sign + String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0");
  }
  let current=null, lastSeen=null, lastDiagnostics=[], generation=0;
  function publish(){
    const rows=[...lastGood.values()].map(v=>({...v,age:ageSeconds(v.gps)}))
      .filter(v=>v.age<=120);
    const source=rows.map(v=>v.kind+" · "+v.source).join(" / ");
    window.gpsStatus={flight:current,stages:rows.map(v=>v.kind),live:!!rows.length,lost:!rows.length && !!lastSeen,
      last:lastSeen?new Date(lastSeen).toISOString():""};
    render(rows,source||"Sin señal reciente","",lastDiagnostics);
    window.dispatchEvent(new Event("gpschange"));
  }
  function sync(){
    const s=window.missionClock;
    const flight=["completed","cancelled","postponed"].includes(s.phase)?null:s.flight||null;
    if(current===flight)return;
    current=flight;
    window.trackerOps?.reset();
    generation++;
    lastGood.clear();lastSamples.clear();trails.clear();
    lastSeen=null;lastDiagnostics=[];
    window.StarshipGlobe?.resetLive();
    publish();
    if(current)poll();
    else {
      $("telemetry-diagnostics-output").textContent="Sin misión activa. Solo se comprueba la conexión.";
      if($("gps-check"))$("gps-check").textContent="Sin misión activa. Esperando la próxima comprobación.";
      document.querySelector(".telemetry-footnote").textContent="No se muestran posiciones en directo.";
    }
  }
  function reportSources(result){
    const info=$("gps-check");
    if(info){
      const ok=result.reports.filter(r=>!r.issue).length;
      const stages=new Set(result.rows.map(row=>row.kind));
      const state=!current?"Sin misión activa · solo se comprueba la conexión":
        !stages.size?"Sin posiciones recientes de este vuelo":
        stages.size===2?"Señal reciente de ambas etapas":"Señal reciente de "+(stages.has("ship")?"Starship":"Super Heavy");
      info.textContent=state+" · "+ok+" de "+result.reports.length+" canales sin incidencias · "+
        new Date().toLocaleTimeString("es-ES",{timeZone:"Europe/Madrid"})+" Madrid";
      info.dataset.issue=String(!ok||!!current&&!stages.size);
    }
    for(const entry of result.reports)
      window.trackerOps?.report("GPS · "+entry.name,entry.status,entry.detail,entry.issue);
  }
  window.probeTrackerSources=async()=>{
    if(current)return poll();
    const request=generation;
    const result=await readFeed(current);
    if(request===generation)reportSources(result);
  };
  async function poll(){
    if(!current || pollBusy || document.hidden||globalThis.navigator?.onLine===false)return;
    const flight=current, request=generation;
    pollBusy=true;
    function receive(rows){
      if(request!==generation)return;
      for(const v of rows){
        if(ageSeconds(v.gps)>120)continue;
        const prior=lastGood.get(v.kind);
        if(prior && (prior.gps>v.gps || (prior.gps===v.gps && prior.rank<=v.rank)))continue;
        if(prior && (prior.key!==v.key || prior.gps>=v.gps)){
          trails.delete(prior.key);
          lastSamples.delete(prior.key);
          window.StarshipGlobe?.hideVehicle(v.kind);
        }
        v.speed=v.rawSpeed!=null && v.rawSpeed>=0?v.rawSpeed:derivedSpeed(lastSamples.get(v.key),v);
        lastSamples.set(v.key,v);
        const trail=trails.get(v.key)||[];
        trail.push({gps:v.gps,lat:v.lat,lon:v.lon});
        trails.set(v.key,trail.slice(-1200));
        lastGood.set(v.kind,v);
        window.trackerOps?.record(flight,v,gpsDate(v.gps).getTime());
        lastSeen=Math.max(lastSeen||0,gpsDate(v.gps).getTime());
      }
      publish();
    }
    try{
      const result=await readFeed(flight,receive);
      if(request!==generation)return;
      reportSources(result);
      lastDiagnostics=result.diagnostics;
      receive(result.rows);
    }finally{
      pollBusy=false;
      if(request!==generation && current)poll();
    }
  }
  function start() {
    if (!$("telemetry-panel")) return;
    const style = document.createElement("style");
    style.textContent = ".has-live-telemetry .orbital-map{background:#071321}.has-live-telemetry .simulation-badge{color:#70d7c1}.has-live-telemetry .vehicle-marker{filter:drop-shadow(0 0 7px currentColor)}.has-live-telemetry #booster-marker{color:#e8bd6c}.has-live-telemetry #ship-marker{color:#70d7c1}";
    document.head.appendChild(style);
    window.addEventListener("online",poll);
    window.addEventListener("missionclock",sync);
    sync();
    if(!current){
      $("telemetry-diagnostics-output").textContent="Sin misión activa. El seguimiento GPS se iniciará al identificar otra misión.";
      document.querySelector(".telemetry-footnote").textContent="Esperando muestras recientes correspondientes a la próxima misión.";
    }
    const checkSignal=()=>{
      let changed=false;
      for(const [kind,v] of lastGood){
        if(ageSeconds(v.gps)<=120)continue;
        lastGood.delete(kind);lastSamples.delete(v.key);trails.delete(v.key);
        changed=true;
      }
      if(changed)publish();
      const out=$("signal-age");
      if(!out)return;
      const label=["ship","booster"].map(kind=>{
        const row=lastGood.get(kind);
        return (kind==="ship"?"Ship":"Booster")+" · "+(row?Math.floor(ageSeconds(row.gps))+" s · "+row.source:"sin señal reciente");
      }).join("   /   ");
      if(out.textContent!==label)out.textContent=label;
    };
    setInterval(checkSignal,1000);
    window.addEventListener("pageshow",checkSignal);
    const nearLaunch=()=>{
      const s=window.missionClock;
      return !!lastSeen||s?.phase==="unverified"||!!s?.target&&s.target-Date.now()<=3600000||s?.phase==="hold";
    };
    setInterval(()=>{if(!inFlight()&&!nearLaunch())poll();},60000);
    const inFlight=()=>["elapsed","launched"].includes(window.missionClock?.phase);
    window.setInterval(()=>{if(!inFlight()&&nearLaunch())poll();}, 10000);
    window.setInterval(()=>{
      if(current && inFlight())poll();
    },2500);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible"){checkSignal();poll();} });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, {once:true});
  else start();
})();
