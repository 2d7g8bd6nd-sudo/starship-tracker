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
 let applicationServerKey;
 try{
   const response=await fetch("./data/push-config.json",{cache:"no-store",signal:AbortSignal.timeout(6000)});
   if(!response.ok)throw Error();
   const key=(await response.json()).applicationServerKey;
   if(typeof key==="string"&&/^[A-Za-z0-9_-]{87}$/.test(key)){
     const bytes=Uint8Array.from(atob(key.replace(/-/g,"+").replace(/_/g,"/")+"="),c=>c.charCodeAt(0));
     if(bytes.length===65&&bytes[0]===4)applicationServerKey=bytes;
   }
 }catch{status.textContent="Configuración push no disponible. Revisa la conexión.";return;}
 if(!applicationServerKey){status.textContent="Push pendiente de configurar · los filtros locales siguen disponibles.";return;}
 try{
   await navigator.serviceWorker.register("./service-worker.js");
   const reg=await navigator.serviceWorker.ready;
   let subscription=await reg.pushManager.getSubscription();
   const save=document.getElementById("push-save");
   const choices=document.getElementById("push-choices");
   const fields=[...choices.querySelectorAll("input")];
   const categories=()=>fields.filter(x=>x.checked).map(x=>x.value);
   try{
     const saved=JSON.parse(localStorage.getItem("push.categories"));
     if(Array.isArray(saved))fields.forEach(x=>x.checked=saved.includes(x.value));
   }catch{}
   choices.onchange=()=>{
     try{localStorage.setItem("push.categories",JSON.stringify(categories()));}catch{}
     status.textContent="Para aplicar la selección, guarda y actualiza la suscripción privada en el servidor.";
   };
   function refresh(){
     choices.hidden=!subscription;
     button.textContent=subscription?"Cancelar suscripción":"Permitir avisos";
     save.hidden=!subscription;
     status.textContent=subscription?"Dispositivo suscrito. El envío requiere registrar la suscripción privada en el servidor.":"Sin suscripción en este dispositivo.";
   }
   save.onclick=()=>{
     const blob=new Blob([JSON.stringify({...subscription.toJSON(),categories:categories()})],{type:"application/json"});
     const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="subscription.private.json";a.click();
     setTimeout(()=>URL.revokeObjectURL(a.href),5000);
   };
   refresh();button.hidden=false;
   button.onclick=async()=>{
     button.disabled=true;
     try{
       if(subscription)await subscription.unsubscribe();
       else if(await Notification.requestPermission()==="granted")
         await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
       else {status.textContent="Permiso de notificaciones no concedido.";return;}
       subscription=await reg.pushManager.getSubscription();refresh();
     }catch{status.textContent="No se pudo modificar la suscripción. Revisa los permisos y la conexión.";}
     finally{button.disabled=false;}
   };
 }catch{status.textContent="No se pudo iniciar el servicio de avisos.";}
})();
