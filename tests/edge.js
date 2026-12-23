// Pass the output of wrangler deploy --dry-run --outdir ... as the first argument.
const {Miniflare}=require("miniflare"),assert=require("node:assert/strict");
const origin="https://tracker.test",token="x".repeat(40);
let flight=17,stamp=Date.now();
const mf=new Miniflare({modules:true,script:require("node:fs").readFileSync(process.argv[2],"utf8"),compatibilityDate:"2026-07-30",
  bindings:{ALLOWED_ORIGIN:origin,TRACKER_TOKEN:token},durableObjects:{ARCHIVE:{className:"Archive",useSQLite:true}},
  outboundService:async req=>{
    if(req.url.includes("countdown.json"))return Response.json({flight,checked_at:new Date(Date.now()-1000).toISOString(),phase:"launched"});
    const sample=(veh,flight_number,dt=0)=>({veh,flight_number,timestamp:stamp+dt,lat:26,lon:-97,alt:50000,spd:1500});
    return Response.json([sample("ship46",17),sample("booster26",17),sample("booster25",16),sample("ship42",15,-1000000)]);
  }});
const get=(path,body,key=token,site=origin)=>mf.dispatchFetch("https://worker.test/"+path,{method:body?"PUT":"GET",headers:{origin:site,authorization:"Bearer "+key,"content-type":"application/json"},body:body?JSON.stringify(body):undefined});
(async()=>{
 try{
   assert.equal((await get("health")).status,200);
   assert.equal((await get("profile",null,"other")).status,401);
   assert.equal((await get("archive?flight=17",null,"other")).status,401);
   assert.equal((await get("profile",null,token,"https://other.test")).status,403);
   assert.equal((await get("tick")).status,404);
   const p={revision:0,profile:{settings:{news:true,facts:true,favorites:false,theme:"auto",action:"mission"},stars:[]}};
   assert.equal((await get("profile",{})).status,422);
   const race=await Promise.all([get("profile",p),get("profile",p)]);
   assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
   assert.deepEqual(await (await get("profile")).json(),{...p,revision:1});
   const worker=await mf.getWorker();
   await worker.scheduled({cron:"* * * * *"});
   const status=await (await get("status")).json();
   assert.equal(status.recorder.state,"recording",JSON.stringify(status));
   const page=async id=>(await (await get("archive?flight="+id)).json()).rows;
   assert.deepEqual((await page(17)).map(r=>r.stage).sort(),["booster","ship"]);
   assert.deepEqual(await page(16),[]);
   await new Promise(resolve=>setTimeout(resolve,5600));
   assert.equal((await page(17)).length,2);
   console.log("Isolated edge profile, conflicting writes, clock, alarm, GPS isolation and deduplication OK");
 }finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
