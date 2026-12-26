// Compare municipal meaning, preserving dates, times and order identifiers.
const clean=s=>String(s??"").normalize("NFC").trim().replace(/\s+/g," ");
const norm=s=>clean(s).toLowerCase().replace(/\.$/,"");
function label(s){
 const k=norm(s);
 if(/^no road delays?$/.test(k))return "Sin demoras";
 if(k==="road closed"||k==="road is closed")return "Carretera cerrada";
 if(k==="boca chica beach is open")return "Playa abierta";
 if(k==="boca chica beach is closed")return "Playa cerrada";
 return clean(s)||"Sin registro";
}
function notices(a){
 return new Map((Array.isArray(a.orders)?a.orders:[]).map(x=>[norm(x),clean(x)])
   .filter(([k])=>k&&!/^no public notices?( at this time)?$/.test(k)));
}
function accessDetail(a,b){
 if(!a||!b||b.error||!Number.isFinite(Date.parse(b.checked_at))||!clean(a.road)||!clean(b.road)||Date.parse(a.checked_at)>=Date.parse(b.checked_at))return null;
 const rows=[];
 for(const [key,name] of [["road","Carretera"],["beach","Playa"]]){
   if(!clean(a[key])||!clean(b[key]))continue;
   const from=label(a[key]),to=label(b[key]);
   if(norm(from)!==norm(to))rows.push([name,from,to]);
 }
 if(Array.isArray(a.orders)&&Array.isArray(b.orders)){
   const old=notices(a),next=notices(b);
   const removed=[...old].filter(([k])=>!next.has(k)).map(x=>x[1]);
   const added=[...next].filter(([k])=>!old.has(k)).map(x=>x[1]);
   if(added.length||removed.length){
     const kind=added.some(x=>/\b(revok\w*|revocation\w*|cancel\w*|rescind\w*)\b/i.test(x))?"Revocación publicada":
       added.some(x=>/\b(supersed\w*|replac\w*)\b/i.test(x))?"Sustitución publicada":
       added.length?(removed.length?"Órdenes modificadas":"Nuevo aviso municipal"):"Aviso retirado del listado";
     rows.push([kind,removed.join(" · ")||"Sin retiradas",added.join(" · ")||"Sin nuevas publicaciones"]);
   }
 }
 if(!rows.length)return null;
 // Keep the encrypted push small. Send only changed fields.
 const size=()=>new TextEncoder().encode(JSON.stringify(rows)).length;
 let limit=650;
 while(size()>2100&&limit>24){
   limit=Math.floor(limit*.75);
   for(const row of rows)for(const i of [1,2])if(row[i].length>limit)row[i]=row[i].slice(0,limit)+"…";
 }
 return {at:Date.parse(b.checked_at),rows};
}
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
 const a=before.airspace?.access,b=after.airspace?.access;
 const detail=categories.includes("access")&&fresh(b?.checked_at,1800000)&&accessDetail(a,b);
 if(detail)result.push("Starbase · "+detail.rows.map(([name,from,to])=>to.startsWith(name+" ")?to:name+" · "+(to==="Sin nuevas publicaciones"?from:to)).join(" · ").slice(0,150));
 if(categories.includes("news")&&after.updates.generated_at!==before.updates.generated_at&&fresh(after.updates.generated_at,11700000)&&["ok","partial"].includes(after.updates.status)){
   const existing=new Set(before.updates.items.map(x=>x.id));
   const news=after.updates.items.filter(x=>x.evidence_level==="official"&&!existing.has(x.id));
   if(news.length)result.push(news.length===1?news[0].title:news.length+" novedades oficiales");
 }
 return result;
}
module.exports=changes;
module.exports.accessDetail=accessDetail;
