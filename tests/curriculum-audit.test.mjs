import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {prepareCatalog,coverage,filterTrails} from "../assets/video-trails.mjs";
const raw=JSON.parse(readFileSync(new URL("../catalogo_videoaulas.json",import.meta.url),"utf8"));
test("auditoria parcial distingue objetivos de cobertura audiovisual",()=>{
 assert.equal(raw.curriculumAudit.status,"all-groups-mirror-review");
 assert.equal(raw.curriculumAudit.reviewedDisciplines.length,9);
 const modules=raw.modules.filter(m=>m.objectives?.length);
 assert.equal(modules.length,55);
 const ids=modules.flatMap(m=>m.objectives.map(o=>o.id));
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(modules.every(m=>m.objectives.every(o=>o.sourcePages.every(p=>raw.curriculumAudit.sourcePages.includes(p)))));
 assert.equal(coverage(prepareCatalog(raw)).topics,123);
});
test("busca encontra objetivos ainda ausentes como etiquetas no banco",()=>{
 const c=prepareCatalog(raw);
 assert.ok(filterTrails(c,{discipline:"Literatura Brasileira",query:"colonial"}).some(m=>m.objectives.length));
 assert.ok(filterTrails(c,{discipline:"Inglês",query:"gerúndio"}).some(m=>m.objectives.length));
});

test("Humanas e Matemática têm objetivos específicos localizáveis sem alterar etiquetas",()=>{
 const c=prepareCatalog(raw);
 for(const [discipline,query] of [["História / Atualidades","descolonização"],["Geografia","projeções cartográficas"],["Matemática","números complexos"],["Matemática","expansão binomial"]])assert.ok(filterTrails(c,{discipline,query}).length>0,discipline+" / "+query);
 assert.ok(coverage(c).covered<=coverage(c).topics);
});

test("a trilha de finanças torna pesquisáveis os quatro itens conferidos no edital",()=>{
 const catalog=prepareCatalog(raw);
 const finance=raw.modules.find(m=>m.id==="mod-matematica-06");
 assert.deepEqual(finance.objectives.map(o=>o.label.split(" ",1)[0]),["5.1","5.2","5.3","5.4"]);
 assert.ok(finance.objectives.every(o=>o.status==="mapped-from-primary"&&o.sourcePages.length===1&&o.sourcePages[0]===77));
 for(const query of ["capitalização simples","capitalização composta"]){
  assert.ok(filterTrails(catalog,{discipline:"Matemática",query}).some(m=>m.id===finance.id),query);
 }
 const durations=[636,527,859,690];
 assert.equal(finance.lessonPlan.length,durations.length);
 for(const [index,{videoId}] of finance.lessonPlan.entries()){
  const video=[...catalog.topics.values()].flatMap(t=>t.videos).find(v=>v.youtubeId===videoId);
  assert.equal(video.durationSeconds,durations[index],videoId);
  assert.equal(video.metadataSourceUrl,`https://www.youtube-nocookie.com/embed/${videoId}`);
 }
});

test("Ciências da Natureza possui objetivos pesquisáveis e ressalvas de escopo",()=>{
 const c=prepareCatalog(raw);
 for(const [discipline,query] of [["Física","hidrostática"],["Física","capacitores"],["Química","propriedades coligativas"],["Biologia","biotecnologia"]])assert.ok(filterTrails(c,{discipline,query}).length>0,discipline+" / "+query);
 assert.ok(raw.modules.find(m=>m.id==="mod-biologia-07").curriculumNote.includes("não especifica fitormônios"));
 assert.ok(coverage(c).covered<=coverage(c).topics);
});
