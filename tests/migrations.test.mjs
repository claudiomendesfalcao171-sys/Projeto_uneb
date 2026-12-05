import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const parts = [1, 2, 3, 4, 5].map(n => read(`migration_part${n}.sql`));
const objects = db => db.prepare(`
  SELECT type, name FROM sqlite_schema
  WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name
`).all();

test("migrações preservam registros legados e toleram reaplicação", t => {
  const fresh = new DatabaseSync(":memory:");
  const upgraded = new DatabaseSync(":memory:");
  t.after(() => { fresh.close(); upgraded.close(); });
  fresh.exec(read("schema.sql"));
  upgraded.exec(read("tests/fixtures/legacy-schema.sql"));
  upgraded.exec(`
    INSERT INTO users VALUES(1,'teste-legado','salt-ficticio','hash-ficticio',1);
    INSERT INTO sessions VALUES('token-ficticio',1,100);
    INSERT INTO progress VALUES(1,'q1',2,1,2.3,1,1000);
    INSERT INTO stats VALUES(1,17,2,'2026-12-01');
    INSERT INTO daily_log VALUES(1,'2026-12-01',2);
  `);
  const tables = ["users", "sessions", "progress", "stats", "daily_log"];
  const snapshot = () => tables.map(table => upgraded.prepare(`SELECT * FROM ${table}`).all());
  const before = snapshot();
  for (const sql of parts) upgraded.exec(sql);
  upgraded.exec(`
    INSERT INTO video_progress VALUES(1,'Bfn2Bed6nxk',1,1,10);
    INSERT INTO account_profiles VALUES(1,'Perfil fictício','',1,10);
    INSERT INTO official_exam_fields VALUES(1,'prova-teste',1,'answer','A',1,10);
  `);
  for (const sql of parts) upgraded.exec(sql);
  for (const sql of parts) fresh.exec(sql);
  assert.deepEqual(snapshot(), before);
  assert.deepEqual(objects(upgraded), objects(fresh));
  assert.deepEqual(upgraded.prepare("PRAGMA foreign_key_check").all(), []);
  assert.equal(upgraded.prepare("SELECT completed FROM video_progress").get().completed, 1);
  assert.equal(upgraded.prepare("SELECT display_name FROM account_profiles").get().display_name, "Perfil fictício");
  assert.equal(upgraded.prepare("SELECT value FROM official_exam_fields").get().value, "A");
});
