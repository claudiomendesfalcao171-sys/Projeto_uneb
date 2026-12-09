import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import test from "node:test";
import { chromium } from "playwright";

const root = new URL("../../", import.meta.url);
const mimeTypes = { html: "text/html", json: "application/json", mjs: "text/javascript", css: "text/css", webp: "image/webp" };


async function openNavigation(page, name) {
  await page.locator("#main-content").waitFor();
  const destination = page.getByRole("button", { name, exact: true });
  const more = page.getByRole("button", { name: "Mais", exact: true });
  if (!await destination.isVisible() && await more.isVisible()) await more.click();
  await destination.click();
}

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
    if (!/^\/(?:assets\/[a-z-]+\.(?:mjs|css|webp)|index\.html|[a-z_-]+\.json)$/.test(path)) {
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

test("Acesso valida campos, envia pelo teclado e mantém o usuário após erro", { timeout: 30000 }, async t => {
  const server = localServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());

  for (const width of [320, 1440]) {
    await t.test(`largura ${width}`, async t => {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: width < 500 ? "dark" : "light" });
      t.after(() => page.close());
      const attempts = [];
      await page.route("**/*", route => {
        const request = route.request();
        if (!request.url().startsWith(origin + "/")) return route.abort();
        if (request.url().endsWith("/api/me")) return route.fulfill({ status: 401, json: {error: "Sessão expirada"} });
        if (request.url().endsWith("/api/login") || request.url().endsWith("/api/register")) {
          attempts.push({ action: new URL(request.url()).pathname, data: request.postDataJSON() });
          return route.fulfill({ status: 401, json: {error: "Confira seus dados de acesso."} });
        }
        return route.continue();
      });
      await page.addInitScript(() => localStorage.setItem("rota-uneb-ui-preferences-v1", JSON.stringify({fontScale: 1.2})));
      await page.goto(origin);
      const username = page.getByRole("textbox", { name: "Usuário" });
      const password = page.getByLabel("Senha", { exact: true });
      const alert = page.getByRole("alert");
      await username.fill("inv@lido");
      await password.fill("senha");
      await password.press("Enter");
      await alert.getByText("Confira os caracteres e o tamanho do usuário.").waitFor();
      assert.equal(await username.evaluate(input => input === document.activeElement), true);
      await username.fill("Teste-Visual");
      await page.getByRole("button", { name: "Criar conta" }).click();
      await alert.getByText("Confira o tamanho da senha.").waitFor();
      assert.equal(await password.getAttribute("aria-invalid"), "true");
      assert.equal(attempts.length, 0);
      await password.press("Enter");
      await alert.getByText("Confira seus dados de acesso.").waitFor();
      assert.deepEqual(attempts, [{action: "/api/login", data: {u: "teste-visual", p: "senha"}}]);
      assert.equal(await username.inputValue(), "Teste-Visual");
      assert.equal(await password.inputValue(), "");
      assert.equal(await password.evaluate(input => input === document.activeElement), true);
      assert.equal(await password.getAttribute("aria-invalid"), null);
      await password.fill("senha-ficticia");
      await page.getByRole("button", { name: "Criar conta" }).press("Enter");
      await alert.getByText("Confira seus dados de acesso.").waitFor();
      assert.equal(attempts.at(-1).action, "/api/register");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    });
  }
});

