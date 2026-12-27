const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const timers=[],nodes=new Map(),events=new EventTarget();
let now=Date.UTC(2026,11,23), feed={}, sources={}, local={};
function element(key){
  if(!nodes.has(key))nodes.set(key,{textContent:"",dataset:{},style:{},classList:{toggle(){}},setAttribute(){},appendChild(){}});
  return nodes.get(key);
}
class Clock extends Date {static now(){return now;}}
const ctx=vm.createContext({
  console,URL,Intl,Date:Clock,AbortSignal,AbortController,CustomEvent,Event,setTimeout,clearTimeout,
  setInterval:(fn,delay)=>timers.push({fn,delay}),
  document:{querySelector:element,getElementById:k=>element("#"+k),querySelectorAll:()=>[],
    createElement:element,head:element("head"),body:element("body"),addEventListener(){}},
  window:events,sessionStorage:{getItem(){},setItem(){}},
  fetch: async url=>{
    const data=url.includes("future_missions")?feed:sources[new URL(url).hostname];
    if(!data)throw Error("Offline");
    return {ok:true,json:async()=>data};
  }
});
events.setInterval=ctx.setInterval;
events.trackerData=async()=>local;
for(const file of ["countdown","mission-ops","telemetry-config","telemetry"])
  vm.runInContext(fs.readFileSync(file+".js","utf8"),ctx,{filename:file+".js"});
const check=(sel,re)=>assert.match(element(sel).textContent,re,sel+" "+element(sel).textContent);
async function step(ms=5000){
  now+=ms;
  for(const t of timers)if(ms>=t.delay)await t.fn();
  await new Promise(resolve=>setImmediate(resolve));
}
const sample=(veh,flight=17,offset=0)=>({veh,name:"Starship Flight "+flight,gps:(now-Date.UTC(1980,0,6))/1000+18+offset,lat:26,lon:-97,alt:12300,spd:300});
(async()=>{
  await step(0);
  check("#mission-state",/Flight 17/);
  check("#ship-telemetry-recovery",/Sin confirmar/);
  local={phase:"scheduled",flight:17,id:"abc",target:now+300000,checked_at:new Date(now).toISOString()};
  await step(65000); // Load the older backup before the direct feed changes.
  const x={Name:"Starship Flight 17",TZeroLaunchDate:{Seconds:now/1000+300}};
  feed={abc:x};
  await step();
  check("#mission-target-date",/00:00:04:55/);
  check("#propellant-sequence",/Carga sin confirmar/);
  check("#count-minutes",/04/);
  x.TZeroLaunchDate=now/1000+900;
  await step();check("#mission-target-date",/00:00:14:55/);
  feed=null;await step();check("#mission-target-date",/00:00:14:50/);
  feed={abc:x};
  x.TZeroPaused=true;
  await step();const frozen=element("#mission-target-date").textContent;
  feed=null;await step();assert.equal(element("#mission-target-date").textContent,frozen);
  feed={abc:x};
  check("#propellant-sequence",/pausa/);
  x.TZeroPaused=false;x.Status="propellant_loading_in_progress";
  await step();check("#propellant-sequence",/Carga en curso/);
  x.Status="propellant loading completed";
  await step();check("#propellant-sequence",/Carga completada/);
  x.Status="propellant loading planned";
  await step();check("#propellant-sequence",/Carga sin confirmar/);
  x.Status="scrubbed";
  await step();check("#mission-state",/cancelado/);
  feed=null;await step();check("#mission-state",/cancelado/);
  feed={abc:x};
  x.Status="scheduled";x.TZeroLaunchDate=now/1000+2;
  await step();check("#mission-state",/sin confirmar/);
  const unidentified={...sample("ship42"),name:undefined};
  for(const payload of [
    {simulated:true,samples:[sample("ship46")]},
    {mode:"replay",samples:[sample("ship46")]},
    {samples:[{...sample("ship46"),predicted:true}]},
    {data:{name:"Starship Flight 15",data:{samples:[unidentified]}}},
    {mission:{flight_number:15},result:{samples:[unidentified]}},
    {flightNumber:15,payload:{samples:[sample("ship46")]}},
    {veh:"ship46",flight_number:17,position:sample("ship42",15)},
    {name:"Flight 17",samples:[sample("ship42",15)]}
  ]){
    sources["content.spacex.com"]=payload;
    await step(10000);check("#ship-altitude",/—/);
  }
  sources["content.spacex.com"]={samples:[sample("booster25"),sample("ship42",15),sample("ship46",17,600)]};
  sources["stardash.live"]={samples:[sample("ship46",17,-180)]};
  await step(10000);check("#telemetry-connection",/PARCIAL/);
  check("#booster-telemetry-state",/BOOSTER 25/);check("#ship-altitude",/—/);
  sources["stardash.live"]={data:{name:"Starship Flight 17",result:{samples:[{...sample("ship46"),name:undefined}]}}};
  await step(10000);check("#telemetry-connection",/AMBAS/);check("#gps-check",/Señal reciente de ambas etapas/);
  check("#ship-telemetry-state",/SHIP 46/);
  check(".mission-status-panel .no-events span",/Muestras GPS recientes/);
  sources["content.spacex.com"]={samples:[sample("ship48",17,-5)]};
  sources["stardash.live"]={samples:[sample("ship46")]};
  await step(10000);check("#ship-telemetry-state",/SHIP 48/);
  sources={};feed={};
  await step(125000);check("#mission-state",/PERDIDA/);
  check("#ship-altitude",/—/);check("#booster-telemetry-altitude",/—/);
  sources["stardash.live"]={data:{name:"Starship Flight 17",result:{samples:[{...sample("ship46"),name:undefined}]}}};
  await step(10000);check("#telemetry-connection",/PARCIAL/);
  feed={abc:{...x,Status:"completed"}};
  await step();check("#mission-state",/Flight 18/);check("#ship-altitude",/—/);
  feed=null;local={flight:18,phase:"scheduled",target:now+500000,checked_at:new Date(now).toISOString()};
  await step(65000);check("#countdown-status-text",/respaldo/);
  await step(370000);check("#countdown-status-text",/no disponible/);check("#count-days",/--/);
  console.log("Mission clock and GPS integration checks passed");
})().catch(err=>{console.error(err);process.exitCode=1;});
