import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import test from "node:test";
import { chromium } from "playwright";

const root = new URL("../../", import.meta.url);
const mimeTypes = { html: "text/html", json: "application/json", mjs: "text/javascript" };

function localServer() {
  return createServer(async (req, res) => {
    const { pathname } = new URL(req.url, "http://localhost");
    if (req.method === "GET" && pathname === "/api/me") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        user: "teste-video",
        d: { s: {}, timing: {}, xp: 0, streak: 0, log: {}, today: "2026-12-05" }
      }));
      return;
    }
    const path = pathname === "/" ? "/index.html" : pathname;
    if (!/^\/(?:assets\/[a-z-]+\.mjs|index\.html|[a-z_-]+\.json)$/.test(path)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const body = await readFile(new URL("." + path, root));
      res.writeHead(200, { "Content-Type": mimeTypes[path.split(".").at(-1)] });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
}

test("Videoaulas abre e mantém a conclusão de Stevin no desktop e no celular", { timeout: 45000 }, async (t) => {
  const server = localServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => server.close());
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const origin = `http://127.0.0.1:${server.address().port}`;

  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await t.test(`largura ${viewport.width}`, { timeout: 20000 }, async (t) => {
      const page = await browser.newPage({ viewport });
      page.setDefaultTimeout(5000);
      t.after(() => page.close());
      const errors = [];
      page.on("pageerror", error => errors.push(error.stack));
      page.on("console", message => {
        if (message.type() === "error" && message.text().startsWith("Rota UNEB")) errors.push(message.text());
      });
      await page.route("**/*", route => route.request().url().startsWith(origin + "/")
        ? route.continue()
        : route.abort());
      const openCatalog = async () => {
        await page.getByRole("button", { name: "Videoaulas", exact: true }).click();
        await page.getByRole("heading", { name: "Minha trilha de estudos" }).waitFor();
        assert.equal(await page.locator("details[data-module]").count(), 55);
        return page.locator("#video-classroom");
      };

      await page.goto(origin);
      let classroom = await openCatalog();
      await classroom.locator("label").filter({ hasText: /^Disciplina/ }).locator("select").selectOption("Física");
      await classroom.locator("label").filter({ hasText: /^Módulo/ }).locator("select").selectOption("mod-fisica-02");
      await classroom.locator("summary").filter({ hasText: "Hidrostática: pressão e Stevin" }).click();
      await classroom.getByRole("button", { name: /Teorema de Stevin/ }).click();
      await classroom.getByRole("heading", { name: "Teorema de Stevin", exact: true }).first().waitFor();
      await classroom.getByRole("link", { name: "Abrir no YouTube" }).waitFor();
      assert.equal(await classroom.getByRole("link", { name: "Abrir no YouTube" }).getAttribute("href"),
        "https://www.youtube.com/watch?v=Bfn2Bed6nxk");
      assert.equal(await classroom.locator("iframe").count(), 0);
      await classroom.getByRole("button", { name: "Marcar como concluída" }).click();

      await page.reload();
      classroom = await openCatalog();
      await classroom.getByRole("heading", { name: "Teorema de Stevin", exact: true }).first().waitFor();
      assert.equal(await classroom.getByRole("button", { name: "Concluída · desmarcar" })
        .getAttribute("aria-pressed"), "true");
      await page.getByRole("button", { name: "Banco de questões", exact: true }).click();
      assert.ok(await page.locator("#topic option").count() > 1);
      assert.deepEqual(errors, []);
    });
  }
});

