(()=>{
 const $=id=>document.getElementById(id);
 function add(root,tag,text){const n=document.createElement(tag);n.textContent=text;root.append(n);return n;}
 function meter(root,n,max){
   const el=add(root,"progress",n+" / "+max);el.max=max;el.value=n;
   el.setAttribute("aria-label",n+" de "+max);
 }
 // Only numerically explicit attempts from the linked SpaceX flight reports.
 const observations=[
   [7,"Retorno",12,13,"Un motor no se reencendió para el retorno."],
   [7,"Aterrizaje",13,13,"Se reencendió también el motor que faltó en el retorno."],
   [14,"Retorno",31,33,"Dos motores no se reencendieron."],
   [14,"Aterrizaje",11,13,"Fase de alto empuje. Después se redujo el número de motores."],
   [14,"Inserción",1,1,"Primer encendido de inserción orbital de la Ship."],
   [15,"Retorno",32,33,"Un motor no se reencendió. El encendido terminó antes de lo previsto."],
   [15,"Inserción",1,1,"Reencendido de un motor de la Ship para entrar en órbita."]
 ];
 const gen=id=>id<=6?"V1":id<=11?"V2":id<=16?"V3":"Sin clasificar";
 const matches=id=>!$("generation").value||gen(id)===$("generation").value;
 function burns(){
   let n=0,total=0;
   const box=$("burns");box.replaceChildren();
   for(const [id,type,done,planned,note] of observations){
     if(!matches(id)||$("burn").value&&$("burn").value!==type)continue;
     n+=done;total+=planned;
     const row=add(box,"article","");
     add(row,"a","F"+id+" · "+gen(id)+" · "+type+" ↗").href="https://www.spacex.com/launches/starship-flight-"+id+"/";
     add(row,"b",done+" de "+planned);meter(row,done,planned);add(row,"p",note);
   }
   $("ratio").textContent=total?n+" de "+total+" · "+(100*n/total).toLocaleString("es-ES",{maximumFractionDigits:1})+" % · "+(total-n)+" encendidos no logrados":"Sin recuentos verificados para esta selección.";
 }
 for(const [name,n] of [["V1 · ≈15 t",15],["V2 · ≈35 t",35],["V3 · 100 t o más",100]]){
   add($("payload"),"b",name);meter($("payload"),n,100);
 }
 let flights=[];
 function history(){
   const out=$("evolution"),query=$("outcome").value;out.replaceChildren();
   for(const f of flights){
     const result=f.stages.map(s=>s.name+" · "+s.result).join(" / ");
     const notes=f.comparison.timeline.filter(t=>/reencendido|reignite/i.test(t[1])).map(t=>t[1]);
     const relight=notes.length||observations.some(x=>x[0]===f.id);
     if(!matches(f.id)||(query==="Reencendido"?!relight:!result.toLowerCase().includes(query.toLowerCase())))continue;
     const row=add(out,"article","");
     add(row,"small",f.date+" · "+gen(f.id));add(row,"b",f.name+" · "+f.summary);add(row,"p",result);
     const cargo=f.comparison.stats.find(s=>s[0]==="Carga desplegada");
     if(cargo)add(row,"p","Carga desplegada · "+cargo[1]);
     for(const label of notes)add(row,"small",label);
     add(row,"a","Comparar con otro vuelo →").href="./compare.html?a="+f.id+"&b="+(f.id===flights.at(-1).id?flights[0].id:flights.at(-1).id);
     add(row,"a","Fuente ↗").href=f.url;
   }
   if(!out.children.length)add(out,"p","Sin resultados en el catálogo para este filtro.");
 }
 $("generation").onchange=()=>{burns();history();};$("burn").onchange=burns;$("outcome").onchange=history;burns();
 trackerData("flights").then(d=>{flights=d.flights;history();}).catch(()=>{$("evolution").textContent="Catálogo no disponible.";});
})();
