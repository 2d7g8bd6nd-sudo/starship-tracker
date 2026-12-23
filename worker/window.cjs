function select(s,now){
  const age=now-Date.parse(s.checked_at);
  if(!Number.isSafeInteger(s.flight)||s.flight<=0||!(age>=0&&age<360000))return null;
  if(["launched","elapsed"].includes(s.phase))return s.flight;
  if(s.phase==="scheduled"&&Number.isFinite(s.target)&&s.target-now<=900000&&now-s.target<86400000)return s.flight;
  return null;
}
module.exports=select;
