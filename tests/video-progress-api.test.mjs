import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {DatabaseSync} from "node:sqlite";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const api=read("functions/api/[[path]].js"),catalog=JSON.parse(read("catalogo_videoaulas.json"));
const first=catalog.topics.flatMap(t=>t.videos).find(v=>v.status==="verified").youtubeId;
const literary=catalog.literaryReading.works.flatMap(w=>w.videos).find(v=>v.status==="verified").youtubeId;
function setup(){
 const db=new DatabaseSync(":memory:");
 db.exec(read("schema.sql"));db.exec(read("migration_part5.sql"));db.exec(read("migration_part5.sql"));
 db.exec("INSERT INTO users(id,username,salt,pass_hash,created) VALUES(1,'alice','s','h',1),(2,'bob','s','h',1)");
 const env={DB:{prepare(sql){return {bind(...args){return {
  async run(){return db.prepare(sql).run(...args)},
  async first(){return db.prepare(sql).get(...args)||null},
  async all(){return {results:db.prepare(sql).all(...args)}}
 }}}}}};
 const ctx={VIDEO_CATALOG:catalog,json:(data,status=200)=>({data,status})};
 const start=api.indexOf("function allowedVideoId("),end=api.indexOf("async function getAccountProfile(",start);
 assert.ok(start>=0&&end>start);
 runInNewContext(api.slice(start,end)+";globalThis.f={loadVideoProgress,saveVideoProgress};",ctx);
 const alice={id:1,username:"alice"},bob={id:2,username:"bob"};
 return {db,bob,load:(u=alice)=>ctx.f.loadVideoProgress(env,u),save:(body={},u=alice)=>ctx.f.saveVideoProgress(env,u,{expectedUser:u.username,youtubeId:first,completed:true,expectedVersion:0,...body})};
}
test("progresso audiovisual é isolado por conta e não altera XP",async()=>{
 const h=setup();try{
  assert.equal((await h.save()).data.current.version,1);
  assert.equal((await h.load()).data.fields[0].completed,true);
  assert.equal((await h.load(h.bob)).data.fields.length,0);
  assert.equal((await h.save({expectedUser:"alice"},h.bob)).status,409);
  assert.equal(h.db.prepare("SELECT COUNT(*) n FROM stats").get().n,0);
 }finally{h.db.close()}
});
test("desmarcação persiste e versão antiga não restaura conclusão",async()=>{
 const h=setup();try{
  await h.save();
  assert.equal((await h.save({expectedVersion:1,completed:false})).data.current.version,2);
  assert.equal((await h.save()).status,409);
  assert.equal((await h.save({expectedVersion:1,completed:false})).data.current.version,2);
  assert.equal((await h.load()).data.fields[0].completed,false);
 }finally{h.db.close()}
});
test("aceita vídeos literários, rejeita identificadores não catalogados e entradas inválidas",async()=>{
 const h=setup();try{
  assert.equal((await h.save({youtubeId:literary})).status,200);
  for(const body of [{youtubeId:"___________"},{youtubeId:"invalid"},{completed:1},{expectedVersion:-1}])assert.equal((await h.save(body)).status,400);
 }finally{h.db.close()}
});
