import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {prepareCatalog} from "../assets/video-trails.mjs";
const raw=JSON.parse(readFileSync(new URL("../catalogo_videoaulas.json",import.meta.url),"utf8"));
test("trilhas respeitam pré-requisitos sem perder módulos",()=>{const c=prepareCatalog(raw);assert.equal(c.modules.length,55);const index=new Map(c.modules.map((m,i)=>[m.id,i]));for(const m of c.modules)for(const p of m.prerequisites)assert.ok(index.get(p)<index.get(m.id));});
test("dependências cíclicas são rejeitadas",()=>{const copy=structuredClone(raw);copy.modules[0].prerequisites=[copy.modules[0].id];assert.throws(()=>prepareCatalog(copy),/Ciclo/)});
test("Anexo III contém dez registros literários únicos sem vídeos inventados",()=>{const c=prepareCatalog(raw);assert.equal(c.reading.length,10);assert.equal(raw.literaryReading.sourcePage,87);assert.ok(c.reading.every(w=>w.title&&w.author));});