test("Revisões, flashcards e desempenho funcionam com texto ampliado", { timeout: 45000 }, async t => {
  const server = localServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());

  for (const width of [320, 1440]) {
    await t.test(`largura ${width}`, async t => {
      const theme = width < 500 ? "dark" : "light";
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      t.after(() => page.close());
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.addInitScript(theme => localStorage.setItem("rota-uneb-ui-preferences-v1", JSON.stringify({theme, fontScale: 1.2})), theme);
      await page.route("**/*", route => {
        const request = route.request();
        if (!request.url().startsWith(origin + "/")) return route.abort();
        if (width < 500 && request.url().endsWith("/api/me")) {
          return route.fulfill({ json: {user: "teste-video", d: {s: {q1: {n: 2, c: 1, due: 0}}, log: {}, timing: {}, xp: 0, streak: 0}} });
        }
        return route.continue();
      });
      await page.goto(origin);
      const noOverflow = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await openNavigation(page, "Revisões");
      const content = page.locator("#main-content");
      const due = content.getByRole("region", { name: "Revisão espaçada" });
      if (width < 500) {
        await due.getByRole("button", { name: "Revisar agora (1 no treino)", exact: true }).waitFor();
        const toggle = content.getByText("Ver explicação", { exact: true });
        assert.equal(await content.locator(".review-error-list .exp").isVisible(), false);
        await toggle.press("Enter");
        await content.locator(".review-error-list .exp").waitFor();
      } else {
        await due.getByText("0 questões pendentes", { exact: true }).waitFor();
      }
      await noOverflow();

      await openNavigation(page, "Flashcards");
      await content.getByText("Criar cartão pessoal", { exact: true }).press("Enter");
      const draft = content.getByRole("textbox", { name: "Frente · pergunta" });
      await draft.fill("Rascunho preservado");
      const search = content.getByRole("searchbox", { name: "Buscar cartões" });
      await search.fill("termo inexistente");
      await content.getByRole("status").getByText("Nenhum cartão encontrado.").waitFor();
      assert.equal(await draft.inputValue(), "Rascunho preservado");
      assert.equal(await search.evaluate(input => input === document.activeElement), true);
      await content.getByRole("button", { name: /Estudar cartões pendentes e novos/ }).press("Enter");
      const heading = content.getByRole("heading", { level: 1 });
      assert.equal(await heading.evaluate(h => h === document.activeElement), true);
      await content.getByRole("button", { name: "Revelar resposta" }).press("Enter");
      await content.getByText("Verso · resposta", { exact: true }).waitFor();
      assert.equal(await heading.evaluate(h => h === document.activeElement), true);
      await content.getByRole("button", { name: "Bom", exact: true }).press("Enter");
      await content.getByText(/^Cartão 2 de /).waitFor();
      const reviewed = await page.evaluate(() => JSON.parse(localStorage.getItem("rota-uneb-flashcards-v1:teste-video")).progress);
      assert.equal(Object.values(reviewed).at(0).reps, 1);
      await noOverflow();

      await openNavigation(page, "Desempenho");
      const areas = content.getByRole("region", { name: "Desempenho por área" });
      assert.equal(await areas.getByRole("heading", { level: 3 }).count(), 4);
      if (width < 500) {
        await areas.getByText("50% de acertos", { exact: true }).waitFor();
        await content.getByText("<1%", { exact: true }).waitFor();
        await content.getByText(/· 1 revisão pendente\./).waitFor();
      } else {
        assert.equal(await areas.getByText("Sem tentativas", { exact: true }).count(), 4);
        await content.getByText("0%", { exact: true }).waitFor();
      }
      const breakdown = content.getByText("Desempenho por disciplina", { exact: true });
      await breakdown.press("Enter");
      const outline = await breakdown.evaluate(el => getComputedStyle(el).outlineColor);
      assert.equal(outline, theme === "dark" ? "rgb(239, 201, 120)" : "rgb(37, 79, 187)");
      await content.getByRole("button", { name: "Praticar disciplina" }).first().press("Enter");
      await content.getByRole("heading", { name: "Banco de questões" }).waitFor();
      assert.ok(await content.getByLabel("Disciplina", {exact: true}).inputValue());
      await noOverflow();
      assert.deepEqual(errors, []);
    });
  }
});

test("Painel abre áreas e a busca superior encontra aulas", { timeout: 30000 }, async t => {
  const server = localServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());

  for (const width of [390, 1440]) {
    await t.test(`largura ${width}`, async t => {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      t.after(() => page.close());
      page.setDefaultTimeout(5000);
      await page.route("**/*", route => route.request().url().startsWith(origin + "/")
        ? route.continue()
        : route.abort());
      const photo = page.waitForResponse(response => response.url().endsWith("/assets/study-desk.webp"));
      await page.goto(origin);
      await page.getByRole("heading", { name: "Estudar por área" }).waitFor();
      assert.equal((await photo).status(), 200);
      assert.equal(await page.locator(".area-grid .area-card").count(), 4);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

      const search = page.getByRole("searchbox", { name: "Pesquisar na biblioteca" });
      if (width > 760) {
        await search.fill("determinante");
        await search.press("Enter");
        await page.getByRole("heading", { name: "Sistemas lineares e matrizes" }).waitFor();
        assert.equal(await page.getByRole("searchbox", { name: "Buscar aulas" }).inputValue(), "determinante");
        await openNavigation(page, "Início");
      } else {
        assert.equal(await search.isVisible(), false);
      }

      await page.getByRole("button", { name: "Estudar Matemática", exact: true }).click();
      assert.equal(await page.getByLabel("Área", { exact: true }).inputValue(), "Matemática");
      assert.equal(await page.getByRole("searchbox", { name: "Buscar aulas" }).inputValue(), "");
      await openNavigation(page, "Videoaulas");
      await page.locator(".course-directory-grid").getByRole("button", { name: "Matemática", exact: true }).click();
      await page.locator(".course-directory-detail").getByRole("heading", { name: "Matemática", exact: true }).waitFor();
      assert.ok(await page.locator(".course-module-card").count() > 0);
      assert.equal(await page.locator(".course-directory-grid").isVisible(), false);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.locator(".course-directory-detail").getByRole("button", { name: "Todas as disciplinas" }).click();
      const mathTile = page.locator(".course-directory-grid").getByRole("button", { name: "Matemática", exact: true });
      await mathTile.waitFor();
      assert.equal(await mathTile.evaluate(button => document.activeElement === button), true);
    });
  }
});

