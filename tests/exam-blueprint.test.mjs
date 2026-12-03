import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const questions = JSON.parse(readFileSync(new URL("../questoes.json", import.meta.url), "utf8"));
const app = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("banco possui questões suficientes para o primeiro dia objetivo da UNEB 2027", () => {
  assert.ok(questions.filter(q => ["Língua Portuguesa", "Literatura"].includes(q.disciplina)).length >= 15);
  assert.ok(questions.filter(q => q.disciplina === "Inglês").length >= 10);
  assert.ok(questions.filter(q => q.area === "Humanas").length >= 20);
});

test("banco possui questões suficientes para o segundo dia objetivo da UNEB 2027", () => {
  assert.ok(questions.filter(q => q.disciplina === "Matemática").length >= 15);
  assert.ok(questions.filter(q => q.area === "Natureza").length >= 25);
});

test("simulados UNEB usam quantidades e tempos previstos no edital", () => {
  assert.ok(app.includes("duration=day===1?270:240"));
  assert.ok(app.includes('15,"Português e Literatura"'));
  assert.ok(app.includes('q.disciplina==="Inglês"),10,"Língua Estrangeira'));
  assert.ok(app.includes('q.area==="Humanas"),20,"Ciências Humanas'));
  assert.ok(app.includes('q.disciplina==="Matemática"),15,"Matemática'));
  assert.ok(app.includes('q.area==="Natureza"),25,"Ciências da Natureza'));
  assert.ok(app.includes('examLabel:z.examLabel||""'));
});

test("questões de inglês são autorais e têm estrutura válida", () => {
  const english = questions.filter(q => q.disciplina === "Inglês");
  assert.equal(english.length, 10);
  for (const q of english) {
    assert.equal(q.fonte, "Autoral");
    assert.ok(typeof q.apoio === "string" && q.apoio.length > 30);
    assert.equal(q.o.length, 4);
    assert.ok(Number.isInteger(q.a) && q.a >= 0 && q.a < 4);
    assert.ok(q.e.length > 30);
  }
});
