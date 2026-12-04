import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../index.html",import.meta.url),"utf8");
test("mensagens de sincronização, simulados e diagnóstico estão em português",()=>{
 for(const label of ["Sincronização requer atenção","Sincronizado","Marcar para revisão","Entregar este simulado?","Correta! +10","Gabarito verificado disponível","tentativas registradas","questões válidas respondidas"])assert.ok(app.includes(label),label);
 for(const label of ["Sync needs attention","Flag for review","Submit this practice exam?","Incorrect. +2 for attempting","No graded answers"])assert.ok(!app.includes(label),label);
 assert.ok(app.includes('q.disciplina==="Inglês"'));
});
