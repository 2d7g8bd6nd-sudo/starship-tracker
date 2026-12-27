const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const read=name=>fs.readFileSync(name,"utf8");
const inside=["explorar","mission","historial","compare","platforms","vehiculo","intelligence","alertas","raptor","operaciones","starbase"];
const menu=read("index.html").split('<template id="links">')[1].split('</template>')[0];
let head;
for(const name of inside){
 const s=read(name+".html");
 assert.ok(s.includes(menu)&&s.includes('./tracker.css')&&s.includes('./nav.js'),name);
 const header=s.match(/<header[\s\S]*?<\/header>/)[0];
 head??=header;assert.equal(header,head);
 const ids=[...s.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(ids.length,new Set(ids).size,name+" duplicate id");
 for(const m of menu.matchAll(/href="\.\/([^"#]+)#([^"]+)"/g))assert.ok(read(m[1]).includes('id="'+m[2]+'"'));
}
const button={setAttribute(k,v){this[k]=v}},search={},menuBox={showModal(){this.open=true},close(){this.open=false;this.onclose()}};
const ctx={window:new EventTarget(),location:{assign(url){this.url=url}},document:{
 documentElement:{classList:{add(){},remove(){}}},querySelectorAll:()=>[],
 getElementById:id=>id==="site-menu"?menuBox:null,
 querySelector:key=>key===".tracker-header"?{querySelector:k=>k===".menu-toggle"?button:search}:null
}};
vm.runInNewContext(read("nav.js").split("// Compare")[0],ctx);
button.onclick();assert.ok(menuBox.open);assert.equal(button["aria-expanded"],"true");
let handled=false;
menuBox.oncancel({preventDefault(){handled=true}});
assert.ok(handled&&!menuBox.open);
assert.equal(button["aria-expanded"],"false");
button.onclick();menuBox.onclose();
assert.equal(button["aria-expanded"],"true");
menuBox.onclick({target:{closest:()=>true}});assert.equal(button["aria-expanded"],"false");
search.onclick();assert.equal(ctx.location.url,"./explorar.html#buscador");
assert.ok(read("service-worker.js").includes('"./tracker.css"'));
console.log("Shared navigation, destinations, accessible state and offline stylesheet OK");
const flights=JSON.parse(read("data/flights.json")).flights;
const comp=read("compare.js");
const chart=vm.runInNewContext(comp.slice(comp.indexOf("function recoveryChart"),comp.indexOf("function render()"))+";recoveryChart",{esc:String});
for(const f of flights){
 const html=chart({...f.comparison,name:f.name});
 assert.equal((html.match(/class="caught"/g)||[]).length,f.stages.filter(s=>/^Capturad[oa]/.test(s.recovery)).length);
}
const rows=["booster","ship","ship"].map(kind=>({dataset:{kind}}));
const filters=["all","booster","ship"].map(kind=>({dataset:{kind},getAttribute(k){return this[k]},setAttribute(k,v){this[k]=v}}));
const count={};
const app=read("app.js");
vm.runInNewContext(app.slice(app.indexOf("const filters=document.querySelectorAll(\".gallery-controls"),app.indexOf("if(events.some(e=>e.xUrl)")),{
 document:{querySelectorAll:()=>filters,getElementById:()=>count},
 target:{querySelectorAll:()=>rows},window:new EventTarget()
});
for(const filter of filters){
 filter.onclick();
 assert.equal(filter["aria-pressed"],"true");
 assert.equal(rows.filter(row=>!row.hidden).length,{all:3,booster:1,ship:2}[filter.dataset.kind]);
}
console.log("Recovery indicators for 16 flights and three gallery filters OK");
