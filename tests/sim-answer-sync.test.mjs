import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const app=readFileSync(new URL("../index.html",import.meta.url),"utf8");
function section(start,end){
  const a=app.indexOf(start),b=app.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a);
  return app.slice(a,b);
}
const shuffle=section("function shuffleList(","function balancedSimItems(");
const finalize=section("async function finalizeSim(","function startQuiz(");
const normalize=section("function normalizeQueueItem(","function readQueue(");

function setup(){
  const queue=[],html=[];
  let seq=0;
  const ctx={S:{quiz:null,view:"quiz"},AREAS:["Natureza"],trackSimTime(){},stopSimClock(){},readQueue:()=>queue.slice(),writeQueue(items){queue.splice(0,queue.length,...items)},clearSimDraft(){},saveSimDraft(){const z=ctx.S.quiz;z.attemptIds??={};for(const q of z.items)z.attemptIds[q.id]??=String(++seq);return true},async flushPending(){},makeSimAttemptId:()=>String(++seq),formatSimTime:()=>"",esc:String,shell:s=>html.push(s)};
  runInNewContext(shuffle+finalize+";globalThis.submit=finalizeSim;globalThis.restore=restoreQuestionOptions;",ctx);
  return {ctx,queue,html};
}

test("simulado sincroniza índice canônico e mantém resultado exibido correto",async()=>{
  const {ctx,queue,html}=setup();
  const base={area:"Natureza",disciplina:"Física",topic:"Óptica",q:"Exemplo",e:"Explicação",o:["A","B","C","D","E"],a:4};
  const correct=ctx.restore({...base,id:"q1"},[4,0,1,2,3]);
  const wrong=ctx.restore({...base,id:"q2"},[1,2,3,4,0]);
  const blank=ctx.restore({...base,id:"q3"},[4,3,2,1,0]);
  ctx.S.quiz={mode:"sim",items:[correct,wrong,blank],answers:{q1:0,q2:4},marked:[],timeSpent:{},startedAt:Date.now()};
  await ctx.submit(false);
  assert.equal(queue.length,2);
  assert.equal(queue[0].selected,4);
  assert.equal(queue[1].selected,0);
  assert.equal(queue[0].mode,"sim");
  assert.match(html[0],/1\/3/);
  assert.equal(ctx.S.quiz,null);
});

test("simulado antigo sem embaralhamento mantém índices originais",async()=>{
  const {ctx,queue}=setup();
  const q={id:"q1",area:"Natureza",disciplina:"Física",topic:"Óptica",q:"Exemplo",e:"Explicação",o:["A","B","C","D","E"],a:4};
  ctx.S.quiz={mode:"sim",items:[q],answers:{q1:4},marked:[],timeSpent:{},startedAt:Date.now()};
  await ctx.submit(true);
  assert.equal(queue[0].selected,4);
});

test("fila aceita as cinco alternativas e rejeita índices fora dos limites",()=>{
  const ctx={UUID_PATTERN:/^[a-f0-9-]{36}$/i,createAttemptId:()=> "123e4567-e89b-42d3-a456-426614174000"};
  runInNewContext(normalize+";globalThis.normalize=normalizeQueueItem;",ctx);
  const item={qid:"q1",elapsedMs:1000,attemptId:"123e4567-e89b-42d3-a456-426614174000",mode:"sim",createdAt:1};
  for(const selected of [0,1,2,3,4])assert.equal(ctx.normalize({...item,selected}).selected,selected);
  for(const selected of [-1,5,1.5,"4"])assert.equal(ctx.normalize({...item,selected}),null);
});