test("Acervo compara e sincroniza campos por escolha explícita", { timeout: 30000 }, async t => {
  const server = localServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => server.close());
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  t.after(() => page.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const storageKey = "rota-uneb-official-exams-v1:teste-video";
  const paperId = "uneb-2026:day1";
  const remote = new Map();
  const row = (question_number, value, version) => ({
    paper_id: paperId, question_number, field: "answer", value, version
  });
  remote.set(2, row(2, "B", 1));
  remote.set(3, row(3, "C", 1));
  const writes = [];
  const errors = [];
  let reads = 0;
  let migrationPending = false;
  let conflictOnWrite = false;
  page.on("pageerror", error => errors.push(error.stack));
  await page.route("**/*", route => route.request().url().startsWith(origin + "/")
    ? route.continue() : route.abort());
  await page.route(origin + "/api/official-progress", async route => {
    if (migrationPending) return route.fulfill({ status: 503, json: { code: "OFFICIAL_MIGRATION_REQUIRED" } });
    if (route.request().method() === "GET") {
      reads++;
      return route.fulfill({ json: { user: "teste-video", fields: [...remote.values()] } });
    }
    const body = route.request().postDataJSON();
    writes.push(body);
    if (conflictOnWrite) {
      remote.set(body.number, row(body.number, "D", body.expectedVersion + 1));
      return route.fulfill({ status: 409, json: { code: "OFFICIAL_CONFLICT" } });
    }
    const current = row(body.number, body.value, body.expectedVersion + 1);
    remote.set(body.number, current);
    return route.fulfill({ json: { saved: true, user: "teste-video", current } });
  });
  await page.goto(origin);
  await page.getByRole("button", { name: "Provas anteriores", exact: true }).click();
  await page.getByLabel("Sua resposta à questão 1", { exact: true }).selectOption("D");
  await page.getByLabel("Sua resposta à questão 3", { exact: true }).selectOption("E");
  assert.equal(reads, 0);

  await page.getByText("Sincronizar este caderno", { exact: true }).click();
  const panel = page.locator("#archive-sync");
  const compare = panel.getByRole("button", { name: "Comparar com a nuvem" });
  const send = number => panel.getByRole("button", { name: `Enviar registro local · Questão ${number} · Sua resposta`, exact: true });
  const useCloud = number => panel.getByRole("button", { name: `Usar registro da nuvem · Questão ${number} · Sua resposta`, exact: true });
  const status = panel.getByRole("status");
  await compare.click();
  await send(1).waitFor();
  assert.equal(writes.length, 0);
  assert.equal(await send(2).count(), 0);
  assert.equal(await useCloud(1).count(), 0);

  await send(1).click();
  await status.filter({ hasText: "Registro enviado à nuvem." }).waitFor();
  assert.deepEqual(writes, [{ expectedUser: "teste-video", paperId, number: 1, field: "answer",
    value: "D", expectedVersion: 0 }]);

  await useCloud(2).click();
  await status.filter({ hasText: "Registro da nuvem aplicado neste dispositivo." }).waitFor();
  assert.equal(await page.getByLabel("Sua resposta à questão 2", { exact: true }).inputValue(), "B");
  assert.equal(writes.length, 1);

  remote.set(3, row(3, "A", 2));
  await send(3).click();
  await status.filter({ hasText: "Os registros mudaram." }).waitFor();
  assert.equal(writes.length, 1);
  assert.equal(await page.getByLabel("Sua resposta à questão 3", { exact: true }).inputValue(), "E");
  conflictOnWrite = true;
  await send(3).click();
  await status.filter({ hasText: "A nuvem foi atualizada em outro dispositivo." }).waitFor();
  assert.equal(remote.get(3).value, "D");
  assert.equal(await page.getByLabel("Sua resposta à questão 3", { exact: true }).inputValue(), "E");
  conflictOnWrite = false;

  await page.getByLabel("Sua resposta à questão 1", { exact: true }).selectOption("");
  await compare.click();
  await send(1).click();
  await status.filter({ hasText: "Registro enviado à nuvem." }).waitFor();
  assert.equal(writes.at(-1).value, "");
  assert.equal(writes.at(-1).expectedVersion, 1);

  migrationPending = true;
  await compare.click();
  await status.filter({ hasText: "Seus dados locais foram preservados." }).waitFor();
  const progress = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
  assert.deepEqual(progress[paperId], { 1: { answer: "" }, 2: { answer: "B" }, 3: { answer: "E" } });
  assert.deepEqual(errors, []);
});

