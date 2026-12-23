function valid(profile){
 const p=profile?.settings;
 return !!p&&["light","dark","auto"].includes(p.theme)&&["starbase","mission","raptor","operaciones"].includes(p.action)&&
 ["news","facts","favorites"].every(k=>typeof p[k]==="boolean")&&Array.isArray(profile.stars)&&profile.stars.length<=300&&
 profile.stars.every(v=>["id","label","type"].every(k=>typeof v?.[k]==="string"&&v[k].length<=300));
}
module.exports=valid;
