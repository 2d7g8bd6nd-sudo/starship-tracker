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
