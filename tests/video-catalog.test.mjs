import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=name=>JSON.parse(readFileSync(new URL("../"+name,import.meta.url),"utf8"));
const matrix=read("matriz_edital.json"),catalog=read("catalogo_videoaulas.json");

test("cada eixo da matriz possui exatamente um módulo e todos os seus assuntos estão vinculados",()=>{
 assert.equal(catalog.schemaVersion,1);
 assert.equal(catalog.edital,matrix.edital);
 assert.equal(catalog.modules.length,matrix.disciplines.reduce((n,d)=>n+d.items.length,0));
 const byId=new Map(catalog.topics.map(t=>[t.id,t]));
 assert.equal(byId.size,catalog.topics.length);
 assert.equal(new Set(catalog.modules.map(m=>m.id)).size,catalog.modules.length);
 const referenced=new Set();
 for(const discipline of matrix.disciplines){
  for(const [i,axis] of discipline.items.entries()){
   const matches=catalog.modules.filter(m=>m.discipline===discipline.name&&m.axis===axis.label);
   assert.equal(matches.length,1,discipline.name+" / "+axis.label);
   const module=matches[0];
   assert.equal(module.order,i+1);
   assert.deepEqual(module.topicIds.map(id=>{
    const topic=byId.get(id);assert.ok(topic,id);assert.equal(topic.discipline,discipline.name);
    referenced.add(id);return topic.topic;
   }),axis.topics);
  }
 }
 assert.equal(referenced.size,catalog.topics.length);
});

test("vídeos cadastrados exigem identificação real, metadados e verificação explícita",()=>{
 const validRole=["principal","reforco","revisao","exercicios"];
 for(const topic of [...catalog.topics,...catalog.literaryReading.works]){
  assert.ok(Array.isArray(topic.videos),topic.id);
  assert.ok(topic.videos.filter(v=>v.role==="principal"&&v.status==="verified").length<=1,topic.id);
  for(const video of topic.videos){
   assert.match(video.youtubeId,/^[A-Za-z0-9_-]{11}$/);
   assert.ok(typeof video.title==="string"&&video.title.trim());
   assert.ok(typeof video.channel==="string"&&video.channel.trim());
   assert.ok(video.durationSeconds===null||(Number.isInteger(video.durationSeconds)&&video.durationSeconds>0));
   assert.ok(validRole.includes(video.role));
   assert.ok(["pending","verified","unavailable"].includes(video.status));
   if(video.status==="verified"){
    assert.match(video.checkedAt,/^\d{4}-\d{2}-\d{2}$/);
    assert.equal(video.free,true);
   }
  }
 }
});

test("resoluções oficiais possuem identificação de caderno e questão sem duplicação",()=>{
 const seen=new Set();
 for(const entry of catalog.officialQuestionResolutions){
  assert.ok(typeof entry.paperId==="string"&&entry.paperId.trim());
  assert.ok(typeof entry.bookletVersion==="string"&&entry.bookletVersion.trim());
  assert.ok(Number.isInteger(entry.questionNumber)&&entry.questionNumber>0);
  assert.match(entry.officialSourceUrl,/^https:\/\//);
  assert.match(entry.youtubeId,/^[A-Za-z0-9_-]{11}$/);
  assert.ok(["pending","verified","unavailable"].includes(entry.status));
  const key=JSON.stringify([entry.paperId,entry.bookletVersion,entry.questionNumber]);
  assert.ok(!seen.has(key),key);seen.add(key);
  if(entry.status==="verified"){assert.match(entry.checkedAt,/^\d{4}-\d{2}-\d{2}$/);assert.equal(entry.free,true)}
  if(entry.startSeconds!==undefined)assert.ok(Number.isInteger(entry.startSeconds)&&entry.startSeconds>=0);
 }
});

test("lote piloto registra duração aproximada, escopo e origem dos metadados",()=>{
 const pilot=catalog.topics.flatMap(t=>t.videos.filter(v=>v.verificationLevel==="metadata"));
 assert.ok(pilot.length>=4);
 for(const v of pilot){
  assert.equal(typeof v.durationApproximate,"boolean");
  assert.ok(v.scopeNote.trim());
  assert.match(v.metadataSourceUrl,/^https:\/\//);
 }
});

test("candidatos não confirmados não são classificados como aulas verificadas",()=>{
 for(const v of catalog.topics.flatMap(t=>t.videos).filter(v=>v.verificationLevel==="candidate")){
  assert.equal(v.status,"pending");
  assert.ok(v.scopeNote.trim());
  assert.match(v.metadataSourceUrl,/^https:\/\//);
 }
});

test("catálogo audiovisual separa exercícios, revisão e cobertura principal",()=>{
 const verified=catalog.topics.flatMap(t=>t.videos.filter(v=>v.status==="verified"));
 assert.ok(verified.some(v=>v.role==="exercicios"));
 assert.ok(verified.some(v=>v.role==="revisao"));
 for(const t of catalog.topics){assert.ok(t.videos.filter(v=>v.status==="verified"&&v.role==="principal").length<=1);}
});

test("análises literárias têm procedência e escopo sem confundir recursos complementares com análise principal",()=>{
 for(const w of catalog.literaryReading.works)for(const v of w.videos){
  assert.ok(v.scopeNote.trim());assert.match(v.metadataSourceUrl,/^https:\/\//);
 }
 assert.equal(catalog.literaryReading.works.find(w=>w.id==="torto-arado").videos.find(v=>v.youtubeId==="STfxPg3flqA").role,"exercicios");
});

test("fonte institucional de curadoria não é contabilizada como análise individual",()=>{
 const source=catalog.literaryReading.curationSources.find(s=>s.id==="tercas-literarias");
 assert.equal(source.status,"source-discovery");assert.equal(source.edition,"Vestibular 2025");
 assert.match(source.channelUrl,/^https:\/\/www\.youtube\.com\/@/);assert.equal(source.youtubeId,undefined);
 const works=catalog.literaryReading.works;assert.ok(works.find(w=>w.id==="torto-arado").videos.some(v=>v.role==="principal"&&v.status==="verified"));
 assert.ok(works.find(w=>w.id==="cadernos-negros-32").videos.every(v=>v.role!=="principal"));
});
