import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const app=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const questions=JSON.parse(readFileSync(new URL("../questoes.json",import.meta.url),"utf8"));
const lessons=JSON.parse(readFileSync(new URL("../conteudos.json",import.meta.url),"utf8"));
function section(from,to){
  const a=app.indexOf(from),b=app.indexOf(to,a+from.length);
  assert.ok(a>=0&&b>a);
  return app.slice(a,b);
}
function harness(questionData=questions,lessonData=lessons){
  const elements={"#app":{innerHTML:""},"#difficulty":{value:""}};
  const errors=[];
  const context={AREAS:["Matemática","Linguagens","Natureza","Humanas"],Q:[],L:[],$:id=>elements[id],console:{error:(...a)=>errors.push(a)},fetch:async path=>({ok:true,json:async()=>path==="/questoes.json"?questionData:lessonData})};
  runInNewContext(section("async function loadQ()","async function loadEditalMatrix()")+section("async function loadLessons()","/* ===== ARMAZENAMENTO E FILA OFFLINE")+section("function studyPool()","function updatePoolCount()")+";globalThis.__app={loadQ,loadLessons,studyPool};",context);
  return {context,elements,errors,api:context.__app};
}
test("carregador real da interface aceita todos os arquivos atuais",async()=>{
  const {context,api,errors,elements}=harness();
  assert.equal(await api.loadQ(),true);
  assert.equal(context.Q.length,questions.length);
  assert.equal(await api.loadLessons(),true);
  assert.equal(context.L.length,lessons.length);
  assert.equal(errors.length,0);
  assert.equal(elements["#app"].innerHTML,"");
});
test("cada opção de dificuldade do HTML filtra a categoria canônica do JSON",async()=>{
  const {api,elements}=harness();
  assert.equal(await api.loadQ(),true);
  const select=app.match(/<select id="difficulty"[^>]*>([\s\S]*?)<\/select>/);
  assert.ok(select);
  const values=[...select[1].matchAll(/<option value="([^"]+)">/g)].map(m=>m[1]);
  assert.deepEqual(values,["Fácil","Intermediária","Difícil"]);
  for(const value of values){
    elements["#difficulty"].value=value;
    const filtered=api.studyPool();
    assert.ok(filtered.length>0);
    assert.equal(filtered.length,questions.filter(q=>q.dificuldade===value).length);
    assert.ok(filtered.every(q=>q.dificuldade===value));
  }
});
test("carregador rejeita categoria desconhecida e apresenta possibilidade de recarregar",async()=>{
  const {context,api,elements,errors}=harness([{...questions[0],dificuldade:"invalid"}]);
  assert.equal(await api.loadQ(),false);
  assert.equal(context.Q.length,0);
  assert.match(elements["#app"].innerHTML,/location.reload/);
  assert.equal(errors.length,1);
});
