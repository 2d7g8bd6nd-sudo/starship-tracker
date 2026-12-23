(()=>{
 const $=id=>document.getElementById(id);
 const fmt=x=>x.toLocaleString("es-ES",{maximumFractionDigits:1});
 const ships=[
   {v:1,h:50.3,b:71,fuel:1200,year:2023,flight:1,detail:"Aletas delanteras grandes, próximas al plano de las traseras. La referencia incluye el anillo de separación en caliente del Booster, incorporado después del primer vuelo."},
   {v:2,h:52.1,b:71,fuel:1500,year:2025,flight:7,detail:"La Ship creció 1,8 m. Las aletas delanteras se hicieron más pequeñas y se desplazaron hacia la punta y el lado de acero para reducir el calentamiento."},
   {v:3,h:52.1,b:72.3,fuel:1600,year:2026,flight:12,detail:"Con la misma altura de nave, el rediseño de la propulsión deja más espacio para propelentes. Cambian los actuadores traseros y el Booster integra la sección de separación. Sus tres aletas de rejilla son un 50 % más grandes por unidad."}
 ];
 const canvas=$("ships"),cache=new Map();
 let selected=0,view="ship",yaw,pitch,zoom,spin=false,frame=0,last=0,models,visible=true;
 const pointers=new Map();
 const framing=$("framing");
 framing.oninput=()=>queue();
 new IntersectionObserver(([entry])=>{
   visible=entry.isIntersecting;
   if(visible){last=0;queue();}
 }).observe(canvas);
 function draw(t){
   frame=0;
   if(!visible)return;
   if(spin&&last)yaw+=Math.min(.08,(t-last)/1000)*.48;
   last=t;
   ShipModel.draw(canvas,models,view,yaw,pitch,zoom,+framing.value/100);
   if(spin)queue();
 }
 function queue(){if(!frame)frame=requestAnimationFrame(draw);}
 function rotate(on){spin=on;last=0;$("spin").setAttribute("aria-pressed",on);$("spin").textContent=on?"Pausar giro":"Giro automático";queue();}
 function reset(){yaw=view==="base"?0:view==="shield"?Math.PI+.25:.46;pitch=view==="base"?-Math.PI/2:-.055;zoom=1;framing.value=0;$("focus-label").hidden=true;rotate(false);}
 function press(group,key,value){
   for(const b of $(group).querySelectorAll("button"))b.setAttribute("aria-pressed",b.dataset[key]===String(value));
 }
 function dl(rows){return "<dl>"+rows.map(([k,v])=>"<div><dt>"+k+"</dt><dd>"+v+"</dd></div>").join("")+"</dl>";}
 function update(){
   press("generations","v",selected);press("views","view",view);
   const list=ships.filter(x=>!selected||selected===x.v);
   models=list.map(x=>{
     const k=x.v+(view==="stack"?"stack":"ship");
     if(!cache.has(k))cache.set(k,ShipModel.model(x.v,view,x.h,x.b));
     return {mesh:cache.get(k)};
   });
   $("tags").innerHTML=list.map(x=>'<span><b>V'+x.v+'</b>'+(view==="base"?"3 + 3":fmt(x.h+(view==="stack"?x.b:0))+" m")+"</span>").join("");
   $("guide").textContent=view==="base"?"Vista inferior de la Ship. Las tres toberas exteriores de mayor diámetro son las de vacío. Las tres centrales son atmosféricas.":"Arrastra para girar en dos ejes. Elige una generación para verla en detalle. Los tres modelos comparten el mismo diámetro de 9 m.";
   if(view==="shield")$("guide").textContent="Cara del escudo térmico. Gira la nave para comparar la posición de las aletas delanteras respecto a las losetas.";
   $("guide").textContent+=" Amplía con dos dedos o con + y ajusta el encuadre vertical.";
   $("progress").innerHTML=list.map(x=>'<div><b>V'+x.v+'</b><i style="width:'+100*x.fuel/1600+'%"></i><span>'+fmt(x.fuel)+' t</span></div>').join("")+'<p>Capacidad de propelente de la Ship · V1 a V3 <b>+33,3 %</b></p>';
   $("specs").innerHTML=list.map(x=>'<article><small>'+x.year+' · DESDE F'+x.flight+'</small><h3>Starship V'+x.v+'</h3><strong>'+fmt(x.fuel)+' t</strong><p>Propelente de la Ship</p>'+dl([["Nave",fmt(x.h)+" m"],["Super Heavy",fmt(x.b)+" m"],["Conjunto",fmt(x.h+x.b)+" m"],["Aletas de rejilla",x.v===3?3:4]])+'<p>'+x.detail+'</p></article>').join("");
   reset();
 }
 for(const b of document.querySelectorAll("[data-v]"))b.onclick=()=>{selected=+b.dataset.v;update();};
 for(const b of document.querySelectorAll("[data-view]"))b.onclick=()=>{view=b.dataset.view;update();};
 $("spin").onclick=()=>rotate(!spin);$("reset").onclick=reset;
 function resize(f){zoom=Math.max(.6,Math.min(3,zoom*f));$("focus-label").hidden=zoom<=1;if(zoom<=1)framing.value=0;queue();}
 $("plus").onclick=()=>resize(1.2);$("less").onclick=()=>resize(1/1.2);
 function turn(dx,dy){
   yaw+=dx;pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pitch+dy));rotate(false);
 }
 const distance=()=>{
   const [a,b]=pointers.values();
   return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
 };
 canvas.onpointerdown=e=>{
   if(pointers.size>=2)return;
   canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);rotate(false);
 };
 canvas.onpointermove=e=>{
   const prev=pointers.get(e.pointerId);if(!prev)return;
   const before=pointers.size===2?distance():0;
   pointers.set(e.pointerId,e);
   if(pointers.size===1)turn((e.clientX-prev.clientX)*.013,(e.clientY-prev.clientY)*.008);
   else if(before>1)resize(distance()/before);
 };
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>pointers.delete(e.pointerId);
 canvas.onkeydown=e=>{
   const keys={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]};
   if(keys[e.key])turn(...keys[e.key]);else if(["+","-"].includes(e.key))resize(e.key==="+"?1.2:1/1.2);else return;
   e.preventDefault();
 };
 new ResizeObserver(queue).observe(canvas);update();

 const sl=[
   [185,2080,3630,"Primera generación. La instalación requería 1.550 kg adicionales por motor según la comparativa."],
   [230,1630,2875,"Aumentó el empuje y redujo en 450 kg la masa del motor frente al Raptor 1."],
   [280,1525,1720,"Mayor integración de conductos y protección térmica. La diferencia entre masa instalada y motor baja a 195 kg."]
 ];
 const vac=[200,258,275];
 const layout=[
   ["Raptor Center","13","Super Heavy","Los motores orientables del centro y del anillo intermedio permiten controlar la dirección del empuje."],
   ["Raptor Boost","20","Super Heavy","Motores fijos del perímetro. Junto a los 13 orientables suman 33."],
   ["Raptor atmosférico","3","Ship","Las tres toberas centrales de la nave permiten maniobrar durante el aterrizaje."],
   ["Raptor Vacuum","3","Ship","Las tres toberas exteriores son más anchas para aprovechar la expansión de los gases en el vacío."]
 ];
 let type="sl";
 const metrics=["Empuje","Masa del motor","Masa instalada","Empuje / peso"];
 function family(next){
   type=next;press("families","type",type);
   $("measure").replaceChildren(...metrics.slice(0,type==="sl"?4:1).map((m,i)=>new Option(m,i)));compare();
 }
 function compare(){
   $("metrics").hidden=type==="layout";
   if(type==="layout"){
     $("bars").replaceChildren();$("result").textContent="39 motores en el conjunto de referencia · 33 en Super Heavy y 6 en la Ship.";
     $("cards").innerHTML=layout.map(([name,n,stage,note])=>'<article><small>'+stage+'</small><h3>'+name+'</h3><strong>'+n+' motores</strong><p>'+note+'</p></article>').join("");
     $("method").textContent="Center y Boost identifican posiciones y funciones. No son generaciones adicionales.";return;
   }
   const vacuum=type==="vac",m=+$("measure").value,unit=$("units").value;
   const thrust=x=>unit==="tf"?x:x*9.80665;
   const values=sl.map(([t,mass,total],i)=>[thrust(vacuum?vac[i]:t),mass,total,t*1000/mass]);
   const display=(v,j)=>fmt(v)+[" "+unit," kg"," kg"," ×"][j];
   const name=i=>(vacuum?"RVac ":"Raptor ")+(i+1);
   const max=Math.max(...values.map(x=>x[m]));
   $("units").disabled=m!==0;
   $("bars").innerHTML=values.map((row,i)=>'<div><span>'+name(i)+'</span><i style="width:'+100*row[m]/max+'%"></i><span>'+(vacuum?(i===2?"Meta ":"≈ "):"")+display(row[m],m)+'</span></div>').join("");
   const diff=(values[2][m]/values[0][m]-1)*100;
   $("result").textContent=vacuum?"Estimaciones de vacío de una fuente secundaria. La cifra de RVac 3 es un objetivo pendiente de confirmación.":metrics[m]+" del Raptor 1 al 3 · "+(diff>0?"+":"")+fmt(diff)+" %";
   $("cards").innerHTML=values.map((row,i)=>{
     const label=vacuum?["Estimación","Estimación","Objetivo"][i]:"Nominal · agosto 2024";
     const note=vacuum?["Primera variante de vacío. Se ensayó antes de los vuelos del sistema integrado.","La tobera ampliada mejora la expansión de los gases en altura.","El objetivo indicado no acredita el rendimiento de ninguna unidad en vuelo."][i]:sl[i][3];
     const details=vacuum?[["Entorno","Vacío"],["Masa","Sin verificar"]]:metrics.slice(1).map((s,j)=>[s,display(row[j+1],j+1)]);
     return '<article><small>'+label+'</small><h3>'+name(i)+'</h3><strong>'+display(row[0],0)+'</strong>'+dl(details)+'<p>'+note+'</p></article>';
   }).join("");
   $("method").textContent=vacuum?"Las cifras de vacío no se comparan directamente con el empuje atmosférico. No se asignan las masas de los modelos atmosféricos a los RVac.":"Valores de diseño de agosto de 2024. La ficha de vehículo de SpaceX indica 250 tf por Raptor sin desglosar la generación. Ninguna de estas cifras representa una medición en vuelo. El cociente empuje/peso usa solo la masa del motor. 1 tf equivale a 9,80665 kN.";
 }
 for(const b of document.querySelectorAll("[data-type]"))b.onclick=()=>family(b.dataset.type);
 $("measure").onchange=$("units").onchange=compare;family("sl");
})();
