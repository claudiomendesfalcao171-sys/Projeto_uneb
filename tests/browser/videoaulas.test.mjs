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
