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
 db.exec("INSERT INTO users(id,username,salt,pass_hash,created) VALUES(1,'alice','old','old:original-password',1),(2,'bob','other','other:password',1)");
 const expires=Date.now()+600000;
 for(const [token,user] of [["current",1],["other",1],["bob",2]])db.prepare("INSERT INTO sessions(token_hash,user_id,expires) VALUES(?,?,?)").run(token,user,expires);
 const env={DB:{
  prepare(sql){return {bind(...args){return {sql,args,async run(){const x=db.prepare(sql).run(...args);return {meta:{changes:x.changes}}},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}}}}}},
  async batch(statements){db.exec("BEGIN");try{const results=[];for(const s of statements){const r=db.prepare(s.sql).run(...s.args);results.push({meta:{changes:r.changes}})}db.exec("COMMIT");return results}catch(e){db.exec("ROLLBACK");throw e}}
 }};
 let salts=0;
 const ctx={json:(data,status=200,headers={})=>({data,status,headers}),validPassword:p=>typeof p==="string"&&p.length>=10&&p.length<=128,rateLimit:async()=>({allowed:true}),passwordHash:async(p,s)=>s+":"+p,safeEqual:(a,b)=>a===b,randomHex:()=>String(++salts),getCookie:r=>r.token,sha256:async x=>x,clearCookie:()=>"cleared"};
 const a=api.indexOf("async function changeAccountPassword("),b=api.indexOf("export async function onRequest(",a);
 assert.ok(a>=0&&b>a);
 runInNewContext(api.slice(a,b)+";globalThis.f={changeAccountPassword,accountSessionSummary,revokeOtherSessions};",ctx);
 const user={id:1,username:"alice"},request={token:"current"};
 return {db,change:body=>ctx.f.changeAccountPassword(env,request,user,{expectedUser:"alice",currentPassword:"original-password",newPassword:"new-password-123",...body}),summary:()=>ctx.f.accountSessionSummary(env,request,user),revoke:body=>ctx.f.revokeOtherSessions(env,request,user,{expectedUser:"alice",...body})};
}
test("senha atual obrigatória; alteração revoga todas as sessões da própria conta",async()=>{
 const h=setup();try{
  assert.equal((await h.change({currentPassword:"incorrect"})).status,403);
  assert.equal((await h.change({expectedUser:"bob"})).status,409);
  const result=await h.change({});assert.equal(result.status,200);assert.equal(result.headers["Set-Cookie"],"cleared");
  assert.equal(h.db.prepare("SELECT pass_hash FROM users WHERE id=1").get().pass_hash,"1:new-password-123");
  assert.equal(h.db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id=1").get().n,0);
  assert.equal(h.db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id=2").get().n,1);
 }finally{h.db.close()}
});
test("lista de sessões não expõe identificadores e revogação preserva sessão atual",async()=>{
 const h=setup();try{
  const before=await h.summary();assert.equal(before.data.sessions.length,2);
  assert.equal(before.data.sessions.filter(s=>s.current).length,1);
  assert.ok(before.data.sessions.every(s=>Object.keys(s).sort().join(",")==="current,expires"));
  const result=await h.revoke({});assert.equal(result.data.sessions.length,1);assert.equal(result.data.sessions[0].current,true);
  assert.equal(h.db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id=2").get().n,1);
 }finally{h.db.close()}
});
test("mudança concorrente da senha não aceita duas alterações com credencial antiga",async()=>{
 const h=setup();try{
  const results=await Promise.all([h.change({}),h.change({newPassword:"another-password"})]);
  assert.equal(results.filter(r=>r.status===200).length,1);
 }finally{h.db.close()}
});
