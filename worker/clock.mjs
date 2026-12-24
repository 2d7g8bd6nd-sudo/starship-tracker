import clock from "../countdown.js";
export const site="https://2d7g8bd6nd-sudo.github.io/starship-tracker/";
export async function read(url){
  const res=await fetch(url+"?_="+Date.now(),{cache:"no-store",redirect:"manual",signal:AbortSignal.timeout(6000)});
  if(!res.ok)throw Error("Fuente no disponible");
  return res.json();
}
export async function snapshot(previous,backup){
  const now=Date.now();
  const hint=backup?.id&&backup?.flight?backup:previous;
  try{
    const live=clock.select(await read(clock.api),hint||{});
    const result=clock.reconcile(live,previous,now);
    if(result.disconnected||result.phase==="unverified"){
      // A missing mission must not re-arm an earlier T-0 or confirm a launch.
      return {phase:"unverified",flight:result.flight,id:result.id,source:"SpaceX",checked_at:new Date().toISOString()};
    }
    return {...result,source:"SpaceX",checked_at:new Date().toISOString()};
  }catch{
    const stamp=Date.parse(backup?.checked_at);
    if(!Number.isFinite(stamp)||stamp>now)return null;
    const fallback={...backup,checked:stamp,cached:true,source:"GitHub Pages"};
    const result=clock.reconcile(fallback,previous?{...previous,checked:Date.parse(previous.checked_at)}:null,now);
    return result.disconnected?previous:result;
  }
}
