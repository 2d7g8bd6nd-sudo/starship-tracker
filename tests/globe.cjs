// Test the Cesium adapter independently of the CDN. This does not test a GPU.
const vm=require("node:vm"),fs=require("node:fs"),assert=require("node:assert/strict");
const code=fs.readFileSync("globe3d.js","utf8");
const entities=[],canvas=new EventTarget(),classes=new Set(),status={},center={};
let destroyed=false;
const host=Object.assign(new EventTarget(),{closest:()=>({classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}})});
const scale={};
const nodes={"focus-stage":{value:"both",parentElement:{hidden:true}},"focus-note":{},"scale-view":scale,"cesium-globe":host,"globe-status":status,recenter:center};
const document={getElementById:key=>nodes[key],createElement:()=>({dataset:{}}),head:{appendChild(){}}};
class Viewer{
 constructor(){
   this.entities={add:e=>{entities.push(e);return e;}};
   this.camera={setView:opts=>this.camera.last=opts};
   this.imageryLayers={removeAll(){},addImageryProvider(){}};
   this.scene={requestRender(){},canvas,globe:{},skyAtmosphere:{},fog:{},screenSpaceCameraController:{},renderError:{addEventListener(){}}};
 }
 isDestroyed(){return destroyed;}
 destroy(){destroyed=true;}
}
const Cesium={Viewer,EllipsoidTerrainProvider:class{},UrlTemplateImageryProvider:class{},
 Math:{PI_OVER_TWO:Math.PI/2},Cartesian3:{fromDegrees:(x,y,z)=>[x,y,z]},
 Color:{WHITE:"white",fromCssColorString:()=>({withAlpha(){}})}};
const window=Object.assign(new EventTarget(),{Cesium,devicePixelRatio:3});
vm.runInNewContext(code,{document,window,Cesium,console,setTimeout:f=>f()});
const g=window.StarshipGlobe;
assert.ok(classes.has("cesium-ready"));
assert.equal(g.viewer().resolutionScale,.5);
const ship={kind:"ship",lat:25,lon:-96,alt:72,gps:1400000000};
const booster={...ship,kind:"booster",lon:-97};
const visible=()=>entities.filter(e=>e.show&&e.point);
const profile={stack:[],ship:[],booster:[]};
g.updateSimulation({ship,booster,profile,together:true,time:0});
assert.equal(visible().length,1);assert.equal(visible()[0].position[2],72000);
assert.ok(g.viewer().camera.last.destination[2]>8000000);
scale.onclick();
assert.ok(g.viewer().camera.last.destination[2]<2000000);
scale.onclick();
g.updateSimulation({ship,booster,profile,together:false,time:2});
assert.equal(visible().length,2);
g.setMode("live");g.updateVehicle({...ship,alt:82000});
assert.equal(visible().length,1);assert.equal(visible()[0].position[2],82000);
g.updateVehicle(booster);assert.equal(visible().length,2);
g.hideVehicle("booster");assert.equal(visible().length,1);
canvas.dispatchEvent(new Event("webglcontextlost"));
assert.equal(g.viewer(),null);assert.ok(destroyed&&center.hidden&&!classes.has("cesium-ready"));
assert.match(status.textContent,/2D/);
console.log("Adapter mock: scale, separation, GPS, unit conversion and context loss passed");
