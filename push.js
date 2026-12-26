// Configuración pública. Nunca incluir aquí la clave privada ni las suscripciones.

(async()=>{
 const button=document.getElementById("push-toggle"),status=document.getElementById("push-status");
 if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){
   status.textContent="Push no disponible aquí. En iPhone, abre la app instalada desde la pantalla de inicio.";return;
 }
 const test=document.getElementById("push-test"),result=document.getElementById("push-result");
 if(test&&result){
   test.hidden=false;
   test.onclick=async()=>{
     test.disabled=true;
     try{
       const permission=Notification.permission==="default"?await Notification.requestPermission():Notification.permission;
       if(permission!=="granted"){result.textContent="Activa las notificaciones en los ajustes de este dispositivo para probarlas.";return;}
       await navigator.serviceWorker.register("./service-worker.js");
       const reg=await navigator.serviceWorker.ready;
       await reg.showNotification("Starship Tracker",{body:"Prueba local de avisos",tag:"local-test"});
       result.textContent="Prueba solicitada en este dispositivo. El envío remoto se comprueba por separado.";
     }catch{result.textContent="No se pudo mostrar el aviso local. Revisa los permisos y la conexión.";}
     finally{test.disabled=false;}
   };
 }
 const base="https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev/push";
 const el=id=>document.getElementById("push-"+id);
 const form=el("login"),choices=el("choices"),send=el("send"),remove=el("remove"),close=el("close");
 let token="",config,reg,busy=false;
 const note=s=>status.textContent=s;
 async function call(method="GET",payload,path=""){
   const res=await fetch(base+path,{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
     body:payload?JSON.stringify(payload):undefined,credentials:"omit",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
   if(!res.ok)throw Error(String(res.status));
   return res.json();
 }
 function locked(){
   config=null;token="";form.hidden=false;
   button.hidden=choices.hidden=send.hidden=remove.hidden=close.hidden=true;
   note("Conecta tu clave personal para gestionar los avisos remotos.");
 }
 function paint(){
   form.hidden=true;close.hidden=button.hidden=choices.hidden=false;
   send.hidden=remove.hidden=!config.active;
   button.textContent=config.active?"Guardar en este dispositivo":"Activar en este dispositivo";
 }
 async function action(run){
   if(busy)return;
   busy=true;
   const controls=[button,send,remove,close,...form.querySelectorAll("button")];
   controls.forEach(b=>b.disabled=true);
   try{await run();}
   catch(e){
     if(!config||e.message==="401")locked();
     note(({"401":"Clave incorrecta.","409":"Revisa el dispositivo registrado. Vuelve a conectar para actualizar su estado.",
       "422":"Suscripción o proveedor incompatible.","429":"Espera 30 segundos antes de repetir la prueba.",
       "502":"El proveedor rechazó la prueba. Vuelve a registrar el dispositivo.",
       "503":"La conexión privada aún no está configurada."})[e.message]||"No se pudo completar la operación. Revisa la conexión y los permisos.");
   }finally{controls.forEach(b=>b.disabled=false);busy=false;}
 }
 locked();
 form.onsubmit=e=>{
   e.preventDefault();
   action(async()=>{
     token=el("key").value.trim();el("key").value="";
     note("Consultando la suscripción…");
     const response=await call();
     await navigator.serviceWorker.register("./service-worker.js");
     reg=await navigator.serviceWorker.ready;
     config=response;
     el("units").value=(config.units||[]).join(", ");
     choices.querySelectorAll("input[type=checkbox]").forEach(x=>x.checked=config.categories?.includes(x.value)??true);
     paint();
     note(config.active?"Hay un dispositivo registrado. Guardar aquí puede sustituirlo.":"Conectado. Elige los avisos que quieres recibir.");
   });
 };
 button.onclick=()=>action(async()=>{
   const categories=[...choices.querySelectorAll("input:checked")].map(x=>x.value);
   if(!categories.length){note("Elige al menos una categoría.");return;}
   if(await Notification.requestPermission()!=="granted"){note("Permiso de notificaciones no concedido.");return;}
   const key=config.applicationServerKey;
   const bytes=Uint8Array.from(atob(key.replace(/-/g,"+").replace(/_/g,"/")+"="),c=>c.charCodeAt(0));
   let sub=await reg.pushManager.getSubscription();
   if(sub?.options?.applicationServerKey){
     const old=new Uint8Array(sub.options.applicationServerKey);
     if(old.length!==bytes.length||old.some((n,i)=>n!==bytes[i])){
       if(!confirm("¿Renovar la suscripción anterior de este dispositivo?"))return;
       await sub.unsubscribe();sub=null;
     }
   }
   sub??=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
   const units=el("units").value.toUpperCase().split(/[, ]+/).filter(Boolean);
   if(units.some(x=>!/^[BS]\d{1,4}$/.test(x))){note("Usa códigos separados por comas, por ejemplo S44, B25.");return;}
   const data={...sub.toJSON(),categories,units,applicationServerKey:key};
   try{await call("PUT",data);}
   catch(e){
     if(e.message!=="409")throw e;
     if(!confirm("¿Sustituir el dispositivo que recibía los avisos por este?")){note("Se conserva el dispositivo anterior.");return;}
     await call("PUT",{...data,replace:true});
   }
   config.active=true;paint();window.checkDevice?.();
   note("Dispositivo registrado. Pulsa «Probar aviso remoto» para comprobar la entrega.");
 });
 send.onclick=()=>action(async()=>{
   await call("POST",null,"/test");
   note("El proveedor ha aceptado la prueba. Comprueba el aviso en el dispositivo registrado.");
 });
 remove.onclick=()=>action(async()=>{
   if(!confirm("¿Desactivar los avisos del dispositivo registrado?"))return;
   await call("DELETE");config.active=false;paint();note("Avisos remotos desactivados.");
   const sub=await reg.pushManager.getSubscription();
   if(sub)await sub.unsubscribe();window.checkDevice?.();
 });
 close.onclick=locked;
 window.addEventListener?.("pagehide",locked);
})();
document.getElementById("use-stars")?.addEventListener("click",()=>{
 const note=document.getElementById("star-note");
 try{
   const saved=JSON.parse(localStorage.getItem("starship-tracker-favorites-v1")||"[]");
   const ids=new Set();
   for(const v of saved){
     const m=/^(Booster|Ship) (\d{1,4})$/.exec(v.id);
     if(m)ids.add(m[1][0]+m[2]);
   }
   if(ids.size)document.getElementById("push-units").value=[...ids].join(", ");
   note.textContent=ids.size?"Filtro preparado. Guarda los avisos para aplicarlo.":"Guarda vehículos en el buscador para usar este filtro.";
 }catch{note.textContent="No se pudieron leer los favoritos.";}
});
