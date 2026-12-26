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
   const anonymous=form.elements.mode.value==="anon";
   const payload={score:Number(form.elements.score.value),anonymous,comment:$("comment").value,website:$("website").value,id,version:"4.1",device:matchMedia("(pointer:coarse)").matches?"mobile":"desktop"};
   if(!anonymous){
     payload.name=$("alias").value.trim();payload.email=$("mail").value.trim();
     if(!payload.name&&!payload.email){status.textContent="Indica un nombre o correo, o elige Anónima.";return;}
   }
   const button=form.querySelector("button");
   if(button.disabled)return;
   button.disabled=true;status.textContent="Enviando…";
   try{
     const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)});
     if(r.status===429){status.textContent="Demasiados intentos. Espera un poco y vuelve a probar.";return;}
     if(!r.ok||!(await r.json()).saved)throw Error();
     form.reset();form.hidden=true;status.textContent="¡Gracias! Tu valoración se ha guardado.";
   }catch{status.textContent="No se pudo confirmar el envío. Conservamos el texto en esta página para que puedas reintentarlo.";}
   finally{button.disabled=false;}
 };
 function close(){
   session++;key="";before=0;login.reset();$("result").replaceChildren();$("stats").replaceChildren();$("panel").hidden=true;login.hidden=false;status.textContent="";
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
 async function load(){
   const seq=++session;status.textContent="Consultando…";
   try{
     const r=await fetch(api+(before?"?before="+before:""),{headers:{Authorization:"Bearer "+key},cache:"no-store",signal:AbortSignal.timeout(12000)});
     if(!r.ok)throw Error();
     const data=await r.json();if(seq!==session)return;
     const stats=$("stats");stats.replaceChildren();
     const n=data.stats.reduce((a,x)=>a+x.total,0);
     add(stats,"strong",n?avg(data.stats.reduce((a,x)=>a+x.mean*x.total,0)/n)+" / 5 · "+n+" valoraciones":"Todavía no hay valoraciones");
     for(const x of data.stats)add(stats,"p","Versión "+x.version+" · "+avg(x.mean)+" / 5 · "+x.total+" opiniones");
     if(!data.configured)add(stats,"small","Correo pendiente de configuración");
     for(const x of data.items){
       const card=add($("result"),"article","");
       add(card,"strong",x.score+" / 5 · "+(x.name||x.email||"Anónimo"));
       add(card,"p",x.comment||"Sin comentario");
       if(x.email)add(card,"a","Responder por correo").href="mailto:"+encodeURIComponent(x.email);
       add(card,"p",new Date(x.at).toLocaleString("es-ES")+" · "+x.device+" · v"+x.version);
       add(card,"small",x.sent?"Correo aceptado por el proveedor":x.attempts>=6?"Envío fallido":"Aviso pendiente");
       before=x.seq;
     }
     $("more").hidden=data.items.length<25;login.hidden=true;$("panel").hidden=false;status.textContent="";
   }catch{if(seq===session){close();status.textContent="No se pudo abrir el panel. Comprueba la clave y la conexión.";}}
 }
 login.onsubmit=e=>{e.preventDefault();key=$("token").value.trim();login.reset();load();};
 $("more").onclick=load;
})();
