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
function boot(globals) {
 const context=vm.createContext(globals);
 context.importScripts=path=>{assert.equal(path,"./notice-store.js");vm.runInContext(fs.readFileSync(path,"utf8"),context)};
 vm.runInContext(fs.readFileSync("service-worker.js","utf8"),context);
}
const handlers={};
let notification,opened;
const self={addEventListener:(k,cb)=>handlers[k]=cb,registration:{scope:"https://example.org/starship-tracker/",showNotification:(name,opts)=>notification=opts},clients:{matchAll:async()=>[],openWindow:url=>opened=url}};
boot({self,URL,crypto});
(async()=>{let task; handlers.push({data:{json:()=>({title:"Prueba",url:"https://example.net"})},waitUntil(x){task=x}});await task;
assert.equal(notification.body,"Prueba");
handlers.notificationclick({notification:{close(){}},waitUntil(x){task=x}});await task;assert.equal(opened,self.registration.scope+"alertas.html");})().catch(err=>{console.error(err);process.exitCode=1;});

(async()=>{
 const nodes={},notices=[];
 const Notification={permission:"denied"};
 const serviceWorker={register:async()=>{},ready:Promise.resolve({showNotification:(...args)=>notices.push(args)})};
 await vm.runInNewContext(fs.readFileSync("push.js","utf8"),{
   document:{getElementById:id=>id==="use-stars"?null:nodes[id]??={hidden:true}},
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

const accessOld={road:"No Road Delay.",beach:"Boca Chica Beach is open.",orders:["No public notices at this time."]};
const accessNew={...accessOld,checked_at:stamp,road:"No road delays.",orders:[]};
assert.equal(changes.accessDetail(accessOld,accessNew),null);
assert.equal(changes.accessDetail({...accessOld,orders:["A","B"]},{...accessNew,orders:["B","A"]}),null);
const closure=changes.accessDetail(accessOld,{...accessNew,road:"Road closed.",orders:["Order 27"]});
assert.deepEqual(closure.rows[0],["Carretera","Sin demoras","Carretera cerrada"]);
assert.match(changes.accessDetail(accessOld,{...accessNew,orders:["Revocation of order 27"]}).rows[0][0],/Revocación/);
assert.match(changes.accessDetail(accessOld,{...accessNew,orders:["Order 28 replaces order 27"]}).rows[0][0],/Sustitución/);
assert.equal(changes.accessDetail({...accessOld,checked_at:stamp},{...accessNew,road:"Road closed."}),null);
(async()=>{
 const cache=new Map(),hooks={};
 let notice,url;
 const scope="https://example.org/starship-tracker/";
 const worker={addEventListener:(k,cb)=>hooks[k]=cb,registration:{scope,showNotification:(_,opts)=>notice=opts},
   clients:{matchAll:async()=>[],openWindow:u=>url=u}};
 const caches={open:async()=>({match:k=>cache.get(k)?.clone(),put:(k,v)=>cache.set(k,v)})};
 boot({self:worker,caches,Response,URL,crypto});
 const run=(type,event)=>new Promise(resolve=>hooks[type]({...event,waitUntil:resolve}));
 await run("push",{data:{json:()=>({title:"Starbase · Carretera cerrada",target:"starbase",id:"notice-1",access:closure})}});
 await run("notificationclick",{notification:{...notice,close(){}}});
 assert.equal(url,scope+"alertas.html?notice=notice-1#inbox");
 const saved=await cache.get(notice.data.key).json();
 assert.equal(saved.read,true);
 assert.deepEqual(saved.access,closure);
})().catch(err=>{console.error(err);process.exitCode=1;});
