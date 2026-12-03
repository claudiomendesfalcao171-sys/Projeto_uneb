import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const questions = JSON.parse(readFileSync(new URL("../questoes.json", import.meta.url), "utf8"));
const lessons = JSON.parse(readFileSync(new URL("../conteudos.json", import.meta.url), "utf8"));

const areas = new Set(["Matemática", "Linguagens", "Natureza", "Humanas"]);
const difficulties = new Set(["Fácil", "Intermediária", "Difícil"]);

test("banco de questões é um array não vazio com IDs únicos", () => {
  assert.ok(Array.isArray(questions) && questions.length > 0);
  const ids = questions.map(q => q.id);
  assert.ok(ids.every(id => typeof id === "string" && id.length > 0));
  assert.equal(new Set(ids).size, ids.length, "IDs de questões duplicados");
});

test("questões têm campos essenciais, alternativas e gabarito válidos", () => {
  for (const [index, q] of questions.entries()) {
    assert.ok(q && areas.has(q.area), `área inválida na questão ${index}`);
    assert.ok(typeof q.disciplina === "string" && q.disciplina.trim(), `disciplina ausente em ${q.id}`);
    assert.ok(typeof q.topic === "string" && q.topic.trim(), `tópico ausente em ${q.id}`);
    assert.ok(typeof q.q === "string" && q.q.trim(), `enunciado ausente em ${q.id}`);
    assert.ok(Array.isArray(q.o) && (q.o.length === 4 || (q.estiloBanca && q.estiloBanca.startsWith("uneb-") && q.o.length === 5)), `alternativas inválidas em ${q.id}`);
    assert.ok(q.o.every(option => typeof option === "string" && option.trim()), `alternativa vazia em ${q.id}`);
    assert.ok(Number.isInteger(q.a) && q.a >= 0 && q.a < q.o.length, `gabarito inválido em ${q.id}`);
    assert.ok(typeof q.e === "string" && q.e.trim(), `explicação ausente em ${q.id}`);
    assert.ok(difficulties.has(q.dificuldade), `dificuldade inválida em ${q.id}`);
    assert.ok(typeof q.fonte === "string" && q.fonte.trim(), `fonte ausente em ${q.id}`);
    if (q.ano != null) assert.ok(Number.isInteger(q.ano) && q.ano > 1900 && q.ano < 2200, `ano inválido em ${q.id}`);
    if (q.imagemUrl != null && q.imagemUrl !== "") assert.match(q.imagemUrl, /^https:\/\//i, `imagem não HTTPS em ${q.id}`);
  }
});

test("aulas têm IDs únicos e todos os campos exigidos pela interface", () => {
  assert.ok(Array.isArray(lessons) && lessons.length > 0);
  const ids = lessons.map(lesson => lesson.id);
  assert.ok(ids.every(id => typeof id === "string" && id.length > 0));
  assert.equal(new Set(ids).size, ids.length, "IDs de aulas duplicados");

  for (const [index, lesson] of lessons.entries()) {
    assert.ok(lesson && areas.has(lesson.area), `área inválida na aula ${index}`);
    for (const field of ["disciplina", "topic", "title", "summary", "example", "tip"]) {
      assert.ok(typeof lesson[field] === "string" && lesson[field].trim(), `${field} ausente em ${lesson.id}`);
    }
    assert.ok(Array.isArray(lesson.concepts) && lesson.concepts.length > 0, `conceitos ausentes em ${lesson.id}`);
    assert.ok(lesson.concepts.every(item => typeof item === "string" && item.trim()), `conceito inválido em ${lesson.id}`);
    assert.ok(Array.isArray(lesson.solution) && lesson.solution.length > 0, `solução ausente em ${lesson.id}`);
    assert.ok(lesson.solution.every(item => typeof item === "string" && item.trim()), `passo inválido em ${lesson.id}`);
  }
});

test("questões e aulas usam apenas áreas reconhecidas pelo aplicativo", () => {
  assert.ok(questions.every(q => areas.has(q.area)));
  assert.ok(lessons.every(lesson => areas.has(lesson.area)));
});
