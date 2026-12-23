(()=>{
 const root=document.getElementById("airspace");
 if(!root)return;
 const title=root.querySelector("summary"),list=root.querySelector("ul");
 const label=root.querySelector("[role=status]");
 let current=null,busy=false;
 function paint(){
   const stamp=Date.parse(current?.checked_at),age=Date.now()-stamp;
   const recent=!current?.error&&age>=-60000&&age<30*60000;
   title.textContent="Brownsville · Restricciones aéreas FAA"+(recent?" ("+current.restrictions.length+")":"");
   label.textContent=current?(recent?"Consulta regional":"Copia anterior · vigencia sin verificar")+" · "+new Date(stamp).toLocaleString("es-ES",{timeZone:"Europe/Madrid"})+" Madrid":"Sin registro disponible. Consulta la FAA.";
   list.hidden=!recent;
   list.replaceChildren(...(recent?current.restrictions:[]).map(row=>{
     const li=document.createElement("li");
     li.textContent="NOTAM "+row.notam_id+" · "+row.type+" · "+row.description;
     return li;
   }));
 }
 async function refresh(){
   if(busy||document.hidden)return;
   busy=true;
   try{
     const r=await fetch("./data/airspace.json",{cache:"no-store",signal:AbortSignal.timeout(6000)});
     if(!r.ok)throw Error();
     const data=await r.json();
     if(data.source==="https://tfr.faa.gov/tfrapi/exportTfrList"&&Number.isFinite(Date.parse(data.checked_at))&&Array.isArray(data.restrictions)&&data.restrictions.every(x=>x?.notam_id&&x.description&&x.type))current=data;
   }catch{}finally{busy=false;paint();}
 }
 refresh();setInterval(refresh,300000);setInterval(paint,30000);
 document.addEventListener("visibilitychange",()=>{paint();refresh();});
})();
