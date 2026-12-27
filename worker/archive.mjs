import {reviews,deliver,ready} from "./reviews.mjs";
import clock from "../countdown.js";
import select from "./window.cjs";
import valid from "./profile.cjs";
import telemetry from "../telemetry.js";
import {site,read,snapshot} from "./clock.mjs";
import {manage,notify} from "./push.mjs";
import {fingerprint} from "./owner.mjs";
const configured=env=>env.TRACKER_TOKEN!==undefined?env.TRACKER_TOKEN.length>=32:/^[0-9a-f]{64}$/.test(fingerprint);
async function authorized(env,auth){
  if(!auth?.startsWith("Bearer ")||auth.length>256)return false;
  const enc=new TextEncoder(),value=enc.encode(auth.slice(7));
  if(env.TRACKER_TOKEN!==undefined){
    const secret=enc.encode(env.TRACKER_TOKEN);
    return secret.length===value.length&&crypto.subtle.timingSafeEqual(value,secret);
  }
  const digest=await crypto.subtle.digest("SHA-256",value);
  return crypto.subtle.timingSafeEqual(digest,Uint8Array.from(fingerprint.match(/../g),h=>parseInt(h,16)));
}
const headers={"Cache-Control":"no-store"};
const reply=(body,status=200)=>Response.json(body,{status,headers});

export async function route(req,env){
  const path=new URL(req.url).pathname,owner=!(path==="/reviews"&&req.method==="POST")&&!["/status","/flights","/push/check"].includes(path);
  const origin=env.ALLOWED_ORIGIN;
  if(!origin||origin==="*"||req.headers.get("Origin")!==origin)return reply({},403);
  const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, PUT, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":"Authorization, Content-Type","Vary":"Origin",...headers};
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  const fail=status=>Response.json({},{status,headers:cors});
  const methods={"/reviews":["GET","POST","PUT"],"/flights":["GET"],"/push/check":["POST"],"/status":["GET"],"/archive":["GET"],"/profile":["GET","PUT"],"/push":["GET","PUT","DELETE"],"/push/test":["POST"]};
  if(!methods[path]?.includes(req.method))return fail(405);
  if(owner){
    if(!configured(env))return fail(503);
    if(!await authorized(env,req.headers.get("Authorization")))return fail(401);
    if(req.method==="PUT"&&Number(req.headers.get("content-length"))>300000)return fail(413);
  }
  if(path==="/reviews"&&req.method==="POST"){
    if(!configured(env)||!env.REVIEW_LIMIT)return fail(503);
    if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return fail(415);
    if(!(await env.REVIEW_LIMIT.limit({key:req.headers.get("CF-Connecting-IP")||"unknown"})).success)return fail(429);
  }
  let body;
  if(req.method==="PUT"||path==="/push/check"||path==="/reviews"&&req.method==="POST"){
    if(!req.body)return fail(400);
    const chunks=[];
    let size=0;
    for await(const part of req.body){
      size+=part.byteLength;
      if(size>(path==="/reviews"?8192:300000))return fail(413);
      chunks.push(part);
    }
    body=new Blob(chunks);
  }
  const res=await env.ARCHIVE.getByName("tracker").fetch(new Request(req.url,{method:req.method,body}));
  return new Response(res.body,{status:res.status,headers:{...Object.fromEntries(res.headers),...cors}});
}

