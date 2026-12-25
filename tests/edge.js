// Pass the output of wrangler deploy --dry-run --outdir ... as the first argument.
const {Miniflare}=require("miniflare"),assert=require("node:assert/strict");
const origin="https://tracker.test",token="x".repeat(40);
let directory='var liveStreamLinks = [{name: "Labcam", url: "https://www.youtube.com/watch?v=lab12345678"},{name: "Rover 1", url: "https://www.youtube.com/watch?v=rov12345678"}]';
let closed=false,pushes=0,flight=17,stamp=Date.now();
const mf=new Miniflare({modules:true,script:require("node:fs").readFileSync(process.argv[2],"utf8"),compatibilityDate:"2026-07-30",
  bindings:{ALLOWED_ORIGIN:origin,TRACKER_TOKEN:token},durableObjects:{ARCHIVE:{className:"Archive",useSQLite:true}},
  outboundService:async req=>{
    if(req.url==="https://labpadre.com/ondemand/links_data.js")return new Response(directory);
    if(req.url.includes("countdown.json"))return Response.json({flight,checked_at:new Date(Date.now()-3600000).toISOString(),phase:"waiting"});
    if(req.url.includes("future_missions"))return Response.json([{Name:"Starship Flight 17",Status:closed?"completed":"launched"}]);
    if(req.url.startsWith("https://web.push.apple.com/")){
      assert.equal(req.method,"POST");
      assert.ok(req.headers.get("authorization"));
      assert.ok((await req.arrayBuffer()).byteLength>0);
      pushes++;return new Response(null,{status:201});
    }
    const sample=(veh,flight_number,dt=0)=>({veh,flight_number,timestamp:stamp+dt,lat:26,lon:-97,alt:50000,spd:1500});
    return Response.json([sample("ship46",17),sample("booster26",17),sample("booster25",16),sample("ship42",15,-1000000)]);
  }});
const get=(path,body,key=token,site=origin)=>mf.dispatchFetch("https://worker.test/"+path,{method:body?"PUT":"GET",headers:{origin:site,authorization:"Bearer "+key,"content-type":"application/json"},body:body?JSON.stringify(body):undefined});
(async()=>{
 try{
   assert.deepEqual((await (await get("cameras")).json()).cameras,{lab:"lab12345678",rover:"rov12345678"});
   directory=directory.replaceAll("www.youtube.com","untrusted.test");
   assert.equal((await get("cameras")).status,503);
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
   const config=await (await get("push")).json();
   assert.equal(config.applicationServerKey?.length,87,JSON.stringify(config));
   assert.equal(config.active,false);
   const request=async (path,method)=>mf.dispatchFetch("https://worker.test/"+path,{method,headers:{origin,authorization:"Bearer "+token}});
   const pair=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
   const device={applicationServerKey:config.applicationServerKey,endpoint:"https://web.push.apple.com/qa",
     keys:{p256dh:Buffer.from(await crypto.subtle.exportKey("raw",pair.publicKey)).toString("base64url"),
      auth:require("node:crypto").randomBytes(16).toString("base64url")},categories:["launch","access"]};
   assert.equal((await get("push",device,"wrong")).status,401);
   assert.equal((await get("push",{...device,endpoint:"https://example.com/private"})).status,422);
   assert.equal((await get("push",device)).status,200);
   const check=async endpoint=>(await mf.dispatchFetch("https://worker.test/push/check",{method:"POST",headers:{origin},body:JSON.stringify({endpoint})})).json();
   assert.deepEqual(await check(device.endpoint),{active:true});
   assert.deepEqual(await check(device.endpoint+"2"),{active:false});
   assert.equal((await get("push",{...device,endpoint:device.endpoint+"2"})).status,409);
   assert.equal((await request("push/test","POST")).status,200);
   assert.equal(pushes,1);
   assert.equal((await request("push/test","POST")).status,429);
   const worker=await mf.getWorker();
   await worker.scheduled({cron:"* * * * *"});
   const status=await (await get("status")).json();
   assert.equal(status.recorder.state,"recording",JSON.stringify(status));
   assert.equal(status.recorder.source,"SpaceX");
   const record=await (await get("flights?flight=17",null,"other")).json();
   assert.equal(record.flight,17);assert.equal(record.events.length,1);assert.equal(record.stats.length,2);
   assert.equal(record.closed,16);
   const page=async id=>(await (await get("archive?flight="+id)).json()).rows;
   assert.deepEqual((await page(17)).map(r=>r.stage).sort(),["booster","ship"]);
   assert.deepEqual(await page(16),[]);
   await new Promise(resolve=>setTimeout(resolve,5600));
   assert.equal((await page(17)).length,2);
   assert.equal(pushes,1);
   assert.equal((await request("push","DELETE")).status,200);
   assert.equal((await (await get("push")).json()).active,false);
   closed=true;
   // Let the recorder refresh its clock via its own alarm with no open browser.
   const deadline=Date.now()+45000;
   let final;
   do {
     await new Promise(resolve=>setTimeout(resolve,1500));
     final=await (await get("flights?flight=17",null,"other")).json();
   }while(final.closed===16&&Date.now()<deadline);
   assert.equal(final.closed,17);
   assert.deepEqual(final.events.map(e=>e.phase),["launched","completed"]);
   assert.equal(final.events.at(-1).raw.Status,"completed");
   assert.equal((await page(17)).length,2);
   assert.equal(await check(device.endpoint).then(x=>x.active),false);
   console.log("Isolated edge profile, conflicting writes, clock, alarm, GPS isolation and deduplication OK");
 }finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
