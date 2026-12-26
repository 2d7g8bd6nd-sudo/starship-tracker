const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const email=/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;
export function validate(x){
 if(!x||!Number.isInteger(x.score)||x.score<0||x.score>5||typeof x.anonymous!=="boolean"||
   typeof x.comment!=="string"||x.comment.length>1000||x.website||
   typeof x.id!=="string"||!/^[-a-f0-9]{36}$/.test(x.id))return null;
 const name=x.anonymous?"":String(x.name??"").trim();
 const address=x.anonymous?"":String(x.email??"").trim();
 if(name.length>80||/[\r\n]/.test(name)||address.length>254||address&&!email.test(address)||!x.anonymous&&!name&&!address)return null;
 return {id:x.id,score:x.score,comment:x.comment.trim(),name,email:address,
   version:typeof x.version==="string"&&/^\d{1,3}\.\d{1,3}(\.\d{1,3})?$/.test(x.version)?x.version:"—",
   device:x.device==="mobile"?"Móvil":x.device==="desktop"?"Ordenador":"Sin indicar"};
}
export function ready(env){return !!(env.RESEND_API_KEY&&env.REVIEWS_FROM&&email.test(env.REVIEWS_TO||""))}
function init(sql){
 sql.exec("CREATE TABLE IF NOT EXISTS reviews(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE,at INTEGER,score INTEGER,version TEXT,payload TEXT,sent INTEGER DEFAULT 0,attempts INTEGER DEFAULT 0,retry INTEGER DEFAULT 0)");
}
export async function reviews(req,sql,env){
 init(sql);
 const url=new URL(req.url);
 if(req.method==="GET"){
   const cursor=Number(url.searchParams.get("before"))||Number.MAX_SAFE_INTEGER;
   const items=sql.exec("SELECT seq,at,payload,sent,attempts FROM reviews WHERE seq<? ORDER BY seq DESC LIMIT 25",cursor)
     .toArray().map(({payload,...rest})=>({...JSON.parse(payload),...rest}));
   const stats=sql.exec("SELECT version,COUNT(*) AS total,AVG(score) AS mean FROM reviews GROUP BY version").toArray();
   return reply({items,stats,configured:ready(env)});
 }
 const row=validate(await req.json().catch(()=>null));
 if(!row)return reply({},400);
 const now=Date.now();
 if(sql.exec("SELECT id FROM reviews WHERE id=?",row.id).toArray().length)return reply({saved:true});
 if(sql.exec("SELECT COUNT(*) AS n FROM reviews WHERE at>?",now-3600000).one().n>=60)return reply({},429);
 sql.exec("INSERT INTO reviews(id,at,score,version,payload) VALUES(?,?,?,?,?)",row.id,now,row.score,row.version,JSON.stringify(row));
 return reply({saved:true},201);
}
export async function deliver(sql,env,send=fetch){
 if(!ready(env))return;
 init(sql);
 const now=Date.now();
 const list=sql.exec("SELECT seq,payload,at,attempts FROM reviews WHERE sent=0 AND attempts<6 AND retry<=? ORDER BY seq LIMIT 3",now).toArray();
 for(const row of list){
   const item=JSON.parse(row.payload);
   sql.exec("UPDATE reviews SET attempts=attempts+1,retry=? WHERE seq=?",now+60000*2**row.attempts,row.seq);
   const text=["Valoración "+item.score+"/5","De "+(item.name||item.email||"Anónimo"),item.email,
     "Versión "+item.version+" · "+item.device,new Date(row.at).toISOString(),"",item.comment||"Sin comentario"].join("\n");
   try{
     const response=await send("https://api.resend.com/emails",{method:"POST",signal:AbortSignal.timeout(8000),
       headers:{"Content-Type":"application/json",Authorization:"Bearer "+env.RESEND_API_KEY,"Idempotency-Key":"review-"+item.id},
       body:JSON.stringify({from:env.REVIEWS_FROM,to:[env.REVIEWS_TO],subject:"Starship Tracker · "+item.score+"/5",text,
         ...(item.email?{reply_to:item.email}:{})})});
     if(response.ok&&(await response.json()).id)sql.exec("UPDATE reviews SET sent=1 WHERE seq=?",row.seq);
   }catch{/* La tarea programada vuelve a intentarlo sin registrar datos personales. */}
 }
}