export class Archive {
  constructor(ctx,env){
    this.ctx=ctx;this.db=ctx.storage;
    this.sql=ctx.storage.sql;
    this.env=env;
    this.sql.exec("CREATE TABLE IF NOT EXISTS flight_events(seq INTEGER PRIMARY KEY, flight INTEGER, phase TEXT, signature TEXT, body TEXT)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS by_flight ON flight_events(flight,seq)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS samples(flight INTEGER,stage TEXT,gps REAL,body TEXT,PRIMARY KEY(flight,stage,gps))");
  }
  closed(){
    return this.sql.exec("SELECT MAX(flight) AS id FROM flight_events WHERE phase='completed'").one().id||16;
  }
  remember(item,raw){
    const last=this.sql.exec("SELECT phase,signature FROM flight_events WHERE flight=? AND (phase='completed' OR json_extract(body,'$.id') IS ?) ORDER BY seq DESC LIMIT 1",item.flight,item.id??null).toArray()[0];
    const signature=clock.eventKey(item,raw);
    if(last?.signature===signature||last?.phase==="completed")return;
    const event={...item,at:new Date().toISOString(),raw};
    this.sql.exec("INSERT INTO flight_events(flight,phase,signature,body) VALUES(?,?,?,?)",item.flight,item.phase,signature,JSON.stringify(event));
  }
  async fetch(req){
    const url=new URL(req.url);
    if(url.pathname==="/reviews")return reviews(req,this.sql,this.env,task=>this.ctx.waitUntil(task));
    if(url.pathname==="/tick"){
      if(ready(this.env))
        this.ctx.waitUntil(deliver(this.sql,this.env).catch(()=>{}));
      if(!this.running&&(await this.db.getAlarm())===null)await this.run();
      return reply({});
    }
    if(url.pathname==="/flights"){
      const closed=this.closed(),flight=Number(url.searchParams.get("flight"));
      if(!flight){
        const index=this.sql.exec("SELECT flight,MAX(seq) AS seq FROM flight_events GROUP BY flight ORDER BY flight DESC").toArray();
        return reply({closed,flights:index.map(x=>x.flight)});
      }
      const after=Number(url.searchParams.get("after")||0);
      if(!Number.isSafeInteger(after)||after<0||!Number.isSafeInteger(flight)||flight<1)return reply({},400);
      const events=this.sql.exec("SELECT seq,body FROM flight_events WHERE flight=? AND seq>? ORDER BY seq LIMIT 50",flight,after).toArray();
      const stats=this.sql.exec("SELECT stage,count(*) AS samples,max(json_extract(body,'$.alt_m')) AS altitude,max(json_extract(body,'$.speed_m_s')) AS speed FROM samples WHERE flight=? GROUP BY stage",flight).toArray();
      return reply({closed,flight,stats,events:events.map(x=>JSON.parse(x.body)),next:events.length===50?events.at(-1).seq:null});
    }
    if(url.pathname==="/status"){
      return reply({profile:configured(this.env),recorder:await this.db.get("status")||null});
    }
    if(url.pathname==="/push"||url.pathname==="/push/check"||url.pathname==="/push/test")return manage(this.db,req,url.pathname);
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
    if(!this.snapshot||now-this.readAt>=30000){
      if(!this.backupAt||now-this.backupAt>=240000){
        try{this.backup=await read(site+"data/countdown.json");}catch{this.backup=null;}
        this.backupAt=now;
      }
      const previous=this.snapshot||await this.db.get("lastClock");
      const floor=this.closed();
      this.snapshot=await snapshot(previous,this.backup,(item,raw)=>this.remember(item,raw),floor);
      if(this.snapshot?.flight<=this.closed()&&this.snapshot.phase!=="completed")this.snapshot=null;
      this.readAt=now;
      if(this.snapshot&&this.snapshot.source==="SpaceX"&&this.snapshot.flight){
        await this.db.put("lastClock",this.snapshot);
      }
      if(configured(this.env)&&!this.notifying){
        this.notifying=notify(this.db,this.snapshot).catch(()=>console.warn("Avisos pendientes de revisión")).finally(()=>{this.notifying=null;});
        this.ctx.waitUntil(this.notifying);
      }
    }
    if(!this.snapshot)state="offline";
    else {
      const received=Date.now();
      flight=select(this.snapshot,received);
      const age=received-Date.parse(this.snapshot.checked_at);
      if(!(age>=0&&age<360000))state="stale";
      else if(this.snapshot.phase==="unverified")state="unverified";
      else if(this.snapshot.phase==="hold")state="hold";
      else if(this.snapshot.phase==="scheduled")state="scheduled";
    }
    if(flight){
      const {rows}=await telemetry.readFeed(flight);
      state="no-gps";
      for(const v of rows){
        if(v.flight!==flight)continue;
        const row={flight,stage:v.kind,gps:v.gps,utc:telemetry.gpsDate(v.gps).toISOString(),vehicle:v.name,
          lat:v.lat,lon:v.lon,alt_m:v.alt,speed_m_s:v.rawSpeed>=0?v.rawSpeed:null,source:v.source,lox_pct:v.lox_pct,ch4_pct:v.ch4_pct,engines:v.engines};
        this.sql.exec("INSERT OR IGNORE INTO samples VALUES(?,?,?,?)",flight,v.kind,v.gps,JSON.stringify(row));
        state="recording";
      }
      await this.db.setAlarm(Date.now()+5000);
    }
    await this.db.put("status",{flight:flight||this.snapshot?.flight||null,state,source:this.snapshot?.source||null,clock_at:this.snapshot?.checked_at||null,checked_at:new Date().toISOString()});
  }
}
