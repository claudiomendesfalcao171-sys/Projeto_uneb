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
    .replace(/^import QUESTIONS from .*;\s*/m, "")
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
    if(path==="answer"&&context.simulateLogout){context.S.user=null;return{ok:true,d:{owner:"alice"}}}
    return{ok:true,d:{owner:user}};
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
      if(calls.length===1)return new Promise(resolve=>{release=()=>resolve({ok:true,d:{owner:"alice"}})});
      return Promise.resolve({ok:true,d:{owner:"alice"}});
    }
    return Promise.resolve({ok:true,d:{owner:"alice"}});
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
  context.API=()=>new Promise(resolve=>{release=()=>resolve({ok:true,d:{owner:"alice"}})});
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
  assert.match(app, /Semana '\+\(weekIndex\+1\)/);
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
