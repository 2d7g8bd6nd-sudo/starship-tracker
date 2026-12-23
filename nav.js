// Menú desplegable principal STARSHIP TRACKER
const menuButton=document.querySelector(".menu-toggle");
const menu=document.querySelector("#site-menu");
if(menuButton&&menu){
 const closeMenu=()=>{menu.classList.remove("open");menuButton.setAttribute("aria-expanded","false");menuButton.setAttribute("aria-label","Abrir menú");};
 menuButton.addEventListener("click",()=>{const open=menuButton.getAttribute("aria-expanded")!=="true";menu.classList.toggle("open",open);menuButton.setAttribute("aria-expanded",String(open));menuButton.setAttribute("aria-label",open?"Cerrar menú":"Abrir menú");});
 menu.addEventListener("click",e=>{if(e.target.closest("a"))closeMenu();});
 document.addEventListener("click",e=>{if(!menu.contains(e.target)&&!menuButton.contains(e.target))closeMenu();});
 document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenu();});
}

// Compare the loaded build with the published manifest, including after PWA resume.
(()=>{
  const footer=document.querySelector("footer");
  if(!footer)return;
  const build=100, version="1.0.0";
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
      label.textContent=prefix+(upgrade?" · Disponible "+info.version:info.build===build?" · Al día":" · Publicación en curso");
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
