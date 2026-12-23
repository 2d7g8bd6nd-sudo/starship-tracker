// Unattended recording on an external host. No writes to GitHub.
const fs=require("node:fs");
const capture=require("./record.cjs");
const url="https://2d7g8bd6nd-sudo.github.io/starship-tracker/data/countdown.json";
function select(s,now){
  const age=now-Date.parse(s.checked_at);
  if(!Number.isSafeInteger(s.flight)||s.flight<=0||!(age>=0&&age<360000))return null;
  if(["launched","elapsed"].includes(s.phase))return s.flight;
  if(s.phase==="scheduled"&&Number.isFinite(s.target)&&s.target-now<=900000&&now-s.target<86400000)return s.flight;
  return null;
}
module.exports=select;
if(require.main===module){
  let active=null,next=0,file;
  (async function poll(){
    if(Date.now()>=next){
      try{
        const res=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(8000)});
        if(!res.ok)throw Error("HTTP "+res.status);
        const snapshot=await res.json();
        const flight=select(snapshot,Date.now());
        if(flight&&flight!==active)file="flight-"+flight+"-"+Date.now()+".ndjson";
        active=flight;
      }catch(e){active=null;console.warn("Sin contador verificado",e.message);}
      next=Date.now()+30000;
    }
    if(active)await capture(active,row=>fs.appendFileSync(file,JSON.stringify(row)+"\n"));
    setTimeout(poll,active?5000:30000);
  })().catch(e=>{console.error(e);process.exitCode=1;});
}
