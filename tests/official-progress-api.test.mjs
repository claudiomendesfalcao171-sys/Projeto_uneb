import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {DatabaseSync} from "node:sqlite";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const api=read("functions/api/[[path]].js"),catalogue=JSON.parse(read("historico_questoes.json"));
function setup(){
 const db=new DatabaseSync(":memory:");
 db.exec(read("schema.sql"));db.exec(read("migration_part3.sql"));db.exec(read("migration_part3.sql"));
 db.exec("INSERT INTO users(id,username,salt,pass_hash,created) VALUES(1,'alice','s','h',1),(2,'bob','s','h',1)");
 const env={DB:{
   prepare(sql){
     return {bind(...args){
       return {
         async run(){return db.prepare(sql).run(...args)},
         async first(){return db.prepare(sql).get(...args)||null},
         async all(){return {results:db.prepare(sql).all(...args)}}
       };
     }};
   }
 }};
 const ctx={HISTORICAL:catalogue,json:(data,status=200)=>({data,status})};
 const start=api.indexOf("function officialQuestion("),end=api.indexOf("export async function onRequest(",start);
 assert.ok(start>=0&&end>start);
 runInNewContext(api.slice(start,end)+";globalThis.f={saveOfficialField,loadOfficialFields};",ctx);
 const alice={id:1,username:"alice"},bob={id:2,username:"bob"};
 const save=(body,user=alice)=>ctx.f.saveOfficialField(env,user,{expectedUser:user.username,paperId:"uneb-2023:day1",number:1,field:"answer",value:"C",expectedVersion:0,...body});
 const load=(user=alice)=>ctx.f.loadOfficialFields(env,user);
 return {db,save,load,alice,bob};
}
test("criação, revisão e remoção explícita de resposta não alteram XP",async()=>{
 const h=setup();try{
  const first=await h.save({});assert.equal(first.status,200);assert.equal(first.data.current.version,1);
  const repeat=await h.save({});assert.equal(repeat.data.current.version,1);
  const clear=await h.save({expectedVersion:1,value:""});assert.equal(clear.data.current.version,2);
  assert.equal((await h.load()).data.fields[0].value,"");
  assert.equal(h.db.prepare("SELECT COUNT(*) n FROM stats").get().n,0);
 }finally{h.db.close()}
});
test("versão desatualizada não sobrescreve resposta em outro dispositivo",async()=>{
 const h=setup();try{
  await h.save({});
  await h.save({expectedVersion:1,value:"B"});
  const stale=await h.save({expectedVersion:1,value:"D"});
  assert.equal(stale.status,409);assert.equal(stale.data.code,"OFFICIAL_CONFLICT");
  assert.equal(stale.data.current.value,"B");assert.equal(stale.data.current.version,2);
 }finally{h.db.close()}
});
test("contas isoladas, questões anuladas e gabaritos verificados protegidos",async()=>{
 const h=setup();try{
  await h.save({});
  assert.equal((await h.load(h.bob)).data.fields.length,0);
  assert.equal((await h.save({expectedUser:"alice"},h.bob)).status,409);
  for(const body of [{number:19},{field:"key"},{paperId:"unknown"},{value:"F"}])assert.equal((await h.save(body)).status,400);
  assert.equal((await h.save({paperId:"uneb-2025:day1",field:"key"})).status,200);
  assert.equal((await h.save({value:"D"},h.bob)).status,200);
  assert.equal((await h.load()).data.fields[0].value,"C");
 }finally{h.db.close()}
});