test("A revisão de matrizes revela a resolução sob demanda", { timeout: 30000 }, async t => {
  const server = localServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());

  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await t.test(`largura ${viewport.width}`, { timeout: 10000 }, async t => {
      const page = await browser.newPage({ viewport });
      t.after(() => page.close());
      page.setDefaultTimeout(5000);
      await page.route("**/*", route => route.request().url().startsWith(origin + "/")
        ? route.continue()
        : route.abort());
      await page.goto(origin);
      await openNavigation(page, "Aulas");
      await page.getByRole("searchbox", { name: "Buscar aulas" }).fill("determinante");
      const title = "Sistemas lineares e matrizes";
      await page.locator(".lesson-card").filter({ has: page.getByRole("heading", { name: title, exact: true }) })
        .getByRole("button", { name: /Abrir aula/ }).click();
      const review = page.locator(".written-lesson section").filter({
        has: page.getByRole("heading", { name: "Revisão rápida", exact: true })
      });
      const outline = page.getByRole("navigation", { name: "Nesta aula" });
      assert.equal(await outline.getByRole("link", { name: "Prática com provas oficiais" }).count(), 0);
      const reviewHeading = review.getByRole("heading", { name: "Revisão rápida" });
      await outline.getByRole("link", { name: "Revisão rápida" }).press("Enter");
      assert.equal(await reviewHeading.evaluate(heading => heading === document.activeElement), true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      const toggle = review.getByText("Conferir resolução", { exact: true });
      const answer = review.getByText(/x, 5 − 2x/);
      await toggle.waitFor();
      assert.equal(await answer.count(), 1);
      assert.equal(await answer.isVisible(), false);
      await toggle.click();
      await answer.waitFor();
      assert.match(await answer.textContent(), /0 = 1/);
      await toggle.click();
      assert.equal(await answer.isVisible(), false);
    });
  }
});

