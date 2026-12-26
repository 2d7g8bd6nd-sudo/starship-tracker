// Un aviso por actualización publicada. Solo se usa con una suscripción privada.
const fs=require("node:fs");
const changes=require("../worker/events.cjs");
module.exports=changes;
if(require.main===module)(async()=>{
 const read=path=>Object.fromEntries(["countdown","airspace","updates"].map(k=>[k,JSON.parse(fs.readFileSync(path+"/"+k+".json"))]));
 const sub=JSON.parse(process.env.PUSH_SUBSCRIPTION);
 const before=read(process.argv[2]),after=read("data");
 const messages=changes(before,after,Date.now(),sub.categories);
 delete sub.categories;
 if(!messages.length)return;
 const webpush=require("web-push");
 const {VAPID_CONTACT,VAPID_PUBLIC,VAPID_PRIVATE}=process.env;

 webpush.setVapidDetails(VAPID_CONTACT,VAPID_PUBLIC,VAPID_PRIVATE);
 await webpush.sendNotification(sub,JSON.stringify({access:messages.some(x=>x.startsWith("Starbase ·"))?changes.accessDetail(before.airspace.access,after.airspace.access):null,target:messages.some(x=>x.startsWith("Starbase ·"))?"starbase":"alerts",title:messages.join(" · ").slice(0,180),id:"tracker-"+process.env.GITHUB_RUN_ID}),{TTL:900});
})().catch(err=>{console.error("Envío push fallido",err.statusCode||err.name);process.exitCode=1;});
