const assert=require("node:assert/strict");
const {select,reconcile,api,eventKey}=require("../countdown.js");
const active={Name:"Starship Flight 17",Status:"launched"};
const end={...active,Status:"completed"};
const next={Name:"Starship Flight 18",TZeroLaunchDate:{Seconds:Math.floor(Date.now()/1000)+3600}};
const log=[];
const record=(s,raw)=>log.push([s.flight,s.phase,raw.Status]);
const initial=select([active]);
assert.equal(eventKey(initial,{TZeroValue:2}),eventKey(initial,{TZeroValue:1}));
assert.notEqual(eventKey(initial,active),eventKey(initial,end));
for(const status of ["propellant loading completed","cancelled","hold","postponed","finished loading"])
  assert.notEqual(select([{...end,Status:status}]).phase,"completed");
for(const data of [[],[next]]){
 const interrupted=reconcile(select(data),initial,Date.now());
 assert.equal(interrupted.flight,17);assert.equal(interrupted.disconnected,true);
}
assert.equal(select([active,end,next],{},record).flight,18);
assert.deepEqual(log,[[17,"completed","completed"],[18,"scheduled",undefined]]);
assert.equal(select([active],{},null,17).phase,"waiting");
assert.equal(select([end],{},null,17).phase,"waiting");
(async()=>{
 const {snapshot}=await import("../worker/clock.mjs");
 global.fetch=async()=>Response.json([end,next]);
 assert.equal((await snapshot(initial)).flight,18);
 global.fetch=async()=>Response.json([next]);
 assert.equal((await snapshot(initial)).flight,17);
 global.fetch=async()=>Response.json([]);
 const stored={flight:17,phase:"completed",checked_at:new Date().toISOString(),source:api};
 assert.equal((await snapshot(initial,stored)).phase,"completed");
 global.fetch=async()=>new Response(null,{status:503});
 const backup={flight:17,phase:"completed",checked_at:new Date().toISOString()};
 assert.equal(await snapshot(initial,backup),null);
 assert.equal((await snapshot(initial,{...backup,source:api})).phase,"completed");
 console.log("Explicit closure, concurrent schedule, outage, archive floor and backup OK");
})().catch(err=>{console.error(err);process.exitCode=1;});
