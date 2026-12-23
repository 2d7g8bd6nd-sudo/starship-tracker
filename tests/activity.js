const assert=require("node:assert/strict"),activity=require("../activity.js");
const item={source:"NASA",evidence_level:"official",title:"Super Heavy Booster 24 heads to launch pad"};
assert.deepEqual(activity(item).ids,["Booster 24"]);
assert.equal(activity({...item,title:"S43 static fire"}).category,"tests");
assert.equal(activity({...item,title:"Starship Flight 16 moved"}),null);
assert.equal(activity({...item,source:"rumor"}),null);
assert.equal(activity({...item,title:"B240 moved"}).ids.includes("Booster 24"),false);
