// Isolated illustration. Nothing here writes to the live clock, GPS or recorder.
(()=>{
 const $=id=>document.getElementById(id),canvas=$("recovery"),ctx=canvas.getContext("2d");
 const select=$("history-flight"),stage=$("history-stage"),slider=$("history-time");
 const flights=new Map(),layers=new Map();
 let frame=0,start=0,last=0;
 const clamp=x=>Math.min(1,Math.max(0,x));
 function sprite(version,kind){
   const key=version+kind;
   if(layers.has(key))return layers.get(key);
   const h=version===1?50.3:52.1,b=version===3?72.3:71;
   const ship=kind==="ship",extent=ship?h:b;
   const mesh=ship?ShipModel.model(version,"ship",h,b):
     ShipModel.model(version,"stack",h,b).filter(face=>face.booster);
   const image=document.createElement("canvas");
   image.width=96;image.height=320;
   ShipModel.draw(image,[{mesh,extent,height:extent+2}],"ship",.59,.035,1,0,true);
   layers.set(key,image);
   return image;
 }
 function draw(){
   const flight=flights.get(+select.value),kind=stage.value;
   const record=flight?.stages.find(x=>x.type===kind);
   const result=record?[record.recovery,record.result].join(" "):"Captura";
   const capture=/^Captur/i.test(result);
   const sea=/amerizaje/i.test(result);
   const version=!flight||flight.id>=12?3:flight.id>=7?2:1;
   const t=+slider.value/1000;
   $("history-result").textContent=record?record.result+" · "+record.detail:
      "Ensayo de captura · modelo V3. Elige un vuelo para ver su resultado documentado.";
   const source=$("history-source");source.hidden=!flight;
   if(flight){source.href=flight.url;source.textContent=flight.source+" ↗";}
   $("history-play").disabled=slider.disabled=!capture&&!sea;
   canvas.hidden=!capture&&!sea;
   $("history-note").textContent=canvas.hidden?"Sin recreación de recuperación para este resultado.":
     "Recreación ilustrativa · "+(capture?"captura en torre":"amerizaje")+" · sin datos GPS";
   if(canvas.hidden)return;
   const sky=ctx.createLinearGradient(0,0,0,360);
   sky.addColorStop(0,"#031120");sky.addColorStop(.82,"#28516a");sky.addColorStop(1,"#e59660");
   ctx.fillStyle=sky;ctx.fillRect(0,0,720,360);
   ctx.fillStyle="#a5d9fa";
   for(let i=0;i<75;i++)ctx.fillRect((i*2137)%720,(i*i*73)%186,1.3,1.3);
   ctx.fillStyle="#0a2638";ctx.fillRect(0,322,720,38);
   const line=(x,y,u,v,color,width)=>{
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
   };
   const end=capture?264:325,base=end-245*(1-t)**2;
   const length=kind==="ship"?146:198;
   const grip=end-length+16,close=clamp((t-.7)/.24);
   if(capture){
     for(const x of [454,505])line(x,29,x,325,"#18232b",9);
     for(let i=30;i<315;i+=32){
       line(454,i,505,i+32,"#101924",5);line(505,i,454,i+32,"#36414a",5);
       line(454,i,505,i,"#7f9295",3);
     }
     line(457,grip-6,304,grip-6,"#132433",11);
     line(500,28,500,19,"#ff7548",5);
   }else for(let i=0;i<56;i++){
     const x=(i*83+40*t)%720,y=323+(i*29)%37;
     line(x,y,x+12+9*Math.sin(i+12*t),y,"#5098ae",1.5);
   }
   ctx.save();ctx.translate(361,base-length/2);
   if(kind==="ship")ctx.rotate(-1.36*(1-clamp(t*2.7))**2);
   if(t<.94){
     const glow=ctx.createLinearGradient(0,length/2,0,length/2+80);
     glow.addColorStop(0,"#fff");glow.addColorStop(.45,"#a3d8ff");glow.addColorStop(1,"#6283ff00");
     ctx.fillStyle=glow;ctx.beginPath();ctx.moveTo(-10,length/2-5);ctx.lineTo(0,length/2+80*clamp((.94-t)*4));ctx.lineTo(10,length/2-5);ctx.fill();
   }
   ctx.drawImage(sprite(version,kind),-length*.15,-length/2,length*.3,length);
   ctx.restore();
   if(capture)line(457,grip+7,410-100*close,grip+7,"#919da1",10);
   else if(t>.8)for(let i=0;i<90;i++){
     const a=(t-.8)*5;
     ctx.fillStyle="#dcf7ffb0";ctx.fillRect(360+Math.sin(i*17)*a*107,324-Math.sin(a*2.5)*(i%39),4,3);
   }
   ctx.fillStyle="#eaf7ff";ctx.font="bold 20px system-ui";
   ctx.fillText((flight?"F"+flight.id:"ENSAYO")+"  /  "+(kind==="ship"?"SHIP":"BOOSTER"),24,34);
   ctx.font="16px system-ui";ctx.fillText("MODELO V"+version+"  ·  SIM",24,59);
 }
 function pause(){
   cancelAnimationFrame(frame);frame=0;$("history-play").textContent="Reproducir maniobra";
 }
 function animate(now){
   if(now-last>32){last=now;slider.value=Math.min(1000,(now-start)/6);draw();}
   if(+slider.value>=1000)pause();else frame=requestAnimationFrame(animate);
 }
 $("history-play").onclick=()=>{
   if(frame)return pause();
   if(+slider.value>=1000)slider.value=0;
   start=performance.now()-slider.value*6;
   $("history-play").textContent="Pausar maniobra";frame=requestAnimationFrame(animate);
 };
 slider.oninput=()=>{pause();draw();};
 select.onchange=stage.onchange=()=>{pause();slider.value=1000;draw();};
 window.addEventListener("drill-recovery",event=>{
   if(select.value||$("drill").hidden)return;
   stage.value=event.detail;stage.onchange();
   if(!matchMedia("(prefers-reduced-motion: reduce)").matches)$("history-play").click();
 });
 $("reset-drill").addEventListener("click",()=>{if(!select.value)stage.onchange();});
 document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
 new MutationObserver(()=>{if($("drill").hidden)pause();}).observe($("drill"),{attributes:true,attributeFilter:["hidden"]});
 trackerData("flights").then(data=>{
   for(const f of [...data.flights].reverse()){
     flights.set(f.id,f);select.add(new Option(f.name,f.id));
   }
 }).catch(()=>{select.options[0].textContent="Ensayo · historial sin conexión";});
 draw();
})();
