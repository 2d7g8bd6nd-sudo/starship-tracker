// Only use an explicit webcast on the current SpaceX mission record.
(()=>{
 "use strict";
 const $=id=>document.getElementById(id);
 const link=$("official-stream"),state=$("stream-state"),open=$("stream-open"),alert=$("stream-alert");
 const fallback="https://www.spacex.com/launches/";
 let last="",notified="",enabled=false;
 function parse(value){
   if(typeof value!=="string")return;
   try{
     const u=new URL(value);
     if(u.protocol!=="https:"||u.port||u.username||u.password)return;
     const host=u.hostname.replace(/^www\./,""),path=u.pathname;
     if(["x.com","twitter.com"].includes(host)&&/^\/(SpaceX\/status\/\d+|i\/broadcasts\/[a-z0-9]+)\/?$/i.test(path))return {url:u.origin+path};
     if(host==="spacex.com"&&/^\/(launches|live)\/starship[-\w]+\/?$/.test(path))return {url:u.origin+path,mission:true};
     const id=host==="youtu.be"?path.slice(1):host==="youtube.com"?
       (path==="/watch"?u.searchParams.get("v"):path.match(/^\/(?:live|embed)\/([\w-]+)$/)?.[1]):null;
     if(id&&/^[\w-]{11}$/.test(id))return {url:"https://www.youtube.com/watch?v="+id,id};
   }catch{}
 }
 window.trackerMedia=parse;
 if(!link)return;
 function sync(){
   const s=window.missionClock||{};
   const current=s.flight&&!s.cached&&!s.disconnected&&Date.now()-s.checked<20000&&
     ["pending","scheduled","elapsed","hold","launched"].includes(s.phase);
   const raw=current?s.webcast:null;
   const media=parse(raw?.url);
   const key=JSON.stringify([s.flight,s.id,media?.url]);
   if(last!==key){
     $("official-frame")?.remove();last=key;
     link.href=media?.url||fallback;
     link.textContent=!media?"Lanzamientos de SpaceX ↗":media.mission?"Ficha de SpaceX ↗":"Abrir emisión oficial ↗";
     open.hidden=!media?.id;
   }
   const live=media&&raw.live;
   const msg=live?"SpaceX indica emisión en directo · F"+s.flight:media?"Enlace publicado · directo sin confirmar":"Sin emisión confirmada";
   if(state.textContent!==msg)state.textContent=msg;
   if(live&&enabled&&notified!==key){
     notified=key;
     const tell=()=>navigator.serviceWorker?.getRegistration().then(reg=>reg?.showNotification("Starship Tracker",{
       body:msg,tag:"webcast-"+s.flight,data:{path:"mission.html?launch=1"}
     })).catch(()=>{});
     if(window.Notification?.permission==="granted")tell();
   }
   open.onclick=()=>{
     if(!media?.id)return;
     if($("official-frame"))return $("official-frame").remove();
     $("show-video").click();
     $("video-form").closest("details").open=false;
     const f=document.createElement("iframe");f.id="official-frame";f.title="Emisión de SpaceX";
     f.src="https://www.youtube-nocookie.com/embed/"+media.id;f.allowFullscreen=true;
     $("live-video").append(f);
   };
 }
 alert.onclick=async()=>{
   if(!enabled){
     try{
       if(!navigator.serviceWorker||!window.Notification||await Notification.requestPermission()!=="granted")throw Error();
       if(!await navigator.serviceWorker.getRegistration())await navigator.serviceWorker.register("./service-worker.js");
       await navigator.serviceWorker.ready;
     }catch{alert.textContent="Avisos no disponibles · Reintentar";return;}
   }
   enabled=!enabled;alert.setAttribute("aria-pressed",String(enabled));
   alert.textContent=enabled?"Aviso activo con esta página abierta · Desactivar":"Avisarme aquí al comenzar";sync();
 };
 window.addEventListener("missionclock",sync);sync();
})();
