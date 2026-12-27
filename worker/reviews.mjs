const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const email=/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;
const topics=["General","Diseño","Errores","Telemetría","Sugerencias"];
const states=["Pendiente","Leída","Resuelta"];
export function validate(x){
 if(!x||!Number.isInteger(x.score)||x.score<0||x.score>5||typeof x.anonymous!=="boolean"||
   typeof x.comment!=="string"||x.comment.length>1000||x.website||
   typeof x.id!=="string"||!/^[-a-f0-9]{36}$/.test(x.id))return null;
 const name=x.anonymous?"":String(x.name??"").trim();
 const address=x.anonymous?"":String(x.email??"").trim();
 if(name.length>80||/[\r\n]/.test(name)||address.length>254||address&&!email.test(address)||!x.anonymous&&!name&&!address)return null;
 if(x.topic!==undefined&&!topics.includes(x.topic))return null;
 return {topic:x.topic??"General",id:x.id,score:x.score,comment:x.comment.trim(),name,email:address,
   version:typeof x.version==="string"&&/^\d{1,3}\.\d{1,3}(\.\d{1,3})?$/.test(x.version)?x.version:"—",
   device:x.device==="mobile"?"Móvil":x.device==="desktop"?"Ordenador":"Sin indicar"};
}
export function ready(env){return !!(env.RESEND_API_KEY&&env.REVIEWS_FROM&&email.test(env.REVIEWS_TO||""))}
function init(sql){
 sql.exec("CREATE TABLE IF NOT EXISTS review_state(seq INTEGER PRIMARY KEY,state TEXT NOT NULL)");
 sql.exec("CREATE TABLE IF NOT EXISTS reviews(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE,at INTEGER,score INTEGER,version TEXT,payload TEXT,sent INTEGER DEFAULT 0,attempts INTEGER DEFAULT 0,retry INTEGER DEFAULT 0)");
}
export async function reviews(req,sql,env,background,send=fetch){
 init(sql);
 const url=new URL(req.url);
 if(req.method==="GET"){
   const cursor=Number(url.searchParams.get("before"))||Number.MAX_SAFE_INTEGER;
   const state=url.searchParams.get("state")||"";
   if(state&&!states.includes(state))return reply({},400);
   const items=sql.exec(`SELECT r.seq,r.at,r.payload,r.sent,r.attempts,COALESCE(s.state,'Pendiente') AS state
     FROM reviews r LEFT JOIN review_state s ON s.seq=r.seq WHERE r.seq<?
     AND (?='' OR COALESCE(s.state,'Pendiente')=?) ORDER BY r.seq DESC LIMIT 25`,cursor,state,state)
     .toArray().map(({payload,...rest})=>({topic:"General",...JSON.parse(payload),...rest}));
   const stats=sql.exec("SELECT version,COUNT(*) AS total,AVG(score) AS mean FROM reviews GROUP BY version").toArray();
   const distribution=sql.exec("SELECT score,COUNT(*) AS total FROM reviews GROUP BY score").toArray();
   const counts=sql.exec("SELECT COALESCE(s.state,'Pendiente') AS label,COUNT(*) AS total FROM reviews r LEFT JOIN review_state s ON s.seq=r.seq GROUP BY label").toArray();
   return reply({items,stats,distribution,counts,configured:ready(env)});
 }
 if(req.method==="PUT"){
   const x=await req.json().catch(()=>null);
   if(!Number.isSafeInteger(x?.seq)||x.seq<=0||!states.includes(x.state))return reply({},400);
   if(!sql.exec("SELECT seq FROM reviews WHERE seq=?",x.seq).toArray().length)return reply({},404);
   sql.exec("INSERT INTO review_state(seq,state) VALUES(?,?) ON CONFLICT(seq) DO UPDATE SET state=excluded.state",x.seq,x.state);
   return reply({state:x.state});
 }
 if(req.method!=="POST")return reply({},405);
 const row=validate(await req.json().catch(()=>null));
 if(!row)return reply({},400);
 const now=Date.now();
 if(sql.exec("SELECT id FROM reviews WHERE id=?",row.id).toArray().length)return reply({saved:true});
 if(sql.exec("SELECT COUNT(*) AS n FROM reviews WHERE at>?",now-3600000).one().n>=60)return reply({},429);
 sql.exec("INSERT INTO reviews(id,at,score,version,payload) VALUES(?,?,?,?,?)",row.id,now,row.score,row.version,JSON.stringify(row));
 // The scheduled job remains responsible for retries, even if this task is interrupted.
 if(background&&ready(env))background(deliver(sql,env,send,row.id).catch(()=>{}));
 return reply({saved:true},201);
}
// PNG 112 × 72 del símbolo de la portada, integrado para evitar imágenes externas.
const logo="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";
const escapeHtml=value=>String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const madrid=new Intl.DateTimeFormat("es-ES",{timeZone:"Europe/Madrid",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
export function reviewMessage(row,item){
 const number="#"+String(row.seq).padStart(3,"0");
 const subject="⭐ Starship Tracker · "+item.score+"/5 · Valoración "+number;
 const stars="★".repeat(item.score)+"☆".repeat(5-item.score);
 const date=madrid.format(row.at)+" · Hora peninsular";
 const author=[item.name,item.email].filter(Boolean).join(" · ")||"Anónimo";
 const comment=item.comment||"Sin comentario";
 const details=(item.topic?item.topic+" · ":"")+"Versión "+item.version+" · "+item.device;
 const text=[subject,stars,date,author,"",comment,"",details].join("\n");
 const html=`<!doctype html><html lang="es"><body style="margin:0;background:#060d15;padding:20px 10px">
 <div style="max-width:520px;margin:auto;background:#101d2b;color:#eff6fc;border:1px solid #284152;border-radius:18px;font:16px/1.5 Arial,sans-serif">
 <div style="padding:22px;border-bottom:1px solid #284152;font-weight:bold;font-style:italic"><img src="cid:tracker-logo" width="42" height="27" alt="" style="vertical-align:middle;margin-right:10px">STARSHIP TRACKER</div>
 <div style="padding:22px;overflow-wrap:anywhere;word-break:break-word">
 <div style="color:#79efd6;font-weight:bold">VALORACIÓN ${number}</div>
 <div style="font-size:25px;margin:6px 0"><span style="color:#ffce66">${stars}</span> &nbsp;<b>${item.score}/5</b></div>
 <div style="color:#b4cad8;font-size:14px">${date}</div>
 <p><b>${escapeHtml(author)}</b></p>
 <div style="border-left:3px solid #79efd6;padding:6px 14px">${escapeHtml(comment).replace(/\r\n?|\n/g,"<br>")}</div>
 <div style="margin-top:24px;color:#b4cad8;font-size:14px">${escapeHtml(details)}</div>
 </div></div></body></html>`;
 return {subject,text,html,attachments:[{filename:"starship-tracker.png",content:logo,content_id:"tracker-logo",content_type:"image/png"}]};
}
export async function deliver(sql,env,send=fetch,onlyId=null){
 if(!ready(env))return;
 init(sql);
 const now=Date.now();
 const list=sql.exec("SELECT seq,payload,at,attempts FROM reviews WHERE sent=0 AND attempts<6 AND retry<=? AND (? IS NULL OR id=?) ORDER BY seq LIMIT 3",now,onlyId,onlyId).toArray();
 for(const row of list){
   const item=JSON.parse(row.payload);
   // Another task can claim a later row while this batch awaits the provider.
   if(!sql.exec("UPDATE reviews SET attempts=attempts+1,retry=? WHERE seq=? AND sent=0 AND attempts=? AND retry<=? RETURNING seq",Date.now()+60000*2**row.attempts,row.seq,row.attempts,now).toArray().length)continue;
   try{
     const response=await send("https://api.resend.com/emails",{method:"POST",signal:AbortSignal.timeout(8000),
       headers:{"Content-Type":"application/json",Authorization:"Bearer "+env.RESEND_API_KEY,"Idempotency-Key":"review-"+item.id},
       body:JSON.stringify({from:env.REVIEWS_FROM,to:[env.REVIEWS_TO],...reviewMessage(row,item),
         ...(item.email?{reply_to:item.email}:{})})});
     if(response.ok&&(await response.json()).id)sql.exec("UPDATE reviews SET sent=1 WHERE seq=?",row.seq);
   }catch{/* La tarea programada vuelve a intentarlo sin registrar datos personales. */}
 }
}
