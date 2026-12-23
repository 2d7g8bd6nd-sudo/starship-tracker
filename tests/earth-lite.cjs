const assert=require("node:assert/strict");
const {project,inverse}=require("../earth-lite.js");
let count=0;
for(const center of [-178,-88,0,179])for(const tilt of [-60,0,23,60]){
  assert.ok(project(-tilt,center+180,center,tilt).z<0);
  for(let lat=-80;lat<=80;lat+=10)for(let lon=-180;lon<180;lon+=10){
    const p=project(lat,lon,center,tilt);
    if(p.z<.001)continue;
    const q=inverse(p.x,p.y,center,tilt);
    assert.ok(Math.abs(lat-q.lat)<1e-6);
    assert.ok(Math.abs((lon-q.lon+540)%360-180)<1e-6);
    count++;
  }
}
console.log(count,"coordenadas verificadas");
