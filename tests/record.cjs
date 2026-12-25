const assert=require("node:assert/strict"),capture=require("../scripts/record.cjs");
const timestamp=Date.now(),rows=[];
const point=(veh,flight=17,dt=0)=>({veh,flight_number:flight,timestamp:timestamp+dt,lat:26,lon:-97,alt:50000,spd:1500,engine_states:[true,false],lox_pct:0,methane_percent:105});
global.fetch=async url=>Response.json(url.includes("content.spacex.com")?
 [point("ship46"),point("booster26",16),point("booster26",17,-180000)]:
 url.includes("azureedge")?[point("booster26")]:[point("booster26"),point("ship46",17,1000),point("ship46",17,60000)]);
(async()=>{
 for(let i=0;i<2;i++)await capture(17,x=>rows.push(x));
 assert.equal(rows.length,2);
 assert.equal(rows.find(x=>x.stage==="ship").source,"SpaceX · oficial");
 assert.equal(rows[0].lox_pct,0);assert.equal(rows[0].ch4_pct,null);
 assert.deepEqual(rows[0].engines,[true,false]);
 assert.ok(rows.every(x=>x.flight===17&&x.speed_m_s===1500));
 global.fetch=async()=>Response.json([point("ship46",null)]);
 await capture(18,x=>rows.push(x));
 assert.equal(rows.length,2);
 global.fetch=async()=>Response.json([point("ship46",18)],{headers:{"X-Tracker-Status":"stale"}});
 await capture(18,x=>rows.push(x));
 assert.equal(rows.length,2);
 console.log("Recording checks OK");
})();
const select=require("../scripts/watch.cjs");
const state={flight:17,phase:"scheduled",target:timestamp+300000,checked_at:new Date(timestamp).toISOString()};
assert.equal(select(state,timestamp),17);
assert.equal(select({...state,target:timestamp+1200000},timestamp),null);
assert.equal(select({...state,phase:"cancelled"},timestamp),null);
assert.equal(select(state,timestamp+361000),null);
assert.equal(select({...state,phase:"launched"},timestamp),17);
const parts=new Map();
const write=capture.writer(17,(file,line)=>{
  parts.set(file,(parts.get(file)||0)+1);
});
for(let i=0;i<100001;i++)write({flight:17,gps:i});
assert.deepEqual([...parts.values()],[50000,50000,1]);
assert.throws(()=>write({flight:18}));
const sizes=new Map();
const heavy=capture.writer(17,(file,line)=>sizes.set(file,(sizes.get(file)||0)+Buffer.byteLength(line)));
for(let i=0;i<30000;i++)heavy({flight:17,source:"á".repeat(500)});
assert.equal(sizes.size,2);
assert.ok([...sizes.values()].every(n=>n<24000001));
