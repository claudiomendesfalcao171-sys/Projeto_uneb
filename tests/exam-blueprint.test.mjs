import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const questions = JSON.parse(readFileSync(new URL("../questoes.json", import.meta.url), "utf8"));
const app = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const scriptStart = app.indexOf("<script>") + 8;
const scriptEnd = app.indexOf("</script>", scriptStart);
const script = app.slice(scriptStart, scriptEnd);
assert.ok(scriptStart >= 8 && scriptEnd > scriptStart, "script principal não encontrado");
const selectionStart = script.indexOf("function pickExamGroup(");
const selectionEnd = script.indexOf("function startUnebSim(", selectionStart);
assert.ok(selectionStart >= 0 && selectionEnd > selectionStart, "seletor de provas UNEB não encontrado");
const examContext = { Q: questions, shuffleList: list => [...list] };
runInNewContext(script.slice(selectionStart, selectionEnd) + "\\nglobalThis.__unebExam=unebExamItems;", examContext);
const unebExamItems = examContext.__unebExam;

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

test("seletor executa as duas provas com quotas exatas e sem duplicatas", () => {
  const day1 = unebExamItems(1);
  assert.equal(day1.length, 45);
  assert.equal(new Set(day1.map(q => q.id)).size, 45);
  assert.equal(day1.filter(q => ["Língua Portuguesa", "Literatura"].includes(q.disciplina)).length, 15);
  assert.equal(day1.filter(q => q.disciplina === "Inglês").length, 10);
  assert.equal(day1.filter(q => q.area === "Humanas").length, 20);

  const day2 = unebExamItems(2);
  assert.equal(day2.length, 40);
  assert.equal(new Set(day2.map(q => q.id)).size, 40);
  assert.equal(day2.filter(q => q.disciplina === "Matemática").length, 15);
  assert.equal(day2.filter(q => q.area === "Natureza").length, 25);
});
