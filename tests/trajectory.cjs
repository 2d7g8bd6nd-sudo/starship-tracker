const vm=require("node:vm"),fs=require("node:fs"),assert=require("node:assert/strict");
const code=fs.readFileSync("mission.js","utf8");
const {state,seconds}=vm.runInNewContext(code.slice(code.indexOf("const center="),code.indexOf("function project"))+code.slice(code.indexOf("function seconds"),code.indexOf("const fmt="))+";({state,seconds})");
let peak=0;
for(let i=0;i<=5000;i++){
 const t=i/1000,{s,b}=state(t);
 if(i)assert.ok(seconds(t)>seconds(t-.001));
 if(t<=1)assert.equal(s,b);
 for(const p of [b,s]){
   assert.ok(p.alt>=-1e-8 && p.alt<250 && p.v>=0);
   peak=Math.max(peak,p.v);
 }
}
assert.equal(state(3).b.v,0);
assert.equal(state(5).s.alt,0);
assert.ok(peak<10,"Velocidad máxima "+peak);
console.log("5001 posiciones y velocidades válidas. Máximo simulado",peak);
