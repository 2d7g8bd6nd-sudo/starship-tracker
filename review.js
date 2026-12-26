(()=>{
 const $=id=>document.getElementById(id);
 const state=$("review-state"),seek=$("seek"),play=$("playback");
 let units="si";
 try{units=JSON.parse(localStorage.getItem("tracker.preferences"))?.units||"si";}catch{}
 const film=$("film"),note=$("film-note"),offset=$("film-offset");
 let objectUrl;
 function align(){
   if(!archive||!rows.length){note.textContent="Abre primero un archivo GPS.";return;}
   const t=+seek.min+(film.currentTime-Number(offset.value))*1000;
   if(!offset.checkValidity()||t<+seek.min||t>+seek.max){
     note.textContent="Fuera del intervalo GPS";$("plots").replaceChildren();state.textContent="Sin datos para este instante.";return;
   }
   note.textContent="Sincronización manual · F"+rows[0].flight;
   seek.value=t;display();
 }
 $("local-film").onchange=e=>{
   const file=e.target.files[0];if(!file)return;
   stop();film.pause();if(objectUrl)URL.revokeObjectURL(objectUrl);
   film.hidden=false;film.preload="metadata";film.src=objectUrl=URL.createObjectURL(file);film.load();
 };
 film.onplay=()=>{stop();align();};
 film.ontimeupdate=film.onseeked=offset.onchange=align;
 film.onerror=()=>{note.textContent="El navegador no puede abrir este vídeo.";};
 let live=[],saved=[],rows=[],timer,archive=false;
 const time=x=>x.ms;
 const format=n=>Number.isFinite(n)?n.toLocaleString("es-ES",{maximumFractionDigits:2}):"—";
 function stop(){
   clearInterval(timer);timer=null;play.textContent="Reproducir ×"+$("rate").value;
 }
 function display(){
   const end=Number(seek.value);
   const shown=rows.filter(x=>time(x)<=end);
   const elapsed=Math.max(0,Math.floor((end-Number(seek.min))/1000));
   const span=[Math.floor(elapsed/3600),Math.floor(elapsed/60)%60,elapsed%60].map(n=>String(n).padStart(2,"0")).join(":");
   seek.setAttribute("aria-valuetext",span);
   $("plots").replaceChildren();
   state.textContent=(archive?"Archivo":"Recepción local")+" · Flight "+rows[0].flight+" · "+
     new Date(end).toLocaleString("es-ES",{timeZone:"Europe/Madrid"})+" Madrid · Tiempo desde la primera muestra +"+span;
   for(const stage of ["booster","ship"]){
     const series=shown.filter(x=>x.stage===stage);
     const last=series.at(-1),box=document.createElement("article");
     $("plots").append(box);
     const add=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;box.append(n);};
     add("h3",stage==="ship"?"Ship":"Super Heavy");
     if(!last){add("p","Sin muestras");continue;}
     add("p",last.source+" · "+last.utc+(archive?"":Date.now()-time(last)>120000?" · Señal caducada":""));
     const expired=archive?end-time(last)>30000:Date.now()-time(last)>120000;
     if(archive&&expired)add("p","Sin muestra cercana · intervalo superior a 30 s");
     if(!expired&&(last.lox_pct!=null||last.ch4_pct!=null)){
       const pct=n=>Number.isFinite(n)?format(n)+" %":"—";
       add("p","Oxígeno "+pct(last.lox_pct)+" · Metano "+pct(last.ch4_pct));
     }
     const engines=expired?null:last.engines;
     add("p",Array.isArray(engines)&&engines.length?"Raptor · "+engines.map((x,i)=>(i+1)+(x?" encendido":" apagado")).join(" / "):"Raptor · sin datos individuales");
     const alt=series.map(x=>x.alt_m/1000),speed=series.map(x=>x.speed_m_s);
     const acceleration=speed.map((v,i)=>{
       if(!i||!Number.isFinite(v)||!Number.isFinite(speed[i-1])||series[i].vehicle!==series[i-1].vehicle)return null;
       const dt=(time(series[i])-time(series[i-1]))/1000;
       return dt>0&&dt<=30?(v-speed[i-1])/dt:null;
     });
     const convert=(list,k)=>list.map(n=>Number.isFinite(n)?n*k:null);
     const us=units==="us",road=units==="road";
     for(const [label,values] of [["Altitud · "+(us?"mi":"km"),us?convert(alt,1/1.609344):alt],
       ["Velocidad · "+(us?"mph":road?"km/h":"m/s"),convert(speed,us?3600/1609.344:road?3.6:1)],
       ["Variación de velocidad · "+(us?"ft/s²":"m/s²"),us?convert(acceleration,1/.3048):acceleration]]){
       let low=Infinity,high=-Infinity;
       for(const n of values)if(Number.isFinite(n)){low=Math.min(low,n);high=Math.max(high,n);}
       add("div",label+"  "+format(expired?null:values.at(-1))+(Number.isFinite(high)?"   ·   Máx. "+format(high):""));
       if(!Number.isFinite(high))continue;
       const c=document.createElement("canvas");c.width=720;c.height=128;
       c.setAttribute("aria-label",label);box.append(c);
       const ctx=c.getContext("2d"),min=Math.min(0,low),max=Math.max(0,high);
       ctx.strokeStyle=ctx.fillStyle=stage==="ship"?"#79f1d4":"#87baff";ctx.lineWidth=3;
       let prev=null;
       values.forEach((v,i)=>{
         if(!Number.isFinite(v)){prev=null;return;}
         const t=time(series[i]),x=4+712*(t-seek.min)/Math.max(1,end-seek.min),y=122-116*(v-min)/(max-min||1);
         if(prev===null||t-prev>30000||series[i-1]?.vehicle!==series[i].vehicle)ctx.moveTo(x,y);else ctx.lineTo(x,y);
         ctx.fillRect(x-2,y-2,4,4);prev=t;
       });
       ctx.stroke();
     }
   }
 }
 function load(list,isArchive){
   if(isArchive||archive){film.pause();note.textContent="";}stop();archive=isArchive;rows=list.map(x=>({...x,ms:Date.parse(x.utc)})).sort((a,b)=>time(a)-time(b));
   play.disabled=seek.disabled=!archive||rows.length<2||time(rows[0])===time(rows.at(-1));
   if(!rows.length){seek.removeAttribute("aria-valuetext");seek.min=seek.max=seek.value=0;$("plots").replaceChildren();state.textContent="Sin muestras disponibles.";return;}
   seek.min=time(rows[0]);seek.max=time(rows.at(-1));seek.value=seek.max;display();
 }
 window.flightReview={
   reset(){live=[];if(!archive)load([],false);},
   receive(flight,v,ms){
     if(live[0]?.flight!==flight)live=[];
     live.push({flight,stage:v.kind,utc:new Date(ms).toISOString(),alt_m:v.alt,speed_m_s:v.speed,source:v.source,vehicle:v.name,lox_pct:v.lox_pct,ch4_pct:v.ch4_pct,engines:v.engines});
     if(live.length>1200)live.shift();
     if(!archive)load(live,false);
   },
   archive(selection){saved=selection;$("review-log").disabled=!saved.length;}
 };
 $("review-log").onclick=()=>{load(saved,true);$("review").scrollIntoView();};
 $("follow").onclick=()=>load(live,false);
 seek.oninput=()=>{film.pause();stop();display();};
 $("rate").onchange=stop;
 play.onclick=()=>{
   film.pause();if(timer)return stop();
   if(seek.value===seek.max)seek.value=seek.min;
   let start=performance.now(),offset=Number(seek.value);
   play.textContent="Pausar";display();
   timer=setInterval(()=>{
     seek.value=offset+(performance.now()-start)*Number($("rate").value);
     display();if(seek.value===seek.max)stop();
   },250);
 };
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
 setInterval(()=>{if(!archive&&rows.length&&!document.hidden)display();},15000);
 $("recording").onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   try{
     if(f.size>24000000)throw Error();
     const input=(await f.text()).trim().split(/\r?\n/).map(x=>JSON.parse(x));
     if(input.length>50000||input.some(x=>!Number.isSafeInteger(x.flight)||x.flight<1||x.flight!==input[0].flight||
       !["ship","booster"].includes(x.stage)||typeof x.utc!=="string"||!Number.isFinite(Date.parse(x.utc))||
       !Number.isFinite(x.alt_m)||x.alt_m< -10000||x.alt_m>2000000||
       !(x.speed_m_s===null||Number.isFinite(x.speed_m_s)&&x.speed_m_s>=0)||
       [x.lox_pct,x.ch4_pct].some(n=>n!=null&&(!Number.isFinite(n)||n<0||n>100))||
       (x.engines!=null&&(!Array.isArray(x.engines)||x.engines.length>40||x.engines.some(v=>typeof v!=="boolean")))||
       typeof x.source!=="string"))throw Error();
     load(input.map(x=>({...x,source:"Archivo externo sin verificar · "+x.source})),true);
   }catch{load([],true);state.textContent="Grabación no válida. Usa un NDJSON de un solo vuelo, hasta 24 MB y 50 000 muestras.";}
 };
 $("tv").onclick=async()=>{
   try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
   catch{$("tv").textContent="Pantalla completa no disponible";}
 };
 $("video-form").onsubmit=e=>{
   e.preventDefault();const url=new URL($("video-url").value);
   const id=url.hostname==="youtu.be"?url.pathname.slice(1):["youtube.com","www.youtube.com"].includes(url.hostname)?
     (url.searchParams.get("v")||url.pathname.split("/live/")[1]):"";
   const box=$("video-box");box.replaceChildren();
   if(!/^[\w-]{11}$/.test(id||"")){box.textContent="Comprueba el enlace de YouTube.";return;}
   const frame=document.createElement("iframe"),close=document.createElement("button");
   frame.src="https://www.youtube-nocookie.com/embed/"+id;frame.allowFullscreen=true;frame.title="Vídeo seleccionado";
   close.textContent="Cerrar vídeo";close.onclick=()=>box.replaceChildren();box.append(frame,close);
 };
})();
