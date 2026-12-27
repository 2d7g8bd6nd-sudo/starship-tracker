// Navegación compartida de las páginas interiores.
(()=>{
 const dialog=document.getElementById("site-menu");
 const header=document.querySelector(".tracker-header");
 if(!dialog||!header)return;
 const toggle=header.querySelector(".menu-toggle");
 const search=header.querySelector("#site-search");
 search.onclick=()=>{
   const field=document.getElementById("global-search-input");
   if(!field){location.assign("./explorar.html#buscador");return;}
   location.hash="buscador";field.focus({preventScroll:true});
 };
 toggle.onclick=()=>{
   dialog.showModal();
   toggle.setAttribute("aria-expanded","true");
   document.documentElement.classList.add("menu-visible");
 };
 // The native close event is queued and can arrive after a quick reopen.
 function syncClosed(){
   if(dialog.open)return;
   toggle.setAttribute("aria-expanded","false");
   document.documentElement.classList.remove("menu-visible");
 }
 function closeMenu(){
   dialog.close();
   syncClosed();
 }
 dialog.onclose=syncClosed;
 dialog.oncancel=e=>{
   e.preventDefault();
   closeMenu();
 };
 dialog.onclick=e=>{
   if(e.target.closest("a,button"))closeMenu();
   else if(e.target===dialog){
     const r=dialog.getBoundingClientRect();
     if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeMenu();
   }
 };
 const mark=()=>{
   for(const link of document.querySelectorAll(".tracker-header nav a,#site-menu a")){
     const url=new URL(link.href);
     if(url.pathname===location.pathname&&(!url.hash||url.hash===location.hash))link.setAttribute("aria-current","page");
     else link.removeAttribute("aria-current");
   }
 };
 mark();window.addEventListener("hashchange",mark);
})();

// Compare the loaded build with the published manifest, including after PWA resume.
(()=>{
  const footer=document.querySelector("footer");
  if(!footer)return;
  const build=420, version="4.2";
  const label=document.createElement("span"), button=document.createElement("button");
  label.id="app-version";
  button.type="button";
  button.style.cssText="background:transparent;color:inherit;border:1px solid currentColor;border-radius:20px;padding:8px 14px;cursor:pointer";
  const prefix="Starship Tracker "+version+" · "+build;
  label.textContent=prefix;
  footer.append(label,button);
  let upgrade=false;
  async function check(){
    if(button.disabled)return;
    button.disabled=true;
    button.textContent="Comprobando…";
    try{
      const response=await fetch("./version.json",{cache:"no-store",signal:AbortSignal.timeout(6000)});
      if(!response.ok)throw Error();
      const info=await response.json();
      if(!Number.isInteger(info.build)||typeof info.version!=="string")throw Error();
      upgrade=info.build>build;
      label.textContent=prefix+(upgrade?" · Disponible "+info.version:info.build===build?" · App al día":" · Publicación en curso");
    }catch{label.textContent=prefix+" · Sin verificar";}
    button.disabled=false;
    button.textContent=upgrade?"Actualizar app":"Comprobar versión";
  }
  button.onclick=async()=>{
    if(!upgrade)return check();
    try{await (await navigator.serviceWorker?.getRegistration())?.update();}catch{}
    location.reload();
  };
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)check();});
  check();
})();

