const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const server=require("../services/profile.cjs");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"tracker-"));
const origin="https://example.test",token="a".repeat(48),file=path.join(dir,"profile.json");
const svc=server({token,origin,file});
svc.listen(0,"127.0.0.1",async()=>{
 try{
   const url="http://127.0.0.1:"+svc.address().port+"/profile";
   const headers={origin,Authorization:"Bearer "+token};
   const profile={settings:{theme:"light",action:"raptor",news:true,facts:true,favorites:false},stars:[{id:"A",type:"ship",label:"Ship"}]};
   const put=revision=>fetch(url,{method:"PUT",headers,body:JSON.stringify({profile,revision})});
   assert.equal((await fetch(url,{headers:{origin}})).status,401);
   assert.equal((await fetch(url,{headers:{...headers,origin:"https://other.example"}})).status,403);
   assert.equal((await put(0)).status,200);assert.equal((await put(0)).status,409);
   assert.deepEqual((await (await fetch(url,{headers})).json()).profile,profile);
   profile.settings.action="wrong";assert.equal((await put(1)).status,422);
   assert.equal(JSON.parse(fs.readFileSync(file)).revision,1);
   console.log("Private profile checks OK");
 }finally{svc.close();fs.rmSync(dir,{recursive:true});}
});
