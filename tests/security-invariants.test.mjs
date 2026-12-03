import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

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
    "learnProgressKey", "queueKey", "flashStorageKey", "plannerKey",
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
  assert.match(app, /Não inclui senha, sessão, cookies ou credenciais/);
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
