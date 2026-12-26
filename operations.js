(()=>{
 const $=id=>document.getElementById(id);
 function add(parent,tag,text){
   const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
 }
 function item(parent,title,sub,url){
   const el=add(parent,"article","");
   add(el,"small",sub);add(el,"b",title);
   if(/^https:\/\//.test(url))add(el,"a","Fuente ↗").href=url;
 }
 function stamp(date){
   const match=/^(\d+)(?:[–-]\d+)? ([a-z]+) (\d{4})$/i.exec(date);
   if(!match)return Date.parse(date);
   const month="ene feb mar abr may jun jul ago sep oct nov dic".split(" ").indexOf(match[2].slice(0,3));
   return month<0?NaN:Date.UTC(+match[3],month,+match[1]);
 }
 const local=t=>new Date(t).toLocaleString("es-ES",{timeZone:"Europe/Madrid",dateStyle:"medium",timeStyle:"short"})+" Madrid";
 const events=[];
 let count=6;
 function render(){
   const list=events.filter(x=>$("category").value==="Todo"||x.kind===$("category").value)
     .sort((a,b)=>(b.timestamp||stamp(b.date)||0)-(a.timestamp||stamp(a.date)||0));
   $("events").replaceChildren();
   for(const x of list.slice(0,count))item($("events"),x.title,[x.date,x.kind,x.source].join(" · "),x.url);
   if(!list.length)$("events").textContent="Sin entradas en las fuentes disponibles.";
   $("more").hidden=list.length<=count;
 }
 $("more").onclick=()=>{count+=10;render();};
 $("category").onchange=()=>{count=6;render();};
 const kind=(s,fallback)=>/transport|transfer|movim|traslad|rollout|roll out|heads to/i.test(s)?"Movimientos":
   /prueba|estátic|criog|static fire|test firing|cryogenic/i.test(s)?"Pruebas":fallback;
 trackerData("vehicles").then(({vehicles})=>{
   for(const v of vehicles){
     const tests=v.tests||[];
     for(const test of tests)events.push({date:test.date,kind:"Pruebas",title:v.id+" · "+test.title,
       source:test.evidence||v.evidence,url:test.officialUrl||test.source||v.source});
     for(const m of v.milestones||[]){
       // Prefer dated tests to the same test summarised in the vehicle history.
       const covered=tests.some(t=>stamp(t.date)===stamp(m.date)&&
         (/criog/i.test(m.event)&&/criog/i.test(t.title)||/estátic/i.test(m.event)&&/estátic/i.test(t.title)));
       if(!covered)events.push({date:m.date,kind:kind(m.event,"Hitos"),title:v.id+" · "+m.event,source:m.level||v.evidence,url:v.source});
     }
   }
   const repeat=vehicles.filter(v=>new Set(v.flights?.map(x=>x.name)).size>1);
   $("reuse").textContent="Reutilización registrada en "+vehicles.length+" fichas · "+(repeat.map(v=>v.id).join(", ")||"ninguna unidad con dos vuelos documentados en este inventario parcial.");
   render();
 }).catch(()=>{$("inventory-status").textContent="Agenda parcial · inventario sin conexión.";$("reuse").textContent="Inventario no disponible.";});
 trackerData("updates").then(d=>{
   $("coverage").textContent="Registro documental · "+d.status+" · "+local(d.generated_at);
   for(const x of d.items){
     const type=/FAA|FCC|Federal Aviation/i.test(x.source+" "+x.title)?"FAA y FCC":
       /USCG|Coast Guard|maritime/i.test(x.source+" "+x.title)?"Marítimo":kind(x.title,"Documentos");
     events.push({kind:type,title:x.title,source:x.source+" · "+(x.evidence_level==="official"?"Oficial":"Por verificar"),url:x.url,date:local(x.date),timestamp:Date.parse(x.date)});
   }
   render();
 }).catch(()=>{$("coverage").textContent="Sin acceso al registro documental.";render();});
 trackerData("airspace").then(d=>{
   add($("air"),"p",local(d.checked_at)+(Date.now()-Date.parse(d.checked_at)>1800000?" · Revisar vigencia":""));
   for(const x of d.restrictions)item($("air"),x.description,x.notam_id+" · "+x.type,d.source);
   if(!d.restrictions.length)add($("air"),"p","Sin coincidencias en el último informe.");
 }).catch(()=>{$("air").textContent="FAA no disponible.";});
 // Use the same five-second SpaceX clock and fallback policy as Mission Control.
 function clock(s){
   if(!s)return;
   const text=[s.flight?"Flight "+s.flight:"",s.label,s.date,s.phase==="scheduled"?"T− "+s.clock:""].filter(Boolean).join(" · ");
   if($("next").textContent!==text)$("next").textContent=text;
 }
 window.addEventListener("missionclock",e=>clock(e.detail));
 clock(window.missionClock);
 $("forecast").onclick=async()=>{
   const out=$("weather");out.textContent="Consultando NWS…";
   async function get(url){
     if(new URL(url).origin!=="https://api.weather.gov")throw Error();
     const r=await fetch(url,{signal:AbortSignal.timeout(8000)});
     if(!r.ok)throw Error();return (await r.json()).properties;
   }
   try{
     const point=await get("https://api.weather.gov/points/25.997,-97.156");
     const forecast=await get(point.forecastHourly);
     const hours=forecast.periods.filter(p=>Date.parse(p.endTime)>Date.now()).slice(0,6);
     if(!hours.length)throw Error();
     out.textContent="NWS · próxima previsión local. No determina si se puede lanzar.";
     for(const h of hours)item(out,(h.temperatureUnit==="F"?Math.round((h.temperature-32)*5/9):h.temperature)+" °C · "+h.windSpeed+" "+h.windDirection,local(h.startTime),point.forecastHourly);
   }catch{out.textContent="Sin previsión disponible. Consulta el enlace oficial.";}
 };
 trackerData("flights").then(({flights})=>{
   const list=flights.slice().sort((a,b)=>a.id-b.id);
   const caught=(f,type)=>f.stages.some(s=>s.type===type&&/^Capturad/i.test(s.recovery));
   const interval=(later,earlier)=>Math.round((stamp(later.date)-stamp(earlier.date))/86400000);
   const groups=new Map();
   list.forEach((f,i)=>{
     const g=f.comparison?.version?.match(/\bV\d+\b/)?.[0]||"Sin versión explícita";
     if(!groups.has(g))groups.set(g,[]);
     groups.get(g).push(f);
     item($("history"),f.summary+" · "+f.stages.map(s=>s.name+" · "+s.recovery).join(" / "),f.name+" · "+f.date+(i?" · "+interval(f,list[i-1])+" días desde el anterior":""),f.url);
   });
   const total=(label,n)=>item($("totals"),n,label);
   total("Vuelos",list.length);
   for(const stage of ["booster","ship"])total("Capturas · "+stage,list.filter(f=>caught(f,stage)).length);
   if(list.length>1)total("Intervalo medio",(interval(list.at(-1),list[0])/(list.length-1)).toFixed(1)+" días");
   for(const [g,rows] of groups){
     const n=rows.filter(f=>caught(f,"booster")&&caught(f,"ship")).length;
     item($("generations"),n+" de "+rows.length+" · "+Math.round(n*100/rows.length)+" %",g+" · doble captura");
   }
 }).catch(()=>{$("totals").textContent="Historial no disponible.";});
 window.addEventListener("profileloaded",()=>apply(read(key,{})));
 const key="tracker.preferences",stars="starship-tracker-favorites-v1";
 const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k))??fallback;}catch{return fallback;}};
 function apply(p){
   $("facts").checked=p.facts!==false;$("home-action").value=p.action||"mission";
   $("units").value=p.units||"si";$("theme").value=p.theme||"dark";$("news").checked=p.news!==false;$("favorites").checked=!!p.favorites;
   window.trackerTheme?.();
 }
 function settings(){return {units:$("units").value,facts:$("facts").checked,action:$("home-action").value,theme:$("theme").value,news:$("news").checked,favorites:$("favorites").checked};}
 apply(read(key,{}));
 for(const id of ["units","theme","news","favorites","facts","home-action"])$(id).onchange=()=>{
   try{localStorage.setItem(key,JSON.stringify(settings()));apply(settings());$("feedback").textContent="Guardado en este dispositivo.";}
   catch{$("feedback").textContent="Almacenamiento no disponible.";}
 };
 $("export").onclick=()=>{
   const link=document.createElement("a");
   link.download="tracker-preferencias.json";
   link.href=URL.createObjectURL(new Blob([JSON.stringify({settings:settings(),stars:read(stars,[])})],{type:"application/json"}));
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
 };
 $("import").onchange=async e=>{
   try{
     const file=e.target.files[0];if(!file||file.size>300000)throw Error();
     const {settings:p,stars:incoming}=JSON.parse(await file.text());
     if(p.action!=null&&!["mission","starbase","raptor","operaciones"].includes(p.action)||p.facts!=null&&typeof p.facts!=="boolean"||p.units!=null&&!["si","road","us"].includes(p.units)||!["light","dark","auto","amoled"].includes(p.theme)||typeof p.news!=="boolean"||typeof p.favorites!=="boolean"||
       !Array.isArray(incoming)||incoming.some(v=>!["label","type","id"].every(k=>typeof v[k]==="string"&&v[k].length<=300)))throw Error();
     const merged=new Map([...incoming,...read(stars,[])].map(v=>[v.id,{label:v.label,type:v.type,id:v.id}]));
     localStorage.setItem(stars,JSON.stringify([...merged.values()]));
     apply(p);localStorage.setItem(key,JSON.stringify(settings()));apply(settings());$("feedback").textContent="Preferencias importadas.";
   }catch{$("feedback").textContent="No se pudo importar el archivo.";}
 };
})();
