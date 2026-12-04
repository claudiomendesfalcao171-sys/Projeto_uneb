import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolutionIndex,paperResolutions,resolutionUrl,pendingResolutionCount} from "../assets/official-resolutions.mjs";
const read=name=>JSON.parse(readFileSync(new URL("../"+name,import.meta.url),"utf8"));
const raw=read("catalogo_videoaulas.json"),hist=read("historico_questoes.json");
const p=raw.officialResolutionPapers.find(x=>x.paperId==="uneb-2023:day1");
const q=hist.pendingSources.concat(hist.editions).find(x=>x.sourceUrl===p.officialSourceUrl).questions.find(x=>x.number===1);
const example={paperId:p.paperId,bookletVersion:p.bookletVersion,officialSourceUrl:p.officialSourceUrl,questionNumber:1,officialAnswer:q.officialAnswer,youtubeId:"abcdefghijk",status:"verified",free:true,verificationLevel:"exact-question",title:"Registro sintético de teste",channel:"Canal fictício de teste",matchEvidence:"Fixture de teste, não publicação real",checkedAt:"2026-12-04",startSeconds:60};
const fixture=entries=>({...raw,officialQuestionResolutions:entries});
test("dez cadernos identificados e catálogo real validado",()=>{
 assert.equal(raw.officialResolutionPapers.length,10);assert.equal(raw.officialResolutionPapers.reduce((n,p)=>n+p.totalQuestions,0),425);
 assert.ok(resolutionIndex(raw,hist) instanceof Map);
});
test("resolução só é liberada com correspondência exata",()=>{
 const index=resolutionIndex(fixture([example]),hist);
 assert.equal(index.size,1);
 const paper={exam:{id:"uneb-2023"},day:{id:"day1",pdf:p.officialSourceUrl,questions:45},questions:new Map([[1,q]])};
 assert.equal(paperResolutions(index,paper).length,1);
 assert.equal(paperResolutions(index,{...paper,day:{...paper.day,pdf:"https://example.org"}}).length,0);
 assert.equal(resolutionUrl(example),"https://www.youtube.com/watch?v=abcdefghijk&t=60s");
 for(const change of [{bookletVersion:"1"},{officialAnswer:q.officialAnswer==="A"?"B":"A"},{officialSourceUrl:"https://example.org"},{verificationLevel:"metadata"},{startSeconds:-1},{questionNumber:19},{matchEvidence:""}])assert.throws(()=>resolutionIndex(fixture([{...example,...change}]),hist));
 assert.throws(()=>resolutionIndex(fixture([example,example]),hist),/duplicada/);
 assert.equal(resolutionIndex(fixture([{...example,status:"pending"}]),hist).size,0);
});
test("chave ainda não registrada impede publicação",()=>{
 const other=raw.officialResolutionPapers.find(x=>x.paperId==="uneb-2025:day1");
 assert.throws(()=>resolutionIndex(fixture([{...example,...other,questionNumber:1}]),hist));
});

test("resoluções do bloco de matemática de 2024 excluem as duas anuladas",()=>{
 const index=resolutionIndex(raw,hist);
 const entries=[...index.values()].filter(x=>x.paperId==="uneb-2024:day2");
 assert.deepEqual(entries.map(x=>x.questionNumber).sort((a,b)=>a-b),[1,2,3,4,5,6,8,9,10,11,12,13,15]);
 assert.ok(entries.every(x=>x.matchEvidenceUrl.startsWith(x.officialSourceUrl+"#page=")));
});

test("capítulos de 2023 permanecem pendentes e não são exibidos como resoluções",()=>{
 const p=raw.officialResolutionPapers.find(x=>x.paperId==="uneb-2023:day2");
 const h=[...hist.editions,...hist.pendingSources].find(x=>x.sourceUrl===p.officialSourceUrl);
 const paper={exam:{id:"uneb-2023"},day:{id:"day2",pdf:p.officialSourceUrl,questions:40},questions:new Map(h.questions.map(q=>[q.number,q]))};
 assert.equal(pendingResolutionCount(raw,paper),12);
 assert.equal(paperResolutions(resolutionIndex(raw,hist),paper).length,0);
 const candidates=raw.officialQuestionResolutions.filter(x=>x.paperId===p.paperId);
 assert.ok(candidates.every(x=>x.status==="pending"&&x.verificationLevel==="chapter-metadata"&&x.officialAnswer===undefined));
 assert.equal(pendingResolutionCount({...raw,officialQuestionResolutions:[...candidates,...candidates]},paper),12);
});
