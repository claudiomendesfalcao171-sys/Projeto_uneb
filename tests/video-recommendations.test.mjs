import test from "node:test";
import assert from "node:assert/strict";
import {recommendVideos} from "../assets/video-recommendations.mjs";
const t=(id,discipline,topic,youtubeId)=>({id,discipline,topic,videos:youtubeId?[{role:"principal",youtubeId,title:id}]:[]});
const catalog={topics:new Map([
 ["weak",t("weak","Matemática","A","abcdefghijk")],
 ["early",t("early","Matemática","B","12345678901")],
 ["new",t("new","Matemática","C","ABCDEFGHIJK")],
 ["gap",t("gap","Matemática","D",null)],
 ["strong",t("strong","Matemática","E","zzzzzzzzzzz")]
])};
const q=(id,topic,disciplina="Matemática")=>({id,topic,disciplina});
const questions=[q("a1","A"),q("a2","A"),q("a3","A"),q("b1","B"),q("d1","D"),q("d2","D"),q("d3","D"),q("e1","E"),q("x","A","Física")];
const stats={a1:{n:2,c:0},a2:{n:1,c:1},a3:{n:1,c:0},b1:{n:20,c:0},d1:{n:1,c:0},d2:{n:1,c:0},d3:{n:1,c:0},e1:{n:5,c:5},x:{n:100,c:100}};
test("recomenda pelo assunto e disciplina, priorizando amostras distintas",()=>{
 const r=recommendVideos(catalog,{questions,stats});
 assert.deepEqual(r.items.map(x=>x.topicId),["weak","early","new"]);
 assert.equal(r.items[0].n,4);
 assert.equal(r.items[0].distinct,3);
 assert.equal(r.items[1].reason,"early");
 assert.equal(r.items[2].accuracy,null);
 assert.deepEqual(r.gaps.map(x=>x.topicId),["gap"]);
});
test("conclusão retira vídeo e não é interpretada como domínio",()=>{
 const r=recommendVideos(catalog,{questions,stats,completed:{abcdefghijk:true}});
 assert.deepEqual(r.items.map(x=>x.topicId),["early","new"]);
 assert.equal(r.gaps.length,1);
});
test("evita duplicação e rejeita estatísticas inválidas",()=>{
 const duplicate={topics:new Map([...catalog.topics,["same",t("same","Matemática","F","abcdefghijk")]])};
 const r=recommendVideos(duplicate,{questions:[...questions,q("bad","C")],stats:{...stats,bad:{n:1,c:9}}});
 assert.equal(r.items.filter(x=>x.video.youtubeId==="abcdefghijk").length,1);
 assert.equal(r.items.find(x=>x.topicId==="new").reason,"exploration");
});
