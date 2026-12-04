import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
const read=name=>JSON.parse(readFileSync(new URL("../"+name,import.meta.url),"utf8"));
const questions=read("questoes.json"), manifest=read("question-revisions.json");
// Deterministic 64-bit fingerprint for editorial integrity, not cryptographic authentication.
function fingerprint(q){let hash=14695981039346656037n;for(const c of JSON.stringify([q.q,q.o,q.a,q.apoio??null,q.imagemUrl??null,q.imagemAlt??null])){hash^=BigInt(c.codePointAt(0));hash=BigInt.asUintN(64,hash*1099511628211n)}return "v1-"+hash.toString(16).padStart(16,"0")}
function assertAppendOnly(previous,current){
  for(const [id,revision] of Object.entries(previous)){
    assert.equal(current[id],revision,id+": edição material exige novo ID; preserve o anterior");
  }
}
test("cada questão tem revisão compatível com conteúdo e manifesto",()=>{
  assert.equal(manifest.format,1);
  assert.equal(Object.keys(manifest.revisions).length,questions.length);
  for(const q of questions){
    assert.equal(q.revision,fingerprint(q),q.id+": revisão inválida");
    assert.equal(manifest.revisions[q.id],q.revision,q.id+": manifesto divergente");
  }
});
test("alteração do gabarito ou ordem de alternativas modifica a revisão",()=>{
  const q=questions[0];
  assert.notEqual(fingerprint({...q,a:(q.a+1)%q.o.length}),fingerprint(q));
  assert.notEqual(fingerprint({...q,o:[...q.o].reverse()}),fingerprint(q));
  assert.equal(fingerprint({...q,e:"explicação editorial corrigida"}),fingerprint(q));
});
test("manifesto é cumulativo: não altera nem remove revisões anteriores",()=>{
  assert.doesNotThrow(()=>assertAppendOnly({q1:"v1-a"},{q1:"v1-a",q2:"v1-b"}));
  assert.throws(()=>assertAppendOnly({q1:"v1-a"},{q1:"v1-b"}));
  assert.throws(()=>assertAppendOnly({q1:"v1-a"},{}));
  const base=process.env.BASE_SHA;
  if(!base||/^0+$/.test(base))return;
  assert.match(base,/^[a-f0-9]{40}$/);
  execFileSync("git",["cat-file","-e",base+"^{commit}"]);
  const files=execFileSync("git",["ls-tree","--name-only",base,"question-revisions.json"],{encoding:"utf8"}).trim();
  if(!files)return; // Bootstrap only: the preceding commit had no version registry.
  const old=JSON.parse(execFileSync("git",["show",base+":question-revisions.json"],{encoding:"utf8"}));
  assertAppendOnly(old.revisions,manifest.revisions);
});
