// Unattended recording on an external host. No writes to GitHub.
const capture=require("./record.cjs");
const url="https://2d7g8bd6nd-sudo.github.io/starship-tracker/data/countdown.json";
const select=require("../worker/window.cjs");
module.exports=select;
if(require.main===module){
  let active=null,next=0,save,previous;
  (async function poll(){
    if(Date.now()>=next){
      try{
        const {snapshot,read}=await import("../worker/clock.mjs");
        const backup=await read(url).catch(()=>null);
        const current=await snapshot(previous,backup);
        if(current)previous=current;
        const flight=current&&select(current,Date.now());
        if(flight&&flight!==active)save=capture.writer(flight);
        active=flight;
      }catch(e){active=null;console.warn("Sin contador verificado",e.message);}
      next=Date.now()+30000;
    }
    if(active)try{await capture(active,save);}catch(e){console.error("Error de registro",e.message);}
    setTimeout(poll,active?5000:30000);
  })().catch(e=>{console.error(e);process.exitCode=1;});
}