test("O piloto de finanças apresenta a cobertura e a resolução da questão de juros compostos", { timeout: 30000 }, async t => {
  const server = localServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());

  for (const width of [390, 1440]) {
    await t.test(`largura ${width}`, { timeout: 10000 }, async t => {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      t.after(() => page.close());
      page.setDefaultTimeout(5000);
      await page.route("**/*", route => route.request().url().startsWith(origin + "/")
        ? route.continue()
        : route.abort());
      await page.goto(origin);
      await openNavigation(page, "Banco de questões");
      await page.getByText("Matriz de cobertura do edital UNEB 2027", { exact: true }).click();
      await page.getByText(/5\.4 Capitalização composta — UNEB 2025, dia 2, questão 4/).waitFor();
      await page.getByText(/5\.2 Acréscimos e descontos — UNEB 2025, dia 2, questão 6/).waitFor();

      await openNavigation(page, "Videoaulas");
      await page.locator("#video-quick-search").fill("juros simples e compostos");
      await page.locator("#video-quick-results").getByRole("button", { name: /Juros simples e compostos/i }).click();
      const room = page.locator("#video-classroom");
      await room.getByText("Objetivos e pré-requisitos", { exact: true }).click();
      await room.getByText(/5\.4 Capitalização composta/).waitFor();
      assert.equal(await room.locator("iframe").count(), 0);
      await room.getByRole("button", { name: "Reproduzir aqui" }).click();
      assert.equal(await room.locator("iframe").getAttribute("src"),
        "https://www.youtube-nocookie.com/embed/o8uvnk7Flt8");
      await room.getByRole("button", { name: "Fechar vídeo" }).click();
      assert.equal(await room.locator("iframe").count(), 0);

      await openNavigation(page, "Aulas");
      await page.getByRole("searchbox", { name: "Buscar aulas" }).fill("juros compostos");
      const title = "Juros simples e compostos";
      await page.locator(".lesson-card").filter({ has: page.getByRole("heading", { name: title, exact: true }) })
        .getByRole("button", { name: /Abrir aula/ }).click();
      const practice = page.getByRole("region", { name: "Prática com provas oficiais" });
      const question = practice.locator("section").filter({
        has: page.getByRole("heading", { name: "UNEB 2025 · Dia 2 · Caderno Matriz · Questão 4", exact: true })
      });
      const pdf = question.getByRole("link", { name: "Abrir espelho oficial com a resposta" });
      assert.match(await pdf.getAttribute("href"), /24469-VESTIBULAR-1-MATRIZ-1\.pdf#page=5$/);
      const solution = question.getByText(/24 anos/);
      assert.equal(await solution.isVisible(), false);
      await question.getByText("Ver resolução comentada", { exact: true }).press("Enter");
      await solution.waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.getByRole("button", { name: "Praticar questões deste assunto" }).click();
      await page.getByText("Questão 1 de 3", { exact: true }).waitFor();
    });
  }
});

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
        return page.locator("#video-classroom");
      };

      await page.goto(origin);
      let classroom = await openCatalog();
      const fullCatalog = page.locator("#video-catalog-browser");
      assert.equal(await fullCatalog.locator("details[data-module]").count(), 0);
      const catalogToggle = fullCatalog.locator(":scope > summary");
      await catalogToggle.click();
      await fullCatalog.locator("details[data-module]").first().waitFor();
      assert.equal(await fullCatalog.locator("details[data-module]").count(), 55);
      await catalogToggle.click();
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

      await openNavigation(page, "Aulas");
      await page.getByRole("searchbox", { name: "Buscar aulas" }).fill("Porcentagem: parte, todo e variação");
      const lessonTitle = "Porcentagem: parte, todo e variação";
      await page.locator(".lesson-card").filter({ has: page.getByRole("heading", { name: lessonTitle, exact: true }) })
        .getByRole("button", { name: /Abrir aula/ }).click();
      const lesson = page.locator(".written-lesson");
      await lesson.getByRole("heading", { name: lessonTitle, level: 1 }).waitFor();
      await lesson.getByText("Anotações", { exact: true }).click();
      assert.deepEqual(await lesson.getByRole("navigation", { name: "Nesta aula" }).getByRole("link").allTextContents(),
        ["Conceitos essenciais", "Exemplo resolvido", "Prática com provas oficiais", "Revisão rápida"]);
      const notes = lesson.getByLabel("Anotações sobre a aula", { exact: true });
      await notes.fill("Exemplo para revisar");
      await lesson.getByRole("button", { name: "Marcar como concluída" }).click();
      assert.equal(await lesson.getByRole("status").getByText("Aula concluída.").count(), 1);
      assert.equal(await notes.inputValue(), "Exemplo para revisar");
      await lesson.getByRole("button", { name: "Voltar aos assuntos" }).click();
      const search = page.getByRole("searchbox", { name: "Buscar aulas" });
      const status = page.getByLabel("Situação");
      assert.equal(await search.inputValue(), lessonTitle);
      await status.selectOption("pending");
      await page.getByRole("heading", { name: "Nenhuma aula encontrada" }).waitFor();
      await status.selectOption("done");
      await page.getByRole("heading", { name: lessonTitle, level: 3 }).waitFor();
      assert.equal(await page.locator("#learn-result-count").textContent(), "1 aula encontrada");
      await openNavigation(page, "Início");
      await openNavigation(page, "Aulas");
      assert.equal(await status.inputValue(), "done");
      await page.getByRole("button", { name: "Limpar filtros" }).click();
      assert.equal(await status.inputValue(), "");
      assert.equal(await search.evaluate(input => input === document.activeElement), true);

      const field = await search.elementHandle();
      await search.fill("proporcao");
      await page.getByRole("heading", { name: "Razão, proporção e regra de três", exact: true }).waitFor();
      await search.press("ArrowLeft");
      await search.press("ArrowLeft");
      await search.press("x");
      assert.equal(await field.evaluate(input => input === document.activeElement && input.selectionStart === 8), true);
      await page.getByRole("heading", { name: "Nenhuma aula encontrada" }).waitFor();
      await page.getByRole("button", { name: "Limpar filtros" }).click();
      const area = page.getByLabel("Área", { exact: true });
      const discipline = page.getByLabel("Disciplina", { exact: true });
      await discipline.selectOption("Geografia");
      await area.selectOption("Matemática");
      assert.equal(await discipline.inputValue(), "");
      assert.deepEqual(await discipline.locator("option").evaluateAll(options => options.map(option => option.value)), ["", "Matemática"]);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

      if (viewport.width === 390) {
        await page.evaluate(() => {
          const key = "rota-uneb-classroom-v1:teste-video";
          const saved = JSON.parse(localStorage.getItem(key));
          delete saved.title;
          localStorage.setItem(key, JSON.stringify(saved));
        });
      }

      await page.reload();
      const recent = page.getByRole("region", { name: "Continue estudando" });
      await recent.getByRole("button", { name: /Retomar aula escrita.*Porcentagem/ }).click();
      await lesson.getByRole("heading", { name: lessonTitle, level: 1 }).waitFor();
      assert.equal(await lesson.getByRole("button", { name: "Marcar como concluída" }).getAttribute("aria-pressed"), "true");

      await openNavigation(page, "Início");
      const videoLabel = viewport.width === 390 ? /Retomar videoaula.*Última videoaula selecionada/ : /Retomar videoaula.*Teorema de Stevin/;
      await recent.getByRole("button", { name: videoLabel }).click();
      classroom = page.locator("#video-classroom");
      const title = classroom.getByRole("heading", { name: "Teorema de Stevin", exact: true, level: 3 });
      await title.waitFor();
      assert.equal(await title.evaluate(heading => document.activeElement === heading), true);
      assert.equal(await classroom.locator("iframe").count(), 0);

      const quickSearch = page.getByRole("searchbox", { name: "Assunto ou título", exact: true });
      assert.ok((await quickSearch.boundingBox()).y < viewport.height);
      await quickSearch.fill("assunto que nao existe no catalogo");
      await page.getByText("Nenhuma videoaula encontrada.", { exact: true }).waitFor();
      await quickSearch.fill("teorema stevin");
      const quickResults = page.getByRole("list", { name: "Resultados da busca" });
      const result = quickResults.getByRole("button", { name: /Teorema de Stevin.*Concluída/ });
      await result.click();
      assert.equal(await title.evaluate(heading => document.activeElement === heading), true);
      assert.equal(await classroom.locator("iframe").count(), 0);
      await page.getByRole("button", { name: "Limpar busca" }).click();
      assert.equal(await quickSearch.inputValue(), "");
      assert.equal(await quickSearch.evaluate(input => document.activeElement === input), true);
      await page.getByLabel("Disciplina da busca de videoaulas").selectOption("Física");
      assert.equal(await quickResults.getByRole("button").count(), 8);
      await page.getByRole("button", { name: "Mostrar mais videoaulas" }).click();
      const identifiers = await quickResults.getByRole("button").evaluateAll(buttons => buttons.map(button => button.dataset.findVideo));
      assert.ok(identifiers.length > 8);
      assert.equal(new Set(identifiers).size, identifiers.length);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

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
  await openNavigation(page, "Provas anteriores");
  await page.getByRole("heading", { name: "Acervo de provas oficiais", level: 1 }).waitFor();
  await page.getByRole("heading", { name: "Folha de respostas", level: 2 }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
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
  await openNavigation(first, "Provas anteriores");
  await first.getByLabel("Sua resposta à questão 1", { exact: true }).selectOption("D");
  await first.getByLabel("Sua resposta à questão 2", { exact: true }).selectOption("B");
  await first.getByLabel("Sua resposta à questão 3", { exact: true }).selectOption("C");
  await openNavigation(first, "Exportar dados");
  const [file] = await Promise.all([
    first.waitForEvent("download"),
    first.getByRole("button", { name: "Baixar backup de estudos (.json)", exact: true }).click()
  ]);
  const backup = await readFile(await file.path());

  const second = await open();
  await openNavigation(second, "Provas anteriores");
  await second.getByLabel("Sua resposta à questão 1", { exact: true }).selectOption("A");
  await second.getByLabel("Sua resposta à questão 1", { exact: true }).selectOption("");
  await openNavigation(second, "Exportar dados");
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
  await openNavigation(second, "Provas anteriores");
  assert.equal(await second.getByLabel("Sua resposta à questão 1", { exact: true }).inputValue(), "");
  assert.equal(await second.getByLabel("Sua resposta à questão 2", { exact: true }).inputValue(), "A");
  assert.equal(await second.getByLabel("Sua resposta à questão 3", { exact: true }).inputValue(), "C");
  assert.ok(apiRequests.length >= 2);
  assert.deepEqual([...new Set(apiRequests)], ["/api/me"]);
  assert.deepEqual(errors, []);
});

