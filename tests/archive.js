const assert=require("node:assert/strict");
const {flights}=require("../data/flights.json");
assert.deepEqual(flights.map(f=>f.id),Array.from({length:16},(_,i)=>i+1));
for(const f of flights){
  assert.equal(f.stages.length,2);
  assert.ok(f.comparison.timeline.length>=2);
  for(const stage of f.stages)assert.equal(stage.recovery,f.comparison[stage.type].recovery);
}