if(typeof window!=="undefined"&&typeof matchMedia==="function"){
 const system=matchMedia("(prefers-color-scheme: light)");
 window.trackerTheme=()=>{
   try{
     const p=JSON.parse(localStorage.getItem("tracker.preferences")||"{}");
     document.documentElement.classList.toggle("amoled",p.theme==="amoled");
     document.documentElement.classList.toggle("day",p.theme==="light"||p.theme==="auto"&&system.matches);
     const news=document.querySelector("#preview .news");
     if(!news)return;
     news.hidden=p.news===false;
     document.querySelector("#preview .facts").hidden=p.facts===false;
     const cta=document.querySelector("#preview .cta");
     const titles=new Map([["mission","Mission Control"],["starbase","Starbase"],["raptor","Raptor 3D"],["operaciones","Operaciones"]]);
     const page=titles.has(p.action)?p.action:"mission";
     cta.href="./"+page+".html";cta.firstChild.textContent=titles.get(page)+" ";
     document.getElementById("starred-home")?.remove();
     if(p.favorites){
       const link=document.createElement("a");
       link.id="starred-home";link.href="./explorar.html#buscador";
       const list=JSON.parse(localStorage.getItem("starship-tracker-favorites-v1")||"[]");
       link.textContent="☆  "+(list.slice(0,4).map(x=>x.label).join("   ·   ")||"Añadir favoritos")+"  →";
       news.before(link);
     }
   }catch{}
 };
 window.trackerTheme();
 system.addEventListener("change",window.trackerTheme);
 window.addEventListener("pageshow",window.trackerTheme);
 window.addEventListener("storage",window.trackerTheme);
}

// A fragment can move after navigation as catalogues, images or widgets arrive.
(()=>{
 const main=document.querySelector("main");
 if(!main)return;
 let stop=()=>{};
 function follow(){
   stop();
   if(!location.hash)return;
   let id;
   try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
   if(id==="historial"&&location.pathname.endsWith("/explorar.html")){
     location.replace("./historial.html");return;
   }
   const controller=new AbortController();
   const {signal}=controller;
   let frame,focused=false;
   function align(){
     const target=document.getElementById(id);
     if(!target||!main.contains(target)||!target.getClientRects().length)return;
     // Use the page's scroll padding and the target's scroll margin.
     target.scrollIntoView({block:"start",behavior:"instant"});
     if(!focused&&id==="buscador"){
       focused=true;
       document.getElementById("global-search-input")?.focus({preventScroll:true});
     }
   }
   function schedule(){
     cancelAnimationFrame(frame);
     frame=requestAnimationFrame(align);
   }
   const resize=new ResizeObserver(schedule);
   const timer=setTimeout(()=>stop(),15000);
   stop=()=>{
     controller.abort();resize.disconnect();clearTimeout(timer);cancelAnimationFrame(frame);
   };
   for(const type of ["wheel","touchstart","pointerdown","keydown","pagehide"])
     window.addEventListener(type,stop,{capture:true,passive:true,signal});
   window.addEventListener("load",schedule,{once:true,signal});
   resize.observe(main);
   for(const child of main.children)if(child.matches("section,article,div"))resize.observe(child);
   schedule();
 }
 window.addEventListener("hashchange",follow);
 document.addEventListener("click",event=>{
   const a=event.target.closest?.("a[href]");
   if(!a||event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
   if(a.hash&&a.href===location.href)follow();
 });
 if(performance.getEntriesByType("navigation")[0]?.type!=="back_forward")follow();
})();

// These are the catalogues' own revision dates, independent from the installed app build.
(()=>{
 const footer=document.querySelector("footer");
 const page=location.pathname.split("/").pop();
 const labels={vehicles:"Vehículos",flights:"Vuelos","platforms-index":"Plataformas"};
 const files=({"compare.html":["flights"],"historial.html":["flights"],"vehiculo.html":["vehicles"],"explorar.html":["vehicles","flights"],"operaciones.html":["vehicles","flights"],"platforms.html":["platforms-index"],"raptor.html":["vehicles"]})[page];
 if(!files||!footer)return;
 const note=document.createElement("small");
 note.style.cssText="flex-basis:100%;text-align:center;line-height:1.55";
 footer.append(note);
 Promise.all(files.map(async file=>{
   try{
     const r=await fetch("./data/"+file+".json",{cache:"no-store",signal:AbortSignal.timeout(6000)});
     if(!r.ok)throw Error();
     const t=Date.parse((await r.json()).updated_at);
     if(!Number.isFinite(t)||t>Date.now()+5000)throw Error();
     return labels[file]+" · "+new Date(t).toLocaleDateString("es-ES",{dateStyle:"medium",timeZone:"UTC"});
   }catch{return labels[file]+" · sin fecha verificada";}
 })).then(dates=>note.textContent="Revisión del catálogo · "+dates.join("   /   "));
})();
