import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {prepareCatalog,coverage,filterTrails,topicResources,isVerifiedVideo} from "../assets/video-trails.mjs";
const read=p=>JSON.parse(readFileSync(new URL("../"+p,import.meta.url),"utf8"));
const raw=read("catalogo_videoaulas.json"),matrix=read("matriz_edital.json"),questions=read("questoes.json"),lessons=read("conteudos.json");
test("catálogo vazio de vídeos mostra lacunas reais, sem cobertura fictícia",()=>{
 const empty=structuredClone(raw);for(const t of empty.topics)t.videos=[];
 const c=prepareCatalog(empty),v=coverage(c);
 assert.equal(v.modules,55);assert.equal(v.topics,123);
 assert.equal(v.covered,0);assert.equal(v.videos,0);
 assert.equal(filterTrails(c,{status:"covered"}).length,0);
 assert.equal(filterTrails(c,{status:"gap"}).length,55);
});
test("filtro combina disciplina e busca sem distinção de acentos",()=>{
 const c=prepareCatalog(raw),list=filterTrails(c,{discipline:"Matemática",query:"logica"});
 assert.equal(list.length,1);assert.equal(list[0].discipline,"Matemática");
 assert.ok(list[0].topics.some(t=>t.topic==="Lógica matemática"));
 assert.equal(filterTrails(c,{query:"xyz-sem-assunto-xyz"}).length,0);
});
test("só exibe vídeo gratuito verificado com identificador e metadados válidos",()=>{
 const v={youtubeId:"abcdefghijk",status:"verified",free:true,title:"Exemplo de teste",channel:"Canal de teste",durationSeconds:600,checkedAt:"2026-12-04",role:"principal"};
 assert.equal(isVerifiedVideo(v),true);
 for(const bad of [{status:"pending"},{free:false},{youtubeId:"https://example.com"},{durationSeconds:0}])assert.equal(isVerifiedVideo({...v,...bad}),false);
 const copy=structuredClone(raw);for(const t of copy.topics)t.videos=[];copy.topics[0].videos=[v,{...v,status:"pending"}];
 const c=prepareCatalog(copy);assert.equal(coverage(c).covered,1);assert.equal(coverage(c).videos,1);
 assert.ok(filterTrails(c,{status:"covered"}).length>=1);
});
test("vínculos curriculares inválidos falham sem comprometer o banco principal",()=>{
 const copy=structuredClone(raw);copy.modules[0].topicIds.push("invalid");
 assert.throws(()=>prepareCatalog(copy),/Vínculo curricular/);
});
test("relação com aulas e questões respeita disciplina e assunto",()=>{
 const c=prepareCatalog(raw);
 const t=[...c.topics.values()].find(t=>t.discipline==="Literatura Brasileira"&&t.topic==="Romantismo brasileiro");
 assert.ok(t);
 const r=topicResources(t,matrix,questions,lessons);
 assert.ok(r.questions.length>0);assert.ok(r.questions.every(q=>q.disciplina==="Literatura"&&q.topic===t.topic));
 assert.ok(r.lessons.every(l=>l.disciplina==="Literatura"&&l.topic===t.topic));
});
test("página de videoaulas é carregada sob demanda e integra o menu",()=>{
 const app=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 assert.ok(app.includes('videos:["Videoaulas"'));
 assert.ok(app.includes('if(v==="videos")void renderVideoTrails(options.resumeClassroom===true)'));
 assert.ok(app.includes('await import("/assets/video-trails.mjs")'));
});

test("duração desconhecida é explícita e não impede exibir aula com metadados confirmados",()=>{
 const v={youtubeId:"abcdefghijk",status:"verified",free:true,title:"Aula de teste",channel:"Canal",durationSeconds:null,checkedAt:"2026-12-04",role:"principal"};
 assert.equal(isVerifiedVideo(v),true);
 assert.equal(isVerifiedVideo({...v,durationSeconds:undefined}),false);
 assert.equal(isVerifiedVideo({...v,durationSeconds:-1}),false);
});

const dynamicsId="fisica--dinamica-e-leis-de-newton";
const dynamicsVideo="8Odjs6gmMRA";
const stevinVideo="Bfn2Bed6nxk";

test("Dinâmica mantém uma principal e os capítulos de hidrostática continuam navegáveis",()=>{
 const catalog=prepareCatalog(raw);
 const topic=catalog.topics.get(dynamicsId);
 assert.deepEqual(topic.videos.filter(v=>v.role==="principal").map(v=>v.youtubeId),[dynamicsVideo]);
 assert.equal(topic.videos.find(v=>v.youtubeId===stevinVideo)?.role,"reforco");
 const module=catalog.modules.find(m=>m.id==="mod-fisica-02");
 assert.deepEqual(module.chapters.find(ch=>ch.id==="mod-fisica-02-cap-06")?.videoIds,[stevinVideo]);
 assert.deepEqual(module.chapters.find(ch=>ch.id==="mod-fisica-02-cap-07")?.videoIds,["pQlCv40jTCc"]);
 assert.ok(module.lessonPlan.some(v=>v.videoId===stevinVideo && v.stage==="study"));
});

test("duas aulas principais identificam o assunto, a regra e ambos os IDs",()=>{
 const copy=structuredClone(raw);
 const topic=copy.topics.find(t=>t.id===dynamicsId);
 topic.videos.find(v=>v.youtubeId===stevinVideo).role="principal";
 assert.throws(()=>prepareCatalog(copy),{
  message:`Assunto "Dinâmica e leis de Newton" (${dynamicsId}) — no máximo um vídeo principal verificado; encontrados: ${dynamicsVideo}, ${stevinVideo}.`
 });
});

test("ID repetido no mesmo assunto informa a regra e o vídeo",()=>{
 const copy=structuredClone(raw);
 const topic=copy.topics.find(t=>t.id===dynamicsId);
 topic.videos.push({...topic.videos.find(v=>v.youtubeId===stevinVideo)});
 assert.throws(()=>prepareCatalog(copy),{
  message:`Assunto "Dinâmica e leis de Newton" (${dynamicsId}) — ID de vídeo repetido no mesmo registro: ${stevinVideo}.`
 });
});
