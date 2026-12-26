(()=>{
 const root=document.getElementById("inbox"),home=document.querySelector('a[href="./alertas.html"]');
 if(!root&&!home)return;
 const add=(parent,tag,text)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
 async function refresh(){
   const cache=await caches.open("tracker-inbox");
   const rows=(await Promise.all((await cache.keys()).map(async key=>{
     try{
       const data=await (await cache.match(key.url)).json();
       if(typeof data?.path==="string"&&typeof data.title==="string"&&Number.isFinite(data.at))return {key:key.url,data};
     }catch{}
     return null;
   }))).filter(Boolean);
   const unread=rows.filter(x=>!x.data.read);
   if(!root){
     let badge=home.querySelector(".unread");
     if(!badge)badge=add(home,"span","");
     badge.className="unread";badge.textContent=unread.length?" ("+unread.length+")":"";return;
   }
   const newest=rows.reduce((t,x)=>Math.max(t,x.data.at),0);
   document.getElementById("last-notice").textContent=newest?"Último aviso recibido · "+new Date(newest).toLocaleString("es-ES"):"Sin avisos recibidos en el historial local.";
   root.replaceChildren();
   add(root,"h2","Avisos recibidos · "+unread.length+" sin leer");
   add(root,"p","Historial guardado en este dispositivo desde la activación del registro.");
   const id=new URL(location.href).searchParams.get("notice");
   const selected=id&&rows.find(x=>x.data.path==="alertas.html?notice="+id+"#inbox");
   if(selected){
     const {access,title,destination}=selected.data;
     const card=add(root,"article","");
     add(card,"h3",title);
     if(!access){
       add(card,"small","Recibido el "+new Date(selected.data.at).toLocaleString("es-ES",{timeZone:"Europe/Madrid"})+" · Madrid");
       if(selected.data.body&&selected.data.body!==title)add(card,"p",selected.data.body);
       if(destination&&new URL(destination,location.href).origin===location.origin)
         add(card,"a","Abrir la información relacionada →").href=destination;
     }else{
     add(card,"small","Consulta municipal · "+new Date(access.at).toLocaleString("es-ES",{timeZone:"Europe/Madrid"})+" Madrid");
     for(const [name,from,to] of access.rows){
       add(card,"h4",name);
       const order=name!=="Playa"&&name!=="Carretera";
       add(card,"p",(order?"Salió del listado · ":"Antes · ")+from);
       add(card,"strong",(order?"Se añadió · ":"En ese momento · ")+to);
     }
     add(card,"p","Registro histórico. Las horas del texto original corresponden a Texas. Comprueba la vigencia antes de desplazarte.");
     add(card,"a","Consultar el aviso oficial de Starbase ↗").href="https://www.starbase.texas.gov/beach-road-access";
     add(card,"p","");
     add(card,"a","Ver carretera y playa").href="./starbase.html#access";
     if(destination&&destination!=="starbase.html#access"&&new URL(destination,location.href).origin===location.origin)
       add(card,"a"," · Ver también la actualización de misión o alertas").href=destination;
     }
   }else if(id){
     add(root,"p","El detalle no está disponible en este dispositivo.");
     add(root,"a","Consultar las últimas noticias").href="#news-list";
   }
   const mark=({key,data})=>cache.put(key,Response.json({...data,read:true}));
   if(unread.length)add(root,"button","Marcar todos como leídos").onclick=async()=>{await Promise.all(unread.map(mark));refresh();};
   const ol=add(root,"ol","");
   for(const item of rows.sort((a,b)=>b.data.at-a.data.at)){
     const {data}=item,li=add(ol,"li",new Date(data.at).toLocaleString("es-ES")+" · ");
     const a=add(li,"a",(data.read?"":"Nuevo · ")+data.title);
     const url=new URL(data.path,location.href);
     if(url.origin===location.origin)a.href=url;
     a.onclick=async e=>{e.preventDefault();await mark(item);location.assign(a.href);refresh();};
   }
 }
 const render=()=>refresh().catch(()=>{if(root){root.textContent="Historial local no disponible.";document.getElementById("last-notice").textContent="Último aviso sin verificar."; }});
 render();navigator.serviceWorker?.addEventListener?.("message",e=>{if(e.data==="tracker-inbox")render();});
 if(!root)return;
 function expand(){if(location.hash==="#airspace")document.getElementById("airspace").open=true;}
 expand();window.addEventListener("hashchange",expand);
 const button=document.getElementById("device-refresh");
 let request=0;
 window.checkDevice=async()=>{
   const seq=++request,out=document.getElementById("enrolled");
   const finish=(message,active=false)=>{
     if(seq!==request)return;
     out.textContent=message;out.dataset.active=String(active);
     document.getElementById("device-time").textContent="Última comprobación · "+new Date().toLocaleString("es-ES");
     button.disabled=false;
   };
   button.disabled=true;
   try{
     if(!navigator.serviceWorker||!("Notification" in window)||!("PushManager" in window))
       return finish("Avisos no disponibles en este navegador. En iPhone, abre la app desde la pantalla de inicio.");
     if(Notification.permission==="denied")return finish("Notificaciones bloqueadas en los ajustes de este dispositivo.");
     const reg=await navigator.serviceWorker.getRegistration();
     const sub=await reg?.pushManager?.getSubscription();
     if(!sub||Notification.permission!=="granted")return finish("Sin suscripción local activa.");
     const res=await fetch("https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev/push/check",{
       method:"POST",body:JSON.stringify({endpoint:sub.endpoint}),credentials:"omit",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(7000)});
     if(!res.ok)throw Error();
     const {active}=await res.json();
     if(typeof active!=="boolean")throw Error();
     finish(active?"Avisos activos en este dispositivo.":"Este dispositivo no figura en el servidor.",active);
   }catch{finish("Registro sin verificar. Comprueba la conexión e inténtalo de nuevo.");}
 };
 function update(){render();window.checkDevice();}
 button.onclick=update;
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)update();});
 window.addEventListener("pageshow",e=>{if(e.persisted)update();});
 window.checkDevice();
})();
