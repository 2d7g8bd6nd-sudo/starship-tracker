// Report public availability separately from the isolated browser tests.
// Never log the full mission record or any coordinates.
const {api,select}=require("../countdown.js");
const {readFeed}=require("../telemetry.js");
const fs=require("node:fs");
(async()=>{
 let flight;
 try{
   const r=await fetch(api,{signal:AbortSignal.timeout(9000)});
   if(!r.ok)throw Error("HTTP "+r.status);
   const payload=await r.json(),s=select(payload);
   flight=s.flight;
   const keys=new Set(Object.values(payload).flatMap(x=>Object.keys(x||{})).filter(k=>/stream|cast|youtube|live|video|url/i.test(k)));
   console.log("CHECK SpaceX",s.phase,flight||"-","campos multimedia",JSON.stringify([...keys]));
 }catch(e){console.log("CHECK SpaceX: consulta fallida",e.message);}
 const url=fs.readFileSync("telemetry-config.js","utf8").match(/"(https:[^"]+)"/)[1];
 if(url!=="https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev/telemetry")throw Error("Verificar configuración");
 global.window={STARSHIP_TELEMETRY_GATEWAY_URL:url};
 const {reports}=await readFeed(flight);
 for(const r of reports)console.log("CHECK",r.name,r.status,r.rows.length);
})();