test("Navegação, treino e simulados se adaptam ao espaço disponível", { timeout: 60000 }, async t => {
  const server = localServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => server.close());
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const origin = "http://127.0.0.1:" + server.address().port;

  for (const width of [320, 390, 768, 1440]) {
    await t.test("largura " + width, { timeout: 15000 }, async t => {
      const height = width < 761 ? 700 : 900;
      const page = await browser.newPage({ viewport: { width, height }, colorScheme: width === 320 ? "dark" : "light" });
      t.after(() => page.close());
      page.setDefaultTimeout(4500);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("**/*", route => route.request().url().startsWith(origin + "/")
        ? route.continue() : route.abort());
      await page.goto(origin);
      const content = page.locator("#main-content");
      const mainMenu = page.locator("#app-menu");
      const shortcuts = page.locator(".app-shortcuts");
      const more = shortcuts.getByRole("button", { name: "Mais" });
      const hasNoHorizontalScroll = async () => assert.equal(await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth), true);

      await content.getByRole("heading", { name: "Painel de estudos" }).waitFor();
      await hasNoHorizontalScroll();
      if (width < 761) {
        assert.equal(await mainMenu.isVisible(), false);
        assert.equal(await shortcuts.getByRole("button").count(), 5);
        const bounds = await shortcuts.boundingBox();
        assert.equal(Math.round(bounds.y + bounds.height), height);
        for (const target of await shortcuts.getByRole("button").all()) {
          assert.ok((await target.boundingBox()).height >= 44);
        }
        await more.press("Enter");
        assert.equal(await more.getAttribute("aria-expanded"), "true");
        assert.equal(await page.evaluate(() => document.activeElement.textContent.includes("Plano de estudos")), true);
        await page.keyboard.press("Escape");
        assert.equal(await mainMenu.isVisible(), false);
        assert.equal(await more.evaluate(button => button === document.activeElement), true);
        await more.click();
      } else {
        assert.equal(await shortcuts.isVisible(), false);
        const side = await mainMenu.boundingBox();
        const body = await content.boundingBox();
        assert.ok(side.x + side.width < body.x);
        assert.ok(side.y + side.height < height);
      }
      await mainMenu.getByText("Preferências de exibição", { exact: true }).click();
      const initialFont = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
      await mainMenu.getByRole("button", { name: "Aumentar tamanho do texto" }).click();
      assert.ok(await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize)) > initialFont);
      await mainMenu.getByRole("button", { name: "Modo foco" }).click();
      assert.equal(await mainMenu.isVisible(), false);
      assert.equal(await shortcuts.isVisible(), false);
      await page.getByRole("button", { name: "Sair do modo foco" }).click();
      if (width < 761) assert.equal(await more.getAttribute("aria-expanded"), "false");

      const questionNav = page.getByRole("button", { name: "Banco de questões", exact: true });
      await questionNav.click();
      assert.equal(await questionNav.getAttribute("aria-current"), "page");
      assert.equal(await content.evaluate(section => section === document.activeElement), true);
      const filters = content.locator(".extra-filters summary");
      const area = page.getByLabel("Área", { exact: true });
      assert.equal(await area.isVisible(), false);
      await filters.click();
      await area.selectOption("Matemática");
      await filters.click();
      await page.getByLabel("Disciplina", { exact: true }).selectOption("Matemática");
      await page.getByLabel("Número de questões").selectOption("5");
      const summary = content.getByRole("region", { name: "Seu treino" });
      assert.match(await summary.locator("#pool-count").textContent(), /^5 questões no treino/);
      await hasNoHorizontalScroll();
      await summary.getByRole("button", { name: "Iniciar treino", exact: true }).click();
      await content.getByText("Questão 1 de 5", { exact: true }).waitFor();
      assert.equal(await content.getByRole("progressbar", { name: "Progresso do treino" }).getAttribute("aria-valuenow"), "1");
      const options = content.locator("#opts button");
      assert.ok(await options.count() >= 4);
      assert.ok((await options.first().boundingBox()).height >= 44);
      await options.first().click();
      await content.locator("#fb .exp").waitFor();
      await content.getByRole("button", { name: "Próxima", exact: true }).click();
      await content.getByText("Questão 2 de 5", { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => window.scrollY), 0);
      await hasNoHorizontalScroll();

      if (width === 390) {
        for (let index = 2; index <= 5; index++) {
          await options.first().click();
          await content.getByRole("button", { name: index < 5 ? "Próxima" : "Ver resultado", exact: true }).click();
        }
        await content.getByRole("button", { name: "Voltar aos filtros" }).click();
      } else {
        await questionNav.click();
      }
      assert.equal(await page.getByLabel("Disciplina", { exact: true }).inputValue(), "Matemática");
      assert.equal(await page.getByLabel("Número de questões").inputValue(), "5");
      assert.match(await filters.textContent(), /1 ativo/);
      await filters.click();
      assert.equal(await area.inputValue(), "Matemática");
      await page.getByLabel("Buscar questões").fill("termo que não existe no banco");
      const startStudy = content.getByRole("button", { name: "Iniciar treino", exact: true });
      assert.equal(await startStudy.isDisabled(), true);
      assert.match(await summary.locator("#pool-count").textContent(), /^Nenhuma questão encontrada/);
      await content.getByRole("button", { name: "Limpar filtros" }).click();
      assert.equal(await area.inputValue(), "");
      assert.equal(await page.getByLabel("Disciplina", { exact: true }).inputValue(), "");
      assert.equal(await page.getByLabel("Buscar questões").inputValue(), "");
      assert.equal(await page.getByLabel("Número de questões").inputValue(), "10");
      assert.equal(await startStudy.isEnabled(), true);
      assert.equal(await page.getByLabel("Disciplina", { exact: true }).evaluate(select => select === document.activeElement), true);

      await openNavigation(page, "Simulados");
      const start = content.getByRole("button", { name: "Iniciar simulado", exact: true });
      assert.ok((await start.boundingBox()).y < height);
      assert.equal(await content.getByRole("link", { name: "Portal oficial do vestibular UNEB e edições anteriores" }).isVisible(), false);
      const unebFormat = content.getByRole("region", { name: "Treino no formato UNEB 2027" });
      assert.equal(await unebFormat.getByRole("button", { name: "Iniciar dia 1 · 45 questões" }).count(), 1);
      assert.equal(await unebFormat.getByRole("button", { name: "Iniciar dia 2 · 40 questões" }).count(), 1);
      await hasNoHorizontalScroll();
      await start.click();
      const exam = content.locator(".practice-card");
      const palette = content.locator(".exam-sidebar");
      await palette.getByRole("heading", { name: "Navegação da prova" }).waitFor();
      assert.equal((await palette.boundingBox()).x > (await exam.boundingBox()).x, width >= 1100);
      if (width < 1100) assert.ok((await palette.boundingBox()).y > (await exam.boundingBox()).y);
      await exam.locator("#opts button").first().click();
      assert.equal(await exam.locator("#opts button").first().getAttribute("aria-pressed"), "true");
      await content.getByRole("button", { name: "Próxima", exact: true }).click();
      await content.getByText(/questão 2 de 10/).waitFor();
      await openNavigation(page, "Simulados");
      await content.getByRole("button", { name: "Retomar simulado" }).click();
      await content.getByText(/questão 2 de 10/).waitFor();
      await openNavigation(page, "Início");
      await content.getByRole("heading", { name: "Continue seu simulado" }).waitFor();
      await content.getByText(/1 de 10 respondidas/).waitFor();
      await page.reload();
      await content.getByRole("button", { name: "Retomar simulado", exact: true }).click();
      await content.getByText(/questão 2 de 10/).waitFor();
      const firstQuestion = content.getByRole("button", { name: "Ir para a questão 1, respondida", exact: true });
      assert.equal(await firstQuestion.count(), 1);
      await hasNoHorizontalScroll();
      if (width === 390) {
        await exam.getByRole("button", { name: "Marcar para revisão", exact: true }).click();
        await openNavigation(page, "Início");
        await page.evaluate(() => {
          const key = "rota-uneb-sim-draft-v1:teste-video";
          const draft = JSON.parse(localStorage.getItem(key));
          draft.deadlineAt = Date.now() - 1;
          localStorage.setItem(key, JSON.stringify(draft));
        });
        await page.reload();
        await content.getByRole("heading", { name: "Simulado com tempo encerrado" }).waitFor();
        await content.getByRole("button", { name: "Ver resultado do simulado", exact: true }).click();
        await content.getByRole("heading", { name: "Resultado do simulado" }).waitFor();
        await content.getByText(/^Questão 2 · Em branco · Marcada para revisão · /).waitFor();
        await openNavigation(page, "Simulados");
        await unebFormat.getByRole("button", { name: "Iniciar dia 2 · 40 questões" }).click();
        await exam.getByText("Vestibular UNEB 2027 · Dia 2 · questão 1 de 40", { exact: true }).waitFor();
        const duration = await page.evaluate(() =>
          JSON.parse(localStorage.getItem("rota-uneb-sim-draft-v1:teste-video")).durationMinutes);
        assert.equal(duration, 240);
      }
      assert.deepEqual(errors, []);
    });
  }
});

