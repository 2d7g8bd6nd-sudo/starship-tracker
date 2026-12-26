(async()=>{
 "use strict";
 const $=id=>document.getElementById(id);
 // Configure a trusted HTTPS endpoint at deployment. Never derive it from a link.
 const base="https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev";
 const endpoint=base+"/profile";
 const key="tracker.preferences",stars="starship-tracker-favorites-v1";
 let token="",revision=-1,baseline="",pending=false,session=0,conflict=false;
 const note=s=>$("sync-info").textContent=s;
 const recorder=$("recorder-status");
 async function probe(retry=false){
   try{
     const response=await fetch(base+"/status",{cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(retry?7000:15000)});
     if(!response.ok)throw Error();
     const {profile,recorder:r}=await response.json();
     const labels={scheduled:"Lanzamiento programado",hold:"Cuenta atrás en pausa",unverified:"Intento pendiente de confirmación",waiting:"En espera de una misión",offline:"Contador sin conexión",stale:"Contador desactualizado","no-gps":"Esperando GPS válido",recording:"Recibiendo GPS"};
     const age=Date.now()-Date.parse(r?.checked_at);
     recorder.textContent=age>=-5000&&age<150000&&labels[r?.state]?
       labels[r.state]+(r.flight?" · Flight "+r.flight:"")+(r.source?" · "+r.source:"")+" · "+new Date(r.checked_at).toLocaleTimeString("es-ES"):"Sin comprobación reciente";
     return profile===true;
   }catch{
     if(retry){
       recorder.textContent="Volviendo a consultar el grabador…";
       note("La conexión está tardando. Reintentando…");
       return probe(false);
     }
     recorder.textContent="Grabador remoto sin verificar";return false;
   }
 }
 note("Comprobando disponibilidad…");
 const enabled=await probe(true);
 setInterval(async()=>{
   if(!document.hidden&&await probe()&&!token&&$("connect").hidden){
     $("connect").hidden=false;note("Servidor disponible. Introduce tu clave para sincronizar.");
   }
 },60000);
 if(!enabled)note("Sin conexión privada disponible. Puedes transferir tus ajustes con el archivo de arriba.");
 else note("Servidor disponible. Introduce tu clave para sincronizar.");
 $("connect").hidden=!enabled;
 function local(){
   const p=JSON.parse(localStorage.getItem(key)||"{}");
   return {settings:{units:p.units||"si",theme:p.theme||"dark",news:p.news!==false,facts:p.facts!==false,favorites:!!p.favorites,action:p.action||"mission"},
    stars:JSON.parse(localStorage.getItem(stars)||"[]").map(({id,label,type})=>({id,label,type}))};
 }
 function apply(profile){
   localStorage.setItem(key,JSON.stringify(profile.settings));localStorage.setItem(stars,JSON.stringify(profile.stars));
   window.dispatchEvent(new Event("profileloaded"));baseline=JSON.stringify(local());
 }
 async function request(profile){
   const res=await fetch(endpoint,{method:profile?"PUT":"GET",cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(15000),
     headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},body:profile?JSON.stringify({revision,profile}):undefined});
   if(!res.ok)throw Error(String(res.status));return res.json();
 }
 function locked(){
   conflict=true;$("resolve").hidden=false;
   note("Los perfiles son distintos. Elige la copia que quieres conservar antes de sincronizar.");
 }
 async function sync(choice){
   if(!token||pending||conflict&&!choice)return;
   pending=true;const attempt=session;
   try{
     const mine=local(),snapshot=JSON.stringify(mine);
     const remote=await request();
     if(attempt===session)$("gps-export").hidden=false;
     if(attempt!==session)return;
     if(snapshot!==JSON.stringify(local()))return;
     const different=JSON.stringify(remote.profile)!==snapshot;
     if(remote.profile&&different&&(revision<0||remote.revision!==revision&&snapshot!==baseline)&&!choice){
       revision=remote.revision;return locked();
     }
     if(choice&&revision!==remote.revision){revision=remote.revision;return locked();}
     revision=remote.revision;
     if(choice==="download"||(!choice&&remote.profile&&snapshot===baseline&&different)){
       apply(remote.profile);
     }else if(different){
       const result=await request(mine);
       if(attempt!==session)return;
       revision=result.revision;baseline=snapshot;
     }else baseline=snapshot;
     conflict=false;$("resolve").hidden=true;
     note("Perfil sincronizado · revisión "+revision+" · mientras esta pantalla esté abierta.");
   }catch(e){
     if(attempt!==session)return;
     if(e.message==="409")locked();
     else if(e.message==="401"){disconnect();note("Clave no válida.");}
     else note("No se pudo sincronizar. Los ajustes locales se conservan.");
   }finally{if(session===attempt)pending=false;}
 }
 $("gps-export").onsubmit=async e=>{
   e.preventDefault();
   const flight=$("gps-flight").valueAsNumber,button=$("gps-save"),attempt=session;
   if(!token||!Number.isSafeInteger(flight)||flight<1||button.disabled)return;
   button.disabled=true;
   const info=$("gps-result"),lines=[];
   let offset=0,bytes=0;
   try{
     do{
       info.textContent="Recuperando muestras… "+lines.length;
       const res=await fetch(base+"/archive?flight="+flight+"&offset="+offset,{cache:"no-store",credentials:"omit",redirect:"error",
         signal:AbortSignal.timeout(12000),headers:{Authorization:"Bearer "+token}});
       if(attempt!==session)return;
       if(!res.ok)throw Error();
       const data=await res.json();
       if(attempt!==session)return;
       for(const row of data.rows){
         if(row.flight!==flight)throw Error();
         const line=JSON.stringify(row)+"\n";
         bytes+=new TextEncoder().encode(line).length;
         if(bytes>24000000||lines.length>=50000)throw Error("limit");
         lines.push(line);
       }
       if(data.next!==null&&data.next!==offset+500)throw Error();
       offset=data.next;
     }while(offset!==null);
     if(!lines.length){info.textContent="Sin muestras para este vuelo.";return;}
     const a=document.createElement("a");
     a.href=URL.createObjectURL(new Blob(lines,{type:"application/x-ndjson"}));
     a.download="flight-"+flight+".ndjson";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
     info.textContent=lines.length+" muestras · Abre el archivo en Mission Control.";
   }catch(e){if(attempt===session)info.textContent=e.message==="limit"?"El archivo supera el límite de importación.":"No se pudo recuperar el archivo.";}
   finally{button.disabled=false;}
 };
 function disconnect(){
   $("gps-export").hidden=true;$("gps-result").textContent="";session++;pending=false;token="";revision=-1;baseline="";conflict=false;
   $("resolve").hidden=$("logout").hidden=true;$("connect").hidden=false;note("Sesión cerrada en este dispositivo.");
 }
 $("connect").onsubmit=e=>{
   e.preventDefault();token=$("private-key").value.trim();$("private-key").value="";
   if(!token)return;
   $("connect").hidden=true;$("logout").hidden=false;sync();
 };
 $("download-profile").onclick=()=>sync("download");
 $("upload-profile").onclick=()=>sync("upload");
 $("logout").onclick=disconnect;
 setInterval(()=>{if(!document.hidden)sync();},15000);
 window.addEventListener("pagehide",disconnect);
})();
