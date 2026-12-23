(()=>{
 const $=id=>document.getElementById(id);
 const c=$("lab-view"),phase=$("phase"),run=$("run"),M=window.ShipModel;
 let mode="engine",yaw,pitch,playing=false,previous=0,request=0,drag=null;
 const stack=M.model(3,"stack",52.1,72.3);
 const ship=stack.filter(f=>!f.booster),booster=stack.filter(f=>f.booster);
 const tanks=M.model(3,"tanks",52.1,0),engines=new Map();
 const motion=()=>mode==="catch"||mode==="separate";
 const clamp=t=>Math.max(0,Math.min(1,t));
 const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
 function shift(mesh,dx,dy,a=0,center=0){
   const co=Math.cos(a),si=Math.sin(a);
   return mesh.map(f=>({...f,points:f.points.map(([x,y,z])=>[dx+co*x-si*(y-center),dy+center+si*x+co*(y-center),z])}));
 }
 function beam(mesh,a,b,r,material="rim"){
   const [x,y,z]=a,[X,Y,Z]=b,len=Math.hypot(X-x,Y-y),u=-r*(Y-y)/(len||1),v=r*(X-x)/(len||1);
   const ring=([l,m,n])=>!len?[[l-r,m-r,n],[l+r,m-r,n],[l+r,m+r,n],[l-r,m+r,n]]:[[l+u,m+v,n+r],[l-u,m-v,n+r],[l-u,m-v,n-r],[l+u,m+v,n-r]];
   const p=ring(a),q=ring(b);
   for(let j=0;j<4;j++)mesh.push({material,angle:j*1.57,gain:1,points:[p[j],p[(j+1)%4],q[(j+1)%4],q[j]]});
 }
 function tower(t){
   const mesh=[],gap=8.5-3.6*ease((t-.35)/.48),height=83-1.5*ease((t-.84)/.16);
   for(const z of [-3,3]){
     for(const x of [-21,-15])beam(mesh,[x,0,z],[x,113,z],.55);
     for(let j=0;j<14;j++){
       beam(mesh,[-21,8*j,z],[-15,8*j+8,z],.24);
       beam(mesh,[-15,8*j,z],[-21,8*j+8,z],.24);
     }
   }
   for(const x of [-21,-15]){
     for(let j=0;j<=14;j++)beam(mesh,[x,8*j,-3],[x,8*j,3],.3);
     beam(mesh,[x,height,-gap],[x,height,gap],.85);
   }
   for(const z of [-gap,gap]){
     beam(mesh,[-19,height,z],[9,height,z],.75,"copper");
     beam(mesh,[-17,height+6,z],[5,height,z],.42);
     beam(mesh,[-18,height,z],[-18,height+7,z],1);
     beam(mesh,[-21,height,z],[-15,height,z],1);
   }
   return mesh;
 }
 function scene(t){
   if(mode==="engine"){
     const v=+$("motor").value;
     if(!engines.has(v))engines.set(v,M.model(v,"engine",0,0));
     return {mesh:engines.get(v),extent:2.8,width:3,height:3.35};
   }
   if(mode==="tanks")return {mesh:tanks};
   if(mode==="separate"){
     const a=ease((t-.23)/.77)*2.77;
     return {mesh:[...shift(ship,0,9+30*t*t),...shift(booster,-11*t*t,9+5*t-10*t*t,a,36)],extent:165,width:89,height:175};
   }
   const fall=1-clamp(t/.86),y=14.5+41*fall*fall-1.5*ease((t-.84)/.16);
   return {mesh:[...tower(t),...shift(booster,8*fall*fall,y,.07*fall,36)],extent:125,width:66,height:136};
 }
 function queue(){if(!request)request=requestAnimationFrame(draw);}
 function stop(){playing=false;previous=0;run.textContent=motion()?"Reproducir":"Girar";run.setAttribute("aria-pressed","false");}
 function draw(now){
   request=0;
   if(playing){
     const dt=previous?Math.min(now-previous,110):0;previous=now;
     if(motion()){phase.value=Math.min(1000,+phase.value+dt/10);if(+phase.value===1000)stop();}
     else yaw+=dt*.00065;
   }
   M.draw(c,[scene(+phase.value/1000)],mode,yaw,pitch,1);
   if(playing)queue();
 }
 function reset(){
   stop();yaw=mode==="catch"?.56:.19;pitch=mode==="engine"?-.21:-.06;
   phase.value=0;phase.hidden=!motion();$("engine-choice").hidden=mode!=="engine";
   for(const b of document.querySelectorAll("[data-mode]"))b.setAttribute("aria-pressed",b.dataset.mode===mode);
   $("lab-note").textContent=({engine:"Gira el motor para comparar la integración de las tuberías y el tamaño relativo de la tobera. El número de conductos es ilustrativo.",
     tanks:"Ship V3 en sección. El oxígeno líquido se representa en azul y el metano líquido en verde. Los colores identifican depósitos, no niveles de carga.",
     separate:"Separación en caliente. La Ship continúa ascendiendo y el Booster gira para iniciar su retorno. Mueve la barra para examinar cada fase.",
     catch:"Los brazos de Mechazilla se acercan mientras el Booster reduce su velocidad de descenso. La torre sostiene la etapa en la parte superior."})[mode];
   queue();
 }
 for(const b of document.querySelectorAll("[data-mode]"))b.onclick=()=>{mode=b.dataset.mode;reset();};
 run.onclick=()=>{if(playing)return stop();if(+phase.value>=1000)phase.value=0;playing=true;run.textContent="Pausar";run.setAttribute("aria-pressed","true");queue();};
 phase.oninput=()=>{stop();queue();};
 $("restart").onclick=$("motor").onchange=reset;
 function turn(x,y){stop();yaw+=x;pitch=Math.max(-1.5,Math.min(1.5,pitch+y));queue();}
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag=e;};
 c.onpointermove=e=>{if(drag?.pointerId===e.pointerId){turn((e.clientX-drag.clientX)*.013,(e.clientY-drag.clientY)*.009);drag=e;}};
 c.onlostpointercapture=c.onpointerup=c.onpointercancel=()=>{drag=null;};
 c.onkeydown=e=>{const key={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,-.15],ArrowDown:[0,.15]}[e.key];if(key){e.preventDefault();turn(...key);}};
 new ResizeObserver(queue).observe(c);
 new IntersectionObserver(([e])=>{if(!e.isIntersecting)stop();else queue();}).observe(c);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
 for(const [name,h] of [["Falcon 9",70],["New Glenn",98],["SLS Block 1",98.1],["Saturn V",110.6],["Starship V3",124.4]]){
   const col=document.createElement("div"),bar=document.createElement("i"),label=document.createElement("b");
   bar.style.height=h*2+"px";label.textContent=name;col.append(h.toLocaleString("es-ES")+" m",bar,label);$("scale").append(col);
 }
 reset();
})();
