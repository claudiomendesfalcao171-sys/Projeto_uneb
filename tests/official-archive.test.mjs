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
 runInNewContext(app.slice(a,b)+app.slice(c,d)+";globalThis.fn={archiveEditions,archivePaper,archiveKey,archiveScore,saveArchiveField,readArchiveProgress};",ctx);
 return ctx.fn;
}
test("acervo permite resolver dez cadernos com a versão correta",()=>{
 const f=setup(),editions=f.archiveEditions();
 assert.equal(editions.length,5);
 const papers=editions.flatMap(e=>e.days.map(d=>f.archivePaper(e.id,d.id)));
 assert.equal(papers.length,10);
 assert.equal(papers.reduce((n,p)=>n+p.day.questions,0),425);
 assert.equal(papers.reduce((n,p)=>n+f.archiveScore(p,{}).verifiedAvailable,0),204);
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
 assert.equal(data[19].answer,undefined);
});
