import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {DatabaseSync} from "node:sqlite";

const api=readFileSync(new URL("../functions/api/[[path]].js",import.meta.url),"utf8");
const schema=readFileSync(new URL("../schema.sql",import.meta.url),"utf8");
const DAY=86400000;
function harness(){
  const db=new DatabaseSync(":memory:");
  db.exec(schema);
  db.exec("INSERT INTO users(id,username,salt,pass_hash,created) VALUES(1,'alice','s','h',1)");
  const env={DB:{
    prepare(sql){return {bind(...args){return {sql,args,async first(){return db.prepare(sql).get(...args)||null}}}}},
    async batch(statements){
      db.exec("BEGIN");
      try{for(const s of statements)db.prepare(s.sql).run(...s.args);db.exec("COMMIT")}
      catch(error){db.exec("ROLLBACK");throw error}
    }
  }};
  const now=1800000000000;
  const ctx={DAY,Date:{now:()=>now},questionById:id=>id==="q1"?{id,o:["a","b","c","d","e"],a:4,revision:"v1-test"}:null,localDay:()=>"2027-01-15",previousDay:()=>"2027-01-14",loadData:async()=>({}),json:(data,status=200)=>({data,status})};
  // handleAnswer also constructs a Date, so supply a real constructor with fixed now.
  ctx.Date=class extends Date{static now(){return now}};
  const start=api.indexOf("async function handleAnswer("),end=api.indexOf("export async function onRequest(",start);
  assert.ok(start>=0&&end>start);
  runInNewContext(api.slice(start,end)+";globalThis.handle=handleAnswer;",ctx);
  const user={id:1,username:"alice"};
  const send=(n,selected=4,questionRevision)=>ctx.handle(env,user,{qid:"q1",selected,elapsedMs:100,attemptId:"123e4567-e89b-42d3-a456-"+String(n).padStart(12,"0"),mode:"study",expectedUser:"alice",questionRevision});
  const progress=()=>db.prepare("SELECT n,c,ease,iv,due FROM progress WHERE user_id=1 AND qid='q1'").get();
  const stats=()=>db.prepare("SELECT xp,streak FROM stats WHERE user_id=1").get();
  const count=()=>db.prepare("SELECT COUNT(*) AS n FROM answer_history").get().n;
  return {db,now,send,progress,stats,count};
}
test("respostas concorrentes evoluem intervalo a partir do estado atualizado",async()=>{
  const h=harness();
  try{
    const results=await Promise.all([h.send(1),h.send(2),h.send(3)]);
    assert.ok(results.every(r=>r.status===200));
    const p=h.progress();
    assert.equal(p.n,3);assert.equal(p.c,3);
    assert.equal(p.iv,5);
    assert.ok(Math.abs(p.ease-2.6)<1e-9);
    assert.equal(p.due,h.now+5*DAY);
    assert.equal(h.stats().xp,30);assert.equal(h.count(),3);
  }finally{h.db.close()}
});
test("erro reinicia intervalo e acerto posterior usa o estado persistido",async()=>{
  const h=harness();
  try{
    await h.send(1);await h.send(2,0);
    const p=h.progress();
    assert.equal(p.n,2);assert.equal(p.c,1);assert.equal(p.iv,0);
    assert.ok(Math.abs(p.ease-2.2)<1e-9);
    assert.equal(p.due,h.now+600000);
    await h.send(3);
    assert.equal(h.progress().iv,1);assert.equal(h.progress().due,h.now+DAY);
    assert.equal(h.stats().xp,22);
  }finally{h.db.close()}
});
test("reenvio simultâneo do mesmo identificador não duplica progresso ou XP",async()=>{
  const h=harness();
  try{
    const results=await Promise.all([h.send(1),h.send(1)]);
    assert.ok(results.every(r=>r.status===200));
    assert.equal(results.filter(r=>r.data.duplicate===true).length,1);
    assert.equal(h.progress().n,1);assert.equal(h.stats().xp,10);assert.equal(h.count(),1);
    assert.equal(h.db.prepare("SELECT count FROM daily_log WHERE user_id=1").get().count,1);
  }finally{h.db.close()}
});

test("versão antiga não é corrigida pelo gabarito de uma questão modificada",async()=>{
  const h=harness();
  try{
    const rejected=await h.send(1,4,"v1-old");
    assert.equal(rejected.status,409);
    assert.equal(rejected.data.code,"QUESTION_REVISION_MISMATCH");
    assert.equal(h.count(),0);
    assert.equal(h.progress(),undefined);
    const accepted=await h.send(2,4,"v1-test");
    assert.equal(accepted.status,200);
    assert.equal(h.count(),1);
    const duplicate=await h.send(2,4,"v1-old");
    assert.equal(duplicate.data.duplicate,true);
    assert.equal(h.count(),1);
  }finally{h.db.close()}
});
