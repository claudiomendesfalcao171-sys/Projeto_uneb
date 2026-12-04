import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const api = readFileSync(new URL("../functions/api/[[path]].js", import.meta.url), "utf8");
const schema = readFileSync(new URL("../schema.sql", import.meta.url), "utf8");
const app = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("cookies de sessão usam atributos de proteção", () => {
  assert.match(api, /HttpOnly; Secure; SameSite=Strict; Path=\//);
});

test("tokens de sessão são armazenados e consultados como hash", () => {
  assert.match(api, /\.bind\(await sha256\(token\), userId, now \+ SESSION_DAYS \* DAY\)/);
  assert.match(api, /WHERE s\.token_hash = \? AND s\.expires > \?/);
  assert.match(schema, /token_hash TEXT PRIMARY KEY/);
});

test("sessão autenticada pertence ao usuário associado e não está expirada", () => {
  assert.match(api, /JOIN users u ON u\.id = s\.user_id/);
  assert.match(api, /WHERE s\.token_hash = \? AND s\.expires > \?/);
});

test("toda requisição POST exige origem igual à origem do aplicativo", () => {
  assert.match(api, /if \(method === "POST"\) \{[\s\S]{0,120}if \(!sameOrigin\(request\)\)/);
});

test("corpo JSON valida tipo e tamanho declarado e efetivo", () => {
  assert.match(api, /declared > 8192/);
  assert.match(api, /application\/json/);
  assert.match(api, /const text = await request\.text\(\);[\s\S]{0,80}text\.length > 8192/);
});

test("consultas de progresso, estatísticas e histórico são limitadas ao usuário", () => {
  assert.match(api, /FROM progress WHERE user_id=\?/);
  assert.match(api, /FROM stats WHERE user_id=\?/);
  assert.match(api, /FROM daily_log WHERE user_id=\?/);
  assert.match(api, /FROM answer_history WHERE user_id=\? GROUP BY qid/);
});

test("idempotência de respostas verifica tentativa no escopo da conta", () => {
  assert.match(api, /WHERE attempt_id=\? AND user_id=\?/);
  assert.match(schema, /attempt_id TEXT PRIMARY KEY/);
});

test("dados locais de estudo usam chaves separadas por usuário", () => {
  const keyFunctions = [
    "learnProgressKey", "flashStorageKey", "plannerKey",
    "favoritesStorageKey", "notesStorageKey", "simStorageKey"
  ];
  for (const name of keyFunctions) {
    const start = app.indexOf("function " + name + "()");
    assert.notEqual(start, -1, "função ausente: " + name);
    assert.ok(app.slice(start, start + 220).includes("S.user"), "chave sem escopo de usuário: " + name);
  }
});

test("backup lê somente chaves de estudo da conta e exclui credenciais", () => {
  assert.match(app, /function exportAccountKey\(prefix\)[\s\S]{0,100}S\.user/);
  assert.match(app, /exportAccountKey\("rota-uneb-outbox-v2"\)/);
  assert.match(app, /Passwords, sessions, cookies, and credentials are not included./);
});

test("respostas são associadas à identidade autenticada, não a um user_id enviado pelo navegador", () => {
  assert.match(api, /if \(route === "answer" && method === "POST"\) \{\s*return await handleAnswer\(env, user, body\)/);
  assert.match(api, /async function handleAnswer\(env, user, body\)/);
});

test("identificadores alternativos de respostas usam UUID v4 aceito pela API", () => {
  assert.ok(app.includes("const UUID_PATTERN=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;"));
  assert.match(app, /function createAttemptId\(\)[\s\S]{0,500}bytes\[6\]=\(bytes\[6\]&0x0f\)\|0x40[\s\S]{0,120}bytes\[8\]=\(bytes\[8\]&0x3f\)\|0x80/);
  assert.match(api, /\/\^\[a-f0-9-\]\{36\}\$\/i\.test\(attemptId\)/);
});

test("fila offline normaliza respostas antigas e valida os campos enviados", () => {
  assert.match(app, /function normalizeQueueItem\(item\)/);
  assert.match(app, /attemptId:typeof item\.attemptId==="string"&&UUID_PATTERN\.test\(item\.attemptId\)\?item\.attemptId:createAttemptId\(\)/);
  assert.match(app, /selected:item\.selected,elapsedMs:item\.elapsedMs/);
});

test("fila e remoção de respostas usam a identidade da conta capturada", () => {
  assert.match(app, /function queueKey\(user=S\.user\)/);
  assert.match(app, /function readQueue\(user=S\.user\)/);
  assert.match(app, /function writeQueue\(list,user=S\.user\)/);
  assert.match(app, /const syncUser=S\.user[\s\S]{0,100}while\(S\.user===syncUser&&navigator\.onLine\)/);
  assert.match(app, /removeQueued\(item\.attemptId,syncUser\)/);
  assert.match(app, /if\(S\.user===syncUser\)S\.d=result\.d/);
});

test("sincronização drena a fila atual sem ignorar respostas adicionadas durante o envio", () => {
  assert.match(app, /while\(S\.user===syncUser&&navigator\.onLine\)[\s\S]{0,180}const queue=readQueue\(syncUser\)/);
  assert.match(app, /if\(S\.user&&S\.user!==syncUser&&navigator\.onLine\)void flushPending\(\)/);
});

test("JavaScript do aplicativo e da API permanece sintaticamente válido", () => {
  const scripts = [...app.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new Function(scripts[0][1]));
  const apiSource = api
    .replace(/^import (?:QUESTIONS|HISTORICAL) from .*;\s*/gm, "")
    .replace("export async function onRequest", "async function onRequest");
  assert.doesNotThrow(() => new Function(apiSource));
});


function makeQueueHarness({user="alice",cryptoImpl}={}) {
  const script=[...app.matchAll(/<script>([\s\S]*?)<\/script>/gi)][0][1];
  const start=script.indexOf("const QUEUE_PREFIX=");
  const end=script.indexOf("const API=async",start);
  assert.ok(start>=0&&end>start,"queue implementation block must exist");
  const storage=new Map();
  const context={
    S:{user,d:null,syncing:false,syncError:false},
    localStorage:{
      getItem:key=>storage.has(key)?storage.get(key):null,
      setItem:(key,value)=>storage.set(key,String(value)),
      removeItem:key=>storage.delete(key)
    },
    navigator:{onLine:true},
    window:{addEventListener(){}},
    document:{addEventListener(){},visibilityState:"visible",querySelector(){return null}},
    crypto:cryptoImpl||{randomUUID:()=>"123e4567-e89b-42d3-a456-426614174000"},
    $:()=>null,
    API:null,
    simulateLogout:false,
    Date,Math,JSON,Number,String,Array,Object,Set,Error,Promise,encodeURIComponent
  };
  context.API=async(path)=>{
    if(path==="answer"&&context.simulateLogout){context.S.user=null;return{ok:true,saved:true,user:"alice",d:{owner:"alice"}}}
    return{ok:true,saved:true,user,d:{owner:user}};
  };
  runInNewContext(script.slice(start,end)+"\nglobalThis.__queueApi={createAttemptId,readQueue,writeQueue,flushPending,queueKey};",context);
  return {context,storage,queue:context.__queueApi};
}

test("UUID alternativo é válido mesmo sem crypto.randomUUID", () => {
  const deterministicCrypto={
    getRandomValues(bytes){for(let i=0;i<bytes.length;i++)bytes[i]=i;return bytes}
  };
  const {queue}=makeQueueHarness({cryptoImpl:deterministicCrypto});
  const id=queue.createAttemptId();
  assert.match(id,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i);
});

test("fila migra IDs antigos e mantém respostas separadas por conta", () => {
  const {queue,storage}=makeQueueHarness();
  storage.set("rota-uneb-outbox-v2:alice",JSON.stringify([
    {qid:"q1",selected:2,elapsedMs:1200,attemptId:"legacy-1700000",mode:"study",createdAt:1}
  ]));
  const alice=queue.readQueue("alice");
  assert.equal(alice.length,1);
  assert.match(alice[0].attemptId,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i);
  assert.equal(queue.readQueue("bob").length,0);
  const persisted=JSON.parse(storage.get("rota-uneb-outbox-v2:alice"));
  assert.equal(persisted[0].attemptId,alice[0].attemptId);
});

test("resposta em andamento não altera a sessão local após logout", async () => {
  const {context,storage,queue}=makeQueueHarness();
  const item={qid:"q1",selected:1,elapsedMs:900,attemptId:"123e4567-e89b-42d3-a456-426614174000",mode:"study",createdAt:1};
  storage.set("rota-uneb-outbox-v2:alice",JSON.stringify([item]));
  storage.set("rota-uneb-outbox-v2:bob",JSON.stringify([{...item,attemptId:"123e4567-e89b-42d3-a456-426614174001"}]));
  context.S.d={owner:"before"};
  context.simulateLogout=true;
  await queue.flushPending();
  assert.equal(context.S.d.owner,"before");
  assert.equal(queue.readQueue("alice").length,0);
  assert.equal(queue.readQueue("bob").length,1);
});


test("falha de rede preserva a resposta pendente para nova tentativa", async () => {
  const {context,storage,queue}=makeQueueHarness();
  const item={qid:"q-net",selected:2,elapsedMs:800,attemptId:"123e4567-e89b-42d3-a456-426614174002",mode:"study",createdAt:1};
  storage.set("rota-uneb-outbox-v2:alice",JSON.stringify([item]));
  context.API=async()=>({ok:false,error:"offline"});
  await queue.flushPending();
  assert.equal(queue.readQueue("alice").length,1);
  assert.equal(context.S.syncError,true);
});

test("resposta adicionada durante envio também é drenada na mesma sincronização", async () => {
  const {context,storage,queue}=makeQueueHarness();
  const first={qid:"q-first",selected:1,elapsedMs:500,attemptId:"123e4567-e89b-42d3-a456-426614174003",mode:"study",createdAt:1};
  const second={qid:"q-second",selected:3,elapsedMs:700,attemptId:"123e4567-e89b-42d3-a456-426614174004",mode:"review",createdAt:2};
  storage.set("rota-uneb-outbox-v2:alice",JSON.stringify([first]));
  let release;
  const calls=[];
  context.API=(path,body)=>{
    if(path==="answer"){
      calls.push(body.qid);
      if(calls.length===1)return new Promise(resolve=>{release=()=>resolve({ok:true,saved:true,user:"alice",d:{owner:"alice"}})});
      return Promise.resolve({ok:true,saved:true,user:"alice",d:{owner:"alice"}});
    }
    return Promise.resolve({ok:true,saved:true,user:"alice",d:{owner:"alice"}});
  };
  const pending=queue.flushPending();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(typeof release,"function");
  queue.writeQueue([first,second],"alice");
  release();
  await pending;
  assert.deepEqual(calls,["q-first","q-second"]);
  assert.equal(queue.readQueue("alice").length,0);
});

test("troca para outra conta durante envio não aplica o retorno à nova sessão", async () => {
  const {context,storage,queue}=makeQueueHarness();
  const aliceItem={qid:"q-alice",selected:1,elapsedMs:500,attemptId:"123e4567-e89b-42d3-a456-426614174005",mode:"study",createdAt:1};
  const bobItem={qid:"q-bob",selected:2,elapsedMs:600,attemptId:"123e4567-e89b-42d3-a456-426614174006",mode:"study",createdAt:1};
  storage.set("rota-uneb-outbox-v2:alice",JSON.stringify([aliceItem]));
  storage.set("rota-uneb-outbox-v2:bob",JSON.stringify([bobItem]));
  let release;
  context.API=()=>new Promise(resolve=>{release=()=>resolve({ok:true,saved:true,user:"alice",d:{owner:"alice"}})});
  context.S.d={owner:"alice"};
  const pending=queue.flushPending();
  await Promise.resolve();
  await Promise.resolve();
  context.S.user="bob";
  context.S.d={owner:"bob"};
  release();
  await pending;
  assert.equal(context.S.d.owner,"bob");
  assert.equal(queue.readQueue("bob").length,1);
  assert.equal(queue.readQueue("alice").length,0);
});


test("flashcards pessoais podem ser editados e a agenda antiga é reiniciada", () => {
  assert.match(app, /let editingFlashcardId=null/);
  assert.match(app, /function editFlashcard\(id\)/);
  assert.match(app, /function cancelFlashcardEdit\(\)/);
  assert.match(app, /Object\.assign\(existing,\{topic,area,front,back,updated:Date\.now\(\)\}\)/);
  assert.match(app, /delete data\.progress\[existing\.id\]/);
});

test("IDs de cartões pessoais são validados antes de entrar no HTML interativo", () => {
  assert.match(app, /\/\^custom:\[a-zA-Z0-9-\]\{1,80\}\$\/\.test\(c\.id\)/);
  assert.match(app, /editFlashcard\('"\+esc\(c\.id\)\+"'\)/);
  assert.match(app, /deleteFlashcard\('"\+esc\(c\.id\)\+"'\)/);
});


test("dados locais dos flashcards são validados e limitados antes do uso", () => {
  assert.match(app, /function readFlashData\(\)[\s\S]{0,900}customCards\.filter/);
  assert.match(app, /c\.front\.length<=500/);
  assert.match(app, /c\.back\.length<=1500/);
  assert.match(app, /Object\.entries\(raw\.progress\)\.slice\(0,5000\)/);
  assert.match(app, /p\.interval>=0&&p\.interval<=36500/);
  assert.match(app, /\["again","hard","good","easy"\]\.includes\(p\.lastGrade\)/);
});


test("planejamento gera e navega em períodos completos de quatro semanas", () => {
  assert.match(app, /function plannerAddDays\(date,offset\)/);
  assert.match(app, /function generatePlanner\(startDate=today\(\)\)/);
  assert.match(app, /for\(let offset=0;offset<28;offset\+\+\)/);
  assert.match(app, /periodDays:28/);
  assert.match(app, /plannerAddDays\(\(readPlanner\(\)\.plan\?\.startDate\|\|readPlanner\(\)\.plan\?\.weekStart\|\|today\(\)\),28\)/);
  assert.match(app, /Week '\+\(weekIndex\+1\)/);
});

test("regenerar o planejamento preserva tarefas concluídas nas mesmas datas", () => {
  assert.match(app, /oldDone\.add\(plannerTaskId\(day\.date,task\.type,task\.ref\)\)/);
  assert.match(app, /task\.done=oldDone\.has\(plannerTaskId\(date,task\.type,task\.ref\)\)/);
});

test("document language, sign-in screen, and primary navigation use English", () => {
  assert.match(app, /<html lang="en">/);
  assert.match(app, /<title>UNEB Route — Free Exam Preparation<\/title>/);
  assert.match(app, /Skip to main content/);
  assert.match(app, /Prepare for the UNEB exam with a plan that adapts to you/);
  for (const label of ["Overview", "Learning", "Practice", "Progress", "Library", "Question bank", "Past exams", "Export data"]) {
    assert.ok(app.includes(label), "English interface label missing: " + label);
  }
  assert.doesNotMatch(app.slice(app.indexOf("function shell(inner)"), app.indexOf("function renderLearn()")), /Visão geral|Aprendizagem|Acompanhamento|Provas anteriores|Modo concentração|Sair do modo concentração/);
});

test("rejeição definitiva preserva a resposta e libera a próxima", async () => {
  const {context,storage,queue}=makeQueueHarness();
  const first={qid:"removed",selected:4,elapsedMs:500,attemptId:"123e4567-e89b-42d3-a456-426614174007",mode:"sim",createdAt:1};
  const second={...first,qid:"valid",attemptId:"123e4567-e89b-42d3-a456-426614174008"};
  queue.writeQueue([first,second],"alice");
  const calls=[];
  context.API=async(path,body)=>{
    if(path==="answer"){
      calls.push(body.qid);
      if(body.qid==="removed")return {ok:false,status:400,code:"INVALID_ANSWER"};
    }
    return {ok:true,saved:true,user:"alice",d:{owner:"alice"}};
  };
  await queue.flushPending();
  assert.deepEqual(calls,["removed","valid"]);
  assert.equal(queue.readQueue("alice").length,0);
  const rejected=JSON.parse(storage.get("rota-uneb-rejected-v1:alice"));
  assert.equal(rejected.length,1);
  assert.equal(rejected[0].attemptId,first.attemptId);
  assert.equal(rejected[0].selected,4);
  assert.equal(storage.has("rota-uneb-rejected-v1:bob"),false);
});
test("erros temporários ou não classificados não descartam respostas", async () => {
  for(const response of [{ok:false,status:400},{ok:false,status:401},{ok:false,status:429},{ok:false,status:503}]){
    const {context,storage,queue}=makeQueueHarness();
    const item={qid:"valid",selected:4,elapsedMs:500,attemptId:"123e4567-e89b-42d3-a456-426614174009",mode:"study",createdAt:1};
    queue.writeQueue([item],"alice");
    context.API=async()=>response;
    await queue.flushPending();
    assert.equal(queue.readQueue("alice").length,1);
    assert.equal(storage.has("rota-uneb-rejected-v1:alice"),false);
  }
});
test("falha ao arquivar rejeição mantém resposta na fila",async()=>{
  const {context,queue}=makeQueueHarness();
  const item={qid:"removed",selected:4,elapsedMs:500,attemptId:"123e4567-e89b-42d3-a456-426614174010",mode:"study",createdAt:1};
  queue.writeQueue([item],"alice");
  const original=context.localStorage.setItem;
  context.localStorage.setItem=(key,value)=>{if(key.startsWith("rota-uneb-rejected-v1:"))throw Error("quota");original(key,value)};
  context.API=async()=>({ok:false,status:400,code:"INVALID_ANSWER"});
  await queue.flushPending();
  assert.equal(queue.readQueue("alice").length,1);
  assert.equal(context.S.syncError,true);
});

test("aba antiga não envia respostas para conta diferente da autenticada",async()=>{
  const {context,queue}=makeQueueHarness();
  const item={qid:"q1",selected:4,elapsedMs:500,attemptId:"123e4567-e89b-42d3-a456-426614174011",mode:"study",createdAt:1};
  queue.writeQueue([item],"alice");
  context.API=async(path,body)=>{
    assert.equal(path,"answer");
    assert.equal(body.expectedUser,"alice");
    return {ok:false,status:409,code:"ACCOUNT_MISMATCH"};
  };
  await queue.flushPending();
  assert.equal(queue.readQueue("alice").length,1);
  assert.equal(context.S.syncError,true);
});
test("resposta HTTP de sucesso sem confirmação da conta não apaga fila",async()=>{
  for(const result of [{ok:true},{ok:true,saved:true,user:"bob",d:{owner:"bob"}},{ok:true,saved:false,user:"alice",d:{owner:"alice"}}]){
    const {context,queue}=makeQueueHarness();
    queue.writeQueue([{qid:"q1",selected:4,elapsedMs:500,attemptId:"123e4567-e89b-42d3-a456-426614174012",mode:"study",createdAt:1}],"alice");
    context.API=async()=>result;
    await queue.flushPending();
    assert.equal(queue.readQueue("alice").length,1);
    assert.equal(context.S.syncError,true);
  }
});
test("consulta me de outra conta não sobrescreve progresso local",async()=>{
  const {context,queue}=makeQueueHarness();
  context.S.d={owner:"alice"};
  context.API=async()=>({ok:true,user:"bob",d:{owner:"bob"}});
  await queue.flushPending();
  assert.equal(context.S.d.owner,"alice");
  assert.equal(context.S.syncError,true);
});
test("API rejeita identidade esperada diferente antes de tocar no banco",async()=>{
  const start=api.indexOf("async function handleAnswer("),end=api.indexOf("export async function onRequest(",start);
  assert.ok(start>=0&&end>start);
  const context={json:(data,status)=>({data,status}),questionById:()=>{throw Error("must not inspect question")}};
  runInNewContext(api.slice(start,end)+";globalThis.handle=handleAnswer;",context);
  for(const expectedUser of ["alice",undefined]){
    const result=await context.handle({}, {id:2,username:"bob"}, {expectedUser});
    assert.equal(result.status,409);
    assert.equal(result.data.code,"ACCOUNT_MISMATCH");
  }
});

test("fila mantém revisão da questão e arquiva incompatibilidade definitiva",async()=>{
  const {context,storage,queue}=makeQueueHarness();
  const item={qid:"q1",questionRevision:"v1-old",selected:4,elapsedMs:500,attemptId:"123e4567-e89b-42d3-a456-426614174013",mode:"study",createdAt:1};
  queue.writeQueue([item],"alice");
  assert.equal(queue.readQueue("alice")[0].questionRevision,"v1-old");
  context.API=async(path,body)=>{
    if(path==="answer"){
      assert.equal(body.questionRevision,"v1-old");
      return {ok:false,status:409,code:"QUESTION_REVISION_MISMATCH"};
    }
    return {ok:true,user:"alice",d:{owner:"alice"}};
  };
  await queue.flushPending();
  assert.equal(queue.readQueue("alice").length,0);
  const rejected=JSON.parse(storage.get("rota-uneb-rejected-v1:alice"));
  assert.equal(rejected[0].questionRevision,"v1-old");
  assert.equal(rejected[0].reason,"QUESTION_REVISION_MISMATCH");
});
