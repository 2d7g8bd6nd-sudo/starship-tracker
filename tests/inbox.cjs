const vm=require("node:vm"),fs=require("node:fs"),assert=require("node:assert/strict");
const store=new Map(),handlers={},opened=[];
let shown;
const scope="https://example.test/tracker/";
const self={
 registration:{scope,showNotification:async(name,options)=>{shown=options.data;}},
 clients:{matchAll:async()=>[],openWindow:async url=>opened.push(url)},
 addEventListener:(name,fn)=>handlers[name]=fn
};
const caches={open:async()=>({
 put:async(k,v)=>store.set(k,await v.json()),
 match:async k=>store.has(k)?Response.json(store.get(k)):undefined
})};
vm.runInNewContext(fs.readFileSync("service-worker.js","utf8"),{self,URL,crypto,Response,caches});
function fire(name,event){
 let work;handlers[name]({...event,waitUntil:p=>work=p});return work;
}
(async()=>{
 const notice={data:{json:()=>({title:"Fin",id:"demo",target:"mission",archived:17})}};
 await fire("push",notice);
 assert.equal(store.get(shown.key).read,false);
 await fire("notificationclick",{notification:{data:shown,close(){}}});
 assert.equal(opened[0],scope+"historial.html?flight=17#records");
 await fire("push",notice);
 assert.equal(store.size,1);
 assert.equal(store.get(shown.key).read,true);
 await fire("notificationclick",{notification:{data:{path:"https://other.invalid"},close(){}}});
 assert.equal(opened[1],scope+"alertas.html");
 console.log("Archived flight link, read status, duplicate and external URL checks OK");
})().catch(err=>{console.error(err);process.exitCode=1;});
