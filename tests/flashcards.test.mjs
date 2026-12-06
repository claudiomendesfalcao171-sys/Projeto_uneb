import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const app = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const script = [...app.matchAll(/<script>([\s\S]*?)<\/script>/gi)][0]?.[1];
assert.ok(script, "script principal não encontrado");

function makeFlashcardHarness(initial = {}) {
  const start = script.indexOf("let FC={session:null,flipped:false};");
  const end = script.indexOf("/* ===== PLANEJAMENTO SEMANAL ===== */", start);
  assert.ok(start >= 0 && end > start, "bloco de flashcards não encontrado");

  const storage = new Map();
  if (initial.raw) storage.set("rota-uneb-flashcards-v1:alice", JSON.stringify(initial.raw));
  const context = {
    S: { user: "alice" },
    L: [],
    AREAS: ["Matemática", "Linguagens", "Natureza", "Humanas"],
    FC: null,
    localStorage: {
      getItem: key => storage.has(key) ? storage.get(key) : null,
      setItem: (key, value) => storage.set(key, String(value))
    },
    alert() {},
    shell() {},
    $: () => ({ focus() {} }),
    Date, Math, JSON, Number, String, Array, Object, Set, encodeURIComponent
  };
  runInNewContext(
    script.slice(start, end) +
    "\nglobalThis.__flash={readFlashData,writeFlashData,flashDue,gradeFlashcard,flashcardLibrary,setSession(value){FC=value}};",
    context
  );
  return { context, storage, flash: context.__flash };
}

test("avaliação 'again' agenda revisão curta e registra lapso", () => {
  const { context, flash, storage } = makeFlashcardHarness();
  const before = Date.now();
  flash.setSession({ flipped: true, session: { cards: [{ id: "custom:card-1" }], index: 0, reviewed: 0 } });
  flash.gradeFlashcard("again");
  const data = flash.readFlashData();
  const progress = data.progress["custom:card-1"];
  assert.equal(progress.reps, 0);
  assert.equal(progress.interval, 0);
  assert.equal(progress.lapses, 1);
  assert.equal(progress.lastGrade, "again");
  assert.ok(progress.due >= before + 10 * 60 * 1000 - 1000);
  assert.ok(progress.due <= Date.now() + 10 * 60 * 1000 + 1000);
  assert.ok(storage.has("rota-uneb-flashcards-v1:alice"));
});

test("primeira avaliação 'good' agenda um dia e 'easy' agenda três dias", () => {
  const { context, flash } = makeFlashcardHarness();
  flash.setSession({ flipped: true, session: { cards: [{ id: "custom:good" }], index: 0, reviewed: 0 } });
  flash.gradeFlashcard("good");
  const good = flash.readFlashData().progress["custom:good"];
  assert.equal(good.reps, 1);
  assert.equal(good.interval, 1);
  assert.equal(good.lastGrade, "good");

  flash.setSession({ flipped: true, session: { cards: [{ id: "custom:easy" }], index: 0, reviewed: 0 } });
  flash.gradeFlashcard("easy");
  const easy = flash.readFlashData().progress["custom:easy"];
  assert.equal(easy.reps, 1);
  assert.equal(easy.interval, 3);
  assert.equal(easy.lastGrade, "easy");
});

test("cartões pessoais e progresso são isolados por conta", () => {
  const { context, flash, storage } = makeFlashcardHarness();
  flash.writeFlashData({
    version: 1,
    customCards: [{ id: "custom:alice-card", topic: "Teste", area: "Geral", front: "Frente", back: "Verso" }],
    progress: { "custom:alice-card": { reps: 1, interval: 1, ease: 2.3, lapses: 0, due: Date.now() + 1000 } }
  });
  context.S.user = "bob";
  assert.equal(flash.readFlashData().customCards.length, 0);
  assert.equal(flash.readFlashData().progress["custom:alice-card"], undefined);
  assert.ok(storage.has("rota-uneb-flashcards-v1:alice"));
});
