// Run on a persistent host. Only explicitly identified flights are accepted here.
const fs=require("node:fs");
const {readFeed,gpsDate,derivedSpeed}=require("../telemetry.js");
const previous=new Map();
async function capture(flight,save){
  const result=await readFeed(flight);
  for(const v of result.rows){
    const key=flight+":"+v.kind, old=previous.get(key);
    if(v.flight!==flight || old?.gps>=v.gps)continue;
    const speed=v.rawSpeed>=0 && v.rawSpeed!=null?v.rawSpeed:derivedSpeed(old?.key===v.key?old:null,v);
    save({flight,stage:v.kind,gps:v.gps,utc:gpsDate(v.gps).toISOString(),vehicle:v.name,
      lat:v.lat,lon:v.lon,alt_m:v.alt,speed_m_s:speed,source:v.source,engines:v.engines});
    previous.set(key,v);
  }
  return result.rows.length;
}
module.exports=capture;
if(require.main===module){
  const flight=Number(process.argv[2]),hours=Number(process.argv[3]||24);
  if(!Number.isSafeInteger(flight)||flight<1||!(hours>0&&hours<=72))throw Error("Uso: node scripts/record.cjs VUELO HORAS");
  const until=Date.now()+hours*3600000,file="flight-"+flight+"-"+Date.now()+".ndjson";
  console.log(file);
  (async function poll(){
    const count=await capture(flight,row=>fs.appendFileSync(file,JSON.stringify(row)+"\n"));
    if(!count)console.warn(new Date().toISOString(),"Sin muestras identificadas");
    if(Date.now()<until)setTimeout(poll,count?5000:15000);
  })().catch(e=>{console.error(e);process.exitCode=1;});
}
