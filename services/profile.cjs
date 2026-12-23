// One private owner per deployment. Bind only to loopback behind an HTTPS reverse proxy.
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),{timingSafeEqual}=require("node:crypto");
function valid(profile){
 const p=profile?.settings;
 return !!p&&["light","dark","auto"].includes(p.theme)&&["starbase","mission","raptor","operaciones"].includes(p.action)&&
 ["news","facts","favorites"].every(k=>typeof p[k]==="boolean")&&Array.isArray(profile.stars)&&profile.stars.length<=300&&
 profile.stars.every(v=>["id","label","type"].every(k=>typeof v?.[k]==="string"&&v[k].length<=300));
}
function server({token,origin,file}){
 if(!token||token.length<32||!origin||new URL(origin).origin!==origin||!file)throw Error("Falta configuración privada");
 const key=Buffer.from("Bearer "+token);
 let state=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,"utf8")):{revision:0,profile:null};
 if(state.revision!==0&&!valid(state.profile))throw Error("Copia de perfil no válida");
 return http.createServer(async(req,res)=>{
   function reply(status,data){
     res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});res.end(JSON.stringify(data));
   }
   if(req.url!=="/profile"||req.headers.origin!==origin)return reply(403,{});
   res.setHeader("Access-Control-Allow-Origin",origin);
   res.setHeader("Vary","Origin");
   if(req.method==="OPTIONS"){
     res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type");
     res.setHeader("Access-Control-Allow-Methods","GET, PUT");return reply(204,{});
   }
   const auth=Buffer.from(req.headers.authorization||"");
   if(auth.length!==key.length||!timingSafeEqual(auth,key))return reply(401,{});
   if(req.method==="GET")return reply(200,state);
   if(req.method!=="PUT")return reply(405,{});
   let data;
   try{
     let raw="";req.setEncoding("utf8");
     for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>300000)return reply(413,{});}
     data=JSON.parse(raw);
   }catch{return reply(400,{});}
   if(!valid(data.profile))return reply(422,{});
   if(data.revision!==state.revision)return reply(409,{});
   const {theme,news,facts,favorites,action}=data.profile.settings;
   const next={revision:state.revision+1,profile:{settings:{theme,news,facts,favorites,action},
      stars:data.profile.stars.map(({id,type,label})=>({id,label,type}))}};
   try{
     fs.writeFileSync(file+".tmp",JSON.stringify(next),{mode:0o600});fs.renameSync(file+".tmp",file);
   }catch{return reply(500,{});}
   state=next;reply(200,state);
 });
}
module.exports=server;
if(require.main===module){
 const dir=process.env.TRACKER_DATA;
 if(!dir||!path.isAbsolute(dir))throw Error("TRACKER_DATA debe ser una ruta privada absoluta");
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 server({token:process.env.TRACKER_TOKEN,origin:process.env.TRACKER_ORIGIN,file:path.join(dir,"profile.json")}).listen(8787,"127.0.0.1");
}