test("Acervo recupera campos de um backup exportado sem substituir edições", { timeout: 30000 }, async t => {
  const server = localServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => server.close());
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const storageKey = "rota-uneb-official-exams-v1:teste-video";
  const paperId = "uneb-2026:day1";
  const errors = [];
  const apiRequests = [];

  async function open() {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(5000);
    t.after(() => page.close());
    page.on("pageerror", error => errors.push(error.stack));
    page.on("request", request => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/")) apiRequests.push(path);
    });
    await page.route("**/*", route => route.request().url().startsWith(origin + "/")
      ? route.continue() : route.abort());
    await page.goto(origin);
    return page;
  }

  const first = await open();
  await first.getByRole("button", { name: "Provas anteriores", exact: true }).click();
  await first.getByLabel("Sua resposta à questão 1", { exact: true }).selectOption("D");
  await first.getByLabel("Sua resposta à questão 2", { exact: true }).selectOption("B");
  await first.getByLabel("Sua resposta à questão 3", { exact: true }).selectOption("C");
  await first.getByRole("button", { name: "Exportar dados", exact: true }).click();
  const [file] = await Promise.all([
    first.waitForEvent("download"),
    first.getByRole("button", { name: "Baixar backup de estudos (.json)", exact: true }).click()
  ]);
  const backup = await readFile(await file.path());

  const second = await open();
  await second.getByRole("button", { name: "Provas anteriores", exact: true }).click();
  await second.getByLabel("Sua resposta à questão 1", { exact: true }).selectOption("A");
  await second.getByLabel("Sua resposta à questão 1", { exact: true }).selectOption("");
  await second.getByRole("button", { name: "Exportar dados", exact: true }).click();
  const input = second.getByLabel("Arquivo de backup (.json)", { exact: true })
    .and(second.locator("input:enabled"));
  const apply = second.getByRole("button", { name: "Importar campos faltantes" });
  const status = second.locator("[data-archive-restore-status]");
  const updateFile = buffer => input.setInputFiles({ name: "backup.json", mimeType: "application/json", buffer });
  const getProgress = () => second.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);

  await updateFile(Buffer.from(JSON.stringify({ ...JSON.parse(backup), account: "outra-conta" })));
  await status.filter({ hasText: "conta conectada" }).waitFor();
  assert.equal(await apply.isDisabled(), true);
  await updateFile(backup);
  await status.filter({ hasText: "2 para importar" }).waitFor();
  assert.deepEqual((await getProgress())[paperId], { 1: { answer: "" } });

  // Uma edição concorrente deve invalidar a revisão e exigir nova confirmação.
  await second.evaluate(({ storageKey, paperId }) => {
    const data = JSON.parse(localStorage.getItem(storageKey));
    data[paperId][2] = { answer: "A" };
    localStorage.setItem(storageKey, JSON.stringify(data));
  }, { storageKey, paperId });
  await apply.click();
  await status.filter({ hasText: "O progresso local mudou." }).waitFor();
  assert.deepEqual((await getProgress())[paperId], { 1: { answer: "" }, 2: { answer: "A" } });

  await apply.click();
  await status.filter({ hasText: "1 campo(s) importado(s)" }).waitFor();
  await second.reload();
  await second.getByRole("button", { name: "Provas anteriores", exact: true }).click();
  assert.equal(await second.getByLabel("Sua resposta à questão 1", { exact: true }).inputValue(), "");
  assert.equal(await second.getByLabel("Sua resposta à questão 2", { exact: true }).inputValue(), "A");
  assert.equal(await second.getByLabel("Sua resposta à questão 3", { exact: true }).inputValue(), "C");
  assert.ok(apiRequests.length >= 2);
  assert.deepEqual([...new Set(apiRequests)], ["/api/me"]);
  assert.deepEqual(errors, []);
});
