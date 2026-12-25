const deliver=require("../scripts/push.cjs"),assert=require("node:assert/strict");
(async()=>{
 const feed={generated_at:new Date().toISOString(),status:"partial",items:[{id:"old",evidence_level:"official"}]};
 let state=null,got=[];
 const run=()=>deliver(feed,state,x=>got.push(x.id),x=>state=x);
 await run();assert.deepEqual(got,[]);
 feed.items.unshift({id:"next",evidence_level:"official"},{id:"rumor"});
 await run();await run();assert.deepEqual(got,["next"]);
 feed.generated_at="2020-01-01";await assert.rejects(run);
})().catch(e=>{console.error(e);process.exitCode=1;});
const changes=require("../scripts/dispatch.cjs");
const stamp=new Date().toISOString();
const old={countdown:{phase:"waiting"},airspace:{restrictions:[]},updates:{items:[]}};
const next={countdown:{checked_at:stamp,flight:17,phase:"scheduled",target:Date.now()+3600000},airspace:{checked_at:stamp,restrictions:[{notam_id:"6/0001"}]},updates:{generated_at:stamp,status:"ok",items:[{id:"1",title:"Test",evidence_level:"official"}]}};
assert.equal(changes(old,next).length,3);
assert.deepEqual(changes(next,next),[]);
assert.deepEqual(changes(old,next,Date.now()+86400000),[]);
const delayed=structuredClone(next);
delayed.countdown.target+=600000;
delayed.countdown.checked_at=new Date(Date.now()-1000).toISOString();
assert.match(changes(next,delayed)[0],/T-0/);
const vm=require("node:vm"),fs=require("node:fs");
const handlers={};
let notification,opened;
const self={addEventListener:(k,cb)=>handlers[k]=cb,registration:{scope:"https://example.org/starship-tracker/",showNotification:(name,opts)=>notification=opts},clients:{matchAll:async()=>[],openWindow:url=>opened=url}};
vm.runInNewContext(fs.readFileSync("service-worker.js","utf8"),{self,URL,crypto});
handlers.push({data:{json:()=>({title:"Prueba",url:"https://example.net"})},waitUntil(){}});
assert.equal(notification.body,"Prueba");
handlers.notificationclick({notification:{close(){}},waitUntil(task){task.then(()=>assert.equal(opened,self.registration.scope+"alertas.html"));}});

(async()=>{
 const nodes={},notices=[];
 const Notification={permission:"denied"};
 const serviceWorker={register:async()=>{},ready:Promise.resolve({showNotification:(...args)=>notices.push(args)})};
 await vm.runInNewContext(fs.readFileSync("push.js","utf8"),{
   document:{getElementById:id=>nodes[id]??={hidden:true}},
   window:{Notification,PushManager:{}},navigator:{serviceWorker},Notification,AbortSignal,
   fetch:async()=>({ok:true,json:async()=>({applicationServerKey:""})})
 });
 assert.equal(nodes["push-test"].hidden,false);
 assert.equal(nodes["push-toggle"].hidden,true);
 await nodes["push-test"].onclick();
 assert.equal(notices.length,0);
 Notification.permission="granted";
 await nodes["push-test"].onclick();
 assert.equal(notices.length,1);
 assert.equal(notices[0][1].tag,"local-test");
 assert.equal(nodes["push-test"].disabled,false);
})().catch(err=>{console.error(err);process.exitCode=1;});
assert.deepEqual(changes(old,next,Date.now(),["news"]),["Test"]);
assert.equal(changes(old,next,Date.now(),["air"]).length,1);
assert.deepEqual(changes(old,next,Date.now(),[]),[]);
const previousRoad={airspace:{access:{road:"Road Delay",orders:["Order 1"]}}};
const newRoad={airspace:{access:{checked_at:stamp,road:"No road delays.",orders:["Revocation"]}}};
assert.equal(changes(previousRoad,newRoad,Date.now(),["access"]).length,1);
assert.deepEqual(changes(newRoad,newRoad,Date.now(),["access"]),[]);
newRoad.airspace.access.error=true;
assert.deepEqual(changes(previousRoad,newRoad,Date.now(),["access"]),[]);

// A municipal notice by itself must also pass the sender's preflight.
const changedRoad=structuredClone(old);
changedRoad.airspace.access={...newRoad.airspace.access,error:false};
const priorRoad=structuredClone(old);
priorRoad.airspace.access=previousRoad.airspace.access;
const alert=changes(priorRoad,changedRoad,Date.now(),["launch","air","access","news"]);
assert.equal(alert.length,1);
assert.ok(alert[0].startsWith("Starbase ·"));
assert.deepEqual(changes(priorRoad,changedRoad,Date.now(),["air"]),[]);
