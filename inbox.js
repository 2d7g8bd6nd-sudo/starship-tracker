(()=>{
 const root=document.getElementById("inbox"),home=document.querySelector('a[href="./alertas.html"]');
 if(!root&&!home)return;
 const add=(parent,tag,text)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
 async function refresh(){
   const cache=await caches.open("tracker-inbox");
   const rows=await Promise.all((await cache.keys()).map(async key=>({key,data:await (await cache.match(key)).json()})));
   const unread=rows.filter(x=>!x.data.read);
   if(!root){
     let badge=home.querySelector(".unread");
     if(!badge)badge=add(home,"span","");
     badge.className="unread";badge.textContent=unread.length?" ("+unread.length+")":"";return;
   }
   root.replaceChildren();
   add(root,"h2","Avisos recibidos · "+unread.length+" sin leer");
   add(root,"p","Historial guardado en este dispositivo desde la activación del registro.");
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
 const render=()=>refresh().catch(()=>{if(root)root.textContent="Historial local no disponible.";});
 render();navigator.serviceWorker?.addEventListener?.("message",e=>{if(e.data==="tracker-inbox")render();});
 if(!root)return;
 function expand(){if(location.hash==="#airspace")document.getElementById("airspace").open=true;}
 expand();window.addEventListener("hashchange",expand);
 window.checkDevice=async()=>{
   const out=document.getElementById("enrolled");
   try{
     const reg=await navigator.serviceWorker.getRegistration();
     const sub=await reg?.pushManager?.getSubscription();
     if(!sub||Notification.permission!=="granted"){out.textContent="Sin suscripción local activa.";return;}
     const res=await fetch("https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev/push/check",{
       method:"POST",body:JSON.stringify({endpoint:sub.endpoint}),credentials:"omit",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(7000)});
     if(!res.ok)throw Error();
     out.textContent=(await res.json()).active?"Este dispositivo está registrado para recibir avisos.":"Este dispositivo no figura en el servidor.";
   }catch{out.textContent="No se ha podido comprobar el registro de este dispositivo.";}
 };
 window.checkDevice();
})();
