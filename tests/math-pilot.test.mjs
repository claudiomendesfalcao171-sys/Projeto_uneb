import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const json = name => JSON.parse(read(name));

test("o piloto registra a fonte primária e explicita as páginas conferidas", () => {
  const { source } = json("auditoria_lacunas_curriculares.json");
  assert.equal(source.primaryPdfUrl, json("matriz_edital.json").sourceUrl);
  assert.equal(new URL(source.primaryPdfUrl).hostname, "vestibular2027.uneb.br");
  assert.equal(source.primaryPdfVerified, true);
  assert.deepEqual(source.primaryReview.physicalPages, [77, 87]);
  assert.deepEqual(source.primaryReview.mathItems, ["5.1", "5.2", "5.3", "5.4"]);
  assert.equal(source.primaryReview.literaryWorkCount, json("catalogo_videoaulas.json").literaryReading.works.length);
});

test("a prática das aulas aponta para o caderno e o gabarito exatos do acervo", () => {
  const lessons = json("conteudos.json");
  const history = json("historico_questoes.json");
  const papers = [...history.editions, ...history.pendingSources];
  const items = lessons.flatMap(lesson => lesson.officialPractice ?? []);
  const anchors = items.map(item => `${item.year}:${item.day}:${item.number}`).sort();
  assert.deepEqual(anchors, ["2023:2:7", "2023:2:9", "2024:2:1", "2025:2:4", "2025:2:6"]);
  for (const item of items) {
    const paper = papers.find(p => p.year === item.year && p.day === item.day && p.sourceUrl === item.paperUrl);
    assert.ok(paper);
    assert.equal(item.version, String(paper.sourceVersion ?? "Matriz"));
    const question = paper.questions.find(q => q.number === item.number);
    assert.notEqual(question.status, "anulada");
    if (item.keyUrl) {
      assert.equal(item.keyUrl, paper.answerKeyUrl);
      assert.equal(item.answer, question.officialAnswer);
    } else {
      assert.ok(paper.answerKeyAudit?.officialBookletPublicationUrl);
      assert.equal(item.answer, question.bookletAnswer ?? question.officialAnswer);
      if (question.bookletAnswer) {
        assert.equal(item.paperPage, question.bookletPdfPage);
        assert.equal(question.officialAnswer, null);
      }
    }
    assert.ok(item.hint && item.solution.length >= 3);
  }
});

test("a matriz vincula cada objetivo de finanças à aula, à revisão e às duas formas de prática", () => {
  const matrix = json("matriz_edital.json");
  const finance = matrix.disciplines.find(d => d.name === "Matemática").items.find(i => i.topics.includes("Juros"));
  const lessons = json("conteudos.json");
  const bank = json("questoes.json");
  assert.deepEqual(finance.objectives.map(o => o.item), ["5.1", "5.2", "5.3", "5.4"]);
  for (const objective of finance.objectives) {
    const lesson = lessons.find(l => l.id === objective.lessonId);
    assert.ok(lesson.concepts.length && lesson.example && lesson.solution.length);
    assert.ok(lesson.review.prompt && lesson.review.solution.length);
    assert.ok(objective.practiceQuestionIds.length);
    for (const id of objective.practiceQuestionIds) {
      const question = bank.find(q => q.id === id);
      assert.equal(question.topic, lesson.topic, id);
      assert.equal(question.origemTipo, "autoral", id);
    }
    assert.ok(objective.officialPractice.length);
    for (const { year, day, number } of objective.officialPractice) {
      assert.ok(lesson.officialPractice.some(q => q.year === year && q.day === day && q.number === number));
    }
  }
});

test("o leitor da aula só abre PDFs oficiais e mantém as resoluções recolhidas", () => {
  const app = read("index.html");
  const context = { esc: value => String(value) };
  runInNewContext(app.slice(app.indexOf("function officialPracticePdf("), app.indexOf("function openLesson(")) +
    ";globalThis.render=lessonPractice;", context);
  const lesson = json("conteudos.json").find(l => l.id === "mat-juros");
  const html = context.render(lesson);
  assert.match(html, /UNEB 2023.*Questão 7/);
  assert.match(html, /CADERNO_2_MODELO_2_final\.pdf#page=4/);
  assert.match(html, /GAB_DEFINITIVO-UNEB_2_DIA\.pdf#page=2/);
  assert.match(html, /UNEB 2025.*Questão 4/);
  assert.match(html, /24469-VESTIBULAR-1-MATRIZ-1\.pdf#page=5/);
  assert.match(html, /<details><summary>Ver resolução comentada/);
  assert.match(html, /Revisão rápida/);
  assert.equal(context.render({}), "");
  assert.equal(context.render({ officialPractice: [{ ...lesson.officialPractice[0], paperUrl: "javascript:erro" }] }), "");
});
