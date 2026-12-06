import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

export async function verifyRelease(origin, expectedSha) {
  const base = new URL(origin);
  assert.ok(base.protocol === "https:" || (base.protocol === "http:" && base.hostname === "127.0.0.1"),
    "Use HTTPS ou o servidor local isolado.");
  assert.match(expectedSha ?? "", /^[a-f0-9]{40}$/, "Informe o SHA esperado.");
  async function get(path, status = 200) {
    const url = new URL(path, base);
    url.searchParams.set("release", expectedSha);
    const response = await fetch(url, {
      redirect: "error",
      headers: { "Cache-Control": "no-cache" },
      signal: AbortSignal.timeout(15000)
    });
    assert.equal(response.status, status, path);
    return response;
  }
  const manifest = await (await get("/release.json")).json();
  assert.equal(manifest.sha, expectedSha, "SHA servido");
  for (const file of ["index.html", "conteudos.json", "questoes.json", "catalogo_videoaulas.json", "assets/video-trails.mjs"]) {
    assert.match(manifest.files?.[file] ?? "", /^[a-f0-9]{64}$/, file);
    const route = file === "index.html" ? "/" : "/" + file;
    const bytes = Buffer.from(await (await get(route)).arrayBuffer());
    assert.equal(createHash("sha256").update(bytes).digest("hex"), manifest.files[file], route);
  }
  const session = await get("/api/me", 401);
  assert.match(session.headers.get("content-type") ?? "", /application\/json/i);
  assert.match((await session.json()).error ?? "", /sessão expirada/i);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , origin, sha] = process.argv;
  await verifyRelease(origin, sha);
  console.log(`SHA ${sha}, arquivos publicados e resposta anônima da API verificados.`);
}
