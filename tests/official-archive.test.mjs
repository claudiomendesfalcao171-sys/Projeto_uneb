import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const app=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const catalogue=JSON.parse(readFileSync(new URL("../historico_questoes.json",import.meta.url),"utf8"));
function setup(){
 const a=app.indexOf("const EXAM_ARCHIVE=["),b=app.indexOf("const HISTORICAL_COVERAGE_2026",a);
 const c=app.indexOf("function archiveStorageKey()"),d=app.indexOf("/* ===== BANCO DE QUESTÕES AUTORAIS",c);
 assert.ok(a>=0&&b>a&&c>=0&&d>c);
 const store=new Map();
 const ctx={HISTORICAL_QUESTION_DATA:catalogue,S:{user:"alice"},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},document:{getElementById:()=>null}};
 runInNewContext(app.slice(a,b)+app.slice(c,d)+";globalThis.fn={archiveEditions,archivePaper,archiveKeyCoverage,archiveKey,archiveScore,archiveDiagnosis,saveArchiveField,readArchiveProgress};",ctx);
 return ctx.fn;
}
test("acervo permite resolver dez cadernos com a versão correta",()=>{
 const f=setup(),editions=f.archiveEditions();
 assert.equal(editions.length,5);
 const papers=editions.flatMap(e=>e.days.map(d=>f.archivePaper(e.id,d.id)));
 assert.equal(papers.length,10);
 assert.equal(papers.reduce((n,p)=>n+p.day.questions,0),425);
 assert.equal(papers.reduce((n,p)=>n+f.archiveScore(p,{}).verifiedAvailable,0),202);
 assert.equal(f.archivePaper("uneb-2022-2","day2").day.pdf.includes("PROVA-3"),true);
 assert.equal(f.archivePaper("uneb-2023","day1").day.pdf.includes("MODELO_3"),true);
});
test("gabaritos verificados prevalecem sobre chaves manuais e anuladas não contam",()=>{
 const f=setup(),p=f.archivePaper("uneb-2023","day1"),q=p.questions.get(1),ann=p.questions.get(19);
 assert.equal(f.archiveKey(q,{key:"A"}).key,q.officialAnswer);
 assert.equal(f.archiveKey(ann,{key:"A"}).kind,"annulled");
 const s=f.archiveScore(p,{1:{answer:q.officialAnswer,key:"A"},19:{answer:"A",key:"A"}});
 assert.equal(s.verifiedCorrect,1);assert.equal(s.verifiedChecked,1);assert.equal(s.answered,1);assert.equal(s.annulled,2);
});
test("chaves ausentes ficam pendentes e chaves manuais não são tratadas como verificadas",()=>{
 const f=setup(),p=f.archivePaper("uneb-2025","day1");
 const s=f.archiveScore(p,{1:{answer:"A",key:"A"},2:{answer:"B"}});
 assert.equal(s.manualCorrect,1);assert.equal(s.verifiedChecked,0);assert.equal(s.ungraded,1);
});
test("folha salva resposta sem sobrescrever chave verificada ou questão anulada",()=>{
 const f=setup();
 f.saveArchiveField("uneb-2023","day1",1,"answer","C");
 f.saveArchiveField("uneb-2023","day1",1,"key","A");
 f.saveArchiveField("uneb-2023","day1",19,"answer","A");
 const data=f.readArchiveProgress()["uneb-2023:day1"];
 assert.equal(data[1].answer,"C");assert.equal(data[1].key,undefined);
 assert.equal(data[19]?.answer,undefined);
});

test("diagnóstico separa respostas oficiais, manuais, pendentes e anuladas",()=>{
 const f=setup(),p=f.archivePaper("uneb-2023","day1"),q=p.questions.get(1);
 const d=f.archiveDiagnosis({"uneb-2023:day1":{1:{answer:q.officialAnswer},19:{answer:"A",key:"A"}},"uneb-2025:day1":{1:{answer:"A",key:"A"},2:{answer:"B"}}});
 assert.equal(d.totals.answered,3);
 assert.equal(d.totals.verifiedChecked,1);
 assert.equal(d.totals.verifiedCorrect,1);
 assert.equal(d.totals.manualChecked,1);
 assert.equal(d.totals.ungraded,1);
 assert.equal(d.subjects.reduce((n,row)=>n+row.n,0),1);
 assert.equal(d.priorities.length,0);
});
test("diagnóstico de acervo vazio não inventa desempenho",()=>{
 const f=setup(),d=f.archiveDiagnosis({});
 assert.equal(d.totals.verifiedAvailable,202);
 assert.equal(d.totals.verifiedChecked,0);
 assert.equal(d.totals.answered,0);
 assert.equal(d.subjects.length,0);
 assert.equal(d.priorities.length,0);
});
test("prioridades exigem amostra de pelo menos três questões verificadas distintas",()=>{
 const f=setup(),progress={},groups=new Map();
 for(const exam of f.archiveEditions())for(const day of exam.days){
  const p=f.archivePaper(exam.id,day.id);
  for(const [number,q] of p.questions){
   if(f.archiveKey(q,{}).kind!=="verified"||!q.topic||q.topic==="Topic classification pending")continue;
   const key=q.discipline+" — "+q.topic;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push({id:exam.id+":"+day.id,number,q});
  }
 }
 const group=[...groups.values()].find(a=>a.length>=3);
 assert.ok(group);
 for(const x of group.slice(0,3)){
  progress[x.id]??={};
  progress[x.id][x.number]={answer:x.q.officialAnswer==="A"?"B":"A"};
 }
 const d=f.archiveDiagnosis(progress);
 assert.equal(d.priorities.length,1);
 assert.equal(d.priorities[0].n,3);
 assert.equal(d.priorities[0].c,0);
});

test("auditoria de gabaritos distingue letras registradas, pendências e anulações",()=>{
 const f=setup(),papers=f.archiveEditions().flatMap(e=>e.days.map(d=>f.archivePaper(e.id,d.id)));
 let verified=0,pending=0,annulled=0;
 for(const p of papers){const c=f.archiveKeyCoverage(p);assert.equal(c.total,c.verified+c.pending+c.annulled);verified+=c.verified;pending+=c.pending;annulled+=c.annulled;
  if(p.exam.year>=2024){assert.equal(p.answerKeyAudit.status,"official-publication-indexed");assert.equal(p.answerKeyAudit.individualAnswerUrl,p.day.answerUrl);assert.match(p.answerKeyAudit.publicationUrl,/^https:\/\/vestibular20/);}
 }
 assert.equal(verified,202);assert.equal(verified+pending+annulled,425);
});

test("espelho retificado de 2024 exclui as questões 7 e 14 do segundo dia",()=>{
 const f=setup(),p=f.archivePaper("uneb-2024","day2");
 assert.equal(f.archiveKeyCoverage(p).verified,38);assert.equal(f.archiveKeyCoverage(p).annulled,2);
 for(const n of [7,14])assert.equal(f.archiveKey(p.questions.get(n),{key:"A"}).kind,"annulled");
});
