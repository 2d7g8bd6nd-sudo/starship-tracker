(()=>{
"use strict";
const $=id=>document.getElementById(id);
const show=(id,yes)=>$(id).hidden=!yes;
const say=msg=>$("notice").textContent=msg;
// BEGIN ACCESS
if(location.protocol!=="file:"){
  show("gate",true);
  $("gate").onsubmit=async e=>{
    e.preventDefault();
    if(location.origin!=="https://2d7g8bd6nd-sudo.github.io"){
      $("auth").textContent="Abre la copia local para ensayar sin clave.";return;
    }
    const key=$("key").value.trim();$("key").value="";
    try{
      const res=await fetch("https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev/profile",{
        headers:{Authorization:"Bearer "+key},credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)
      });
      if(!res.ok||!Number.isInteger((await res.json()).revision))throw Error();
      show("gate",false);show("lab",true);show("lock",true);
    }catch{$("auth").textContent="No se pudo verificar el acceso."}
  };
  $("lock").onclick=()=>location.reload();
}else
// END ACCESS
show("lab",true);
const ocr=makeReader(), video=$("video"),view=$("view"),frame=document.createElement("canvas");
const ctx=frame.getContext("2d",{willReadFrequently:true}),out=view.getContext("2d");
const labels=["V1","A1","V2","A2"],colors=["#79f1d4","#ffc27b"];
const names={demo:"Es’hail-2 · rótulos recreados",dual:"Dos etapas · simulación",file:"Vídeo local",live:"Pestaña compartida"};
// El archivo comunitario contiene velocidad en m/s. Redondeada a km/h.
// https://github.com/shahar603/Telemetry-Data/tree/master/Eshail%202/JSON%20STREAMING
const history=[[450.332,22269,165],[451.366,22385,165],[452.4,22487,165],[453.4,22593,165],[454.433,22712,165],[455.433,22826,165],[456.433,22943,165],[457.433,23052,165],[458.467,23174,165],[459.5,23294,165],[460.5,23410,165],[461.5,23529,165],[462.5,23648,165],[463.5,23764,165],[464.5,23883,164],[465.567,24014,164],[466.599,24145,164],[467.599,24265,164],[468.633,24397,164],[469.667,24535,164],[470.667,24667,164],[471.667,24797,164],[472.667,24917,164],[473.667,25043,164],[474.7,25183,164],[475.7,25313,164],[476.866,25465,164],[477.866,25607,164],[478.9,25759,164],[479.9,25907,164],[480.9,26053,164]];
let mode="",active=false,stream=null,url="",timer,session=0,lastTime=-1,lastChange=0,stale=false;
let rects=[],rows=[],events=[],index=0,base=null,epoch=null,start=0,last=[],gaps=[],drag=null;
let valid=0,attempts=0,good=0,total=0,cost=0,prev=-1,dirty=false;
const simulated=()=>mode==="demo"||mode==="dual";
const now=()=>mode==="file"?video.currentTime:(performance.now()-start)/1000;
const fmt=t=>t==null?"T —":"T"+(t<0?"−":"+")+new Date(Math.abs(t)*1000).toISOString().slice(11,19);
const round=x=>Math.round(x*1000)/1000;
const iso=()=>new Date().toISOString();
function event(message,extra={}){
  const t=rows.at(-1)?.t??null;
  events.push({utc:iso(),row:rows.length,t,message,...extra});
  const li=document.createElement("li");li.textContent=fmt(extra.t??t)+"  ·  "+message;
  $("events").prepend(li);if($("events").children.length>12)$("events").lastChild.remove();
  dirty=true;$("json").disabled=false;
}
function numbers(values=[]){
  labels.forEach((_,i)=>$("v"+i).textContent=values[i]==null?"—":String(values[i]).replace(".",","));
}
function graph(id,field){
  const c=$(id),g=c.getContext("2d"),data=rows.slice(-360);
  for(let i=data.length-1;i>0;i--)if(data[i].s<data[i-1].s){data.splice(0,i);break}
  const max=Math.max(1,...data.flatMap(r=>[r.values[field],r.values[field+2]]));
  g.clearRect(0,0,680,240);g.font="18px monospace";g.fillStyle="#aabbcc";
  for(let i=0;i<4;i++){
    const y=20+59*i;
    g.fillText(String(Math.round(max*(3-i)/3*10)/10),2,y+5);
    g.strokeStyle="#26394b";g.beginPath();g.moveTo(86,y);g.lineTo(672,y);g.stroke();
  }
  if(!data.length)return;
  const from=data[0].s,span=Math.max(1,data.at(-1).s-from);
  g.fillText("Últimos "+Math.round(data.at(-1).s-from)+" s",86,229);
  for(let k=0;k<2;k++){
    g.beginPath();g.lineWidth=3;g.strokeStyle=colors[k];let before=null;
    for(const r of data){
      const v=r.values[field+2*k];
      if(v==null){before=null;continue}
      const x=86+584*(r.s-from)/span,y=197-177*v/max;
      if(before==null||r.s-before>1.8)g.moveTo(x,y);else g.lineTo(x,y);
      before=r.s;
    }
    g.stroke();g.lineWidth=1;
  }
}
function graphs(){graph("speed",0);graph("alt",1)}
graphs();
function stop(msg="Captura detenida. Puedes guardar el registro."){
  active=false;session++;clearInterval(timer);drag=null;
  if(stream)stream.getTracks().forEach(t=>t.stop());
  stream=null;video.pause();video.srcObject=null;video.removeAttribute("src");video.load();
  if(url)URL.revokeObjectURL(url);url="";
  $("stop").disabled=true;$("live").disabled=!navigator.mediaDevices?.getDisplayMedia;
  show("capture",false);view.width=frame.width=1;
  numbers();$("mode").textContent=(names[mode]||"")+" · FIN";
  $("clock").textContent="T —";say(msg);
  if(mode)event(msg);
}
function allowReset(){
  return !dirty||confirm("La nueva prueba sustituirá el registro actual. Pulsa Cancelar para guardarlo primero.");
}
function begin(type){
  if(active)stop();
  mode=type;session++;active=true;start=performance.now();
  rows=[];events=[];last=[];gaps=[];rects=Array(4).fill(null);base=epoch=null;stale=false;
  index=valid=attempts=good=total=cost=0;lastTime=prev=-1;lastChange=start;
  $("events").replaceChildren();$("stats").textContent="Esperando lecturas…";$("lag").textContent="";
  $("mode").textContent=names[type];$("clock").textContent="T —";$("stop").disabled=false;
  $("channel").selectedIndex=0;$("level").value=$("threshold").value=165;
  $("csv").disabled=true;$("utc").value="";$("pause").textContent="Pausar";
  $("offset").value="";
  show("capture",true);show("setup",!simulated());show("actions",!simulated());
  show("reference",type==="live");show("seekbox",type==="file");show("pause",type==="file");
  numbers();graphs();event("Inicio · "+names[type]);
}
function paint(){
  if(view.width!==frame.width||view.height!==frame.height){view.width=frame.width;view.height=frame.height}
  out.drawImage(frame,0,0);
  if(simulated())return;
  rects.forEach((r,i)=>{
    if(!r)return;
    const [x,y,w,h]=r.map((v,k)=>v*(k%2?view.height:view.width));
    out.strokeStyle=out.fillStyle=colors[i>>1];out.lineWidth=i===$("channel").selectedIndex?3:1;
    out.strokeRect(x,y,w,h);out.font="bold "+Math.max(14,view.width/75)+"px monospace";out.fillText(labels[i],x,y-6);
  });
}
function sample(s,t,expected=null,reason=""){
  const then=performance.now(),threshold=Number($("threshold").value);
  const hits=rects.map(r=>reason?null:ocr(frame,r,threshold));
  const values=hits.map((v,i)=>{
    if(!rects[i])return null;
    attempts++;
    let n=v?.value??null;
    const old=last[i],dt=old?s-old.s:Infinity;
    if(n!=null&&(n>(i%2?2500:45000)||(dt>0&&dt<5&&Math.abs(n-old.n)>(i%2?2+12*dt:100+420*dt))))n=null;
    if(n!=null){
      const trend=old?Math.sign(n-old.n):0;
      if(old?.trend&&trend&&trend!==old.trend&&dt<2)
        event(labels[i]+" · revisar cambio de tendencia",{at:round(s),from:old.n,to:n,t});
      last[i]={s,n,trend:trend||old?.trend};valid++;
    }
    if(expected&&expected[i]!=null){total++;if(n===expected[i])good++}
    if(n==null&&!gaps[i])event(labels[i]+" · sin lectura"+(reason?" · "+reason:""),{at:round(s),t});
    if(n!=null&&gaps[i])event(labels[i]+" · recuperada",{at:round(s),t});
    gaps[i]=n==null;
    return n;
  });
  const ms=round(performance.now()-then);cost+=ms;
  rows.push({utc:iso(),s:round(s),t:t==null?null:round(t),video:simulated()?null:round(video.currentTime),
    values,match:hits.map((h,i)=>values[i]==null?null:h.match),ms,reason,expected});
  dirty=true;$("csv").disabled=false;numbers(values);graphs();$("clock").textContent=fmt(t);
  $("stats").textContent=rows.length+" muestras · "+valid+"/"+attempts+" campos leídos · "+(cost/rows.length).toFixed(1)+" ms de proceso medio"+(total?" · "+good+"/"+total+" cifras de referencia correctas":"");
}
function fixture(){
  if(index>=(mode==="demo"?history.length:32)){
    stop("Ensayo terminado · "+good+" de "+total+" valores de referencia correctos. Revisa las incidencias y guarda el registro.");return;
  }
  const i=index++,dual=mode==="dual",t=dual?155+i:history[i][0];
  const vals=dual?[7680-63*i,68+i,7710+87*i,68+2*i]:[null,null,...history[i].slice(1)];
  if(dual&&i>=12&&i<=14)vals[0]=vals[1]=null;
  frame.width=1280;frame.height=245;
  ctx.fillStyle="#050b13";ctx.fillRect(0,0,1280,245);
  ctx.fillStyle="#9fb4ca";ctx.font="24px monospace";ctx.fillText(dual?"ENSAYO DE INTERRUPCIÓN":"ES’HAIL-2   /   ARCHIVO RECREADO",46,54);
  ctx.fillText(fmt(t),1050,54);
  vals.forEach((n,j)=>{
    const x=46+j*306;
    rects[j]=!dual&&j<2?null:[x/1280,105/245,251/1280,75/245];
    ctx.fillStyle=colors[j>>1];ctx.font="21px monospace";ctx.fillText(labels[j]+"  /  "+(j%2?"KM":"KM/H"),x,98);
    if(n==null)return;
    ctx.fillStyle="#fff";ctx.font="600 50px Arial";ctx.fillText(String(n),x+10,163);
  });
  paint();sample(t-(dual?155:history[0][0]),t,vals);
}
function rehearsal(type){
  if(!allowReset())return;
  begin(type);
  $("source").textContent=type==="demo"?"Segunda etapa · 31 puntos del archivo comunitario Telemetry-Data de shahar603. Rótulos recreados y reproducción acelerada.":"Datos ficticios. La primera etapa desaparece tres muestras y después vuelve.";
  say("El OCR está leyendo las cifras de la imagen. Se compararán automáticamente con la referencia.");
  fixture();timer=setInterval(fixture,450);
}
$("demo").onclick=()=>rehearsal("demo");$("dual").onclick=()=>rehearsal("dual");
function grab(){
  if(!video.videoWidth||video.readyState<2)return false;
  const scale=Math.min(1,2560/video.videoWidth,1440/video.videoHeight);
  const w=Math.round(video.videoWidth*scale),h=Math.round(video.videoHeight*scale);
  if(w!==frame.width||h!==frame.height){
    if(rects.some(Boolean)){rects.fill(null);last=[];event("Resolución modificada");say("Ha cambiado la resolución. Vuelve a encuadrar las cifras.")}
    frame.width=w;frame.height=h;
  }
  ctx.drawImage(video,0,0,w,h);paint();return true;
}
function tick(){
  if(!active||simulated())return;
  const s=now(),t=base==null?null:s-base;
  if(mode==="file"){
    $("seek").value=s;
    if(video.paused||video.seeking){if(!drag)grab();return}
  }
  if(Math.abs(video.currentTime-lastTime)>.001){lastChange=performance.now();lastTime=video.currentTime}
  const missing=performance.now()-lastChange>1900||video.readyState<2||stream?.getVideoTracks()[0]?.muted;
  if(!!missing!==stale){
    stale=!!missing;event(stale?"Interrupción del vídeo":"Vídeo recuperado");
    if(stale){numbers();out.clearRect(0,0,view.width,view.height)}
  }
  if(drag||(!missing&&!grab()))return;
  if(!rects.some(Boolean)){$("clock").textContent=fmt(t);return}
  if(prev>=0&&s-prev>1.8)event("Intervalo sin muestras",{seconds:round(s-prev)});
  prev=s;
  sample(s,t,null,missing?"Fuente interrumpida":"");
}
function safeTick(){try{tick()}catch{stop("El navegador no permite leer este vídeo. Prueba con un archivo local.")}}
async function feed(type,input){
  begin(type);const id=session;
  $("source").textContent="Selecciona las zonas de lectura sobre el vídeo. Cada marco se identifica por etapa y magnitud.";
  say("Abriendo la fuente…");
  if(type==="live"){stream=input;video.srcObject=input;input.getVideoTracks()[0].onended=()=>{if(session===id)stop("La pestaña dejó de compartirse.")}}
  else{url=URL.createObjectURL(input);video.src=url}
  video.onended=()=>{if(session===id)stop("Fin del vídeo. Puedes exportar el registro.")};
  video.onerror=()=>{if(session===id)stop("Vídeo incompatible. Prueba con otro archivo.")};
  try{
    await video.play();if(id!==session)return;
    if(type==="file"){$("seek").max=video.duration;video.pause();$("pause").textContent="Reanudar"}
    grab();say("Encuadra las cifras de cada campo visible. Comprueba los valores antes de usarlos.");
    start=lastChange=performance.now();timer=setInterval(safeTick,500);
  }catch{if(id===session)stop("No se pudo iniciar el vídeo. Comprueba el formato o el permiso de captura.")}
}
$("stop").onclick=()=>stop();
$("file").onclick=()=>$("upload").click();
$("upload").onchange=e=>{
  const f=e.target.files[0];e.target.value="";
  if(f&&allowReset())feed("file",f);
};
$("live").disabled=!navigator.mediaDevices?.getDisplayMedia;
if($("live").disabled)say("Prueba con el ensayo o un vídeo local. Para compartir una pestaña, usa Chrome en un ordenador.");
$("live").onclick=async()=>{
  if(!allowReset())return;
  const id=session;
  $("live").disabled=true;
  try{
    const input=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:"browser"},audio:false,selfBrowserSurface:"exclude"});
    const surface=input.getVideoTracks()[0]?.getSettings().displaySurface;
    if(session!==id||surface&&surface!=="browser"){
      input.getTracks().forEach(t=>t.stop());say("Selecciona únicamente la pestaña de la emisión.");return;
    }
    await feed("live",input);
  }catch{say("Captura cancelada o sin permiso. Puedes volver a intentarlo o abrir un vídeo.")}
  finally{$("live").disabled=false}
};
$("pause").onclick=async()=>{
  if(video.paused){
    try{await video.play();$("pause").textContent="Pausar";event("Reproducción")}
    catch{say("No se puede reanudar el vídeo.")}
  }else{video.pause();$("pause").textContent="Reanudar";event("Pausa")}
};
$("seek").oninput=()=>{
  video.currentTime=Number($("seek").value);
  last=[];numbers();prev=-1;
};
$("seek").onchange=()=>event("Salto en el vídeo",{position:now()});
video.onseeked=()=>{if(active&&mode==="file"&&grab()){preview();$("clock").textContent=fmt(base==null?null:now()-base)}};
function preview(){
  if(!active||simulated()||stale)return;
  paint();numbers(rects.map(r=>ocr(frame,r,+$("threshold").value)?.value));
  if(video.paused)say("Vista previa en pausa. Reanuda el vídeo para registrar las lecturas.");
}
function point(e){
  const b=view.getBoundingClientRect();
  return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height].map(n=>Math.max(0,Math.min(1,n)));
}
function box(e){
  const [x,y]=point(e),[a,b]=drag;
  return [Math.min(x,a),Math.min(y,b),Math.abs(x-a),Math.abs(y-b)];
}
view.onpointerdown=e=>{
  if(simulated()||!active||stale||!e.isPrimary||e.button!==0)return;
  view.setPointerCapture(e.pointerId);drag=point(e);
};
view.onpointermove=e=>{
  if(!drag||!e.isPrimary)return;
  paint();out.strokeStyle="white";out.lineWidth=2;
  out.strokeRect(...box(e).map((v,i)=>v*(i%2?view.height:view.width)));
};
view.onpointercancel=()=>{drag=null;paint()};
view.onpointerup=e=>{
  if(!drag||!e.isPrimary)return;
  const r=box(e);drag=null;
  if(r[2]*view.width<5||r[3]*view.height<8||r[2]>.5||r[3]>.4){
    paint();say("Ajusta el recorte alrededor de los números. Usa un vídeo de mayor resolución si hace falta.");return;
  }
  const i=$("channel").selectedIndex;
  rects[i]=r;last[i]=null;event(labels[i]+" · marco ajustado",{rect:r});
  if(video.paused)preview();else safeTick();
};
$("channel").onchange=paint;
$("remove").onclick=()=>{
  const i=$("channel").selectedIndex;rects[i]=null;last[i]=null;gaps[i]=false;event(labels[i]+" · campo desactivado");preview();
};
$("threshold").oninput=()=>{$("level").value=$("threshold").value;last=[];preview()};
$("threshold").onchange=()=>event("Umbral ajustado",{threshold:+$("threshold").value});
$("sync").onclick=()=>{
  const seconds=$("offset").valueAsNumber;
  if(!Number.isInteger(seconds)||Math.abs(seconds)>86399){say("Escribe los segundos que muestra la emisión.");return}
  const s=now();base=s-seconds;epoch=null;$("lag").textContent="";
  $("clock").textContent=fmt(seconds);event("Sincronización manual",{sourceTime:s,t:seconds});
};
$("reset").onclick=()=>{
  base=epoch=null;$("clock").textContent=fmt(null);$("lag").textContent="";event("Reloj sin referencia",{t:null});
};
$("zero").onclick=()=>{
  base=now();epoch=Date.now();
  $("clock").textContent=fmt(0);
  event("Despegue marcado a mano",{sourceTime:base,t:0});delay();
};
function delay(){
  $("lag").textContent="";
  if(mode!=="live"||!epoch||!$("utc").value)return;
  const seconds=round((epoch-Date.parse($("utc").value+"Z"))/1000);
  if(!Number.isFinite(seconds))return;
  $("lag").textContent="Desfase estimado al marcar el despegue, incluida la reacción humana · "+seconds+" s";
  event("Desfase manual",{seconds,referenceUTC:$("utc").value+"Z"});
}
$("utc").onchange=delay;
for(const id of ["meco","split","land"])$(id).onclick=()=>{const s=now();event($(id).textContent+" · manual",{sourceTime:s,t:base==null?null:round(s-base)})};
$("compare").onclick=()=>{
  if(stale||!rects.some(Boolean)){say("Necesitas una imagen y al menos un campo encuadrado.");return}
  const sample=$("samples"),dialog=$("check"),id=session,at=now(),fields=[];
  sample.replaceChildren();
  rects.forEach((r,i)=>{
    if(!r)return;
    const c=document.createElement("canvas"),label=document.createElement("label"),input=document.createElement("input");
    const [x,y,w,h]=r.map((v,k)=>Math.round(v*(k%2?frame.height:frame.width)));
    c.width=w;c.height=h;c.getContext("2d").drawImage(frame,x,y,w,h,0,0,w,h);
    const read=ocr(frame,r,+$("threshold").value)?.value??null;
    input.type="number";input.step="any";input.min=0;input.max=i%2?2500:45000;
    label.append(labels[i]+" · OCR "+(read??"—"),c,input);sample.append(label);
    fields.push({i,read,input});
  });
  dialog.returnValue="cancel";dialog.showModal();
  dialog.onclose=()=>{
    if(id===session&&dialog.returnValue==="save")for(const {i,read,input} of fields){
      if(!input.value)continue;
      const reference=input.valueAsNumber,delta=read==null?null:round(read-reference);
      event(labels[i]+" · diferencia "+(delta??"sin lectura"),{sourceTime:at,reference,read,delta,t:base==null?null:round(at-base)});
    }
    sample.replaceChildren();
  };
};
function save(csv){
  const data=csv?["utc,segundos_sesion,t_mision_s,video_s,v1_kmh,a1_km,v2_kmh,a2_km,proceso_ms,motivo",
    ...rows.map(r=>[r.utc,r.s,r.t,r.video,...r.values,r.ms,r.reason].join(","))].join("\r\n"):
    JSON.stringify({schema:1,mode,units:["km/h","km","km/h","km"],events,rows});
  const a=document.createElement("a"),uri=URL.createObjectURL(new Blob([data],{type:csv?"text/csv":"application/json"}));
  a.href=uri;a.download="Falcon9-"+mode+"-"+Date.now()+(csv?".csv":".json");a.click();
  setTimeout(()=>URL.revokeObjectURL(uri),30000);if(!csv)dirty=false;
}
$("json").onclick=()=>save(false);$("csv").onclick=()=>save(true);
document.addEventListener("visibilitychange",()=>{
  if(active)event(document.hidden?"Pestaña en segundo plano · posible retraso":"Pestaña visible");
});
window.addEventListener("beforeunload",e=>{
  if(dirty&&mode&&!simulated()){e.preventDefault();e.returnValue=true}
});
window.addEventListener("pagehide",()=>{
  if(active)stop();
  if(location.protocol!=="file:"){show("lab",false);show("gate",true)}
});
window.addEventListener("pageshow",e=>{if(e.persisted&&location.protocol!=="file:")location.reload()});
})();
