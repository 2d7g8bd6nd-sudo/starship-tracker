// Un aviso por actualización publicada. Solo se usa con una suscripción privada.
const fs=require("node:fs");
function changes(before,after,now=Date.now(),categories=["launch","air","news"]){
 const result=[];
 const fresh=(stamp,ttl)=>{const age=now-Date.parse(stamp);return age>=0&&age<ttl;};
 const prior=before.countdown,next=after.countdown;
 if(categories.includes("launch")&&next.flight&&next.checked_at!==prior.checked_at&&fresh(next.checked_at,360000)){
   const flight="Flight "+next.flight;
   const status={cancelled:"Intento cancelado",postponed:"Lanzamiento aplazado",hold:"Cuenta atrás en pausa",launched:"Despegue confirmado",completed:"Misión completada"};
   const different=prior.flight!==next.flight||prior.phase!==next.phase;
   if(different&&status[next.phase])result.push(flight+" · "+status[next.phase]);
   if(next.phase==="scheduled" && Number.isFinite(next.target)&&next.target>now&&(different||next.target!==prior.target)){
     result.push(flight+" · T-0 "+new Date(next.target).toLocaleString("es-ES",{timeZone:"Europe/Madrid"})+" Madrid");
   }
   if(next.phase==="scheduled"&&next.loading&&next.loading!==prior.loading&&next.target>now)result.push(flight+" · "+next.loading);
 }
 if(categories.includes("air")&&after.airspace.checked_at!==before.airspace.checked_at&&fresh(after.airspace.checked_at,1800000)){
   const known=new Set(before.airspace.restrictions.map(r=>r.notam_id));
   const added=after.airspace.restrictions.filter(r=>!known.has(r.notam_id));
   if(added.length)result.push("TFR regional · "+added.map(r=>r.notam_id).join(", ")+" · Sin atribución a una misión");
 }
 const a=before.airspace.access,b=after.airspace.access;
 if(categories.includes("access")&&a&&b&&!b.error&&fresh(b.checked_at,1800000)&&
    ["beach","road","orders"].some(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])))
   result.push("Starbase · Cambio en accesos u órdenes municipales. Consulta el aviso vigente.");
 if(categories.includes("news")&&after.updates.generated_at!==before.updates.generated_at&&fresh(after.updates.generated_at,11700000)&&["ok","partial"].includes(after.updates.status)){
   const existing=new Set(before.updates.items.map(x=>x.id));
   const news=after.updates.items.filter(x=>x.evidence_level==="official"&&!existing.has(x.id));
   if(news.length)result.push(news.length===1?news[0].title:news.length+" novedades oficiales");
 }
 return result;
}
module.exports=changes;
if(require.main===module)(async()=>{
 const read=path=>Object.fromEntries(["countdown","airspace","updates"].map(k=>[k,JSON.parse(fs.readFileSync(path+"/"+k+".json"))]));
 const sub=JSON.parse(process.env.PUSH_SUBSCRIPTION);
 const messages=changes(read(process.argv[2]),read("data"),Date.now(),sub.categories);
 delete sub.categories;
 if(!messages.length)return;
 const webpush=require("web-push");
 const {VAPID_CONTACT,VAPID_PUBLIC,VAPID_PRIVATE}=process.env;

 webpush.setVapidDetails(VAPID_CONTACT,VAPID_PUBLIC,VAPID_PRIVATE);
 await webpush.sendNotification(sub,JSON.stringify({target:messages.some(x=>x.startsWith("Starbase ·"))?"starbase":"alerts",title:messages.join(" · ").slice(0,180),id:"tracker-"+process.env.GITHUB_RUN_ID}),{TTL:900});
})().catch(err=>{console.error("Envío push fallido",err.statusCode||err.name);process.exitCode=1;});
