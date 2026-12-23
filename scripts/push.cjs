// Emisor personal. Ejecutar fuera del directorio publicado y con secretos de entorno.
const fs=require("node:fs");
async function deliver(feed,seen,send,persist){
 const age=Date.now()-Date.parse(feed.generated_at);
 if(!(age>=0&&age<=11700000)||!["ok","partial"].includes(feed.status))throw Error("Registro no vigente");
 const ids=new Set(seen||[]);
 for(const item of feed.items.slice().reverse()){
   if(!item.id||ids.has(item.id)||item.evidence_level!=="official")continue;
   if(seen)await send({title:item.title,id:item.id});
   ids.add(item.id);
   if(seen)persist([...ids]);
 }
 if(!seen)persist([...ids]);
}
module.exports=deliver;
if(require.main===module)(async()=>{
 const push=require("web-push");
 const {VAPID_CONTACT,VAPID_PUBLIC,VAPID_PRIVATE,SUBSCRIPTION_PATH,STATE_PATH}=process.env;
 push.setVapidDetails(VAPID_CONTACT,VAPID_PUBLIC,VAPID_PRIVATE);
 const sub=JSON.parse(fs.readFileSync(SUBSCRIPTION_PATH));
 const response=await fetch("https://2d7g8bd6nd-sudo.github.io/starship-tracker/data/updates.json",{signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("Registro no disponible");
 const seen=fs.existsSync(STATE_PATH)?JSON.parse(fs.readFileSync(STATE_PATH)):null;
 await deliver(await response.json(),seen,
   data=>push.sendNotification(sub,JSON.stringify(data),{TTL:1800}),
   ids=>{fs.writeFileSync(STATE_PATH+".tmp",JSON.stringify(ids),{mode:0o600});fs.renameSync(STATE_PATH+".tmp",STATE_PATH);});
})().catch(err=>{console.error("Error en el emisor",err.statusCode||err.name);process.exitCode=1;});
