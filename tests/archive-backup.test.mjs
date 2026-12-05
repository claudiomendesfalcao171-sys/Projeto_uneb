import assert from "node:assert/strict";
import test from "node:test";
import { parseArchiveBackup, planArchiveRestore } from "../assets/archive-backup.mjs";

const paperId = "uneb-2026:day1";
const papers = new Map([[paperId, new Map([[1, {}], [2, { officialAnswer: "B" }], [3, { status: "anulada" }], [4, {}]])]]);
const backup = (progress, account = "estudante") => JSON.stringify({
  app: "Rota UNEB", backupVersion: 1, account,
  localStudy: { officialExamProgress: progress, rejectedAnswers: [{ deliberatelyIgnored: true }] }
});

test("restauração v1 exige a conta conectada e um arquivo válido", () => {
  const progress = { [paperId]: { 1: { answer: "A" } } };
  assert.deepEqual(parseArchiveBackup(backup(progress), "estudante"), progress);
  assert.throws(() => parseArchiveBackup(backup(progress, "outra"), "estudante"), /conta conectada/);
  assert.throws(() => parseArchiveBackup('{"localStudy":{}}', "estudante"), /Rota UNEB/);
  assert.throws(() => parseArchiveBackup(backup([]), "estudante"), /Rota UNEB/);
  assert.throws(() => parseArchiveBackup("{", "estudante"), /JSON válido/);
});

test("restauração complementa campos e preserva valores locais, inclusive em branco", () => {
  const raw = JSON.stringify({ [paperId]: { 1: { answer: "" }, 4: { answer: "C" } } });
  const input = {
    [paperId]: {
      1: { answer: "A", key: "C" },
      2: { answer: "", key: "D" },
      3: { answer: "A" },
      4: { answer: "C" },
      45: { answer: "D" }
    },
    "uneb-2010:day2": { 1: { answer: "B" } }
  };
  const restored = planArchiveRestore(input, raw, papers);
  assert.deepEqual(restored.counts, { added: 2, equal: 1, conflicts: 1, ignored: 4 });
  assert.deepEqual(restored.progress, {
    [paperId]: { 1: { answer: "", key: "C" }, 2: { answer: "" }, 4: { answer: "C" } }
  });
  assert.equal(planArchiveRestore(input, JSON.stringify(restored.progress), papers).counts.added, 0);
});

test("restauração recusa JSON local corrompido ou registros importados inválidos", () => {
  const input = { [paperId]: { 1: { answer: "A" } } };
  assert.throws(() => planArchiveRestore(input, "{", papers), /ilegível/);
  assert.throws(() => planArchiveRestore(input, '{"uneb-2026:day1":{"1":[]}}', papers), /ilegível/);
  assert.throws(() => planArchiveRestore({ [paperId]: { 1: { answer: "F" } } }, null, papers), /inválido/);
  assert.throws(() => planArchiveRestore({ [paperId]: { "01": { answer: "A" } } }, null, papers), /inválida/);
});
