(async()=>{
 "use strict";
 const root=document.getElementById("dual-replay");
 const add=(parent,tag,text="")=>{
   const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
 };
 const format=t=>[Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t%60)].map(n=>String(n).padStart(2,"0")).join(":");
 try{
   const catalogue=await trackerData("flights");
   const flights=catalogue.flights.filter(f=>f.comparison?.timeline?.length>1&&
     f.comparison.timeline.every(([time])=>/^\d{2}:[0-5]\d:[0-5]\d$/.test(time)))
     .sort((a,b)=>b.id-a.id).map(f=>({...f,events:f.comparison.timeline.map(([time,name,stage])=>
       ({t:time.split(":").reduce((n,v)=>60*n+Number(v),0),name,stage}))}));
   if(flights.length<2)throw Error();
   add(root,"small","ARCHIVO   /   TIEMPO DESDE T−0");
   add(root,"h2","Dos vuelos, un reloj");
   add(root,"p","Cronologías publicadas con tiempos aproximados. Los hitos previstos no confirman maniobras. Para vuelos sin tiempos completos, usa la secuencia por hitos.");
   const grid=add(root,"div");grid.className="stages31";
   const sides=["A","B"].map((letter,i)=>{
     const col=add(grid,"div"),pick=add(add(col,"label","Vuelo "+letter+" "),"select");
     for(const f of flights)pick.add(new Option(f.name,f.id));
     pick.selectedIndex=i;
     const status=add(col,"small"),event=add(col,"h3"),jump=add(col,"select");
     jump.setAttribute("aria-label","Saltar al hito del vuelo "+letter);
     const source=add(col,"a","Ficha oficial de SpaceX ↗");
     source.target="_blank";source.rel="noopener noreferrer";
     return {pick,status,event,jump,source};
   });
   const controls=add(root,"div");controls.className="transport";
   const clock=add(controls,"strong"),prev=add(controls,"button","Anterior"),play=add(controls,"button","Reproducir"),
     next=add(controls,"button","Siguiente"),rate=add(controls,"select");
   rate.setAttribute("aria-label","Velocidad de reproducción");
   for(const n of [1,2,5,10,60,600])rate.add(new Option("×"+n,n));
   const range=add(root,"input");range.type="range";range.min=0;range.value=0;range.setAttribute("aria-label","Tiempo común");
   const link=add(root,"a","Comparar estadísticas →");
   let times=[],timer,t=0,last;
   function stop(){clearInterval(timer);timer=null;play.textContent="Reproducir";}
   function draw(value){
     t=Math.max(0,Math.min(+range.max,value));
     range.value=Math.floor(t);clock.textContent="T+"+format(t);
     range.setAttribute("aria-valuetext",clock.textContent);
     prev.disabled=t<=0;next.disabled=t>=+range.max;
     for(const s of sides){
       const i=s.events.findLastIndex(e=>e.t<=t),e=s.events[i];
       s.jump.selectedIndex=i;s.event.textContent=e.name;
       s.status.textContent="T+"+format(e.t)+" · "+(e.stage==="ambas"?"Ambas etapas":e.stage)+(i===s.events.length-1?" · Último hito":"");
     }
     if(next.disabled)stop();
   }
   function choose(){
     stop();
     for(const s of sides){
       const f=flights[s.pick.selectedIndex];s.events=f.events;
       s.jump.replaceChildren(...s.events.map(e=>new Option(format(e.t)+" · "+e.name,e.t)));
       s.source.hidden=!/^https:\/\/www\.spacex\.com\/launches\//.test(f.url);
       if(!s.source.hidden)s.source.href=f.url;
     }
     times=[...new Set(sides.flatMap(s=>s.events.map(e=>e.t)))].sort((a,b)=>a-b);
     range.max=times.at(-1);link.href="./compare.html?a="+sides[0].pick.value+"&b="+sides[1].pick.value;draw(0);
   }
   for(const s of sides){
     s.pick.onchange=()=>{
       const other=sides.find(x=>x!==s);
       if(other.pick.value===s.pick.value)other.pick.selectedIndex=(s.pick.selectedIndex+1)%flights.length;
       choose();
     };
     s.jump.onchange=()=>{stop();draw(+s.jump.value);};
   }
   prev.onclick=()=>{stop();draw(times.findLast(x=>x<t)??0);};
   next.onclick=()=>{stop();draw(times.find(x=>x>t)??+range.max);};
   range.oninput=()=>{stop();draw(+range.value);};
   play.onclick=()=>{
     if(timer)return stop();
     if(next.disabled)draw(0);
     last=performance.now();play.textContent="Pausar";
     timer=setInterval(()=>{const now=performance.now();draw(t+(now-last)*Number(rate.value)/1000);last=now;},200);
   };
   document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
   choose();root.hidden=false;
 }catch{root.textContent="Comparación temporal no disponible. Consulta el archivo de misiones.";root.hidden=false;}
})();
