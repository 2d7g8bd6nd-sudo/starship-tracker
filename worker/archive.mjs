import select from "./window.cjs";
import valid from "./profile.cjs";
import telemetry from "../telemetry.js";
const clock="https://2d7g8bd6nd-sudo.github.io/starship-tracker/data/countdown.json";
const headers={"Cache-Control":"no-store"};
const reply=(body,status=200)=>Response.json(body,{status,headers});

export async function route(req,env){
  const path=new URL(req.url).pathname,owner=path!=="/status";
  const origin=env.ALLOWED_ORIGIN;
  if(!origin||origin==="*"||req.headers.get("Origin")!==origin)return reply({},403);
  const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, PUT, OPTIONS",
    "Access-Control-Allow-Headers":"Authorization, Content-Type","Vary":"Origin",...headers};
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  const fail=status=>Response.json({},{status,headers:cors});
  if(req.method!=="GET"&&!(path==="/profile"&&req.method==="PUT"))return fail(405);
  if(owner){
    if(!env.TRACKER_TOKEN||env.TRACKER_TOKEN.length<32)return fail(503);
    const enc=new TextEncoder(),key=enc.encode("Bearer "+env.TRACKER_TOKEN),auth=enc.encode(req.headers.get("Authorization")||"");
    if(key.length!==auth.length||!crypto.subtle.timingSafeEqual(key,auth))return fail(401);
    if(req.method==="PUT"&&Number(req.headers.get("content-length"))>300000)return fail(413);
  }
  let body;
  if(req.method==="PUT"){
    if(!req.body)return fail(400);
    const chunks=[];
    let size=0;
    for await(const part of req.body){
      size+=part.byteLength;
      if(size>300000)return fail(413);
      chunks.push(part);
    }
    body=new Blob(chunks);
  }
  const res=await env.ARCHIVE.getByName("tracker").fetch(new Request(req.url,{method:req.method,body}));
  return new Response(res.body,{status:res.status,headers:{...Object.fromEntries(res.headers),...cors}});
}

export class Archive {
  constructor(ctx,env){
    this.db=ctx.storage;
    this.sql=ctx.storage.sql;
    this.env=env;
    this.sql.exec("CREATE TABLE IF NOT EXISTS samples(flight INTEGER,stage TEXT,gps REAL,body TEXT,PRIMARY KEY(flight,stage,gps))");
  }
  async fetch(req){
    const url=new URL(req.url);
    if(url.pathname==="/tick"){
      if(!this.running&&(await this.db.getAlarm())===null)await this.run();
      return reply({});
    }
    if(url.pathname==="/status"){
      return reply({profile:!!(this.env.TRACKER_TOKEN?.length>=32),recorder:await this.db.get("status")||null});
    }
    if(url.pathname==="/archive"){
      const flight=Number(url.searchParams.get("flight")),start=Number(url.searchParams.get("offset")||0);
      if(!Number.isSafeInteger(flight)||flight<1||!Number.isSafeInteger(start)||start<0)return reply({},400);
      const rows=this.sql.exec("SELECT body FROM samples WHERE flight=? ORDER BY gps,stage LIMIT 500 OFFSET ?",flight,start).toArray();
      return reply({rows:rows.map(r=>JSON.parse(r.body)),next:rows.length===500?start+500:null});
    }
    if(url.pathname!=="/profile")return reply({},404);
    if(req.method==="GET")return reply(await this.db.get("profile")||{revision:0,profile:null});
    const data=await req.json().catch(()=>null);
    if(!valid(data?.profile))return reply({},422);
    const {theme,news,facts,favorites,action}=data.profile.settings;
    const profile={settings:{theme,news,facts,favorites,action},stars:data.profile.stars.map(({id,label,type})=>({id,label,type}))};
    if(new TextEncoder().encode(JSON.stringify(profile)).length>120000)return reply({},413);
    const next=await this.db.transaction(async tx=>{
      const prev=await tx.get("profile");
      if((prev?.revision??0)!==data.revision)return null;
      const row={revision:data.revision+1,profile};
      await tx.put("profile",row);return row;
    });
    return next?reply(next):reply({},409);
  }
  alarm(){return this.run();}
  async run(){
    if(this.running)return this.running;
    this.running=this.record();
    try{await this.running;}finally{this.running=null;}
  }
  async record(){
    const now=Date.now();
    let flight=null,state="waiting";
    try{
      if(!this.snapshot||now-this.readAt>=30000){
        const res=await fetch(clock,{cache:"no-store",signal:AbortSignal.timeout(7000)});
        if(!res.ok)throw Error();
        this.snapshot=await res.json();this.readAt=now;
      }
      const received=Date.now();
      flight=select(this.snapshot,received);
      const age=received-Date.parse(this.snapshot.checked_at);
      if(!(age>=0&&age<360000))state="stale";
    }catch{this.snapshot=null;state="offline";}
    if(flight){
      const {rows}=await telemetry.readFeed(flight);
      state="no-gps";
      for(const v of rows){
        if(v.flight!==flight)continue;
        const row={flight,stage:v.kind,gps:v.gps,utc:telemetry.gpsDate(v.gps).toISOString(),vehicle:v.name,
          lat:v.lat,lon:v.lon,alt_m:v.alt,speed_m_s:v.rawSpeed>=0?v.rawSpeed:null,source:v.source,engines:v.engines};
        this.sql.exec("INSERT OR IGNORE INTO samples VALUES(?,?,?,?)",flight,v.kind,v.gps,JSON.stringify(row));
        state="recording";
      }
      await this.db.setAlarm(Date.now()+5000);
    }
    await this.db.put("status",{flight,state,checked_at:new Date().toISOString()});
  }
}
