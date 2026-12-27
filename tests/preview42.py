"""Build an isolated review copy using the working tree. No account, storage or network."""
from pathlib import Path
import base64, json, re, sys

def read(name):return Path(name).read_text()
def body(s):return s.split('<body>',1)[1].split('</body>')[0]
def scope(js):
    return js.replace('document.getElementById','root.getElementById').replace('document.querySelector','root.querySelector')
def image(name):return 'data:image/jpeg;base64,'+base64.b64encode(Path('photos/'+name+'.jpg').read_bytes()).decode()
home=body(read('index.html')).split('<script')[0]
ratings=read('valorar.html')
styles=ratings.split('<style>')[1].split('</style>')[0].replace('body{','.page{')
flight=read('mission.html')
drill=flight[flight.index('<section id="drill"'):flight.index('</details>',flight.index('<section id="drill"'))].replace('id="drill" hidden','id="drill"')
guide=read('mission-tools.js')
guide=guide[guide.index('  const steps='):guide.index('  const buttons=')]+ '  draw();'
demo=read('valoraciones.js').replace('https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev/reviews','https://demo.invalid/reviews').replace('crypto.randomUUID()','String(++counter)').replace('location.hash','demoHash')
demo=demo.replace('window.addEventListener("hashchange",route);','setPanel=on=>{demoHash=on?"#privado":"";route();if(on){key="demo";load();}};')
page=body(ratings)
page=page[:page.index('<form id="login"')]+'''<form id="login" hidden><input type="hidden" id="token"><button>Ver ejemplos</button></form>'''+page[page.index('<p id="status"'):]
page=page.replace('Panel privado','Panel de ejemplo').replace('Correo para recibir respuesta','Correo ficticio').replace('autocomplete="nickname"','autocomplete="off"').replace('autocomplete="email"','autocomplete="off"')
page=re.sub(r'<p>Tu opinión es privada.*?</p>', '<p>Prueba local. Escribe solo información ficticia. Al cerrar el archivo se borrarán los cambios.</p>',page)
html='''<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
<title>Starship Tracker · Vista previa 4.2</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#060d15;color:#f0f7ff;font:15px/1.45 system-ui,sans-serif}
body>header{position:sticky;top:0;background:#0d1926;z-index:5;border-bottom:1px solid #293d51;padding:12px 8px;text-align:center}
body>header small{display:block;color:#a8bed0;letter-spacing:.03em;margin:0 0 8px}nav{display:flex;justify-content:center;gap:4px}
nav button{background:transparent;color:#bfd0de;border:none;padding:10px clamp(6px,2.4vw,25px);border-radius:8px;font-size:clamp(13px,3vw,16px);min-height:44px;cursor:pointer}
nav [aria-pressed=true]{color:#041915;background:#79efd6;font-weight:650}#note{margin:0 auto;text-align:center;color:#ffc57c;padding-inline:12px}
#flight{max-width:780px;margin:12px auto;padding:0 8px}
</style>
<header><small>STARSHIP TRACKER · 4.2 &nbsp; / &nbsp; DEMO SIN CONEXIÓN</small>
<nav><button data-view="home">Portada</button><button data-view="form">Valorar</button><button data-view="panel">Panel</button><button data-view="flight">Ensayo</button></nav>
<p id="note" role="status"></p></header>
<div id="home"></div><div id="ratings" hidden></div><div id="flight" hidden></div>
<template id="h"><style>'''+read("home.css").replace('body{','.page{')+'''</style><div class="page">'''+home+'''</div></template>
<template id="r"><style>'''+styles+'''</style><div class="page">'''+page+'''</div></template>
<template id="d"><style>'''+read('mission-tools.css').split('/* Seguimiento orbital')[0]+'''*{box-sizing:border-box}canvas{width:100%}input{max-width:100%;accent-color:#79efd6}a{color:#79efd6}#operations-tools section{padding-top:0;border:none;margin-top:0}</style><div id="operations-tools">'''+drill+'''</div></template>
<script>
const $=id=>document.getElementById(id);
function mount(id,t){
 const root=$(id).attachShadow({mode:"open"});
 root.append($(t).content.cloneNode(true));
 root.addEventListener("click",e=>{
  const link=e.target.closest("a");if(!link)return;
  e.preventDefault();
  const href=link.getAttribute("href")||"";
  root.querySelector("dialog[open]")?.close();
  if(link.id==="switch")return show(view==="panel"?"form":"panel");
  if(href.includes("index.html"))return show("home");
  if(href.includes("mission.html"))return show("flight");
  if(href.includes("valorar.html"))return show("form");
  $("note").textContent="Este enlace se abre en la versión completa.";
 });
 return root;
}
let view,setPanel;
function show(next){
 view=next;
 $("home").hidden=view!=="home";$("ratings").hidden=!["form","panel"].includes(view);$("flight").hidden=view!=="flight";
 $("note").textContent=view==="panel"?"Opiniones de ejemplo · los cambios son temporales.":view==="form"?"Prueba con datos ficticios · no se envían correos.":view==="home"?"Vista de ejemplo · sin conexión a SpaceX.":"";
 for(const b of document.querySelectorAll("[data-view]"))b.setAttribute("aria-pressed",b.dataset.view===view);
 if(view==="form"||view==="panel")setPanel(view==="panel");
 scrollTo(0,0);
}
for(const b of document.querySelectorAll("[data-view]"))b.onclick=()=>show(b.dataset.view);
{
 const root=mount("home","h"),window=new EventTarget(),location={hash:"",protocol:"file:",assign:()=>$("note").textContent="Búsqueda disponible en la versión completa."};
 const pictures=PICTURES;
 for(const img of root.querySelectorAll("img"))img.src=pictures[img.getAttribute("src")];
 window.trackerData=async()=>FEED;
 HOMEJS
 window.dispatchEvent(new CustomEvent("missionclock",{detail:{phase:"waiting",lastCompleted:16}}));
 root.getElementById("clock-age").textContent="Ejemplo · reloj desconectado";
}
{
 const root=mount("ratings","r");
 let counter=0,demoHash="";
 const rows=["La portada se lee bien en el móvil.","Me gustaría filtrar por vehículos.","Mejoraría la leyenda del globo.","Me ha resultado útil el comparador.","El menú es más fácil de usar.","Me gustaría distinguir la falta de señal.","El ensayo ayuda a entender la separación.","Avisad cuando cambie la hora."].map((comment,i)=>({
   seq:8-i,score:[5,4,3,5,4,2,5,4][i],at:Date.UTC(2026,11,26,19-i),device:i%2?"Ordenador":"Móvil",comment,topic:["Diseño","Sugerencias","Telemetría","General"][i%4],sent:true,version:i<5?"4.2":"4.1",state:i<3?"Pendiente":i<6?"Leída":"Resuelta"
 }));
 const fetch=async(url,options)=>{
   const data=JSON.parse(options.body||"{}"),params=new URL(url).searchParams;
   if(options.method==="POST"){
     rows.unshift({...data,email:"",seq:rows.length+1,at:Date.now(),state:"Pendiente",device:"Demo"});
     return {ok:true,json:async()=>({saved:true})};
   }
   if(options.method==="PUT"){
     rows.find(x=>x.seq===data.seq).state=data.state;
     return {ok:true,json:async()=>data};
   }
   const items=rows.filter(x=>(!params.get("state")||x.state===params.get("state"))&&(!params.get("before")||x.seq<+params.get("before"))).slice(0,25);
   const stats=["4.1","4.2"].map(version=>{const group=rows.filter(x=>x.version===version);return {version,total:group.length,mean:group.reduce((a,x)=>a+x.score,0)/group.length}});
   const distribution=[0,1,2,3,4,5].map(score=>({score,total:rows.filter(x=>x.score===score).length}));
   const counts=[{label:"Pendiente",total:rows.filter(x=>x.state==="Pendiente").length}];
   return {ok:true,json:async()=>({configured:true,items:items.map(x=>({...x})),stats,distribution,counts})};
 };
 REVIEWJS
}
{
 const root=mount("flight","d"),$=id=>root.getElementById(id),trackerData=async()=>FLIGHTS;
 DRILLJS
}
show("home");
</script></html>'''
images={'./photos/'+p+'.jpg':image(p) for p in ['ship','earth','booster','tower']}
feed=json.loads(read('data/updates.json'))
feed['items']=feed['items'][:1]
feed['status']='actualización atrasada'
homejs=scope(read('home.js')).replace('if(card.querySelector("img").getAttribute("src")!==x.image)card.querySelector("img").src=x.image;','card.querySelector("img").src=pictures[x.image];').replace('image:card.querySelector("img").getAttribute("src")','image:["./photos/ship.jpg","./photos/earth.jpg","./photos/booster.jpg"][i]')
def obj(x):return json.dumps(x,ensure_ascii=False).replace('<',r'\u003c')
html=html.replace('HOMEJS',homejs).replace('REVIEWJS',scope(demo).replace('ACCESO PRIVADO','EJEMPLOS').replace('Panel privado','Panel de ejemplo')).replace('DRILLJS',guide+'\n'+read('ship3d.js')+'\n'+scope(read('rehearsal.js'))).replace('()=>FLIGHTS','()=>('+obj(json.loads(read('data/flights.json')))+')').replace('()=>FEED','()=>('+obj(feed)+')').replace('PICTURES',obj(images))
Path(sys.argv[1]).write_text(html)
