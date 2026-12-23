(()=>{
 "use strict";
 const $=id=>document.getElementById(id);
 // Configure a trusted HTTPS endpoint at deployment. Never derive it from a link.
 const endpoint="";
 const key="tracker.preferences",stars="starship-tracker-favorites-v1";
 let token="",revision=-1,baseline="",pending=false,session=0,conflict=false;
 const note=s=>$("sync-info").textContent=s;
 if(!endpoint||new URL(endpoint).protocol!=="https:"){
   note("Sin servidor privado configurado. Puedes transferir tus ajustes con el archivo de arriba.");
   return;
 }
 $("connect").hidden=false;
 function local(){
   const p=JSON.parse(localStorage.getItem(key)||"{}");
   return {settings:{theme:p.theme||"dark",news:p.news!==false,facts:p.facts!==false,favorites:!!p.favorites,action:p.action||"mission"},
    stars:JSON.parse(localStorage.getItem(stars)||"[]").map(({id,label,type})=>({id,label,type}))};
 }
 function apply(profile){
   localStorage.setItem(key,JSON.stringify(profile.settings));localStorage.setItem(stars,JSON.stringify(profile.stars));
   window.dispatchEvent(new Event("profileloaded"));baseline=JSON.stringify(local());
 }
 async function request(profile){
   const res=await fetch(endpoint,{method:profile?"PUT":"GET",cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(8000),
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
 function disconnect(){
   session++;pending=false;token="";revision=-1;baseline="";conflict=false;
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
