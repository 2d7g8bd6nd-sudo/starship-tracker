// Configuración pública. Nunca incluir aquí la clave privada ni las suscripciones.
const applicationServerKey="";
(async()=>{
 const button=document.getElementById("push-toggle"),status=document.getElementById("push-status");
 if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){
   status.textContent="Push no disponible aquí. En iPhone, abre la app instalada desde la pantalla de inicio.";return;
 }
 if(!applicationServerKey){status.textContent="Push pendiente de configurar · los filtros locales siguen disponibles.";return;}
 try{
   await navigator.serviceWorker.register("./service-worker.js");
   const reg=await navigator.serviceWorker.ready;
   let subscription=await reg.pushManager.getSubscription();
   const save=document.getElementById("push-save");
   function refresh(){
     button.textContent=subscription?"Cancelar suscripción":"Permitir avisos";
     save.hidden=!subscription;
     status.textContent=subscription?"Dispositivo suscrito. El envío requiere registrar la suscripción privada en el servidor.":"Sin suscripción en este dispositivo.";
   }
   save.onclick=()=>{
     const blob=new Blob([JSON.stringify(subscription)],{type:"application/json"});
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