test("Plano de estudos consulta outras semanas sem substituir tarefas", { timeout: 45000 }, async t => {
  const server = localServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => server.close());
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const origin = "http://127.0.0.1:" + server.address().port;

  for (const width of [390, 1440]) {
    await t.test("largura " + width, { timeout: 15000 }, async t => {
      const page = await browser.newPage({ viewport: { width, height: 844 } });
      t.after(() => page.close());
      page.setDefaultTimeout(4500);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("**/*", route => route.request().url().startsWith(origin + "/")
        ? route.continue() : route.abort());
      await page.clock.setFixedTime(new Date("2026-12-07T15:00:00Z"));
      await page.goto(origin);
      await openNavigation(page, "Plano de estudos");
      const clearPlan = page.getByRole("heading", { name: "Crie seu calendário" });
      await clearPlan.waitFor();
      await page.getByRole("button", { name: "Gerar plano", exact: true }).click();

      const schedule = page.locator("#planner-schedule");
      const title = schedule.locator("#planner-day-title");
      const week = schedule.getByRole("combobox", { name: "Semana" });
      const checkbox = schedule.getByRole("checkbox").first();
      const readPlan = () => page.evaluate(() => localStorage.getItem("rota-uneb-planner-v1:teste-video"));
      assert.match(await title.textContent(), /07/);
      assert.equal(await week.locator("option").count(), 4);
      assert.equal(await schedule.locator(".planner-date-list button").count(), 7);
      const dayTotals = schedule.getByRole("status");
      assert.match(await dayTotals.textContent(), /\d+ min\s+0 de \d+ concluídas/);
      await checkbox.check();
      assert.match(await dayTotals.textContent(), /1 de \d+ concluídas/);
      assert.equal(await checkbox.isChecked(), true);
      assert.equal(await checkbox.evaluate(input => input === document.activeElement), true);
      const saved = await readPlan();

      await week.selectOption({ index: 1 });
      assert.match(await title.textContent(), /14/);
      assert.equal(await checkbox.isChecked(), false);
      assert.equal(await readPlan(), saved);
      await schedule.getByRole("button", { name: /Sáb\..*19.*Livre/ }).click();
      await schedule.getByText("Sem tarefas neste dia.", { exact: true }).waitFor();
      await schedule.getByRole("button", { name: "Ir para o próximo dia de estudo" }).click();
      assert.match(await title.textContent(), /21/);
      assert.equal(await week.inputValue(), "2026-12-21");
      assert.equal(await readPlan(), saved);
      await schedule.getByRole("button", { name: "Voltar para hoje" }).click();
      assert.equal(await checkbox.isChecked(), true);
      assert.equal(await readPlan(), saved);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

      await schedule.getByRole("button", { name: "Abrir treino" }).click();
      await page.getByRole("heading", { name: "Banco de questões", level: 1 }).waitFor();
      assert.equal(await page.locator("#area").inputValue(), "Matemática");
      await page.reload();
      await openNavigation(page, "Plano de estudos");
      assert.equal(await checkbox.isChecked(), true);
      assert.equal(await readPlan(), saved);
      assert.deepEqual(errors, []);
    });
  }
});
