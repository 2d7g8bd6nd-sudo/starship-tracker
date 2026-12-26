const test=require("node:test");
const assert=require("node:assert/strict");
const {select,reconcile}=require("../countdown.js");
const {readFeed}=require("../telemetry.js");
const flight={Name:"Starship Flight 17",CorrelationId:"a",TZeroLaunchDate:Math.floor(Date.now()/1000)+3600};
test("T0, retraso, pausa, cancelación, segundo intento y cierre",()=>{
 const a=select([flight]);
 assert.equal(a.target,flight.TZeroLaunchDate*1000);
 const b=select([{...flight,TZeroLaunchDate:flight.TZeroLaunchDate+600}]);
 assert.equal(reconcile(b,a,Date.now()).target-a.target,600000);
 const hold=select([{...flight,TZeroPaused:true,TZeroValue:300}]);
 assert.equal(hold.phase,"hold");assert.equal(hold.frozen,300);
 const cancelled={...flight,IsCancelled:true};
 assert.equal(select([cancelled]).phase,"cancelled");
 assert.equal(select([cancelled,{...flight,CorrelationId:"b"}]).id,"b");
 assert.equal(select([{...flight,Status:"completed"},{Name:"Starship Flight 18",Status:"pending"}]).flight,18);
});
test("Un enlace de emisión no equivale a directo",()=>{
 const m={...flight,WebcastUrl:"https://x.com/SpaceX/status/123"};
 assert.equal(select([m]).webcast.live,false);
 assert.equal(select([{...m,WebcastLive:true}]).webcast.live,true);
 assert.equal(select([{...m,Name:"Falcon 9"}]).webcast,undefined);
});
test("GPS, caducidad, pérdida, recuperación y descarte de simulaciones",async()=>{
 const sample={lat:26,lon:-97,alt_m:1234,timestamp:Date.now()};
 let payload={flight_number:17,ship:sample,booster:sample};
 global.fetch=async()=>Response.json(payload);
 assert.equal((await readFeed(17)).rows.length,2);
 assert.equal((await readFeed(18)).rows.length,0);
 payload={flight_number:17,ship:{...sample,timestamp:Date.now()-125000},booster:{...sample,simulated:true}};
 assert.equal((await readFeed(17)).rows.length,0);
 payload={};assert.equal((await readFeed(17)).rows.length,0);
 payload={flight_number:17,ship:sample};
 assert.deepEqual((await readFeed(17)).rows.map(x=>x.kind),["ship"]);
});
test("Avisos simultáneos, detalle, destino y lectura sin duplicados",async()=>{
 const fs=require("node:fs"),vm=require("node:vm"),callbacks={},messages=new Map(),shown=[],opened=[];
 const scope="https://example.test/tracker/";
 const cache={match:async k=>messages.get(k)?.clone(),put:async(k,v)=>messages.set(k,v)};
 const self={registration:{scope,showNotification:async(_,n)=>shown.push(n)},clients:{matchAll:async()=>[],openWindow:async url=>opened.push(url)},addEventListener:(k,cb)=>callbacks[k]=cb};
 vm.runInNewContext(fs.readFileSync("notice-store.js","utf8")+"\n"+fs.readFileSync("service-worker.js","utf8"),{importScripts(){},self,Response,URL,crypto:globalThis.crypto,caches:{open:async()=>cache}});
 function dispatch(kind,props){
   let pending;
   callbacks[kind]({...props,waitUntil:p=>pending=p});return pending;
 }
 const push=x=>dispatch("push",{data:{json:()=>x}});
 const m={id:"test-event",target:"mission",title:"Cambio en T-0",body:"Se aplaza el despegue"};
 await Promise.all([push(m),push(m)]);
 assert.equal(shown.length,1);
 const {key,path}=shown[0].data;
 assert.equal(path,"alertas.html?notice=test-event#inbox");
 assert.equal((await (await cache.match(key)).json()).body,m.body);
 await dispatch("notificationclick",{notification:{data:{key,path},close(){}}});
 assert.equal(opened[0],scope+path);
 assert.equal((await (await cache.match(key)).json()).read,true);
 await push({id:"municipal",access:{at:1,rows:[["Playa","A","B"]]},target:"starbase"});
 assert.equal((await (await cache.match(shown[1].data.key)).json()).access.rows.length,1);
 await push({id:"missing",title:"   ",body:"Aviso de prueba"});
 assert.equal(shown[2].body,"Aviso de prueba");
});
