import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { verifyRelease } from "./smoke.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const wrangler = fileURLToPath(new URL("node_modules/wrangler/bin/wrangler.js", import.meta.url));
const local = "http://127.0.0.1:8791";
const database = "rota-uneb-local-test";
const databaseId = "aef51e3e-252c-427a-82bf-a9d5d245df21";

function runNode(env, ...args) {
  execFileSync(process.execPath, args, { cwd: root, env, stdio: "inherit", timeout: 30000 });
}

test("Pages local usa D1 descartável e serve o SHA esperado", { timeout: 90000 }, async t => {
  const state = await mkdtemp(join(tmpdir(), "rota-pages-"));
  const env = { ...process.env, WRANGLER_SEND_METRICS: "false", XDG_CONFIG_HOME: state };
  const output = join(state, "build");
  const persist = join(state, "storage");
  const config = join(state, "wrangler.json");
  let server;
  t.after(async () => {
    if (server && server.exitCode === null && server.signalCode === null) {
      const exit = once(server, "exit");
      server.kill();
      await exit;
    }
    await rm(state, { recursive: true, force: true });
  });
  const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  await writeFile(config, JSON.stringify({
    name: database, compatibility_date: "2026-01-01",
    d1_databases: [{ binding: "DB", database_name: database, database_id: databaseId }]
  }));
  runNode({ ...env, CF_PAGES_COMMIT_SHA: sha }, "tools/preview/build.mjs", output);
  runNode(env, wrangler, "d1", "execute", database, "--config", config,
    "--local", "--persist-to", persist, "--file", "schema.sql", "--json");
  server = spawn(process.execPath, [
    wrangler, "pages", "dev", output, "--d1", `DB=${databaseId}`,
    "--persist-to", persist, "--ip", "127.0.0.1", "--port", new URL(local).port,
    "--compatibility-date", "2026-01-01"
  ], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });

  const timeout = AbortSignal.timeout(35000);
  let log = "";
  server.stdout.on("data", data => { log += data; });
  server.stderr.on("data", data => { log += data; });
  while (!log.includes(`Ready on ${local}`) && server.exitCode === null && !timeout.aborted) {
    await setTimeout(200);
  }
  assert.ok(log.includes(`Ready on ${local}`), log);
  await verifyRelease(local, sha);
  await assert.rejects(verifyRelease(local, "0".repeat(40)), /SHA servido/);

  const register = await fetch(local + "/api/register", {
    signal: AbortSignal.timeout(10000),
    method: "POST",
    headers: { Origin: local, "Content-Type": "application/json" },
    body: JSON.stringify({ u: "teste-previa", p: "senha-ficticia-previa" })
  });
  assert.equal(register.status, 200, await register.clone().text());
  const cookie = register.headers.get("set-cookie")?.split(";")[0];
  assert.match(cookie ?? "", /^rt=/);
  for (const path of ["me", "profile", "official-progress", "video-progress"]) {
    const response = await fetch(local + "/api/" + path, { headers: { Cookie: cookie }, signal: AbortSignal.timeout(10000) });
    assert.equal(response.status, 200, path + " " + await response.clone().text());
    assert.equal((await response.json()).user, "teste-previa", path);
  }

  const write = await fetch(local + "/api/official-progress", {
    method: "POST",
    headers: { Origin: local, "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      expectedUser: "teste-previa", paperId: "uneb-2026:day1", number: 1,
      field: "answer", value: "B", expectedVersion: 0
    }),
    signal: AbortSignal.timeout(10000)
  });
  assert.equal(write.status, 200, await write.clone().text());
  const check = await fetch(local + "/api/official-progress", {
    headers: { Cookie: cookie }, signal: AbortSignal.timeout(10000)
  });
  assert.deepEqual((await check.json()).fields, [{
    paper_id: "uneb-2026:day1", question_number: 1, field: "answer", value: "B", version: 1
  }]);
});
