(()=>{
 const $=id=>document.getElementById(id);
 const api="https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev/reviews";
 const form=$("review"),status=$("status"),login=$("login");
 const add=(parent,tag,text)=>{const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;};
 let id=crypto.randomUUID(),key="",before=0,session=0;
 for(let i=0;i<=5;i++){
   const label=add($("stars"),"label",""),radio=add(label,"input","");
   radio.type="radio";radio.name="score";radio.value=i;radio.required=true;
   radio.setAttribute("aria-label",i+" de 5");
   add(label,"span",i?"★":"0");
   radio.onchange=()=>{
     $("rating").textContent=i+" de 5 estrellas";
     $("stars").querySelectorAll("span").forEach((el,n)=>el.classList.toggle("lit",n>0&&n<=i));
   };
 }
 form.oninput=()=>{
   id=crypto.randomUUID();
   $("count").textContent=$("comment").value.length+" / 1000";
   const anon=form.elements.mode.value==="anon";
   $("contact").hidden=anon;
   for(const node of [$("alias"),$("mail")]){node.disabled=anon;if(anon)node.value="";}
 };
 form.onsubmit=async e=>{
   e.preventDefault();
   const page=session;
   const anonymous=form.elements.mode.value==="anon";
   const payload={score:Number(form.elements.score.value),anonymous,comment:$("comment").value,website:$("website").value,id,version:"4.2",topic:$("topic").value,device:matchMedia("(pointer:coarse)").matches?"mobile":"desktop"};
   if(!anonymous){
     payload.name=$("alias").value.trim();payload.email=$("mail").value.trim();
     if(!payload.name&&!payload.email){status.textContent="Indica un nombre o correo, o elige Anónima.";return;}
   }
   const button=form.querySelector("button");
   if(button.disabled)return;
   for(const field of form.elements)field.disabled=true;status.textContent="Enviando…";
   try{
     const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)});
     if(page!==session)return;
     if(r.status===429){status.textContent="Demasiados intentos. Espera un poco y vuelve a probar.";return;}
     if(!r.ok||!(await r.json()).saved)throw Error();
     if(page!==session)return;
     form.reset();form.hidden=true;
     $("rating").textContent="Elige una puntuación";
     $("stars").querySelectorAll("span").forEach(s=>s.classList.remove("lit"));
     status.textContent="¡Gracias! Tu valoración se ha guardado.";
     status.tabIndex=-1;status.focus();
     id=crypto.randomUUID();
   }catch{if(page===session)status.textContent="No se pudo confirmar el envío. Conservamos el texto en esta página para que puedas reintentarlo.";}
   finally{
     for(const field of form.elements)field.disabled=false;
     const anon=form.elements.mode.value==="anon";
     $("contact").hidden=anon;$("alias").disabled=$("mail").disabled=anon;
     $("count").textContent=$("comment").value.length+" / 1000";
   }
 };
 function close(){
   session++;key="";before=0;$("filter").value="";busy(false);login.reset();$("result").replaceChildren();$("stats").replaceChildren();$("panel").hidden=true;login.hidden=false;status.textContent="";
 }
 function route(){
   const admin=location.hash==="#privado";
   close();form.hidden=admin;login.hidden=!admin;
   $("tag").textContent=admin?"ACCESO PRIVADO":"TU OPINIÓN";
   document.querySelector("h1").textContent=admin?"Valoraciones":"¿Qué te parece Starship Tracker?";
   $("switch").textContent=admin?"Volver al formulario":"Panel privado";
   $("switch").href=admin?"./valorar.html":"./valorar.html#privado";
 }
 window.addEventListener("hashchange",route);window.addEventListener("pagehide",()=>{if(location.hash==="#privado")close();});route();
 $("exit").onclick=close;
 const avg=n=>n.toLocaleString("es-ES",{maximumFractionDigits:2});
 function bar(parent,label,value,max,legend,extra=""){
   const row=add(parent,"div","");
   row.className="bar "+extra;
   add(row,"span",label);
   const track=add(row,"span","");track.className="track";
   add(track,"i","").style.width=(max?100*value/max:0)+"%";
   add(row,"span",legend);
 }
 function summary(data){
   const stats=$("stats");stats.replaceChildren();
   const n=data.stats.reduce((a,x)=>a+x.total,0);
   add(stats,"strong",n?avg(data.stats.reduce((a,x)=>a+x.mean*x.total,0)/n)+" / 5 · "+n+(n===1?" valoración":" valoraciones"):"Todavía no hay valoraciones");
   const pending=data.counts?.find(c=>c.label==="Pendiente")?.total||0;
   if(data.counts)add(stats,"p",pending===1?"1 opinión pendiente":pending+" opiniones pendientes");
   if(n&&data.distribution){
     add(stats,"h2","Puntuaciones");
     for(let score=5;score>=0;score--){
       const total=data.distribution.find(x=>x.score===score)?.total||0;
       bar(stats,score+" ★",total,n,total);
     }
   }
   if(n)add(stats,"h2","Media por versión");
   for(const x of data.stats.slice().sort((a,b)=>a.version.localeCompare(b.version,"es",{numeric:true})))
     bar(stats,"v"+x.version,x.mean,5,avg(x.mean)+" / 5 · "+x.total+" op.","version");
   if(!data.configured)add(stats,"small","Correo pendiente de configuración");
   return pending;
 }
 function busy(value){
   for(const x of [$("filter"),$("refresh"),$("more"),login.querySelector("button"),...$("result").querySelectorAll("select")])x.disabled=value;
 }
 async function request(url,opts={}){
   const r=await fetch(url,{headers:{Authorization:"Bearer "+key,...(opts.body?{"Content-Type":"application/json"}:{})},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000),...opts});
   if(!r.ok)throw Error(String(r.status));
   return r.json();
 }
 function card(x){
   const node=add($("result"),"article","");
   add(node,"small","#"+String(x.seq).padStart(3,"0")+" · "+(x.topic||"General"));
   add(node,"p",x.score+" / 5 · "+(x.name||x.email||"Anónimo")).style.fontWeight="bold";
   add(node,"p",x.comment||"Sin comentario");
   if(x.email)add(node,"a","Responder por correo").href="mailto:"+encodeURIComponent(x.email);
   add(node,"p",new Date(x.at).toLocaleString("es-ES",{timeZone:"Europe/Madrid"})+" Madrid · "+x.device+" · v"+x.version);
   add(node,"small",x.sent?"Correo aceptado por el proveedor":x.attempts>=6?"Envío fallido":"Aviso pendiente");
   if(!x.state)return;
   const field=add(node,"select","");
   field.setAttribute("aria-label","Estado de la valoración "+x.seq);
   for(const state of ["Pendiente","Leída","Resuelta"])add(field,"option",state);
   field.value=x.state;
   field.onchange=async()=>{
     const seq=++session;
     busy(true);status.textContent="Guardando…";
     try{
       const item=await request(api,{method:"PUT",body:JSON.stringify({seq:x.seq,state:field.value})});
       if(seq!==session)return;
       if(item.state!==field.value)throw Error();
       if($("filter").value)return load();
       const count=$("stats").querySelector("p");
       pending+=Number(item.state==="Pendiente")-Number(x.state==="Pendiente");
       if(count)count.textContent=pending===1?"1 opinión pendiente":pending+" opiniones pendientes";
       x.state=item.state;status.textContent="Estado actualizado.";
     }catch(e){
       if(seq!==session)return;
       field.value=x.state;
       if(e.message==="401")close();
       status.textContent="No se pudo confirmar el cambio. Vuelve a consultar las valoraciones.";
     }finally{if(seq===session)busy(false);}
   };
 }
 let pending=0;
 async function load(append=false){
   const seq=++session;status.textContent="Consultando…";busy(true);
   const params=new URLSearchParams();
   if(append&&before)params.set("before",before);
   if($("filter").value)params.set("state",$("filter").value);
   try{
     const data=await request(api+(params.size?"?"+params:""));
     if(seq!==session)return;
     pending=summary(data);
     if(!append){$("result").replaceChildren();before=0;}
     for(const x of data.items){card(x);before=x.seq;}
     if(!before)add($("result"),"p","No hay opiniones con este filtro.");
     $("more").hidden=data.items.length<25;login.hidden=true;$("panel").hidden=false;status.textContent="";
   }catch(e){
     if(seq!==session)return;
     if(e.message==="401"||$("panel").hidden){close();status.textContent="No se pudo abrir el panel. Comprueba la clave y la conexión.";}
     else{if(!append){$("result").replaceChildren();$("more").hidden=true;}status.textContent="Sin conexión. Pulsa Actualizar para reintentar.";}
   }finally{if(seq===session)busy(false);}
 }
 login.onsubmit=e=>{e.preventDefault();key=$("token").value.trim();login.reset();load();};
 $("more").onclick=()=>load(true);
 $("refresh").onclick=$("filter").onchange=()=>load();
})();
