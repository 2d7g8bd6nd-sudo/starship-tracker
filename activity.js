// Una mención es un indicio que se puede revisar, nunca una actualización del estado físico.
function activity(item) {
  if(!["NASA","SpaceX"].includes(item.source)||item.evidence_level!=="official")return null;
  const text=[item.title,item.summary].join(" ");
  const ids=new Set();
  for(const [,type,id] of text.matchAll(/\b(booster|ship|B|S)[ -]?(\d{2,3})\b/gi))
    ids.add((type[0].toLowerCase()==="b"?"Booster ":"Ship ")+Number(id));
  const test=/\b(static fire|cryogenic|spin prime|proof test|engine firing)\b/i.test(text);
  const move=/\b(transport|rollout|rolled out|rolls out|moved|moving|transferred|heads to|arrived)\b/i.test(text);
  if(!ids.size||(!test&&!move))return null;
  return {ids:[...ids],category:test?"tests":"vehicles",label:test?"Posible prueba":"Posible traslado"};
}
if(typeof module!=="undefined")module.exports=activity;