test("nova tentativa de envio não duplica itens já preservados na fila",async()=>{
  const {ctx,queue}=setup();
  const q={id:"q1",revision:"v1-test",area:"Natureza",disciplina:"Física",topic:"Óptica",q:"Exemplo",e:"Explicação",o:["A","B","C","D","E"],a:4};
  const draft={mode:"sim",items:[q],answers:{q1:4},marked:[],timeSpent:{},startedAt:Date.now(),attemptIds:{q1:"stable-id"}};
  queue.push({qid:"q1",attemptId:"stable-id",selected:4});
  ctx.S.quiz=draft;
  await ctx.submit(false);
  assert.equal(queue.length,1);
  assert.equal(queue[0].attemptId,"stable-id");
});
test("falha ao preservar rascunho impede envio prematuro",async()=>{
  const {ctx,queue,html}=setup();
  ctx.S.quiz={mode:"sim",items:[],answers:{},marked:[],timeSpent:{},startedAt:Date.now()};
  ctx.saveSimDraft=()=>false;
  await ctx.submit(false);
  assert.equal(queue.length,0);
  assert.equal(ctx.S.quiz.finalizing,false);
  assert.match(html[0],/Não foi possível preservar/);
});
test("falha ao inserir respostas na fila mantém o simulado pronto para nova tentativa", async () => {
  const { ctx, queue, html } = setup();
  const question = { id: "q1", area: "Natureza", disciplina: "Física", topic: "Óptica", q: "Exemplo", e: "Explicação", o: ["A", "B", "C", "D", "E"], a: 4 };
  const draft = { mode: "sim", items: [question], answers: { q1: 4 }, marked: [], timeSpent: {}, startedAt: Date.now() };
  ctx.S.quiz = draft;
  const writeQueue = ctx.writeQueue;
  let cleared = false;
  ctx.clearSimDraft = () => { cleared = true; };
  ctx.writeQueue = () => { throw new Error("Conecte-se à internet para sincronizar antes de continuar."); };

  await ctx.submit(false);
  assert.equal(ctx.S.quiz, draft);
  assert.equal(draft.finalizing, false);
  assert.equal(queue.length, 0);
  assert.equal(cleared, false);
  assert.match(html[0], /Conecte-se à internet para sincronizar/);
  assert.doesNotMatch(html[0], /Libere espaço/);
  assert.match(html[0], /A tentativa permanece salva/);

  const attemptId = draft.attemptIds.q1;
  ctx.writeQueue = writeQueue;
  await ctx.submit(false);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].attemptId, attemptId);
  assert.equal(cleared, true);
});
function draftHarness(){
  const storage=new Map();
  const q={id:"q1",revision:"v1-current",o:["A","B","C","D","E"],a:4};
  let sequence=0;
  const ctx={S:{user:"alice",quiz:null},Q:[q],UUID_PATTERN:/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i,makeSimAttemptId:()=> "123e4567-e89b-42d3-a456-"+String(++sequence).padStart(12,"0"),localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}};
  runInNewContext(section("function simStorageKey(","function shuffleList(")+";globalThis.draft={saveSimDraft,readSimDraft,hasSimDraft,simStorageKey};",ctx);
  return {ctx,storage,q,draft:ctx.draft};
}
test("rascunho preserva revisão, alternativas e identidade da tentativa",()=>{
  const {ctx,q,draft}=draftHarness();
  ctx.S.quiz={mode:"sim",items:[{...q,_optionOrder:[4,0,1,2,3]}],answers:{q1:0},marked:[],i:0,startedAt:123,timeSpent:{}};
  assert.equal(draft.saveSimDraft(),true);
  const first=draft.readSimDraft();
  assert.equal(first.answers.q1,0);
  assert.deepEqual(Array.from(first.optionOrders.q1),[4,0,1,2,3]);
  assert.match(first.attemptIds.q1,/123e4567/);
  assert.equal(draft.saveSimDraft(),true);
  assert.equal(draft.readSimDraft().attemptIds.q1,first.attemptIds.q1);
});
test("rascunho incompatível permanece no armazenamento sem reinterpretação",()=>{
  const {ctx,q,draft,storage}=draftHarness();
  ctx.S.quiz={mode:"sim",items:[q],answers:{q1:4},marked:[],i:0,startedAt:123,timeSpent:{}};
  assert.equal(draft.saveSimDraft(),true);
  const original=storage.get(draft.simStorageKey());
  ctx.Q=[{...q,revision:"v1-changed"}];
  assert.equal(draft.readSimDraft(),null);
  assert.equal(draft.hasSimDraft(),true);
  assert.equal(storage.get(draft.simStorageKey()),original);
});
