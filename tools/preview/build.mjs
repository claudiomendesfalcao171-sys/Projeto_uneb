import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = new URL("../../", import.meta.url);
const out = resolve(process.argv[2] ?? fileURLToPath(new URL(".pages-dist", root)));
const sha = process.env.CF_PAGES_COMMIT_SHA ??
  execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error("Informe o SHA completo do commit publicado.");

const files = [
  "index.html", "_headers", "questoes.json", "conteudos.json", "matriz_edital.json",
  "catalogo_videoaulas.json", "historico_questoes.json", "analise_uneb_historico.json",
  "auditoria_lacunas_curriculares.json", "prioridades_lacunas_curriculares.json"
];
const assets = await readdir(new URL("assets/", root), { withFileTypes: true });
files.push(...assets.filter(entry => entry.isFile()).map(entry => "assets/" + entry.name).sort());

await mkdir(out, { recursive: true });
if ((await readdir(out)).length) throw new Error("O diretório de saída deve estar vazio.");
await mkdir(resolve(out, "assets"));
const hashes = {};
for (const file of files) {
  const bytes = await readFile(new URL(file, root));
  await writeFile(resolve(out, file), bytes);
  hashes[file] = createHash("sha256").update(bytes).digest("hex");
}
await writeFile(resolve(out, "release.json"), JSON.stringify({ sha, files: hashes }) + "\n");
console.log(`Build ${sha} em ${out}`);
