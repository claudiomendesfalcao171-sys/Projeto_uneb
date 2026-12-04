import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {prepareCatalog,coverage,filterTrails} from "../assets/video-trails.mjs";
const raw=JSON.parse(readFileSync(new URL("../catalogo_videoaulas.json",import.meta.url),"utf8"));
test("auditoria parcial distingue objetivos de cobertura audiovisual",()=>{
 assert.equal(raw.curriculumAudit.status,"partial-mirror-review");
 assert.equal(raw.curriculumAudit.reviewedDisciplines.length,3);
 const modules=raw.modules.filter(m=>m.objectives?.length);
 assert.equal(modules.length,13);
 const ids=modules.flatMap(m=>m.objectives.map(o=>o.id));
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(modules.every(m=>m.objectives.every(o=>o.sourcePages.every(p=>[67,68,69].includes(p)))));
 assert.equal(coverage(prepareCatalog(raw)).topics,123);
});
test("busca encontra objetivos ainda ausentes como etiquetas no banco",()=>{
 const c=prepareCatalog(raw);
 assert.ok(filterTrails(c,{discipline:"Literatura Brasileira",query:"colonial"}).some(m=>m.objectives.length));
 assert.ok(filterTrails(c,{discipline:"Inglês",query:"gerúndio"}).some(m=>m.objectives.length));
});
