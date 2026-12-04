import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {DatabaseSync} from "node:sqlite";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const api=read("functions/api/[[path]].js");
function setup(){
 const db=new DatabaseSync(":memory:");
 db.exec(read("schema.sql"));
 db.exec(read("migration_part4.sql"));
 db.exec(read("migration_part4.sql"));
 db.exec("INSERT INTO users(id,username,salt,pass_hash,created) VALUES(1,'alice','s','h',1),(2,'bob','s','h',1)");
 const env={DB:{
  prepare(sql){
   return {bind(...args){return {
    async run(){return db.prepare(sql).run(...args)},
    async first(){return db.prepare(sql).get(...args)||null}
   }}};
  }
 }};
 const context={json:(data,status=200)=>({data,status})};
 const start=api.indexOf("async function getAccountProfile("),end=api.indexOf("export async function onRequest(",start);
 assert.ok(start>=0&&end>start);
 runInNewContext(api.slice(start,end)+";globalThis.f={getAccountProfile,saveAccountProfile};",context);
 const alice={id:1,username:"alice"},bob={id:2,username:"bob"};
 const load=(user=alice)=>context.f.getAccountProfile(env,user);
 const save=(body={},user=alice)=>context.f.saveAccountProfile(env,user,{expectedUser:user.username,expectedVersion:0,name:"Nome",goal:"Medicina",...body});
 return {db,load,save,bob};
}
test("perfil em nuvem é opcional, privado e independente de XP",async()=>{
 const h=setup();try{
  assert.equal((await h.load()).version,0);
  assert.equal((await h.save()).data.profile.version,1);
  assert.equal((await h.load()).name,"Nome");
  assert.equal((await h.load(h.bob)).version,0);
  assert.equal((await h.save({expectedUser:"alice"},h.bob)).status,409);
  assert.equal(h.db.prepare("SELECT COUNT(*) n FROM stats").get().n,0);
 }finally{h.db.close()}
});
test("controle de versão impede sobrescrita por outro dispositivo",async()=>{
 const h=setup();try{
  await h.save();
  await h.save({expectedVersion:1,name:"Atualizado"});
  const stale=await h.save({expectedVersion:1,name:"Antigo"});
  assert.equal(stale.status,409);
  assert.equal(stale.data.profile.name,"Atualizado");
  assert.equal((await h.load()).version,2);
 }finally{h.db.close()}
});
test("perfil aceita limpeza explícita e rejeita tamanho ou versão inválidos",async()=>{
 const h=setup();try{
  for(const body of [{name:"x".repeat(61)},{goal:"x".repeat(81)},{expectedVersion:-1}])assert.equal((await h.save(body)).status,400);
  await h.save();
  const cleared=await h.save({expectedVersion:1,name:"",goal:""});
  assert.equal(cleared.status,200);assert.equal(cleared.data.profile.name,"");assert.equal(cleared.data.profile.goal,"");
 }finally{h.db.close()}
});
