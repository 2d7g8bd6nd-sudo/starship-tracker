// GitHub Pages puede conservar una copia anterior a la última ejecución programada.
window.trackerData=async function(file){
  const paths=["./data/"];
  if(location.hostname==="2d7g8bd6nd-sudo.github.io")
    paths.push("https://raw.githubusercontent.com/2d7g8bd6nd-sudo/starship-tracker/main/data/");
  const field=file==="updates"?"generated_at":["vehicles","flights","platforms-index"].includes(file)?"updated_at":"checked_at";
  const results=await Promise.allSettled(paths.map(async path=>{
    const response=await fetch(path+file+".json",{cache:"no-store",signal:AbortSignal.timeout(4000)});
    if(!response.ok)throw Error("HTTP "+response.status);
    const data=await response.json();
    if(file==="updates" && (!Array.isArray(data.items)||!Array.isArray(data.sources)))throw Error("Registro no válido");
    return data;
  }));
  const items=results.filter(x=>x.status==="fulfilled").map(x=>x.value)
    .filter(x=>x && (file!=="countdown" || x.phase) && !(Date.parse(x[field])>Date.now()+5000))
    .sort((a,b)=>(Date.parse(b[field])||0)-(Date.parse(a[field])||0));
  if(!items.length)throw Error("Sin respuesta válida");
  const latest=items[0];
  if(file==="updates" && !(Date.now()-Date.parse(latest.generated_at)<=(latest.interval_hours||3)*3600000+900000))
    latest.status="actualización atrasada";
  return latest;
};
