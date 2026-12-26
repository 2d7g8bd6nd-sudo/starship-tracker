import {buildPushHTTPRequest} from "@pushforge/builder";
import changes from "./events.cjs";
import {site,read} from "./clock.mjs";

const validCategories=["launch","air","access","news"];
const hosts=new Set(["web.push.apple.com","fcm.googleapis.com","updates.push.services.mozilla.com"]);
const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
const response=(message,status=200)=>Response.json(message,{status});
function parse(input){
  try{
    const u=new URL(input.endpoint);
    if(u.protocol!=="https:"||!hosts.has(u.hostname)||u.username||u.password||u.port||u.hash||
       u.pathname.length<3||u.href.length>3000||!Array.isArray(input.categories)||
       !input.categories.length||input.categories.length>4||!input.categories.every(x=>validCategories.includes(x)))return null;
    const {auth,p256dh}=input.keys;
    if(!/^[A-Za-z0-9_-]{22}$/.test(auth)||!/^B[A-Za-z0-9_-]{86}$/.test(p256dh))return null;
    const units=input.units??[];
    if(!Array.isArray(units)||units.length>40||units.some(x=>typeof x!=="string"||!/^[BS]\d{1,4}$/.test(x)))return null;
    return {units:[...new Set(units)],subscription:{endpoint:u.href,keys:{auth,p256dh}},categories:[...new Set(input.categories)]};
  }catch{return null;}
}
async function keypair(db){
  const saved=await db.get("vapid");
  if(saved)return saved;
  const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
  const keys={privateJWK:await crypto.subtle.exportKey("jwk",pair.privateKey),
    publicKey:encode(await crypto.subtle.exportKey("raw",pair.publicKey))};
  return db.transaction(async tx=>{
    const existing=await tx.get("vapid");
    if(existing)return existing;
    await tx.put("vapid",keys);
    return keys;
  });
}
async function deliver(db,device,payload){
  let code=0;
  try{
    const {privateJWK}=await keypair(db);
    const {endpoint,headers,body}=await buildPushHTTPRequest({privateJWK,subscription:device.subscription,
      message:{payload,adminContact:site,options:{ttl:900,urgency:"high"}}});
    const res=await fetch(endpoint,{method:"POST",body,headers,redirect:"manual",signal:AbortSignal.timeout(8000)});
    code=res.status;
  }catch{/* Never log the private endpoint or the encrypted payload. */}
  await db.transaction(async tx=>{
    if((await tx.get("device"))?.id!==device.id)return;
    if([404,410].includes(code))await tx.delete("device");
    await tx.put("delivery",{code,at:new Date().toISOString()});
  });
  return code>=200&&code<300;
}
export async function manage(db,req,path){
  const device=await db.get("device");
  if(path==="/push/check"){
    const input=await req.json().catch(()=>null);
    return response({active:!!device&&device.subscription.endpoint===input?.endpoint});
  }
  if(path==="/push/test"){
    if(!device)return response({},409);
    const now=Date.now();
    const allowed=await db.transaction(async tx=>{
      if(now-(await tx.get("lastTest")||0)<30000)return false;
      await tx.put("lastTest",now);return true;
    });
    if(!allowed)return response({},429);
    const ok=await deliver(db,device,{id:"tracker-test",title:"Prueba remota de Starship Tracker",target:"alerts"});
    return response({accepted:ok},ok?200:502);
  }
  if(req.method==="DELETE"){
    await db.delete(["device","delivery","pending"]);return response({active:false});
  }
  const {publicKey}=await keypair(db);
  if(req.method==="GET")return response({applicationServerKey:publicKey,active:!!device,
    units:device?.units,categories:device?.categories,delivery:await db.get("delivery")});
  const data=await req.json().catch(()=>null);
  const input=parse(data);
  if(!input||data.applicationServerKey!==publicKey)return response({},422);
  if(device&&device.subscription.endpoint!==input.subscription.endpoint&&!data.replace)return response({},409);
  try{
    const bytes=Uint8Array.from(atob(input.subscription.keys.p256dh.replaceAll("-","+").replaceAll("_","/")+"="),c=>c.charCodeAt(0));
    await crypto.subtle.importKey("raw",bytes,{name:"ECDH",namedCurve:"P-256"},false,[]);
  }catch{return response({},422);}
  await db.put("device",{...input,id:crypto.randomUUID()});
  await db.delete(["delivery","pending"]);
  return response({active:true});
}
export async function notify(db,countdown){
  const device=await db.get("device");
  if(!device)return;
  const previous=await db.get("baseline")||{};
  const next={...previous};
  const now=Date.now();
  const lines=[];
  if(countdown&&now-Date.parse(countdown.checked_at)<360000&&countdown.phase!=="unverified"){
    next.countdown=countdown;
    if(previous.countdown)lines.push(...changes(previous,next,now,device.categories.filter(k=>k==="launch")));
  }
  if(now-(previous.polled||0)>=240000){
    next.polled=now;
    await Promise.all(["airspace","updates"].map(async name=>{
      const cats=device.categories.filter(k=>name==="updates"?k==="news":["air","access"].includes(k));
      if(!cats.length)return;
      try{
        const data=await read(site+"data/"+name+".json");
        if(!Array.isArray(name==="updates"?data.items:data.restrictions))return;
        let filtered=data;
        if(name==="updates"&&device.units?.length){
          const watch=new Set(device.units);
          filtered={...data,items:data.items.filter(x=>Array.from((x.title+" "+x.summary).matchAll(/\b(ship|booster|s|b)[ -]?(\d{1,4})\b/gi),
            m=>m[1][0].toUpperCase()+m[2]).some(id=>watch.has(id)))};
        }
        if(name==="airspace"&&previous.airspace?.access){
          const last=previous.airspace.access;
          if(!data.access||data.access.error||!(Date.parse(data.access.checked_at)>Date.parse(last.checked_at)))
            filtered={...data,access:last};
        }
        if(previous[name])lines.push(...changes(previous,{...previous,[name]:filtered},Date.now(),cats));
        next[name]=name==="updates"?{generated_at:data.generated_at,items:data.items.map(({id})=>({id}))}:filtered;
      }catch{/* Keep the last good source independently. */}
    }));
  }
  // Store only changes; retry temporary delivery failures for at most 15 minutes.
  if((await db.get("device"))?.id!==device.id)return;
  const archived=lines[0]?.startsWith("Flight ")&&countdown?.phase==="completed"?countdown.flight:null;
  const access=lines.some(x=>x.startsWith("Starbase ·"))?changes.accessDetail(previous.airspace.access,next.airspace.access):null;
  const pending=lines.length?{archived,access,id:crypto.randomUUID(),at:now,title:lines.join(" · ").slice(0,180),
    target:lines[0].startsWith("Flight ")?"mission":lines[0].startsWith("Starbase ·")?"starbase":lines[0].startsWith("TFR ")?"air":"alerts",device:device.id}:await db.get("pending");
  if(lines.length)await db.put({pending,baseline:next});
  else if(JSON.stringify(previous)!==JSON.stringify(next))await db.put("baseline",next);
  if(!pending)return;
  if(pending.device!==device.id||now-pending.at>900000||
    await deliver(db,device,{id:pending.id,title:pending.title,target:pending.target,archived:pending.archived,access:pending.access}))await db.delete("pending");
}
