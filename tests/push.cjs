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
