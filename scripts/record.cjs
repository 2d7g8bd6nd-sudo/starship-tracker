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
      lat:v.lat,lon:v.lon,alt_m:v.alt,speed_m_s:speed,source:v.source,lox_pct:v.lox_pct,ch4_pct:v.ch4_pct,engines:v.engines});
    previous.set(key,v);
  }
  return result.rows.length;
}
// Keep every part within the browser importer limits, including engine arrays.
function writer(flight,append=fs.appendFileSync){
  const prefix="flight-"+flight+"-"+Date.now();
  let part=0,count=0,bytes=0;
  return row=>{
    if(row.flight!==flight)throw Error("La muestra pertenece a otro vuelo");
    const line=JSON.stringify(row)+"\n",length=Buffer.byteLength(line);
    if(length>24000000)throw Error("Muestra demasiado grande");
    if(count>=50000||bytes+length>24000000){part++;count=bytes=0;}
    const name=prefix+"-"+String(part+1).padStart(3,"0")+".ndjson";
    if(!count&&append===fs.appendFileSync)console.log(name);
    append(name,line,{flag:count?"a":"wx"});
    count++;bytes+=length;
  };
}
module.exports=capture;
module.exports.writer=writer;
if(require.main===module){
  const flight=Number(process.argv[2]),hours=Number(process.argv[3]||24);
  if(!Number.isSafeInteger(flight)||flight<1||!(hours>0&&hours<=72))throw Error("Uso: node scripts/record.cjs VUELO HORAS");
  const until=Date.now()+hours*3600000,save=writer(flight);
  (async function poll(){
    const count=await capture(flight,save);
    if(!count)console.warn(new Date().toISOString(),"Sin muestras identificadas");
    if(Date.now()<until)setTimeout(poll,count?5000:15000);
  })().catch(e=>{console.error(e);process.exitCode=1;});
}
