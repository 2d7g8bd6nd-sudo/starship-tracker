import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {randomUUID} from "node:crypto";
import {reviews,validate,deliver,reviewMessage} from "../worker/reviews.mjs";
const db=new DatabaseSync(":memory:");
const sql={exec(q,...args){const s=db.prepare(q);const rows=s.all(...args);return {toArray:()=>rows,one:()=>rows[0]}}};
const env={REVIEWS_TO:"owner@example.org",REVIEWS_FROM:"mailer@example.org",RESEND_API_KEY:"fake"};
const base={score:0,anonymous:true,name:"oculto",email:"private@example.org",comment:"Prueba",version:"4.1",id:randomUUID()};
const post=x=>reviews(new Request("https://local/reviews",{method:"POST",body:JSON.stringify(x)}),sql,env);
test("Validación, privacidad, reintentos, media y correo simulado",async()=>{
 for(const bad of [{score:6},{score:null},{score:1.5},{score:-1},{comment:"a".repeat(1001)},{website:"spam"},{anonymous:false,email:"invalid"}])assert.equal(validate({...base,...bad}),null);
 assert.equal((await post(base)).status,201);
 assert.equal((await post(base)).status,200);
 await post({...base,anonymous:false,id:randomUUID(),score:5});
 const calls=[];
 await deliver(sql,env,async(url,r)=>{calls.push(JSON.parse(r.body));return Response.json({id:"test"})});
 assert.equal(calls.length,2);assert.equal(calls[0].to[0],env.REVIEWS_TO);
 assert.ok(!JSON.stringify(calls[0]).includes("private@"));assert.ok(!calls[0].text.includes("oculto"));
 assert.equal(calls[1].reply_to,base.email);
 const res=await (await reviews(new Request("https://local/reviews"),sql,env)).json();
 assert.equal(res.stats[0].mean,2.5);assert.equal(res.items.length,2);assert.equal(res.items[0].sent,1);
 await deliver(sql,env,()=>calls.push("duplicate"));assert.equal(calls.length,2);
});
test("Sin configuración no se contacta con el proveedor. Un error temporal conserva la valoración",async()=>{
 const item={...base,id:randomUUID(),score:3};
 await post(item);
 let calls=0;
 const send=async()=>{calls++;return new Response(null,{status:503})};
 await deliver(sql,{},send);
 assert.equal(calls,0);
 await deliver(sql,env,send);
 await deliver(sql,env,send);
 assert.equal(calls,1);
 const pending=sql.exec("SELECT sent,attempts FROM reviews WHERE id=?",item.id).one();
 assert.equal(pending.sent,0);
 assert.equal(pending.attempts,1);
 sql.exec("UPDATE reviews SET retry=0 WHERE id=?",item.id);
 await deliver(sql,env,async()=>Response.json({id:"retry"}));
 assert.equal(sql.exec("SELECT sent FROM reviews WHERE id=?",item.id).one().sent,1);
});

test("Asuntos únicos, hora de Madrid, estrellas, logo y texto seguro",()=>{
 const row={seq:4,at:Date.parse("2026-12-26T23:45:49Z")};
 const item=validate({...base,score:5,comment:"<img src=x>\nA & B"});
 const a=reviewMessage(row,item);
 assert.equal(a.subject,"⭐ Starship Tracker · 5/5 · Valoración #004");
 assert.notEqual(a.subject,reviewMessage({...row,seq:5},item).subject);
 assert.deepEqual(a,reviewMessage(row,item));
 assert.match(a.text,/27\/12\/2026.*00:45/);
 assert.match(a.html,/★★★★★/);
 assert.ok(a.html.includes("&lt;img src=x&gt;<br>A &amp; B"));
 assert.ok(a.html.includes("cid:"+a.attachments[0].content_id));
 assert.ok(a.attachments[0].content.startsWith("iVBOR"));
 const b=reviewMessage({seq:1000,at:Date.parse("2026-07-01T22:30:00Z")},validate(base));
 assert.match(b.text,/02\/07\/2026.*00:30/);
 assert.match(b.html,/☆☆☆☆☆/);assert.match(b.subject,/#1000$/);
});
test("Envío inmediato, estados privados, distribución, filtro y compatibilidad",async()=>{
 const tasks=[],calls=[];
 const submit=x=>reviews(new Request("https://local/reviews",{method:"POST",body:JSON.stringify(x)}),sql,env,t=>tasks.push(t),async(_,r)=>{
   calls.push(JSON.parse(r.body));return Response.json({id:"accepted"});
 });
 const input={...base,id:randomUUID(),score:4,topic:"Errores",version:"4.2"};
 assert.equal((await submit({...input,topic:"otro"})).status,400);
 assert.equal((await submit(input)).status,201);
 assert.equal((await submit(input)).status,200);
 await Promise.all(tasks);
 assert.equal(calls.length,1);assert.match(calls[0].text,/Errores/);
 const read=async q=>(await reviews(new Request("https://local/reviews"+q),sql,env)).json();
 const data=await read("");
 assert.equal(data.distribution.find(x=>x.score===4).total,1);
 const item=data.items[0];
 assert.equal(item.state,"Pendiente");assert.equal(item.sent,1);
 const put=(state,seq=item.seq)=>reviews(new Request("https://local/reviews",{method:"PUT",body:JSON.stringify({seq,state})}),sql,env);
 assert.equal((await put("Otro")).status,400);assert.equal((await put("Leída",9999)).status,404);
 for(const state of ["Leída","Resuelta","Pendiente"]){
   assert.equal((await put(state)).status,200);
   assert.equal((await read("?state="+encodeURIComponent(state))).items[0].seq,item.seq);
 }
 assert.equal((await read("?state=Resuelta")).items.length,0);
 assert.ok((await read("?before="+item.seq)).items.every(x=>x.seq<item.seq));
 assert.equal((await read("")).stats.find(x=>x.version==="4.2").mean,4);
});
