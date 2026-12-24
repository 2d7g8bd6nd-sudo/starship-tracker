const {select}=require("../countdown.js");
const {data,hint}=JSON.parse(require("node:fs").readFileSync(0,"utf8"));
console.log(JSON.stringify(select(data,hint)));
