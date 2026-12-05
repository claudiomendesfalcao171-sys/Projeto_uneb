import assert from "node:assert/strict";
import test from "node:test";
import { compareOfficialProgress, parseOfficialFields } from "../assets/official-progress-sync.mjs";

const paperId = "uneb-2026:day1";
const response = (...fields) => ({ ok: true, user: "estudante", fields });
const row = (number, field, value, version = 1) => ({
  paper_id: paperId, question_number: number, field, value, version
});

test("acervo compara ausências e respostas limpas apenas em campos permitidos", () => {
  const questions = new Map([[1, {}], [2, { officialAnswer: "A" }], [3, { status: "anulada" }]]);
  const remote = parseOfficialFields(response(
    row(1, "answer", ""), row(1, "key", "A"), row(2, "key", "D"), row(3, "answer", "C"),
    { ...row(1, "answer", "E"), paper_id: "uneb-2026:day2" }
  ), "estudante", paperId);

  assert.deepEqual(compareOfficialProgress({ 1: { key: "" }, 2: { key: "B" } }, remote, questions), [
    { number: 1, field: "answer", localValue: undefined, cloudValue: "", version: 1 },
    { number: 1, field: "key", localValue: "", cloudValue: "A", version: 1 }
  ]);
});

test("acervo rejeita conta trocada, versões inválidas e campos duplicados", () => {
  const entry = row(1, "answer", "A");
  assert.throws(() => parseOfficialFields(response(entry), "outra-conta", paperId), /conta/);
  for (const invalid of [response(entry, entry), response(row(1, "answer", "A", 0)),
    response(row(0, "answer", "A")), response(row(1, "answer", null))]) {
    assert.throws(() => parseOfficialFields(invalid, "estudante", paperId), /inválido/);
  }
});
